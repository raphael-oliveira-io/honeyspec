#!/usr/bin/env node
// Converts a project's existing files (specs, tickets, maps, ADRs and glossary that are not in the vault format,
// most often because they were written before the setup) into the vault format.
//
// Usage:
//   node convert-existing.js plan  --vault <dir> --folder <repo path relative to the vault, or . > [--answers <a>] [--json]
//   node convert-existing.js plan --vault <dir> --counts [--folder <repo path>]
//   node convert-existing.js apply --vault <dir> --folder <repo path> --plan <id> [--answers <a>] [--json]
//
// "plan" prints what would be converted, with each file's current path, new path, `created` date, status and blockers,
// what needs attention, and the plan's id. It writes nothing. Paths are relative to the project's folder. A plan with
// `refusals` can be read but not applied. When the project cannot be planned at all, it says why and exits 1.
//
// A blocker that is not a plain number is an open item, with an id. --answers "<item>=<ticket>; <item>=<ticket>, <ticket>"
// says which tickets it names, by note name or as <feature>-<number>, or "none". The plan marks them as guesses, and apply
// needs the same answers. An item with no answer keeps its line in the text.
//
// With --counts, plan prints only one line per project that has something to convert, with how many files of each kind,
// for every project of the vault or the one given. It exits 1 when the one given cannot be planned, and says why.
//
// "apply" computes the plan again and carries it out, only when its id is still the one given: the files are moved and
// rewritten, each kind gets its line in the project note, and the note check runs on every result. Nothing is
// committed.
//
// Running it again is safe: a note already in the format is skipped. One in its new folder that still has the older name,
// or lacks a field or its back line, gains only that. A new ticket joins the checklist of a spec that is already there.
//
// Wikilinks to an old name are updated in the project's notes and the Hub. Any other file that names an old path, and any
// note of another project, is only listed, with the new one. Paths in the plan are relative to the project, so a Hub note
// is ../_Hub/<note>.md.
//
// What the script knows about the SDD is the profile's `existing`:
//   lines   how the status and blocker lines are written: label, the default and known statuses, the wordings for
//           "no blocker"
//   files   per kind of file { type, from, to, parent, status, list, checklist }. `from` and `to` are paths in the
//           project, `parent` is the note or notes it goes back to, `status` what differs from `lines`, `list` the line
//           it gets in the project note and `checklist` the kind of file its `## Tickets` section lists. They hold
//           placeholders:
//           {project}, {repo} and {glossary} have one value per project; {feature}, {number} and {slug} are read from
//           the file's current path; {link} and {status} are the new note's.
// Every other file in the folders the `from` paths name is reported as not converted.

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const { loadProfile, vaultSdd, observes } = require("./profile");
const { outsideCwd, walk, detectGlossary, insertUnder } = require("./vault");
const { vaultStatus, describe } = require("./vault-status");
const { check, makeIgnored, vaultNotes, frontmatter, readNote, requiredFields, hasBackLine } = require("./check-obsidian-note");
const { convertText, yaml, blockerLinks } = require("./convert-text");
const { noteName, parseAnswers, wrongAnswers, readBlockers } = require("./convert-blockers");
const { linkResolver, updateLinks, ambiguousLinks, mapWikilinks, oldPaths, readText } = require("./convert-references");
const { isClosed, checklistStatuses, disagrees, alignChecklist, checkChecklist } = require("./convert-checklist");

// A file's text, or null when it is not UTF-8, so that writing it back would change it.
function readUtf8(file) {
  const raw = fs.readFileSync(file), text = raw.toString("utf8");
  return Buffer.from(text).equals(raw) ? text : null;
}

const PLACEHOLDERS = { feature: "[^/]+", number: "\\d+", slug: "[^/]+" };

// The path pattern with the values it has one of, leaving the other placeholders as they are.
const fillPattern = (pattern, values) => pattern.replace(/\{(\w+)\}/g, (m, k) => values[k] ?? m);

// A path pattern as a regular expression with one named group per placeholder. A repeated one must repeat its value.
function patternRegExp(pattern) {
  const seen = new Set();
  const source = pattern.split(/(\{\w+\})/).map((part) => {
    const name = part.match(/^\{(\w+)\}$/)?.[1];
    if (!name) return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (seen.has(name)) return `\\k<${name}>`;
    seen.add(name);
    return `(?<${name}>${PLACEHOLDERS[name]})`;
  }).join("");
  return new RegExp(`^${source}$`);
}

// The files under the folders the patterns name, and the files they name outright, as paths relative to repoDir.
function candidates(repoDir, patterns) {
  const found = new Set();
  for (const pattern of patterns) {
    if (!pattern.includes("{")) {
      if (fs.existsSync(path.join(repoDir, pattern))) found.add(pattern);
      continue;
    }
    const folder = topFolder(pattern);
    if (!fs.existsSync(path.join(repoDir, folder))) continue;
    for (const rel of walk(path.join(repoDir, folder))) found.add(`${folder}/${rel.split(path.sep).join("/")}`);
  }
  return [...found].sort();
}

