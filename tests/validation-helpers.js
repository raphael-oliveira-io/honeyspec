// Real git repos in throwaway vaults that chose the pre-commit hook, shared by the tests about it.
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { node, makeVault, commitAll } = require("./vault-helpers");

const DATE = "2026-01-02T12:00:00Z";
const LINE = /honeyspec_hook="\$\(git rev-parse --git-common-dir\)\/honeyspec\/pre-commit"/;
const hookOf = (repo) => path.join(repo, ".git", "hooks", "pre-commit");
const read = (...p) => fs.readFileSync(path.join(...p), "utf8");
const conventions = (vault) => path.join(vault, "_Hub", "Note-Conventions.md");

function write(file, text, mode) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  if (mode) fs.chmodSync(file, mode);
}

function git(repo, ...argv) {
  const r = spawnSync("git", argv, { cwd: repo, encoding: "utf8" });
  assert.strictEqual(r.status, 0, r.stderr);
  return r.stdout;
}

// A git commit as a person runs it: { status, out } with everything it printed.
function commit(repo, ...argv) {
  const r = spawnSync("git", ["commit", "-q", "-m", "x", ...argv], { cwd: repo, encoding: "utf8" });
  return { status: r.status, out: r.stdout + r.stderr };
}

const choose = (vault, value) => node(vault, "validation.js", "choice", "--vault", ".", "--set", value);

function install(vault) {
  const r = node(vault, "validation.js", "install", "--vault", ".");
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  return r.stdout;
}

function states(vault) {
  const r = node(vault, "vault-status.js", "--vault", ".", "--json");
  return Object.fromEntries(JSON.parse(r.stdout).map((s) => [s.folder, s.states]));
}

function identify(repo) {
  git(repo, "config", "user.name", "t");
  git(repo, "config", "user.email", "t@example.com");
  git(repo, "config", "commit.gpgsign", "false");
  git(repo, "config", "maintenance.auto", "false");
}

// Not fs.cpSync: on Windows it fails in a folder with accents in its name, which this folder has on purpose.
function copyDir(from, to) {
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    if (!e.isDirectory()) { fs.copyFileSync(path.join(from, e.name), path.join(to, e.name)); continue; }
    fs.mkdirSync(path.join(to, e.name));
    copyDir(path.join(from, e.name), path.join(to, e.name));
  }
}

// Adds a line to the frontmatter of Note-Conventions, which has Windows line endings when this repo was checked out so.
const addSetting = (vault, line) => fs.writeFileSync(conventions(vault), read(conventions(vault)).replace(/^---(\r?\n)/, `---$1${line}$1`));

// A vault whose repo "api" is a real git repo with everything committed, and which chose the hook. Built once and copied.
let ready;
function chosenVault() {
  if (!ready) {
    ready = makeVault("api");
    const repo = path.join(ready, "api");
    // makeRepo leaves an empty .git folder.
    commitAll(repo, DATE);
    identify(repo);
    assert.strictEqual(choose(ready, "pre-commit").status, 0);
  }
  const vault = fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec validação "));
  copyDir(ready, vault);
  return { vault, repo: path.join(vault, "api") };
}

function installedVault(mode) {
  const { vault, repo } = chosenVault();
  if (mode === "block") addSetting(vault, "hook-mode: block");
  install(vault);
  return { vault, repo };
}

const note = (type, extra, body) => `---\nnote-type: ${type}\nproject: api\ntags: [${type}, api]\ncreated: 2026-01-02\n${extra}---\n# X\n\n${body}\n`;
const GOOD = note("note", "", "Back to [[api]]");
const BROKEN = note("note", "", "No way back.");
// Adds a line to the project note, which links the note under test.
const linkFrom = (repo, name) => fs.appendFileSync(path.join(repo, "docs", "api.md"), `\n- [[${name}]]\n`);

// Repos whose hook is not ours to write, by why.
const byHand = {
  "core.hooksPath": (repo) => { git(repo, "config", "core.hooksPath", ".githooks"); write(path.join(repo, ".githooks", "pre-commit"), "#!/bin/sh\n", 0o755); },
  husky: (repo) => write(path.join(repo, ".husky", "pre-commit"), "npm test\n"),
  "a hook in another language": (repo) => write(hookOf(repo), "#!/usr/bin/env python3\nprint('x')\n", 0o755),
  "damaged markers": (repo) => write(hookOf(repo), "#!/bin/sh\n# honeyspec:begin\n", 0o755),
};
if (process.platform !== "win32") {
  byHand["a hook that is not executable"] = (repo) => write(hookOf(repo), "#!/bin/sh\n", 0o644);
  byHand["a hook that is a link"] = (repo) => { write(path.join(repo, "h.sh"), "#!/bin/sh\n", 0o755); fs.mkdirSync(path.dirname(hookOf(repo)), { recursive: true }); fs.symlinkSync(path.join(repo, "h.sh"), hookOf(repo)); };
}

module.exports = { addSetting, DATE, LINE, BROKEN, GOOD, byHand, chosenVault, choose, commit, conventions, git, hookOf, identify, install, installedVault, linkFrom, note, read, states, write };
