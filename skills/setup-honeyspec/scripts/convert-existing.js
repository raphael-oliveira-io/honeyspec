#!/usr/bin/env node
// Converts a project's existing files (specs, tickets, maps, ADRs and glossary that are not in the vault format,
// most often because they were written before the setup) into the vault format.
//
// Usage:
//   node convert-existing.js plan  --vault <dir> --folder <repo path relative to the vault, or . > [--json]
//   node convert-existing.js apply --vault <dir> --folder <repo path> --plan <id> [--json]
//
// "plan" prints what would be converted, with each file's current path, new path, `created` date, status and blockers,
// what needs attention, and the plan's id. It writes nothing. Paths are relative to the project's folder. A plan with
// `refusals` can be read but not applied. When the project cannot be planned at all, it says why and exits 1.
//
// "apply" computes the plan again and carries it out, only when its id is still the one given: the files are moved and
// rewritten, each spec gets its row in the project note, and the note check runs on every result. So far it converts
// specs and tickets (READY); the other kinds are only listed. Nothing is committed.
//
// What the script knows about the SDD is the profile's `existing`:
//   lines   how the status and blocker lines are written: label, the default and known statuses, the wordings for
//           "no blocker"
//   files   per kind of file { type, from, to, parent, list, checklist }. `from` and `to` are paths in the project, `parent` is
//           the note it goes back to, `list` the line it gets in the project note and `checklist` the kind of file its
//           `## Tickets` section lists. They hold placeholders:
//           {project}, {repo} and {glossary} have one value per project; {feature}, {number} and {slug} are read from
//           the file's current path; {name} and {status} are the new note's.
// Every other file in the folders the `from` paths name is reported as not converted.

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const { loadProfile, vaultSdd } = require("./profile");
const { outsideCwd, walk, detectGlossary, insertUnder } = require("./vault");
const { vaultStatus, describe } = require("./vault-status");
const { check, makeIgnored, vaultNotes, frontmatter, readNote, requiredFields, hasBackLine } = require("./check-obsidian-note");
const { convertText, yaml } = require("./convert-text");
const { checklistStatuses, disagrees, alignChecklist, checkChecklist } = require("./convert-checklist");

const READY = new Set(["spec", "ticket"]);
const PLACEHOLDERS = { feature: "[^/]+", number: "\\d+", slug: "[^/]+" };

const noteName = (rel) => path.posix.basename(rel).replace(/\.md$/i, "");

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
  const s = status.find((p) => p.folder === folder);
  if (!s) return `No project in ${folder}/. The vault's projects are in: ${status.map((p) => p.folder).join(", ")}.`;
  if (s.states.includes("no-sdd")) return `${describe(s)} Then run /honeyspec:setup-honeyspec.`;
  if (!s.project) return `${s.repo} is not set up in this vault. Run /honeyspec:setup-honeyspec first.`;
  if (!s.states.includes("up-to-date")) return `${describe(s)} Run /honeyspec:update-vault first.`;
  if (!profile.existing) return `The profile '${profile.id}' does not say where existing files sit, so there is nothing to convert.`;
  return "";
}

const emptyPlan = (folder, refusal) =>
  ({ folder, convert: [], notConverted: [], skipped: [], disagreements: [], openBlockers: [], deadLinks: [], manual: [], refusals: [refusal], failed: true });