// The part of a path pattern before the first folder or file name that holds a placeholder.
const topFolder = (pattern) => pattern.slice(0, pattern.indexOf("{")).replace(/\/[^/]*$/, "");

function git(repoDir, ...argv) {
  const r = spawnSync("git", ["-c", "core.quotepath=false", ...argv], { cwd: repoDir, encoding: "utf8", maxBuffer: 1 << 30 });
  return r.status === 0 ? r.stdout : null;
}

// When each file was first committed, in ms, by path. Empty without git or without commits.
function firstCommits(repoDir, files) {
  const dates = new Map();
  // The top folders and not each file: a command line on Windows holds only so many paths.
  const top = [...new Set(files.map((f) => f.split("/")[0]))];
  const log = top.length ? git(repoDir, "log", "--format=%x01%at", "--name-only", "--relative", "--", ...top) : null;
  let at = 0;
  for (const line of (log || "").split("\n")) {
    if (line.startsWith("\x01")) at = Number(line.slice(1)) * 1000;
    else if (line) dates.set(line, Math.min(at, dates.get(line) ?? Infinity));
  }
  return dates;
}

// The oldest of the first commit and the file's dates on disk, as YYYY-MM-DD. Some disks give no birth time (0).
function createdDate(file, committed) {
  const { birthtimeMs, mtimeMs } = fs.statSync(file);
  const oldest = new Date(Math.min(...[committed, birthtimeMs, mtimeMs].filter((ms) => ms > 0)));
  const two = (n) => String(n).padStart(2, "0");
  return `${oldest.getFullYear()}-${two(oldest.getMonth() + 1)}-${two(oldest.getDate())}`;
}

// Why the project cannot be planned at all, or "".
function unplannable(vault, folder, status, profile) {
  if (!status.length) return `${vault} is not a honeyspec vault with projects in it. Run /honeyspec:setup-honeyspec first.`;
  if (observes(profile)) return `${profile.name} keeps its own file format in this vault, so its files are never converted. Index notes link them.`;
  const s = status.find((p) => p.folder === folder);
  if (!s) return `No project in ${folder}/. The vault's projects are in: ${status.map((p) => p.folder).join(", ")}.`;
  if (s.states.includes("no-sdd")) return `${describe(s)} Then run /honeyspec:setup-honeyspec.`;
  if (!s.project) return `${s.repo} is not set up in this vault. Run /honeyspec:setup-honeyspec first.`;
  // The pre-commit hook has nothing to do with whether the files can be converted.
  const wrong = describe({ ...s, states: s.states.filter((st) => !st.endsWith("-validation")) });
  if (wrong) return `${wrong} Run /honeyspec:update-vault first.`;
  if (!profile.existing) return `The profile '${profile.id}' does not say where existing files sit, so there is nothing to convert.`;
  return "";
}

const emptyPlan = (folder, ...refusals) =>
  ({ folder, convert: [], notConverted: [], skipped: [], disagreements: [], guesses: [], openBlockers: [], deadLinks: [], updates: [], ambiguousLinks: [], references: [], manual: [], refusals, failed: true });

