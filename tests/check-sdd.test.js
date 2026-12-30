// Runs check-sdd.js on repos set up with the SDD, with and without the skills in the repo.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { SKILLS, node, makeRepo } = require("./vault-helpers");

const check = (repo, ...argv) => node(repo, "check-sdd.js", "--sdd", "mattpocock", "--repo", ".", ...argv);
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-check-"));

test("a repo with the skills in it is configured, without asking about plugins", () => {
  const repo = tmp();
  makeRepo(repo);
  const r = check(repo);
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /glossary: GLOSSARY/);
});

test("without the skills in the repo, the check asks whether a plugin brings them", () => {
  const repo = tmp();
  makeRepo(repo);
  fs.rmSync(path.join(repo, ".claude"), { recursive: true });
  const asked = check(repo);
  assert.strictEqual(asked.status, 2);
  assert.match(asked.stdout, /--skills-loaded yes if any name starts with "mattpocock-skills:"/);
  assert.strictEqual(check(repo, "--skills-loaded", "yes").status, 0);
  const no = check(repo, "--skills-loaded", "no");
  assert.strictEqual(no.status, 1);
  assert.match(no.stdout, /Install Matt Pocock's skills/);
});

test("skills from a plugin do not hide a repo where the SDD's setup has not run", () => {
  const r = check(tmp(), "--skills-loaded", "yes");
  assert.strictEqual(r.status, 1);
  assert.match(r.stdout, /setup-matt-pocock-skills/);
  assert.doesNotMatch(r.stdout, /Install Matt Pocock's skills/);
});

test("for another agent, skills only in .agents/skills/ count as configured, with no copy step", () => {
  const repo = tmp();
  makeRepo(repo);
  fs.renameSync(path.join(repo, ".claude"), path.join(repo, ".agents"));
  const other = check(repo, "--agent", "other");
  assert.strictEqual(other.status, 0, other.stdout + other.stderr);
  assert.match(other.stdout, /skills in \.agents\/skills\//);
  // Claude Code does not read .agents/, so there the copy step stays, unless the plugin brings the skills.
  assert.strictEqual(check(repo).status, 2);
  assert.strictEqual(check(repo, "--skills-loaded", "yes").status, 0);
  const claude = check(repo, "--skills-loaded", "no");
  assert.strictEqual(claude.status, 1);
  assert.match(claude.stdout, /Copy \.agents\/skills\/ to \.claude\/skills\//);
});

test("for another agent with no skills anywhere, the install step leaves out the Claude copy", () => {
  const repo = tmp();
  makeRepo(repo);
  fs.rmSync(path.join(repo, ".claude"), { recursive: true });
  const r = check(repo, "--agent", "other", "--skills-loaded", "no");
  assert.strictEqual(r.status, 1);
  assert.match(r.stdout, /npx skills add mattpocock\/skills/);
  // The npx picker does not offer Codex, which has a plugin of its own.
  assert.match(r.stdout, /codex plugin add mattpocock-skills@mattpocock/);
  assert.doesNotMatch(r.stdout, /\.claude\/skills/);
});

test("for another agent, the question names the required skills and accepts them without a prefix", () => {
  const repo = tmp();
  makeRepo(repo);
  fs.rmSync(path.join(repo, ".claude"), { recursive: true });
  const asked = check(repo, "--agent", "other");
  assert.strictEqual(asked.status, 2);
  assert.match(asked.stdout, /with or without a prefix/);
  // Codex does not list the skills that only the user can call, so the list alone would say they are missing.
  assert.match(asked.stdout, /<name>\/SKILL\.md is in one of your user-level or plugin skill folders/);
  for (const s of SKILLS) assert.ok(asked.stdout.includes(s), s);
  const yes = check(repo, "--agent", "other", "--skills-loaded", "yes");
  assert.strictEqual(yes.status, 0, yes.stdout + yes.stderr);
  assert.match(yes.stdout, /skills available in the session/);
  // Claude Code still asks for the plugin's prefix only.
  const claude = check(repo, "--agent", "claude");
  assert.strictEqual(claude.status, 2);
  assert.match(claude.stdout, /starts with "mattpocock-skills:"/);
  assert.doesNotMatch(claude.stdout, /without a prefix/);
});

test("installed skills whose own setup is not finished are not reported as missing", () => {
  const repo = tmp();
  makeRepo(repo);
  fs.rmSync(path.join(repo, "docs"), { recursive: true });
  for (const agent of ["claude", "other"]) {
    const r = check(repo, "--agent", agent);
    assert.strictEqual(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /skills are installed: do not install them again/);
    assert.match(r.stdout, /run the `setup-matt-pocock-skills` skill and answer its questions to the end/);
    assert.doesNotMatch(r.stdout, /not configured|not installed|npx skills|in Claude Code/);
  }
  fs.rmSync(path.join(repo, ".claude"), { recursive: true });
  const none = check(repo, "--agent", "other", "--skills-loaded", "no");
  assert.match(none.stdout, /skills are not installed/);
  assert.doesNotMatch(none.stdout, /skills are installed/);
});

test("the check says when the folder is not a git repo, and stays quiet when it is", () => {
  const repo = tmp();
  makeRepo(repo);
  assert.doesNotMatch(check(repo).stdout, /git init/);
  fs.rmSync(path.join(repo, ".git"), { recursive: true });
  const configured = check(repo);
  assert.strictEqual(configured.status, 0);
  assert.match(configured.stdout, /not a git repo.*git init -b main.*vault made of one repo/);
  // Not set up yet, the folder may also be the parent of several repos, which needs no git.
  const empty = check(tmp(), "--agent", "other", "--skills-loaded", "yes");
  assert.strictEqual(empty.status, 1);
  assert.match(empty.stdout, /git init -b main.*several projects, leave it as it is/);
});

test("a subfolder of a git repo is never told to run git init", () => {
  const outer = tmp();
  fs.mkdirSync(path.join(outer, ".git"));
  const sub = path.join(outer, "packages", "app");
  makeRepo(sub);
  fs.rmSync(path.join(sub, ".git"), { recursive: true });
  const configured = check(sub);
  assert.strictEqual(configured.status, 0);
  fs.rmSync(path.join(sub, "docs"), { recursive: true });
  const unfinished = check(sub);
  assert.strictEqual(unfinished.status, 1);
  for (const r of [configured, unfinished]) {
    assert.match(r.stdout, /is a subfolder of the git repo/);
    assert.doesNotMatch(r.stdout, /git init/);
  }
});

test("a project without git in a vault of several repos is not given the one-repo reason", () => {
  const vault = tmp();
  makeRepo(path.join(vault, "api"));
  fs.rmSync(path.join(vault, "api", ".git"), { recursive: true });
  const r = node(vault, "check-sdd.js", "--sdd", "mattpocock", "--repo", "api");
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /each project of the vault is meant to be a repo/);
  assert.doesNotMatch(r.stdout, /made of one repo/);
});

test("a --repo folder that does not exist is said to be missing, with no setup steps", () => {
  const r = node(tmp(), "check-sdd.js", "--sdd", "mattpocock", "--repo", "typo", "--skills-loaded", "yes");
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /typo does not exist/);
  assert.strictEqual(r.stdout, "");
});
