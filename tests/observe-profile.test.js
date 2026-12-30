// Spec Kit as a profile: when a repo counts as configured.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { node } = require("./vault-helpers");
const { handVault, status } = require("./speckit-helpers");

const check = (vault, ...argv) => node(vault, "check-sdd.js", "--sdd", "speckit", "--repo", "api", ...argv);

test("a repo with Spec Kit's files is configured, for any agent and without a word about skills or a glossary", () => {
  const vault = handVault({ api: {} });
  for (const agent of ["claude", "other"]) {
    const r = check(vault, "--agent", agent);
    assert.strictEqual(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /GitHub Spec Kit is configured/);
    assert.doesNotMatch(r.stdout, /skills|glossary|config block/);
  }
  assert.ok(!status(vault).api.states.includes("no-sdd"));
});

test("a repo without the constitution is not configured, and the step names it", () => {
  const vault = handVault({ api: {} });
  fs.rmSync(path.join(vault, "api", ".specify", "memory", "constitution.md"));
  const r = check(vault);
  assert.strictEqual(r.status, 1);
  assert.match(r.stdout, /specify init --here/);
  assert.match(r.stdout, /missing: \.specify\/memory\/constitution\.md\)/);
  assert.deepStrictEqual(status(vault).api.states, ["no-sdd"]);
  assert.match(status(vault).api.steps.join(), /constitution\.md/);
});
