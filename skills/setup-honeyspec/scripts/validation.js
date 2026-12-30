#!/usr/bin/env node
// Validation at commit: the git pre-commit hook that runs the note check on staged notes, for any agent and for edits
// by hand. A vault opts in with `validation: [pre-commit]` in the frontmatter of _Hub/Note-Conventions.md. An empty
// list means the user said no, and no field means nobody asked yet. Both are off.
//
// Usage:
//   node validation.js choice  --vault <dir> [--set pre-commit|none]   prints the choice ("not asked" without a field)
//   node validation.js install --vault <dir>                           installs the hook in every repo of the vault
//   node validation.js pre-commit                                      what the hook runs, from the repo's root
//
// install copies what the check needs to <git common dir>/honeyspec/, so a plugin update that moves or removes the
// plugin's folder cannot break a commit. The hook itself only holds LINE, in a marked block right after the shebang: at
// the end it would never run in a hook that ends with exec or exit. Where nobody can be sure how the hook runs (husky,
// core.hooksPath, a hook that is not a shell script…), install changes no hook and prints LINE for the user to add.
//
// LINE and the path it calls are permanent: people commit LINE in shared hooks, where no update reaches it.
// It does nothing for a teammate without the copy. Anything that may change belongs in the file it calls.
//
// pre-commit exits BLOCKED to stop the commit. Node exits 1 when it crashes, and a broken tool must not stop a commit.

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const { BEGIN, END, findVault, outsideCwd, realPath } = require("./vault");
const { cleanText, readNote, frontmatter } = require("./notes");

const SKILL = path.join(__dirname, "..");
const BLOCKED = 10;
const LINE = 'honeyspec_hook="$(git rev-parse --git-common-dir)/honeyspec/pre-commit"; [ ! -f "$honeyspec_hook" ] || sh "$honeyspec_hook" || exit 1';
const HOOK_BEGIN = "# honeyspec:begin";
const HOOK_END = "# honeyspec:end";
const BLOCK = `${HOOK_BEGIN}\n${LINE}\n${HOOK_END}\n`;

// What a repo whose own hook is in another language needs: LINE is shell, and would break that hook.
const NOT_SHELL = "its pre-commit hook is not a shell script";
const WRAPPER = `#!/bin/sh\n${LINE}\nexec "$(dirname "$0")/pre-commit-own" "$@"\n`;

const PRE_COMMIT = `#!/bin/sh
# Checks the staged notes of a honeyspec vault. Written by the plugin, which replaces it when it updates.
if ! command -v node >/dev/null 2>&1; then
  echo "honeyspec: Node.js was not found, so the staged notes were not checked. The commit goes on." >&2
  exit 0
fi
node "\${0%/*}/scripts/validation.js" pre-commit
code=$?
if [ "$code" -eq ${BLOCKED} ]; then exit 1; fi
if [ "$code" -ne 0 ]; then echo "honeyspec: the check failed, so the staged notes were not checked. The commit goes on." >&2; fi
exit 0
`;

const conventionsFile = (vault) => path.join(vault, "_Hub", "Note-Conventions.md");