// The whole conversion of one project, computed in memory: what plan prints, plus `writes` for apply.
function conversionPlan(vault, folder) {
  const status = vaultStatus(vault);
  const profile = loadProfile(vaultSdd(vault) || "");
  const failed = unplannable(vault, folder, status, profile);
  if (failed) return emptyPlan(folder, failed);

  const { project, repo } = status.find((p) => p.folder === folder);
  const repoDir = path.join(vault, folder);
  const values = { project, repo, glossary: detectGlossary(repoDir, profile.validation.glossary) };
  const layout = profile.existing.files.map((kind) => {
    const from = fillPattern(kind.from, values), to = fillPattern(kind.to, values);
    return { ...kind, from, to, fromRe: patternRegExp(from), toRe: patternRegExp(to) };
  });
  const { convert, notConverted } = findExisting(repoDir, layout, profile);
  const ready = convert.filter((f) => f.ready);

  // A file that cannot be converted stays, so links to it stay too, and that changes the files that hold them.
  const skipped = [];
  for (const f of ready) if (/[#^|[\]\\]/.test(noteName(f.to))) skipped.push({ from: f.from, reason: "Obsidian cannot link to a name with any of # ^ | [ ] \\" });
  let results;
  while (true) {
    const going = ready.filter((f) => !skipped.some((s) => s.from === f.from));
    results = convertAll(repoDir, going, layout, profile, values);
    const bad = results.filter((r) => r.problem);
    if (!bad.length) break;
    skipped.push(...bad.map((r) => ({ from: r.file.from, reason: r.problem })));
  }

  const writes = results.map((r) => ({ from: r.file.from, to: r.file.to, text: r.text }));
  const { note, manual } = projectNote(repoDir, repo, results);
  if (note) writes.push(note);
  for (const { file, ...r } of results) Object.assign(file, { status: r.status, statusFrom: r.statusFrom, blockers: r.blockers });
  const plan = {
    project, folder,
    convert: convert.filter((f) => !skipped.some((s) => s.from === f.from)).map(({ kind, match, ...f }) => f),
    notConverted, skipped,
    disagreements: results.flatMap((r) => (r.disagreement ? [{ file: r.file.from, status: r.status, checklist: r.disagreement }] : [])),
    openBlockers: results.flatMap((r) => r.openBlockers.map((line) => ({ file: r.file.from, line }))),
    deadLinks: results.flatMap((r) => r.deadLinks.map((link) => ({ file: r.file.from, link }))),
    manual,
  };
  plan.id = crypto.createHash("sha1").update(JSON.stringify([plan.convert, skipped, writes])).digest("hex").slice(0, 12);
  plan.refusals = writes.length ? [...gitRefusals(repoDir, writes), ...nameRefusals(vault, folder, writes, profile)] : [];
  return { ...plan, writes };
}

// The project's existing files: { convert: [{ type, from, to, created, ready, kind, match }], notConverted: [path] }.
function findExisting(repoDir, layout, profile) {
  const inFormat = (rel, type) => {
    const text = readNote(path.join(repoDir, rel));
    const props = frontmatter(text);
    return Boolean(props) && requiredFields(profile, type).every((k) => props.has(k)) && hasBackLine(text);
  };
  const files = candidates(repoDir, layout.map((k) => k.from));
  const commits = firstCommits(repoDir, files);
  const convert = [], notConverted = [];
  for (const from of files) {
    // A file that already has its new name may still lack frontmatter or the back line.
    const kind = layout.find((k) => k.fromRe.test(from)) || layout.find((k) => k.toRe.test(from));
    if (!kind) { notConverted.push(from); continue; }
    const match = from.match(kind.fromRe)?.groups;
    const to = match ? fillPattern(kind.to, match) : from;
    if (to === from && inFormat(from, kind.type)) continue;
    const file = path.join(repoDir, from);
    const created = frontmatter(readNote(file))?.get("created") || createdDate(file, commits.get(from));
    convert.push({ type: kind.type, from, to, created, ready: READY.has(kind.type), kind, match });
  }
  const order = layout.map((k) => k.type);
  convert.sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type));
  return { convert, notConverted };
}

