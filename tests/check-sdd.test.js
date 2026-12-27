// Runs check-sdd.js on repos set up with the SDD, with and without the skills in the repo.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { node, makeRepo } = require("./vault-helpers");

const check = (repo, ...argv) => node(repo, "check-sdd.js", "--sdd", "mattpocock", "--repo", ".", ...argv);
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "sdd-vault-check-"));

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
