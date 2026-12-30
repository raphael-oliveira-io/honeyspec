// The module notes of a repo against the code a ticket touched, for the done review: which module notes describe that
// code, and which folders no module note covers (ADR 0005). It only reads. The agent proposes, and the user decides.

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const { IGNORED_DIRS, readNote, frontmatter, isNote, listOf } = require("./notes");

const TEMPLATE = path.join(__dirname, "..", "templates", "module.md");
const MAX_FOLDERS = 20;

// The paths a git command prints with -z, or null when it fails (no git repo, no commits).
function gitPaths(dir, ...argv) {
  const r = spawnSync("git", argv, { cwd: dir, encoding: "utf8", timeout: 3000, maxBuffer: 32 * 1024 * 1024, windowsHide: true });
  return r.status === 0 ? r.stdout.split("\0").map((p) => p.trim()).filter(Boolean) : null;
}

// Whether a file, relative to the repo, is code a module could hold. Obsidian's excluded files say nothing about it:
// hiding a repo's non-note files puts its code there.
function isCode(repoDir, profile, file) {
  const dirs = file.toLowerCase().split("/").slice(0, -1);
  return dirs.length > 0 && !dirs.some((d) => d.startsWith(".") || d === "docs" || d === "_hub" || IGNORED_DIRS.has(d)) &&
    !isNote(path.join(repoDir, file), profile);
}

// The folders with the code the work touched, relative to the repo: the uncommitted changes, or the last commit's when no
// code is pending. A merge gives the files that differ from either parent, because the ticket can be on either side.
function touchedFolders(repoDir, profile) {
  const changed = gitPaths(repoDir, "diff", "--name-only", "--no-renames", "--relative", "-z", "HEAD");
  if (!changed) return [];
  const isOurs = (f) => isCode(repoDir, profile, f);
  let files = [...changed, ...(gitPaths(repoDir, "ls-files", "--others", "--exclude-standard", "-z") || [])].filter(isOurs);
  if (!files.length) files = (gitPaths(repoDir, "show", "-m", "--name-only", "--no-renames", "--relative", "--format=", "-z", "HEAD") || []).filter(isOurs);
  return [...new Set(files.map((f) => path.posix.dirname(f)))].sort();
}

// A folder as written in a note, made comparable: "./src\\Api/" is "src/api", and the repo itself is "".
const clean = (folder) => folder.replace(/\\/g, "/").replace(/^(\.\/)+/, "").replace(/\/+$/, "").replace(/^\.$/, "").toLowerCase();
const isUnder = (folder, parent) => parent === "" || folder === parent || folder.startsWith(`${parent}/`);

// Whether an entry of `code` covers the folder: the same one or a parent.
const covers = (entry, folder) => isUnder(clean(folder), clean(entry.replace(/\/?\*\*$/, "") || "."));

// Whether an entry of `no-module-note` declines the folder: only the same one, or with /** also what is under it.
const declines = (entry, folder) => (entry.endsWith("**") ? covers(entry, folder) : clean(entry) === clean(folder));

// { notes: the module notes that cover code the work touched, uncovered: the touched folders with no module note that the
// user has not declined }. rels are the repo's notes and projectFile its project note.
function touchedModules(vault, repo, profile, rels, projectFile) {
  const repoDir = path.join(vault, repo);
  const touched = touchedFolders(repoDir, profile);
  if (!touched.length) return { notes: [], uncovered: [] };
  const modules = rels.map((rel) => ({ rel, props: frontmatter(readNote(path.join(vault, rel))) }))
    .filter((n) => (n.props?.get("note-type") || "").split(/\s/)[0] === "module")
    .map((n) => ({ rel: n.rel, code: listOf(n.props.get("code")) }));
  const declined = listOf(frontmatter(readNote(projectFile))?.get("no-module-note"));
  return {
    notes: modules.filter((m) => m.code.some((c) => touched.some((f) => covers(c, f)))).map((m) => m.rel),
    uncovered: touched.filter((f) => fs.existsSync(path.join(repoDir, f)) &&
      !modules.some((m) => m.code.some((c) => covers(c, f))) && !declined.some((d) => declines(d, f))),
  };
}

// What the agent is told about the folders no module note covers, or "" when each was already proposed. isNew says
// whether a folder was not proposed yet in this session, and counts it as proposed.
function proposalText({ name, project, uncovered }, isNew) {
  const shown = [];
  let i = 0;
  for (; i < uncovered.length && shown.length < MAX_FOLDERS; i++) if (isNew(uncovered[i])) shown.push(`- \`${uncovered[i]}\``);
  if (!shown.length) return "";
  if (i < uncovered.length) shown.push(`- and ${uncovered.length - i} more`);
  return `Module notes: no module note covers these folders, which the last changes in this repo touched:\n${shown.join("\n")}\n` +
    "Leave out the ones your ticket did not touch. If a folder belongs to a module that already has a note, add it to that note's `code`. " +
    "For the rest, when your work is finished, propose to the user which modules deserve a note, grouping the folders that belong together. " +
    "If you cannot ask the user, put the proposal in your report.\n" +
    `- Yes: write \`docs/modules/${project} - <module>.md\` from the template ${TEMPLATE}, filled in from the code, and link it under \`## Modules\` in [[${name}]].\n` +
    `- No: add the folder to \`no-module-note\` in the frontmatter of [[${name}]], such as \`[src/api]\`, or \`[tests/**]\` for everything under it.\n` +
    "- No answer: change nothing. Never write a module note without a yes.";
}

module.exports = { touchedModules, proposalText };
