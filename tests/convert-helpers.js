// A project with specs and tickets from before the setup, and the conversion run on it as the skill does: plan, then apply.
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const { node, makeVault, commitAll } = require("./vault-helpers");

const DAY = "2025-03-10";
const read = (...p) => fs.readFileSync(path.join(...p), "utf8");
const convert = (vault, ...argv) => node(vault, "convert-existing.js", ...argv, "--vault", ".", "--folder", "api");

function write(dir, files) {
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
}

// A vault whose project "api" holds the given files, committed on DAY. The empty vault is built once and copied.
let empty;
function makeProject(files) {
  empty ||= makeVault("api");
  const vault = fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-convert-"));
  fs.cpSync(empty, vault, { recursive: true });
  const repo = path.join(vault, "api");
  write(repo, files);
  commitAll(repo, `${DAY}T12:00:00Z`);
  return { vault, repo };
}

const withAnswers = (answers) => (answers ? ["--answers", answers] : []);

function plan(vault, answers) {
  const r = convert(vault, "plan", "--json", ...withAnswers(answers));
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  return JSON.parse(r.stdout);
}

function apply(vault, answers) {
  const r = convert(vault, "apply", "--plan", plan(vault, answers).id, ...withAnswers(answers));
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  return r.stdout;
}

const SPEC = "# Login\n\nStatus: ready-for-agent\n\n## Problem\n\nNo login.\n\n## Tickets\n\n" +
  "- [x] [01-form](issues/01-form.md) · `done`\n- [ ] [02-cookie](issues/02-cookie.md) · `ready-for-agent` · blocked by 01\n";
const FORM = "# 01: Form\n\n**What to build:** the form. See [the spec](../spec.md).\n\n" +
  "**Blocked by:** None (can start immediately)\n\n**Status:** done\n\n- [x] It shows\n";
const COOKIE = "# 02: Cookie\n\n**What to build:** the cookie.\n\n**Blocked by:** 01\n\n**Status:** ready-for-agent\n\n- [ ] It is set\n";
const LOGIN = {
  ".scratch/login/spec.md": SPEC,
  ".scratch/login/issues/01-form.md": FORM,
  ".scratch/login/issues/02-cookie.md": COOKIE,
};

// Every file of the project outside .git, by path, to compare before and after.
function files(repo) {
  return Object.fromEntries(fs.readdirSync(repo, { recursive: true }).map((f) => f.split(path.sep).join("/"))
    .filter((f) => !/(^|\/)\.git\//.test(f) && fs.statSync(path.join(repo, f)).isFile()).map((f) => [f, fs.readFileSync(path.join(repo, f), "utf8")]));
}

module.exports = { DAY, LOGIN, COOKIE, read, write, files, convert, makeProject, plan, apply };