// The whole conversion of one project, computed in memory: what plan prints, plus `writes` for apply.
function conversionPlan(vault, folder, answersText) {
  const status = vaultStatus(vault);
  const profile = loadProfile(vaultSdd(vault) || "", vault);
  const failed = unplannable(vault, folder, status, profile);
  if (failed) return emptyPlan(folder, failed);

  const { project, repo } = status.find((p) => p.folder === folder);
  const repoDir = path.join(vault, folder);
  const values = { project, repo, glossary: detectGlossary(repoDir, profile.validation.glossary) };
  const layout = profile.existing.files.map((kind) => {
    const from = fillPattern(kind.from, values), to = fillPattern(kind.to, values);
    return { ...kind, from, to, fromRe: patternRegExp(from), toRe: patternRegExp(to),
      // The older name in the new folder, as when the SDD is told only where its files go.
      halfwayRe: patternRegExp(path.posix.join(path.posix.dirname(to), path.posix.basename(from))) };
  });
  const { convert, notConverted } = findExisting(repoDir, layout, profile);
  const { answers, wrong } = parseAnswers(answersText);
  const inFormat = ticketsThere(vault, folder, layout, profile, answers.size > 0);
  // How a wikilink names a note: names that repeat across projects, such as the glossary's, need the path in the vault.
  const repeated = new Set(profile.rules?.["unique-name-exceptions"] || []);
  const linkName = (rel) => (repeated.has(noteName(rel)) ? path.posix.join(folder, rel).replace(/\.md$/i, "") : noteName(rel));
  // The notes that can be updated: the project's and the Hub's.
  const projects = status.map((p) => p.folder);
  const allNotes = vaultNotes(vault, makeIgnored(vault, []));
  const ownNotes = vaultNotes(vault, makeIgnored(vault, profile.rules?.ignore || [])).filter((n) => n.startsWith("_Hub/") || projectOf(n, projects) === folder);
  const context = { vault, folder, repoDir, projects, allNotes, ownNotes, layout, profile, values, answers, linkName };

  // A file that cannot be converted stays, so links to it stay too, and that changes the files that hold them.
  const skipped = [];
  for (const f of convert) if (/[#^|[\]\\]/.test(noteName(f.to))) skipped.push({ from: f.from, reason: "Obsidian cannot link to a name with any of # ^ | [ ] \\" });
  let converted, links, there;
  while (true) {
    const going = convert.filter((f) => !skipped.some((s) => s.from === f.from));
    const moves = new Map(going.filter((f) => f.to !== f.from).map((f) => [path.posix.join(folder, f.from), path.posix.join(folder, f.to)]));
    const resolve = linkResolver(moves, allNotes);
    links = { moves, resolve, update: (text, rel) => updateLinks(text, path.posix.join(folder, rel), resolve, moves) };
    there = inFormat.filter((t) => !going.some((f) => f.from === t.to));
    converted = convertAll(going, there, links, context, convert.filter((f) => !going.includes(f)));
    const bad = converted.results.filter((r) => r.problem);
    if (!bad.length) break;
    skipped.push(...bad.map((r) => ({ from: r.file.from, reason: r.problem })));
  }

  const { results, specs, disagreements } = converted;
  const items = new Set(results.flatMap((r) => [...r.openBlockers, ...r.guesses].map((o) => o.id)));
  wrong.push(...wrongAnswers(answers, items, [...convert, ...there.filter((t) => !convert.some((f) => f.from === t.to))]));
  if (wrong.length) return emptyPlan(folder, `These answers cannot be used:\n  ${wrong.join("\n  ")}`);

  const writes = results.map((r) => ({ from: r.file.from, to: r.file.to, text: r.text }));
  writes.push(...specs.filter((s) => !s.problem && s.text !== s.before).map((s) => ({ from: s.file.from, to: s.file.to, text: s.text })));
  writes.push(...otherNotes(context, links, [...results, ...specs]));
  const { note, manual } = projectNote(context, links, results);
  if (note) writes.push(note);
  for (const s of specs.filter((x) => x.problem)) manual.push(`List ${s.joining.map((t) => `[[${t}]]`).join(", ")} in the checklist of ${s.file.to}, which stays as it is: ${s.problem}.`);
  for (const { file, ...r } of results) Object.assign(file, { status: r.status, statusFrom: r.statusFrom, blockers: r.blockers });
  const plan = {
    project, folder,
    convert: convert.filter((f) => !skipped.some((s) => s.from === f.from)).map(({ kind, match, ...f }) => f),
    notConverted, skipped,
    disagreements,
    guesses: results.flatMap((r) => r.guesses.map(({ id, ...g }) => ({ id, file: r.file.from, ...g }))),
    openBlockers: results.flatMap((r) => r.openBlockers.map(({ id, ...o }) => ({ id, file: r.file.from, ...o }))),
    deadLinks: results.flatMap((r) => r.deadLinks.map((link) => ({ file: r.file.from, link }))),
    updates: writes.slice(results.length).map((w) => w.to),
    ...references(context, links, writes),
    manual,
  };
  plan.id = crypto.createHash("sha1").update(JSON.stringify([plan.convert, skipped, writes])).digest("hex").slice(0, 12);
  plan.refusals = writes.length ? [...gitRefusals(vault, folder, writes), ...nameRefusals(vault, folder, writes, profile)] : [];
  return { ...plan, writes };
}

// The project's existing files: { convert: [{ type, from, to, created, kind, match }], notConverted: [path] }.
function findExisting(repoDir, layout, profile) {
  const complete = (rel, type) => {
    const text = readNote(path.join(repoDir, rel));
    const props = frontmatter(text);
    return Boolean(props) && requiredFields(profile, type).every((k) => props.has(k)) && hasBackLine(text);
  };
  const older = new Set(candidates(repoDir, layout.map((k) => k.from)));
  const files = [...new Set([...older, ...candidates(repoDir, layout.map((k) => k.to))])].sort();
  const commits = firstCommits(repoDir, files);
  const convert = [], notConverted = [];
  for (const from of files) {
    // A file that already has its new name may still lack frontmatter or the back line.
    const [kind, re] = ["toRe", "fromRe", "halfwayRe"].flatMap((name) => layout.filter((k) => k[name].test(from)).map((k) => [k, k[name]]))[0] || [];
    if (!kind) {
      if (older.has(from)) notConverted.push(from);
      continue;
    }
    const match = from.match(re).groups || {};
    const to = fillPattern(kind.to, match);
    if (to === from && complete(from, kind.type)) continue;
    const file = path.join(repoDir, from);
    const created = frontmatter(readNote(file))?.get("created") || createdDate(file, commits.get(from));
    convert.push({ type: kind.type, from, to, created, kind, match });
  }
  const order = layout.map((k) => k.type);
  convert.sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type));
  return { convert, notConverted };
}

