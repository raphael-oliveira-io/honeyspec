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
