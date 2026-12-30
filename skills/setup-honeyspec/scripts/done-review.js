// The done review: what the note hook tells the agent when its write moves a ticket to done, so the notes that describe
// the system stay true (ADR 0002). The profile's `done-review` rule switches it on and names the status that means done.
// It only reads files, and it is never an error.

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const { cleanText, readNote, frontmatter, isNote, statusWord, unquote } = require("./notes");
const { withoutCode, wikilinks, wikilinkTargets, linkKey, pointsTo } = require("./links");
const { ticketProgress } = require("./progress");
const { touchedModules } = require("./modules");
const { entryNote } = require("./vault");
const { vaultRepos, projectNote } = require("./vault-status");

const statusOf = (props) => statusWord(unquote(props?.get("status")));
const typeOf = (props) => (props?.get("note-type") || "").split(/\s/)[0];
const nameOf = (rel) => path.posix.basename(rel).replace(/\.md$/i, "");

// The status a note has in its repo's last commit, as statusWord gives it: "" when that version has none, and null when
// there is no such version (a new file, no commits, no git repo) or git cannot say.
function statusAtHead(file) {
  const r = spawnSync("git", ["show", `HEAD:./${path.basename(file)}`],
    { cwd: path.dirname(path.resolve(file)), encoding: "utf8", timeout: 3000, windowsHide: true });
  return r.status === 0 ? statusOf(frontmatter(cleanText(r.stdout))) : null;
}

// The vault-relative folder of the repo that holds the note at rel, "." in a single-repo vault. A folder that is neither
// a git repo nor in the entry note's Projects table counts by being the first one on the path, unless the project note is
// at the vault's root, which is then the repo.
function repoOf(vault, rel) {
  const repos = vaultRepos(vault, entryNote(vault));
  return repos.filter((r) => r === "." || rel.startsWith(`${r}/`)).sort((a, b) => b.length - a.length)[0] ||
    (projectNote(vault) ? "." : rel.split("/")[0]);
}

// The Hub notes the project note links to that describe the system. The entry note is an index, Note-Conventions holds
// writing rules, and an ADR records a decision, so none of them has to match the code.
function hubNotes(vault, projectText, notes) {
  const entry = entryNote(vault);
  const hub = notes.filter((n) => n.startsWith("_Hub/") && n !== `_Hub/${entry}` && n !== "_Hub/Note-Conventions.md" &&
    frontmatter(readNote(path.join(vault, n)))?.get("note-type") !== "adr");
  return [...new Set(wikilinkTargets(projectText).flatMap((t) => hub.filter((n) => pointsTo(t, n))))].map(nameOf);
}

// The notes that may describe what the ticket changed, as lines for the agent. Only notes that exist are named.
function candidates(file, { vault, props, notes }, repo, project, modules) {
  const lines = [];
  if (project) {
    lines.push(`[[${project.name}]], and the notes it links to that describe the code`);
    lines.push(...hubNotes(vault, readNote(path.join(vault, repo, "docs", `${project.name}.md`)), notes).map((n) => `[[${n}]]`));
    lines.push(...modules.map((n) => `[[${nameOf(n)}]]`));
  }
  const featureDir = path.dirname(path.dirname(path.resolve(file)));
  const spec = `${unquote(props.get("feature")) || path.basename(featureDir)} - spec`;
  if (fs.existsSync(path.join(featureDir, `${spec}.md`))) lines.push(`[[${spec}]]`);
  return lines;
}

// Whether a wikilink's target is a file Obsidian can see, as a function. Obsidian resolves a link to any file, such as a
// .base view or an image, also in its excluded folders, but not in dot folders. With noteOnly, only a markdown file counts.
function linkResolver(vault) {
  const files = [];
  (function walk(rel) {
    let entries = [];
    try { entries = fs.readdirSync(path.join(vault, rel), { withFileTypes: true }); } catch {}
    for (const e of entries) {
      if (e.name.startsWith(".") || e.name === "node_modules") continue;
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) walk(r); else files.push(r);
    }
  })("");
  // The files by name, so that a link is compared only with the files it can mean.
  const byName = new Map();
  for (const rel of files) {
    const name = path.posix.basename(linkKey(rel));
    byName.set(name, [...(byName.get(name) || []), rel]);
  }
  return (link, noteOnly) => (byName.get(path.posix.basename(linkKey(link))) || [])
    .some((rel) => (!noteOnly || /\.md$/i.test(rel)) && pointsTo(link, rel));
}