const hasBlockers = (kind, profile) => requiredFields(profile, kind.type).includes("blocked-by");

// The tickets already in the format, as { to, kind, match }: the project's own and, for answers, those of the vault's
// other projects, which are only known by name.
function ticketsThere(vault, folder, layout, profile, others) {
  const repoDir = path.join(vault, folder);
  const numbered = layout.filter((k) => hasBlockers(k, profile));
  const own = candidates(repoDir, numbered.map((k) => k.to))
    .flatMap((to) => numbered.map((kind) => ({ kind, to, match: to.match(kind.toRe)?.groups })).filter((t) => t.match));
  if (!others) return own;
  const known = new Set(own.map((t) => path.posix.join(folder, t.to)));
  const elsewhere = vaultNotes(vault, makeIgnored(vault, profile.rules?.ignore || [])).filter((n) => !known.has(n))
    .filter((n) => numbered.some((k) => k.type === frontmatter(readNote(path.join(vault, n)))?.get("note-type")))
    .map((n) => ({ to: path.posix.relative(folder, n), match: {} }));
  return [...own, ...elsewhere];
}

// Each file's result from convertText, with the file it belongs to and, for a ticket, what its spec's checklist says when
// that is something else. Specs come first, because a ticket with no status takes the checklist's, and they get their
// checklist last, when every ticket's status is known. there: the tickets already in the format.
// left: the files that are not converted, whose checklists still tell a status. Returns { results, disagreements, specs },
// where specs are the ones already in the format that a converted ticket belongs to, as { file, before, text,
// joining: [ticket name], problem }.
function convertAll(files, there, links, { allNotes, repoDir, layout, profile, values, answers, linkName }, left) {
  const text = (rel) => fs.readFileSync(path.join(repoDir, rel), "utf8");
  const byOldPath = new Map(files.map((f) => [f.from, f]));
  const tickets = [...files.filter((f) => hasBlockers(f.kind, profile)), ...there];
  // The notes with their new names already, which links and `Back to` lines can point at too.
  const inPlace = new Set(candidates(repoDir, layout.map((k) => k.to)).filter((rel) => layout.some((k) => k.toRe.test(rel))));
  const names = new Set([...files.map((f) => f.to), ...allNotes].map(noteName));
  const { status, "blocked-by": blockedBy } = profile.existing.lines;
  const { done = [], closed = [] } = profile.rules?.["ticket-progress"] || {};
  const statuses = { known: status.known, done, closed };

  const convertOne = (file, checklist) => {
    const raw = readUtf8(path.join(repoDir, file.from));
    if (raw === null) return { file, problem: "it is not UTF-8 text" };
    const parents = [file.kind.parent].flat().map((p) => fillPattern(p, { ...values, ...file.match })).filter((p) => names.has(p));
    const staysInFolder = path.posix.dirname(file.from) === path.posix.dirname(file.to);
    const result = convertText({
      text: links.update(raw, file.from),
      fields: requiredFields(profile, file.type),
      values: {
        "note-type": file.type, project: yaml(values.project), tags: `[${file.type}, ${yaml(values.project)}]`,
        created: file.created, feature: yaml(file.match.feature || ""),
      },
      // A ticket whose feature has no spec goes back to the project note.
      back: (parents.length ? parents : [values.repo]).map((p) => `[[${p}]]`).join(" · "),
      status: { ...status, ...file.kind.status, checklist },
      blockers: {
        label: blockedBy.label,
        read: (value, section) => readBlockers(value,
          { section, note: noteName(file.to), feature: file.match.feature, tickets, none: blockedBy.none, answers }),
      },
      link(dest) {
        const target = path.posix.join(path.posix.dirname(file.from), dest.split("#")[0]);
        const other = byOldPath.get(target);
        if (other) return { name: linkName(other.to), text: text(other.from) };
        if (inPlace.has(target)) return { name: linkName(target), text: text(target) };
        // Any other relative link breaks only when this file changes folder.
        return !staysInFolder && fs.existsSync(path.join(repoDir, target)) ? "stays" : null;
      },
    });
    return { file, ...result };
  };

  const results = new Map();
  const said = new Map();
  const listed = (spec) => tickets.filter((t) => t.kind?.type === spec.kind.checklist && t.match.feature === spec.match.feature)
    .map((t) => ({ name: noteName(t.to), stem: noteName(fillPattern(t.kind.from, t.match)), number: t.match.number, file: t }))
    .sort((a, b) => a.number - b.number || (a.name < b.name ? -1 : 1));
  const specsThere = new Map();
  for (const kind of layout.filter((k) => k.checklist)) {
    for (const t of files.filter((f) => f.kind.type === kind.checklist)) {
      const rel = fillPattern(kind.to, t.match);
      if (files.some((f) => f.to === rel) || !fs.existsSync(path.join(repoDir, rel))) continue;
      if (!specsThere.has(rel)) specsThere.set(rel, { type: kind.type, kind, from: rel, to: rel, match: t.match, joining: [] });
      specsThere.get(rel).joining.push(noteName(t.to));
    }
  }
  const readSpec = (file) => {
    const before = readUtf8(path.join(repoDir, file.from));
    return { file, before, text: links.update(before || "", file.from), joining: file.joining, problem: before === null ? "it is not UTF-8 text" : "" };
  };
  const specs = [...files.filter((f) => f.kind.checklist), ...specsThere.values()];
  for (const spec of specs) {
    const r = spec.joining ? readSpec(spec) : convertOne(spec);
    results.set(spec, r);
    if (!r.problem) for (const [name, entry] of checklistStatuses(r.text, listed(spec), statuses)) said.set(name, entry);
  }
  for (const spec of left.filter((f) => f.kind.checklist)) {
    for (const [name, entry] of checklistStatuses(text(spec.from), listed(spec), statuses)) if (!said.has(name)) said.set(name, entry);
  }
  for (const file of files.filter((f) => !f.kind.checklist)) {
    const entry = said.get(noteName(file.to));
    const r = convertOne(file, entry?.status);
    results.set(file, r);
  }
  const readAgain = (t) => (value, section) => readBlockers(value,
    { section, note: noteName(t.to), feature: t.match.feature, tickets, none: blockedBy.none, answers: new Map() });
  const state = (t) => results.get(t) || noteState(path.join(repoDir, t.to), { label: blockedBy.label, read: readAgain(t) });
  const disagreements = tickets.flatMap((t) => {
    const entry = said.get(noteName(t.to)), s = entry && state(t);
    return s && !s.problem && s.statusFrom === "file" && disagrees(entry, s.status, statuses) ? [{ file: t.from || t.to, status: s.status, checklist: entry.text }] : [];
  });
  // A blocker that is not found here counts as open.
  const isOpen = (name) => {
    const t = tickets.find((x) => noteName(x.to) === name);
    return !t || !isClosed(state(t).status, statuses);
  };
  for (const spec of specs) {
    const r = results.get(spec);
    if (r.problem) continue;
    const listing = listed(spec).filter((t) => !results.get(t.file)?.problem)
      .map((t) => ({ ...t, ...state(t.file) }));
    const inSpec = new Set(listing.map((t) => t.name));
    for (const t of listing) t.waits = t.openBlockers.length > 0 || t.blockers.some((b) => !inSpec.has(b) && isOpen(b));
    const aligned = alignChecklist(r.text, listing, statuses);
    r.problem = checkChecklist(r.text, aligned, listing, statuses);
    r.text = aligned;
  }
  return { results: files.map((f) => results.get(f)), disagreements, specs: [...specsThere.values()].map((s) => results.get(s)) };
}

