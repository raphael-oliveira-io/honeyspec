// The done review: what the note hook tells the agent when its write moves a ticket to done, so the notes that describe
// the system stay true (ADR 0002). The profile's `done-review` rule switches it on and names the status that means done.
// It only reads files, and it is never an error.

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const { cleanText, readNote, frontmatter, statusWord, unquote } = require("./notes");
const { wikilinkTargets, pointsTo } = require("./links");
const { entryNote } = require("./vault");
const { vaultRepos, projectNote } = require("./vault-status");

const statusOf = (props) => statusWord(unquote(props?.get("status")));
const nameOf = (rel) => path.posix.basename(rel).replace(/\.md$/i, "");

// The status a note has in its repo's last commit, as statusWord gives it: "" when that version has none, and null when
// there is no such version (a new file, no commits, no git repo) or git cannot say.
function statusAtHead(file) {
  const r = spawnSync("git", ["show", `HEAD:./${path.basename(file)}`],
    { cwd: path.dirname(path.resolve(file)), encoding: "utf8", timeout: 3000, windowsHide: true });
  return r.status === 0 ? statusOf(frontmatter(cleanText(r.stdout))) : null;
}

// The vault-relative folder of the repo that holds the note at rel, "." in a single-repo vault. A folder that is neither
// a git repo nor in the entry note's Projects table counts by being the first one on the path.
function repoOf(vault, rel) {
  const repos = vaultRepos(vault, entryNote(vault));
  return repos.filter((r) => r === "." || rel.startsWith(`${r}/`)).sort((a, b) => b.length - a.length)[0] || rel.split("/")[0];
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
function candidates(file, { vault, props, notes }, repo) {
  const lines = [];
  const project = projectNote(path.join(vault, repo));
  if (project) {
    lines.push(`[[${project.name}]], and the notes it links to that describe the code`);
    lines.push(...hubNotes(vault, readNote(path.join(vault, repo, "docs", `${project.name}.md`)), notes).map((n) => `[[${n}]]`));
  }
  const featureDir = path.dirname(path.dirname(path.resolve(file)));
  const spec = `${unquote(props.get("feature")) || path.basename(featureDir)} - spec`;
  if (fs.existsSync(path.join(featureDir, `${spec}.md`))) lines.push(`[[${spec}]]`);
  return lines;
}

// The done review for the note just written, or "" when the write did not move a ticket to done or there is nothing to
// name. checked is what check() in check-obsidian-note.js returned for the note.
function doneReview(file, checked) {
  const { vault, rel, props, profile } = checked;
  const rule = profile?.rules?.["done-review"];
  if (!rule || (props?.get("note-type") || "").split(/\s/)[0] !== "ticket") return "";
  const done = statusWord(rule.status);
  if (statusOf(props) !== done || statusAtHead(file) === done) return "";

  const notes = candidates(file, checked, repoOf(vault, rel));
  if (!notes.length) return "";
  return `Done review: [[${nameOf(rel)}]] is now ${done}. Check whether these notes still describe the system as it is:\n` +
    `${notes.map((n) => `- ${n}`).join("\n")}\n` +
    "Update only what no longer matches the code, and only in notes that already exist: do not write new ones for this. Nothing to change is a normal outcome.";
}

module.exports = { doneReview, statusAtHead };