// The text without what Obsidian does not show as links: code, comments, math and an escaped \[[. The last two patterns
// are inline code that goes on in the next line, and inline math.
const withoutHidden = (text) => withoutCode(text)
  .replace(/<!--[\s\S]*?-->|%%[\s\S]*?%%|\$\$[\s\S]*?\$\$|\\\[\[/g, "")
  .replace(/`(?:(?!\n[ \t]*\n)[^`])+`|\$[^\s$](?:[^$\n]*[^\s$])?\$(?!\d)/g, "");

const KINDS = ["blocker", "checklist", "link"];
const MAX_PROBLEMS = 20, MAX_LINKS = 5;

const listLinks = (links) => links.slice(0, MAX_LINKS).map((l) => `[[${l}]]`).join(", ") + (links.length > MAX_LINKS ? ` and ${links.length - MAX_LINKS} more` : "");

// Whether a blocker that no note matches was meant for this repo, as a function: its path names the repo's folder, or its
// name starts with a feature of the repo and a number, as ticket names do. Otherwise nobody can tell.
function meantFor(repo, features) {
  const folder = `/${repo.toLowerCase()}/`;
  return (link) => {
    const target = `/${link.toLowerCase()}`, name = path.posix.basename(target);
    return target.includes(folder) || [...features].some((f) => name.startsWith(`${f}-`) && /^\d/.test(name.slice(f.length + 1)));
  };
}

// The problems in the repo's notes that no check of a single note sees, and the blockers in other repos that point to a
// missing ticket of this one: [{ kind, file, text }].
function sweep(vault, repo, profile, notes) {
  const resolves = linkResolver(vault);
  const inRepo = (rel) => repo === "." || rel.startsWith(`${repo}/`);
  const problems = [], features = new Set();
  const missingBlockers = (props) => [...new Set(wikilinks(props.get("blocked-by") || ""))].filter((l) => !resolves(l, true));
  for (const rel of notes.filter(inRepo)) {
    const file = path.join(vault, rel);
    if (!isNote(file, profile)) continue;
    const text = readNote(file), props = frontmatter(text) || new Map();
    const add = (kind, t) => problems.push({ kind, file: path.resolve(file), text: t });

    if (unquote(props.get("feature"))) features.add(unquote(props.get("feature")).toLowerCase());

    const missing = missingBlockers(props);
    if (missing.length) add("blocker", `\`${rel}\` is blocked by ${listLinks(missing)}, but the vault has no such note.`);

    const rule = profile.rules["ticket-progress"];
    const progress = rule && typeOf(props) === "ticket" && props.get("status") ? ticketProgress(file, props, rule) : null;
    if (progress?.problems.length && !progress.noSection) add("checklist", `[[${progress.spec}]]: ${progress.problems.join(" ")}`);

    const others = [...props].filter(([k]) => k !== "blocked-by").map(([, v]) => v).join("\n");
    const body = text.replace(/^---\n[\s\S]*?\n---(?:\n|$)/, "");
    const broken = [...new Set(wikilinks(`${others}\n\n${withoutHidden(body)}`))].filter((l) => !resolves(l));
    if (broken.length) add("link", `\`${rel}\` links to ${listLinks(broken)}, which no file in the vault matches.`);
  }

  const ours = meantFor(repo, features);
  for (const rel of notes.filter((n) => !inRepo(n))) {
    const file = path.join(vault, rel);
    if (!isNote(file, profile)) continue;
    const missing = missingBlockers(frontmatter(readNote(file)) || new Map()).filter(ours);
    if (missing.length) problems.push({ kind: "blocker", file: path.resolve(file), text: `\`${rel}\`, in another repo, is blocked by ${listLinks(missing)} ` +
      "of this repo, but the vault has no such note. Fix it there if this session can edit that repo, otherwise tell the user." });
  }
  return problems;
}

// One tool call can move several tickets of a repo to done (a Codex patch), so each repo is swept once per run.
const swept = new Map();
function sweepOnce(vault, repo, profile, notes) {
  const key = path.join(vault, repo);
  if (!swept.has(key)) swept.set(key, sweep(vault, repo, profile, notes));
  return swept.get(key);
}

// The sweeps of the files one tool call wrote, as one text without repeats, or "". The note check already reports the
// checklist problems of those files.
function sweepText(reviews) {
  const written = new Set(reviews.map((r) => r.file));
  const all = reviews.flatMap((r) => (r.done && r.done.sweep) || []).filter((p) => p.kind !== "checklist" || !written.has(p.file));
  const lines = [...new Set(all.sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind)).map((p) => p.text))];
  if (!lines.length) return "";
  const shown = lines.slice(0, MAX_PROBLEMS).map((l) => `- ${l}`);
  if (lines.length > MAX_PROBLEMS) shown.push(`- and ${lines.length - MAX_PROBLEMS} more`);
  return "Done review: these problems are in the repo's notes, and some may be older than this ticket. Fix what is clearly wrong, " +
    `leave links to notes planned for later, and tell the user about any you are unsure of.\n${shown.join("\n")}`;
}

// The done review for the note just written: { text, sweep, modules }, where text names the notes to check, sweep is what
// sweep() found and modules is what proposalText() in modules.js needs, or null when the write did not move a ticket to done or there is nothing to say. checked is what check()
// in check-obsidian-note.js returned for the note.
function doneReview(file, checked) {
  const { vault, rel, props, profile, notes } = checked;
  const rule = profile?.rules?.["done-review"];
  if (!rule || typeOf(props) !== "ticket") return null;
  const done = statusWord(rule.status);
  if (statusOf(props) !== done || statusAtHead(file) === done) return null;

  const repo = repoOf(vault, rel);
  const project = projectNote(path.join(vault, repo));
  // Without a project note a module note has no parent, and there is nowhere to record a no.
  const { notes: covering, uncovered, merge } = project
    ? touchedModules(vault, repo, profile, notes.filter((n) => repo === "." || n.startsWith(`${repo}/`)), path.join(vault, repo, "docs", `${project.name}.md`))
    : { notes: [], uncovered: [] };
  const names = candidates(file, checked, repo, project, covering);
  const problems = sweepOnce(vault, repo, profile, notes);
  if (!names.length && !problems.length) return null;
  const text = names.length && `Done review: [[${nameOf(rel)}]] is now ${done}. Check whether these notes still describe the system as it is:\n` +
    `${names.map((n) => `- ${n}`).join("\n")}\n` +
    "Update only what no longer matches the code, and only in notes that already exist: do not write new ones for this, except a module note the user agrees to. Nothing to change is a normal outcome.";
  return { text: text || "", sweep: problems, modules: uncovered.length ? { name: project.name, project: unquote(project.project) || project.name, repo, uncovered, merge } : null };
}

module.exports = { doneReview, sweepText, statusAtHead };