// The vault's choice: "pre-commit", "none", or "not asked".
function choice(vault) {
  let value;
  try { value = frontmatter(readNote(conventionsFile(vault)))?.get("validation"); } catch {}
  if (value === undefined) return "not asked";
  value = value.replace(/(^|\s)#.*$/, "");
  return /(^|[\s,["'])pre-commit($|[\s,\]"'])/.test(value) ? "pre-commit" : "none";
}

// Records the choice in Note-Conventions, keeping the rest of the note and its line endings.
function setChoice(vault, value) {
  const file = conventionsFile(vault);
  const raw = fs.readFileSync(file, "utf8");
  const fm = raw.match(/^\uFEFF?---\r?\n[\s\S]*?\r?\n(?=---(?:\r?\n|$))/);
  if (!fm) return false;
  const eol = raw.includes("\r\n") ? "\r\n" : "\n";
  // The field with its items, when they are one per line.
  const rest = fm[0].replace(/^validation:.*(?:\r?\n[ \t]*-[ \t].*)*\r?\n/m, "");
  const next = `${rest}validation: [${value === "pre-commit" ? value : ""}]${eol}${raw.slice(fm[0].length)}`;
  if (next !== raw) fs.writeFileSync(file, next);
  return true;
}

// What a git command prints, or null when it fails.
function git(cwd, args, env = process.env) {
  const r = spawnSync("git", args, { cwd, env, encoding: "utf8", maxBuffer: 1 << 28, windowsHide: true });
  return r.status === 0 ? r.stdout : null;
}

// Without what git sets for its hooks, which would point these commands at the repo being committed.
function cleanEnv() {
  const env = { ...process.env };
  for (const k of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_COMMON_DIR", "GIT_PREFIX"]) delete env[k];
  return env;
}

// Where the hook goes in this repo: { copy, hook, byHand }. byHand says why the hook is not ours to write, or "".
// null when the folder is not a repo of its own, or keeps its git directory outside the vault (a linked worktree).
function hookPlace(vault, repoDir) {
  if (!fs.existsSync(path.join(repoDir, ".git"))) return null;
  const out = git(repoDir, ["rev-parse", "--show-toplevel", "--git-common-dir", "--git-path", "hooks"], cleanEnv());
  if (!out) return null;
  const [top, common, hooks] = out.split(/\r?\n/).map((p) => realPath(path.resolve(repoDir, p)));
  const fromVault = path.relative(realPath(vault), common);
  if (top !== realPath(repoDir) || fromVault.startsWith("..") || path.isAbsolute(fromVault)) return null;
  const hook = path.join(common, "hooks", "pre-commit");
  return { copy: path.join(common, "honeyspec"), hook, byHand: notOurs(top, common, hooks, hook) };
}

function notOurs(top, common, hooks, hook) {
  if (hooks !== path.join(common, "hooks")) return "git takes this repo's hooks from another folder (core.hooksPath)";
  if (fs.existsSync(path.join(top, ".husky"))) return "this repo uses husky";
  if (fs.existsSync(hooks) && !fs.statSync(hooks).isDirectory()) return "its hooks folder is not a folder";
  const stat = fs.lstatSync(hook, { throwIfNoEntry: false });
  if (!stat) return "";
  if (!stat.isFile()) return "its pre-commit hook is a link";
  if (process.platform !== "win32" && !(stat.mode & 0o100)) return "its pre-commit hook is not executable, so git does not run it";
  const text = fs.readFileSync(hook, "latin1");
  // The program itself has to be a shell: /opt/sh/bin/python3 is not one.
  if (!/^#!(?:.*[\/\\\s])?(?:sh|bash|dash|ksh|zsh)(?:\.exe)?(?:[ \t]+-\S+)*[ \t]*\r?(?:\n|$)/.test(text)) return NOT_SHELL;
  const count = (marker) => text.split(marker).length - 1;
  const begins = count(HOOK_BEGIN), ends = count(HOOK_END);
  if (begins !== ends || begins > 1 || text.indexOf(HOOK_END) < text.indexOf(HOOK_BEGIN)) return "its pre-commit hook has damaged honeyspec markers";
  return "";
}

// The files the check needs, as { path in the copy: text }: this script with every script it loads, and the profiles.
let needed;
function neededFiles() {
  if (needed) return needed;
  const files = { "pre-commit": PRE_COMMIT };
  const add = (name) => {
    const rel = `scripts/${name}.js`;
    if (rel in files) return;
    files[rel] = cleanText(fs.readFileSync(path.join(__dirname, `${name}.js`), "utf8"));
    for (const m of files[rel].matchAll(/require\("\.\/([\w-]+)"\)/g)) add(m[1]);
  };
  add("validation");
  for (const id of fs.readdirSync(path.join(SKILL, "profiles"))) {
    const file = path.join(SKILL, "profiles", id, "profile.json");
    if (fs.existsSync(file)) files[`profiles/${id}/profile.json`] = cleanText(fs.readFileSync(file, "utf8"));
  }
  return needed = files;
}

// The version beside a set of scripts, as numbers, or null. The skill's package.json is there in every kind of install.
function versionOf(dir) {
  try { return JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8")).version.split(".").map(Number); } catch { return null; }
}

function newer(a, b) {
  if (!a || !b) return false;
  const i = a.findIndex((n, j) => n !== b[j]);
  return i !== -1 && a[i] > b[i];
}

// "missing", "outdated" or "" for the copy in a repo's git directory. The version only says which side is the older
// one: two agents with different plugin versions must not keep undoing each other's copy.
function copyState(copy) {
  if (!fs.existsSync(path.join(copy, "pre-commit"))) return "missing";
  if (!fs.existsSync(path.join(copy, "package.json"))) return "outdated";
  const same = Object.entries(neededFiles()).every(([rel, text]) => {
    try { return cleanText(fs.readFileSync(path.join(copy, rel), "utf8")) === text; } catch { return false; }
  });
  return same || newer(versionOf(copy), versionOf(SKILL)) ? "" : "outdated";
}

// The hook with our block in place: text is the hook now, or "" for none.
function withBlock(text) {
  const start = text.indexOf(HOOK_BEGIN);
  if (start !== -1) return text.slice(0, start) + BLOCK + text.slice(text.indexOf(HOOK_END) + HOOK_END.length).replace(/^\r?\n/, "");
  if (!text) return `#!/bin/sh\n${BLOCK}`;
  // Only shell hooks with a shebang get here (see notOurs). The line keeps its own ending, also a Windows one.
  const end = text.indexOf("\n") + 1;
  return end ? text.slice(0, end) + BLOCK + text.slice(end) : `${text}\n${BLOCK}`;
}

// latin1 keeps every byte of the user's hook.
const readHook = (hook) => (fs.existsSync(hook) ? fs.readFileSync(hook, "latin1") : "");

// "missing", "outdated" or "" for a repo of a vault that chose the hook. With a hook the user has to edit, only the copy
// counts: nobody can tell for sure whether the line is there, and a warning that cannot be cleared would never stop.
function repoState(vault, repoDir) {
  const place = hookPlace(vault, repoDir);
  if (!place) return "";
  const copy = copyState(place.copy);
  if (copy === "missing" || place.byHand) return copy;
  const text = readHook(place.hook);
  if (!text.includes(HOOK_BEGIN)) return "missing";
  return withBlock(text) === text ? copy : "outdated";
}

// Installs or renews the hook in one repo, and returns what to tell the user.
function installIn(vault, repoDir) {
  const place = hookPlace(vault, repoDir);
  if (!place) return "skipped: it is not a git repo of its own, or its git directory is outside the vault. For a linked worktree, run this from the main checkout.";
  let changed = false;
  if (copyState(place.copy)) {
    const files = { ...neededFiles(), "package.json": fs.readFileSync(path.join(SKILL, "package.json"), "utf8") };
    for (const [rel, text] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(place.copy, rel)), { recursive: true });
      fs.writeFileSync(path.join(place.copy, rel), text);
    }
    changed = true;
  }
  if (place.byHand) return `add the line by hand: ${place.byHand}. Nothing in its hooks was changed.`;
  const text = readHook(place.hook), next = withBlock(text);
  if (next !== text) {
    fs.mkdirSync(path.dirname(place.hook), { recursive: true });
    fs.writeFileSync(place.hook, next, { encoding: "latin1", mode: 0o755 });
    changed = true;
  }
  return changed ? "installed" : "already installed";
}

function install(vault) {
  if (choice(vault) !== "pre-commit") {
    console.error("Nothing installed: Note-Conventions does not have validation: [pre-commit]. Ask the user, then record the answer with the choice command.");
    return 1;
  }
  const { vaultStatus } = require("./vault-status");
  const repos = vaultStatus(vault).filter((s) => s.project && !s.states.includes("no-sdd")).map((s) => [s.repo, path.join(vault, s.folder)]);
  const hub = path.join(vault, "_Hub");
  if (fs.existsSync(path.join(hub, ".git"))) repos.push(["_Hub", hub]);
  // One repo that cannot be written must not keep the others from getting the hook.
  const results = repos.map(([name, dir]) => {
    try { return [name, installIn(vault, dir)]; } catch (e) { return [name, `not installed: ${e.message}`]; }
  });
  for (const [name, result] of results) console.log(`${name}: ${result}`);
  // An agent's sandbox can forbid writing in .git (Codex does), and then only the user can finish.
  if (results.some(([, r]) => /^not installed: (EPERM|EACCES|EROFS)/.test(r))) {
    console.log(`The agent may not be allowed to write in .git. Ask the user to run this in their own terminal, in the folder ${vault}:\n` +
      `node "${__filename}" install --vault "${vault}"`);
  }
  const byHand = results.map(([, r]) => r).filter((r) => r.startsWith("add the line"));
  if (byHand.some((r) => !r.includes(NOT_SHELL))) console.log(`The line to add to the pre-commit hook:\n${LINE}`);
  if (byHand.some((r) => r.includes(NOT_SHELL))) {
    console.log("Where the hook is not a shell script, do not add the line to it: every commit would fail. Rename that hook to " +
      `pre-commit-own, in the same folder, and create an executable pre-commit with this content, which runs both:\n${WRAPPER}`);
  }
  return results.some(([, r]) => r.startsWith("not installed")) ? 1 : 0;
}

// The notes as the commit will hold them. A file of this repo whose copy on disk differs from the index is read from
// git, and one that git does not track is not there. Other repos' notes are read from disk.
function stagedSource(top) {
  const list = (...args) => (git(top, args) || "").split("\0").filter(Boolean).map((f) => path.join(top, f));
  const tracked = new Set(list("ls-files", "-z"));
  const differs = new Set(list("diff", "--name-only", "--no-renames", "-z"));
  const cache = new Map();
  const load = (file) => {
    if (!differs.has(file)) return readNote(file);
    const text = git(top, ["show", `:${path.relative(top, file).split(path.sep).join("/")}`]);
    if (text === null) throw new Error(`${file} is not in the index`);
    return cleanText(text);
  };
  return {
    has: (file) => tracked.has(file) || path.relative(top, file).startsWith("..") || path.isAbsolute(path.relative(top, file)),
    read: (file) => {
      if (!cache.has(file)) cache.set(file, load(file));
      return cache.get(file);
    },
  };
}

function preCommit() {
  const top = path.resolve(git(process.cwd(), ["rev-parse", "--show-toplevel"]).trim());
  const vault = findVault(top);
  if (!vault || choice(vault) !== "pre-commit") return 0;
  const names = (...args) => (git(top, ["diff", "--cached", "--name-only", "-z", ...args]) || "").split("\0").filter(Boolean);
  let staged = names("--diff-filter=ACMR").filter((f) => /\.md$/i.test(f));
  // In a merge, what the other branch already had is not this commit's work.
  if (staged.length && git(top, ["rev-parse", "-q", "--verify", "MERGE_HEAD"])) {
    const ours = new Set(names("--no-renames", "MERGE_HEAD"));
    staged = staged.filter((f) => ours.has(f));
  }
  if (!staged.length) return 0;

  const { review } = require("./check-obsidian-note");
  const source = stagedSource(top);
  const reviews = staged.map((f) => review(path.join(top, f), undefined, true, source)).filter(Boolean);
  if (!reviews.length) return 0;
  const blocked = reviews.some((r) => r.block && r.hasError);
  const last = blocked ? "honeyspec: commit stopped. Fix the notes above, `git add` them and commit again."
    : "honeyspec: only a warning, the commit goes on.";
  process.stderr.write(`${reviews.map((r) => r.msg).join("\n")}\n${last}\n`);
  return blocked ? BLOCKED : 0;
}

function main() {
  const [mode, ...rest] = process.argv.slice(2);
  if (mode === "pre-commit") return preCommit();
  const arg = (name) => (rest.includes(name) ? rest[rest.indexOf(name) + 1] : undefined);
  const set = arg("--set");
  if (!["choice", "install"].includes(mode) || !arg("--vault") || (rest.includes("--set") && !["pre-commit", "none"].includes(set))) {
    console.error("Usage: validation.js choice --vault <dir> [--set pre-commit|none] | install --vault <dir>");
    return 1;
  }
  const vault = path.resolve(arg("--vault"));
  const outside = outsideCwd(vault);
  if (outside) { console.error(outside); return 1; }
  if (!fs.existsSync(conventionsFile(vault))) { console.error(`${vault} has no _Hub/Note-Conventions.md.`); return 1; }
  if (mode === "install") return install(vault);
  if (set && !setChoice(vault, set)) { console.error(`${conventionsFile(vault)} has no frontmatter to record the choice in.`); return 1; }
  console.log(choice(vault));
  return 0;
}

module.exports = { choice, repoState };

if (require.main === module) process.exitCode = main();