// Each file's result from convertText, with the file it belongs to and, for a ticket, what its spec's checklist says when
// that is something else. Specs come first, because a ticket with no status takes the checklist's, and they get their
// checklist last, when every ticket's status is known.
function convertAll(repoDir, files, layout, profile, values) {
  const text = (rel) => fs.readFileSync(path.join(repoDir, rel), "utf8");
  const byOldPath = new Map(files.map((f) => [f.from, f]));
  // Every numbered note a feature will have, converted now or there already, for blockers written as numbers.
  const numbered = layout.filter((k) => requiredFields(profile, k.type).includes("blocked-by"));
  const there = candidates(repoDir, numbered.map((k) => k.to))
    .flatMap((rel) => numbered.map((k) => ({ kind: k, to: rel, match: rel.match(k.toRe)?.groups })).filter((t) => t.match));
  const tickets = [...files.filter((f) => numbered.includes(f.kind)), ...there];
  const names = new Set([...files.map((f) => noteName(f.to)), ...candidates(repoDir, layout.map((k) => k.to)).map(noteName)]);
  const { status, "blocked-by": blockedBy } = profile.existing.lines;

  const convertOne = (file, checklist) => {
    const raw = fs.readFileSync(path.join(repoDir, file.from));
    if (!Buffer.from(raw.toString("utf8")).equals(raw)) return { file, problem: "it is not UTF-8 text" };
    const parent = fillPattern(file.kind.parent, { ...values, ...file.match });
    const result = convertText({
      text: raw.toString("utf8"),
      fields: requiredFields(profile, file.type),
      values: {
        "note-type": file.type, project: yaml(values.project), tags: `[${file.type}, ${yaml(values.project)}]`,
        created: file.created, feature: yaml(file.match.feature),
      },
      // A ticket whose feature has no spec goes back to the project note.
      parent: names.has(parent) ? parent : values.repo,
      status: { ...status, checklist },
      blockers: { label: blockedBy.label, read: (value) => readBlockers(value, file.match.feature, tickets, blockedBy.none) },
      link(dest) {
        const target = path.posix.join(path.posix.dirname(file.from), dest.split("#")[0]);
        const other = byOldPath.get(target);
        if (other) return { name: noteName(other.to), text: text(other.from) };
        return fs.existsSync(path.join(repoDir, target)) ? "stays" : null;
      },
    });
    return { file, ...result };
  };

  const results = new Map();
  const said = new Map();
  const listed = (spec) => tickets.filter((t) => t.kind.type === spec.kind.checklist && t.match.feature === spec.match.feature)
    .map((t) => ({ name: noteName(t.to), stem: t.from && noteName(t.from), number: t.match.number, file: t }))
    .sort((a, b) => a.number - b.number || (a.name < b.name ? -1 : 1));
  const specs = files.filter((f) => f.kind.checklist);
  for (const spec of specs) {
    const r = convertOne(spec);
    results.set(spec, r);
    if (!r.problem) for (const [name, entry] of checklistStatuses(r.text, listed(spec), status.known)) said.set(name, entry);
  }
  for (const file of files.filter((f) => !f.kind.checklist)) {
    const entry = said.get(noteName(file.to));
    const r = convertOne(file, entry?.status);
    if (entry && !r.problem && r.statusFrom === "file" && disagrees(entry, r.status)) r.disagreement = entry.text;
    results.set(file, r);
  }
  for (const spec of specs) {
    const r = results.get(spec);
    if (r.problem) continue;
    const listing = listed(spec).filter((t) => !results.get(t.file)?.problem)
      .map((t) => ({ ...t, ...(results.get(t.file) || noteState(path.join(repoDir, t.file.to))) }));
    const aligned = alignChecklist(r.text, listing, status.known);
    r.problem = checkChecklist(r.text, aligned, listing, status.known);
    r.text = aligned;
  }
  return files.map((f) => results.get(f));
}