// The status and blockers of a note already in the format. A blocker line that is still in its text counts as not
// understood, unless the frontmatter links more than the line's plain numbers.
function noteState(file, blockers) {
  const text = readNote(file);
  const props = frontmatter(text) || new Map();
  const line = convertText({ text: text.replace(/^---\n[\s\S]*?\n---(?:\n|$)/, ""), fields: ["blocked-by"], values: {}, back: "", blockers, link: () => null });
  return {
    status: (props.get("status") || "").replace(/^(["'])(.*)\1$/, "$2"),
    blockers: blockerLinks(props),
    statusFrom: "file",
    openBlockers: blockerLinks(props).length > line.blockers.length ? [] : line.openBlockers,
  };
}

// Whether the text holds a wikilink to this note, with any text or section, and with the whole path or the end of one.
function linksTo(text, link) {
  const full = link.toLowerCase();
  return [...text.matchAll(/\[\[([^\]|#\\]+)/g)].map((m) => m[1].trim().toLowerCase())
    .some((t) => t === full || (t.includes("/") && full.endsWith(`/${t}`)));
}

// The project note with a line for each converted file whose kind is listed there and that it does not link yet.
function projectNote({ repoDir, values, linkName }, links, results) {
  const { repo } = values;
  const rel = `docs/${repo}.md`;
  const file = path.join(repoDir, rel), readable = readUtf8(file) !== null;
  const before = fs.readFileSync(file, "utf8");
  const manual = [];
  let text = links.update(before, rel);
  for (const { file, status } of results) {
    const list = file.kind.list;
    const link = linkName(file.to);
    if (!list || linksTo(text, link)) continue;
    const item = fillPattern(list.item, { ...values, ...file.match, link, status: status.replace(/\|/g, "\\|") });
    const next = insertUnder(text, list.heading, item, (l) => l.startsWith(item[0]), list.header);
    if (!readable) manual.push(`Link [[${link}]] from ${rel} (it is not UTF-8 text, so it stays as it is).`);
    else if (next === null) manual.push(`Link [[${link}]] from ${rel} (it has no "## ${list.heading}" section).`);
    else text = next;
  }
  return { note: !readable || text === before ? null : { from: rel, to: rel, text }, manual };
}

// The project a path of the vault is in, as its folder. projects: every project's folder.
const projectOf = (rel, projects) => projects.filter((p) => p === "." || rel.startsWith(`${p}/`)).sort((a, b) => b.length - a.length)[0];

// The project's and the Hub's other notes with a wikilink to a moved file, updated. The project note has its own function.
function otherNotes({ vault, folder, ownNotes, values }, links, results) {
  const converted = new Set(results.map((r) => r.file.from));
  return ownNotes.map((n) => path.posix.relative(folder, n)).filter((rel) => !converted.has(rel) && rel !== `docs/${values.repo}.md`)
    .flatMap((rel) => {
      const before = readUtf8(path.join(vault, folder, rel));
      const text = before === null ? null : links.update(before, rel);
      return text === before ? [] : [{ from: rel, to: rel, text }];
    }).sort((a, b) => a.from.startsWith("../") - b.from.startsWith("../"));
}

// What still names an old path once the writes are made, as { ambiguousLinks: [{ file, link, fits }],
// references: [{ file, old, new }] }: the project's files first, then the rest of the vault.
function references({ vault, folder, projects, ownNotes, values }, { moves, resolve }, writes) {
  const shown = (rel) => path.posix.relative(folder, rel);
  const texts = new Map(writes.map((w) => [path.posix.join(folder, w.from), w.text]));
  const own = new Set(), files = new Set([...ownNotes, ...texts.keys()]);
  for (const rel of moves.size ? textFiles(vault, projects) : []) files.add(rel);
  for (const rel of files) if (projectOf(rel, projects) === folder) own.add(rel);
  const ambiguous = [], listed = [];
  const order = (rel) => (own.has(rel) ? 0 : 1);
  for (const file of moves.size ? [...files].sort((a, b) => order(a) - order(b) || (a < b ? -1 : 1)) : []) {
    const text = texts.get(file) ?? readText(path.join(vault, file));
    if (text === null) continue;
    const add = (old, now) => listed.push({ file: shown(file), old, new: now });
    if (/\.md$/i.test(file)) {
      ambiguous.push(...ambiguousLinks(text, file, resolve).map((a) => ({ file: shown(file), link: a.link, fits: a.fits.map(shown) })));
      const seen = new Set();
      mapWikilinks(text, (link, target) => {
        const from = resolve(target, file)?.from;
        if (from && !seen.has(link)) add(link, updateLinks(link, file, resolve, moves));
        seen.add(link);
        return link;
      });
    }
    for (const { old, from } of oldPaths(text, file, { moves, folder, repo: values.repo, own })) add(old, own.has(file) ? shown(moves.get(from)) : moves.get(from));
  }
  return { ambiguousLinks: ambiguous, references: listed };
}

// The files of the vault and its projects that git does not ignore. Outside git, only those directly in the folder.
function textFiles(vault, projects) {
  return [...new Set([".", "_Hub", ...projects])].flatMap((folder) => {
    const dir = path.join(vault, folder);
    const listed = fs.existsSync(path.join(dir, ".git")) && git(dir, "ls-files", "-z", "--cached", "--others", "--exclude-standard");
    const files = listed ? listed.split("\0").filter((f) => f && !f.endsWith("/"))
      : fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isFile()).map((e) => e.name);
    return files.map((f) => path.posix.join(folder, f));
  });
}

// Git holds the originals, so every file that changes must be committed as it is now.
function gitRefusals(vault, folder, writes) {
  const notInGit = [], uncommitted = [];
  for (const { dir, files } of byRepo(folder, writes.map((w) => w.from))) {
    const list = (out) => new Set((out || "").split("\0"));
    const cwd = path.join(vault, folder, dir);
    const tracked = list(git(cwd, "ls-files", "-z"));
    const changed = git(cwd, "diff", "--name-only", "--relative", "-z", "HEAD");
    const dirty = list(changed);
    for (const f of files) {
      const rel = path.posix.relative(dir, f);
      if (changed === null || !tracked.has(rel)) notInGit.push(f);
      else if (dirty.has(rel)) uncommitted.push(f);
    }
  }
  return [
    ...(notInGit.length ? [`Not in git, so there would be no copy of the original. Commit first:\n  ${notInGit.join("\n  ")}`] : []),
    ...(uncommitted.length ? [`Uncommitted changes. Commit or undo them first:\n  ${uncommitted.join("\n  ")}`] : []),
  ];
}

// Files of the project and the Hub, which may be in another repo, as [{ dir, files }]: dir is relative to the project.
function byRepo(folder, files) {
  const hub = path.posix.relative(folder, "_Hub");
  return [{ dir: ".", files: files.filter((f) => !f.startsWith("../")) }, { dir: hub, files: files.filter((f) => f.startsWith("../")) }]
    .filter((r) => r.files.length);
}

// Obsidian links by file name, so a new name must be free in the whole vault.
function nameRefusals(vault, folder, writes, profile) {
  const inVault = (rel) => path.posix.join(folder, rel);
  const moves = writes.filter((w) => w.from !== w.to);
  const leaving = new Set(moves.map((w) => inVault(w.from)));
  const taken = new Map(vaultNotes(vault, makeIgnored(vault, profile.rules?.ignore || []))
    .filter((n) => !leaving.has(n)).map((n) => [noteName(n).toLowerCase(), n]));
  const lines = [];
  for (const w of moves) {
    const to = inVault(w.to), key = noteName(w.to).toLowerCase();
    const by = fs.existsSync(path.join(vault, to)) ? to : taken.get(key);
    if (by) lines.push(`${w.from} → ${w.to}: ${by} already has this name`);
    else taken.set(key, `${inVault(w.from)}, also being converted,`);
  }
  return lines.length ? [`New names already taken. Rename one of the two first:\n  ${lines.join("\n  ")}`] : [];
}

// Carries out the plan's writes: every new file first, then the notes that only change, and the old files last.
// Returns { created, changed, error }, where changed holds the paths git can restore.
function write(repoDir, writes) {
  const created = [], changed = [];
  const abs = (rel) => path.join(repoDir, rel);
  const moves = writes.filter((w) => w.from !== w.to);
  try {
    for (const w of moves) {
      fs.mkdirSync(path.dirname(abs(w.to)), { recursive: true });
      const file = fs.openSync(abs(w.to), "wx");
      created.push(w.to);
      try { fs.writeFileSync(file, w.text); } finally { fs.closeSync(file); }
    }
    for (const w of writes.filter((x) => x.from === x.to)) {
      changed.push(w.to);
      fs.writeFileSync(abs(w.to), w.text);
    }
    for (const w of moves) {
      fs.rmSync(abs(w.from));
      changed.push(w.from);
    }
    for (const w of moves) removeEmptyFolders(repoDir, path.posix.dirname(w.from));
  } catch (error) { return { created, changed, error }; }
  return { created, changed };
}

function removeEmptyFolders(repoDir, rel) {
  while (rel !== "." && fs.existsSync(path.join(repoDir, rel)) && !fs.readdirSync(path.join(repoDir, rel)).length) {
    fs.rmdirSync(path.join(repoDir, rel));
    rel = path.posix.dirname(rel);
  }
}

// The git commands that take the project back to its last commit, a few files per command.
function undoCommands(folder, created, changed) {
  const commands = (start, files) => files.flatMap((_, i) =>
    (i % 20 ? [] : [`${start} -- ${files.slice(i, i + 20).map((f) => `"${f}"`).join(" ")}`]));
  const checkout = byRepo(folder, changed).flatMap(({ dir, files }) =>
    commands(`git ${dir === "." ? "" : `-C "${dir}" `}checkout HEAD`, files.map((f) => path.posix.relative(dir, f))));
  return [...checkout, ...commands("git clean -f", created)];
}

const section = (title, lines) => (lines.length ? `\n${title} (${lines.length}):\n  ${lines.join("\n  ")}` : "");
const attention = (p) => [
  section("Skipped, because the text could not be kept as it is", p.skipped.map((s) => `${s.from}: ${s.reason}`)),
  section("Tickets whose spec's checklist says something else. The ticket's status is used", p.disagreements.map((d) => `${d.file}: ${d.status}, checklist: ${d.checklist}`)),
  section("Blockers read as a guess", p.guesses.map((g) => `${g.file}: ${g.text} → ${g.blockers.join(", ") || "no ticket"}`)),
  section("Blockers not understood. The line stays in the text and `blocked-by` gets only what is certain", p.openBlockers.map((o) => `${o.id}: ${o.text}`)),
  section("Links to files that are not converted. They will point nowhere after the move", p.deadLinks.map((d) => `${d.file}: ${d.link}`)),
  section("Links that fit more than one file, left as they are", p.ambiguousLinks.map((a) => `${a.file}: ${a.link} fits ${a.fits.join(", ")}`)),
  section("Old names in files that are not changed. Fix them by hand", p.references.map((r) => `${r.file}: ${r.old} → ${r.new}`)),
  section("To do by hand", p.manual),
].filter(Boolean).join("\n");

const title = (p) => `${p.project} (${p.folder === "." ? "this repo" : p.folder + "/"})`;

function printPlan(p) {
  const where = title(p);
  console.log(p.convert.length ? `${where}: ${p.convert.length} to convert` : `${where}: nothing to convert`);
  for (const type of new Set(p.convert.map((f) => f.type))) {
    const files = p.convert.filter((f) => f.type === type);
    console.log(section(type, files.map((f) => `${f.from} → ${f.to === f.from ? "same name" : f.to} (created ${f.created}` +
      `${f.status ? `, status ${f.status}` : ""}${{ file: "", checklist: ", from the checklist", default: ", none was written" }[f.statusFrom]}${f.blockers.length ? `, blocked by ${f.blockers.join(", ")}` : ""})`)));
  }
  if (p.updates.length) console.log(section("Notes that change too, for their links or lists", p.updates));
  if (p.notConverted.length) console.log(section("Not converted, left where they are", p.notConverted));
  if (attention(p)) console.log(attention(p));
  if (p.refusals.length) console.log(`\nCannot be applied yet:\n${p.refusals.join("\n")}`);
  else if (p.convert.length) console.log(`\nPlan id: ${p.id}`);
}

function printCounts(vault, folder) {
  // Without `existing` in the profile, as in observe mode, the SDD's files are never converted: nothing to count.
  const profile = loadProfile(vaultSdd(vault) || "", vault);
  if (profile && !profile.existing) return 0;
  for (const f of folder ? [folder] : vaultStatus(vault).map((p) => p.folder)) {
    const p = conversionPlan(vault, f);
    if (p.failed && folder) { console.error(p.refusals.join("\n")); return 1; }
    if (p.failed || !p.convert.length) continue;
    const types = [...new Set(p.convert.map((c) => c.type))];
    console.log(`${title(p)}: ${types.map((t) => `${t} ${p.convert.filter((c) => c.type === t).length}`).join(", ")}`);
  }
  return 0;
}

function applyPlan(vault, folder, id, answers, json) {
  const p = conversionPlan(vault, folder, answers);
  const refuse = (text) => { console.error(`${text}\nNothing was changed.`); return 1; };
  if (p.refusals.length) return refuse(p.refusals.join("\n"));
  if (p.id !== id) return refuse(`The project changed since plan ${id}, so the plan is no longer the same. Run plan again and confirm the new one.`);
  if (!p.writes.length) { console.log("Nothing to convert."); return 0; }

  const repoDir = path.join(vault, folder);
  const { created, changed, error } = write(repoDir, p.writes);
  if (error) {
    console.error(`Writing failed halfway: ${error.message}${section("Created", created)}${section("Changed or removed", changed)}\n\n` +
      `To undo it, run in ${repoDir}:\n${undoCommands(folder, created, changed).map((c) => `  ${c}`).join("\n")}`);
    return 1;
  }
  const checks = p.writes.map((w) => ({ file: w.to, problems: (check(path.join(repoDir, w.to))?.problems || []).map((x) => x.text) }))
    .filter((c) => c.problems.length);
  const { skipped, disagreements, guesses, openBlockers, deadLinks, ambiguousLinks, references, manual } = p;
  const moved = p.writes.filter((w) => w.from !== w.to).map(({ from, to }) => ({ from, to }));
  const updated = p.writes.filter((w) => w.from === w.to).map((w) => w.to);
  if (json) { console.log(JSON.stringify({ moved, updated, skipped, disagreements, guesses, openBlockers, deadLinks, ambiguousLinks, references, manual, checks }, null, 2)); return 0; }
  console.log(`Converted ${p.convert.length} files. Nothing is committed.` + section("Moved", moved.map((m) => `${m.from} → ${m.to}`)) +
    section("Updated", updated));
  if (attention(p)) console.log(attention(p));
  console.log(checks.length ? section("Note check", checks.flatMap((c) => c.problems.map((x) => `${c.file}: ${x}`))) : "\nNote check: no problems.");
  return 0;
}

function main(argv) {
  const option = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined);
  const [mode] = argv, counts = mode === "plan" && argv.includes("--counts");
  const vaultArg = option("--vault"), folderArg = option("--folder"), id = option("--plan"), answers = option("--answers");
  if (!["plan", "apply"].includes(mode) || !vaultArg || (!folderArg && !counts) || (mode === "apply" && !id)) {
    console.error("Usage: convert-existing.js plan --vault <dir> --folder <repo path, or . > [--answers <a>] [--json]\n" +
      "       convert-existing.js plan --vault <dir> --counts [--folder <repo path>]\n" +
      "       convert-existing.js apply --vault <dir> --folder <repo path, or . > --plan <id> [--answers <a>] [--json]");
    return 1;
  }
  const vault = path.resolve(vaultArg);
  const folder = folderArg && path.posix.normalize(folderArg.replace(/\\/g, "/")).replace(/(.)\/+$/, "$1");
  const json = argv.includes("--json");
  const outside = outsideCwd(vault);
  if (counts) {
    if (!outside) return printCounts(vault, folder);
    console.error(outside);
    return 1;
  }
  if (mode === "apply" && !outside) return applyPlan(vault, folder, id, answers, json);
  const { writes, failed, ...p } = outside ? emptyPlan(folder, outside) : conversionPlan(vault, folder, answers);
  if (json) console.log(JSON.stringify(p, null, 2));
  else if (failed) console.error(p.refusals.join("\n"));
  else printPlan(p);
  return failed ? 1 : 0;
}

if (require.main === module) process.exit(main(process.argv.slice(2)));