// The status and blockers of a note already in the format.
function noteState(file) {
  const props = frontmatter(readNote(file)) || new Map();
  return {
    status: (props.get("status") || "").replace(/^(["'])(.*)\1$/, "$2"),
    blockers: [...(props.get("blocked-by") || "").matchAll(/\[\[([^\]|#]+)/g)].map((m) => m[1].trim()),
  };
}

// The notes a blocker line names by plain numbers in its own feature. Anything else in the line makes it not certain.
function readBlockers(value, feature, tickets, none) {
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();
  if (none.some((n) => same(n, value.replace(/\.$/, "")))) return { links: [], certain: true };
  let certain = true;
  const links = [];
  // Commas inside parentheses belong to an explanation.
  for (const part of value.replace(/\.$/, "").split(/[,;](?![^(]*\))/)) {
    const number = part.trim().match(/^#?(\d+)$/)?.[1];
    const found = number ? tickets.filter((t) => t.match.feature === feature && Number(t.match.number) === Number(number)) : [];
    if (found.length === 1) links.push(noteName(found[0].to));
    else certain = false;
  }
  return { links: [...new Set(links)], certain };
}

// The project note with a line for each converted file whose kind is listed there and that it does not link yet.
function projectNote(repoDir, repo, results) {
  const rel = `docs/${repo}.md`;
  const before = fs.readFileSync(path.join(repoDir, rel), "utf8");
  const manual = [];
  let text = before;
  for (const { file, status } of results) {
    const list = file.kind.list;
    const name = noteName(file.to);
    if (!list || text.includes(`[[${name}]]`) || text.includes(`[[${name}|`)) continue;
    const item = fillPattern(list.item, { ...file.match, name, status: status.replace(/\|/g, "\\|") });
    const next = insertUnder(text, list.heading, item, (l) => l.startsWith(item[0]), list.header);
    if (next === null) manual.push(`Link [[${name}]] from ${rel} (it has no "## ${list.heading}" section).`);
    else text = next;
  }
  return { note: text === before ? null : { from: rel, to: rel, text }, manual };
}

// Git holds the originals, so every file that changes must be committed as it is now.
function gitRefusals(repoDir, writes) {
  const list = (out) => new Set((out || "").split("\0"));
  const tracked = list(git(repoDir, "ls-files", "-z"));
  const changed = git(repoDir, "diff", "--name-only", "--relative", "-z", "HEAD");
  const dirty = list(changed);
  const files = writes.map((w) => w.from);
  const notInGit = files.filter((f) => changed === null || !tracked.has(f));
  const uncommitted = files.filter((f) => !notInGit.includes(f) && dirty.has(f));
  return [
    ...(notInGit.length ? [`Not in git, so there would be no copy of the original. Commit first:\n  ${notInGit.join("\n  ")}`] : []),
    ...(uncommitted.length ? [`Uncommitted changes. Commit or undo them first:\n  ${uncommitted.join("\n  ")}`] : []),
  ];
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

// Carries out the plan's writes: every new file first, then the project note, and the old files last.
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
function undoCommands(created, changed) {
  const commands = (start, files) => files.flatMap((_, i) =>
    (i % 20 ? [] : [`${start} -- ${files.slice(i, i + 20).map((f) => `"${f}"`).join(" ")}`]));
  return [...commands("git checkout HEAD", changed), ...commands("git clean -f", created)];
}

const section = (title, lines) => (lines.length ? `\n${title} (${lines.length}):\n  ${lines.join("\n  ")}` : "");
const attention = (p) => [
  section("Skipped, because the text could not be kept as it is", p.skipped.map((s) => `${s.from}: ${s.reason}`)),
  section("Tickets whose spec's checklist says something else. The ticket's status is used", p.disagreements.map((d) => `${d.file}: ${d.status}, checklist: ${d.checklist}`)),
  section("Blockers not understood. The line stays in the text and `blocked-by` gets only the plain numbers", p.openBlockers.map((o) => `${o.file}: ${o.line}`)),
  section("Links to files that are not converted. They will point nowhere after the move", p.deadLinks.map((d) => `${d.file}: ${d.link}`)),
  section("To do by hand", p.manual),
].filter(Boolean).join("\n");

function printPlan(p) {
  const where = `${p.project} (${p.folder === "." ? "this repo" : p.folder + "/"})`;
  const ready = p.convert.filter((f) => f.ready);
  console.log(ready.length ? `${where}: ${ready.length} to convert` : `${where}: nothing to convert`);
  for (const type of new Set(ready.map((f) => f.type))) {
    const files = ready.filter((f) => f.type === type);
    console.log(section(type, files.map((f) => `${f.from} → ${f.to === f.from ? "same name" : f.to} (created ${f.created}, ` +
      `status ${f.status}${{ file: "", checklist: ", from the checklist", default: ", none was written" }[f.statusFrom]}${f.blockers.length ? `, blocked by ${f.blockers.join(", ")}` : ""})`)));
  }
  const later = p.convert.filter((f) => !f.ready);
  if (later.length) console.log(section("Existing files this version does not convert yet", later.map((f) => f.from)));
  if (p.notConverted.length) console.log(section("Not converted, left where they are", p.notConverted));
  if (attention(p)) console.log(attention(p));
  if (p.refusals.length) console.log(`\nCannot be applied yet:\n${p.refusals.join("\n")}`);
  else if (ready.length) console.log(`\nPlan id: ${p.id}`);
}

function applyPlan(vault, folder, id, json) {
  const p = conversionPlan(vault, folder);
  const refuse = (text) => { console.error(`${text}\nNothing was changed.`); return 1; };
  if (p.refusals.length) return refuse(p.refusals.join("\n"));
  if (p.id !== id) return refuse(`The project changed since plan ${id}, so the plan is no longer the same. Run plan again and confirm the new one.`);
  if (!p.writes.length) { console.log("Nothing to convert."); return 0; }

  const repoDir = path.join(vault, folder);
  const { created, changed, error } = write(repoDir, p.writes);
  if (error) {
    console.error(`Writing failed halfway: ${error.message}${section("Created", created)}${section("Changed or removed", changed)}\n\n` +
      `To undo it, run in ${repoDir}:\n${undoCommands(created, changed).map((c) => `  ${c}`).join("\n")}`);
    return 1;
  }
  const checks = p.writes.map((w) => ({ file: w.to, problems: (check(path.join(repoDir, w.to))?.problems || []).map((x) => x.text) }))
    .filter((c) => c.problems.length);
  const { skipped, disagreements, openBlockers, deadLinks, manual } = p;
  const moved = p.writes.filter((w) => w.from !== w.to).map(({ from, to }) => ({ from, to }));
  const updated = p.writes.filter((w) => w.from === w.to).map((w) => w.to);
  if (json) { console.log(JSON.stringify({ moved, updated, skipped, disagreements, openBlockers, deadLinks, manual, checks }, null, 2)); return 0; }
  console.log(`Converted ${moved.length} files. Nothing is committed.` + section("Moved", moved.map((m) => `${m.from} → ${m.to}`)) +
    section("Updated", updated));
  if (attention(p)) console.log(attention(p));
  console.log(checks.length ? section("Note check", checks.flatMap((c) => c.problems.map((x) => `${c.file}: ${x}`))) : "\nNote check: no problems.");
  return 0;
}

function main(argv) {
  const option = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined);
  const [mode] = argv;
  const vaultArg = option("--vault"), folderArg = option("--folder"), id = option("--plan");
  if (!["plan", "apply"].includes(mode) || !vaultArg || !folderArg || (mode === "apply" && !id)) {
    console.error("Usage: convert-existing.js plan --vault <dir> --folder <repo path, or . > [--json]\n" +
      "       convert-existing.js apply --vault <dir> --folder <repo path, or . > --plan <id> [--json]");
    return 1;
  }
  const vault = path.resolve(vaultArg);
  const folder = path.posix.normalize(folderArg.replace(/\\/g, "/")).replace(/(.)\/+$/, "$1");
  const json = argv.includes("--json");
  const outside = outsideCwd(vault);
  if (mode === "apply" && !outside) return applyPlan(vault, folder, id, json);
  const { writes, failed, ...p } = outside ? emptyPlan(folder, outside) : conversionPlan(vault, folder);
  if (json) console.log(JSON.stringify(p, null, 2));
  else if (failed) console.error(p.refusals.join("\n"));
  else printPlan(p);
  return failed ? 1 : 0;
}

if (require.main === module) process.exit(main(process.argv.slice(2)));
