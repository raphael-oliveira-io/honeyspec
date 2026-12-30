// What the vault status says about the pre-commit hook a vault chose.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { SCRIPTS, node, commitAll } = require("./vault-helpers");
const { DATE, BROKEN, byHand, chosenVault, choose, commit, git, hookOf, identify, install, installedVault, read, states } = require("./validation-helpers");

test("the status reports a missing hook and an old copy, and install fixes both", () => {
  const { vault, repo } = chosenVault();
  assert.deepStrictEqual(states(vault), { api: ["missing-validation"] });
  install(vault);
  assert.deepStrictEqual(states(vault), { api: ["up-to-date"] });

  const script = path.join(repo, ".git", "honeyspec", "scripts", "notes.js");
  fs.appendFileSync(script, "// older\n");
  assert.deepStrictEqual(states(vault), { api: ["outdated-validation"] });
  assert.match(install(vault), /^api: installed$/m);
  assert.deepStrictEqual(states(vault), { api: ["up-to-date"] });

  // The same text with other line endings is not old.
  fs.writeFileSync(script, read(script).replace(/\n/g, "\r\n"));
  assert.deepStrictEqual(states(vault), { api: ["up-to-date"] });

  fs.rmSync(hookOf(repo));
  assert.deepStrictEqual(states(vault), { api: ["missing-validation"] });
});

test("a copy from a newer plugin is neither outdated nor replaced", () => {
  const { vault, repo } = installedVault();
  const copy = path.join(repo, ".git", "honeyspec");
  fs.appendFileSync(path.join(copy, "scripts", "notes.js"), "// newer\n");
  fs.writeFileSync(path.join(copy, "package.json"), '{ "version": "99.0.0", "type": "commonjs" }\n');
  assert.deepStrictEqual(states(vault), { api: ["up-to-date"] });
  assert.match(install(vault), /^api: already installed$/m);
  assert.match(read(copy, "scripts", "notes.js"), /\/\/ newer/);
});

test("_Hub gets the hook when it is a repo of its own, and is listed only until it has it", () => {
  const { vault } = chosenVault();
  const hub = path.join(vault, "_Hub");
  commitAll(hub, DATE);
  assert.deepStrictEqual(states(vault)._Hub, ["missing-validation"]);
  const start = (cwd) => spawnSync(process.execPath, [path.join(SCRIPTS, "session-start.js")], { input: JSON.stringify({ cwd }), encoding: "utf8" }).stdout;
  assert.match(start(hub), /_Hub is not in the vault format: the pre-commit hook this vault chose is missing/);
  assert.match(install(vault), /^_Hub: installed$/m);
  assert.deepStrictEqual(states(vault), { api: ["up-to-date"] });
  assert.strictEqual(start(hub), "");
  identify(hub);
  fs.writeFileSync(path.join(hub, "Extra.md"), BROKEN);
  git(hub, "add", "-A");
  assert.match(commit(hub).out, /_Hub\/Extra\.md/);
});

test("a missing hook does not keep a project from being converted", () => {
  const { vault } = chosenVault();
  const r = node(vault, "convert-existing.js", "plan", "--vault", ".", "--folder", "api");
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
});


test("a repo whose hook is not ours to write is only asked for the copy", () => {
  for (const [name, prepare] of Object.entries(byHand)) {
    const { vault, repo } = chosenVault();
    prepare(repo);
    assert.deepStrictEqual(states(vault), { api: ["missing-validation"] }, name);
    install(vault);
    assert.deepStrictEqual(states(vault), { api: ["up-to-date"] }, name);
  }
});

test("a vault that did not choose the hook, or a repo without a git directory of its own, has nothing missing", () => {
  const { vault, repo } = chosenVault();
  choose(vault, "none");
  assert.deepStrictEqual(states(vault), { api: ["up-to-date"] });
  choose(vault, "pre-commit");
  fs.rmSync(path.join(repo, ".git"), { recursive: true });
  assert.deepStrictEqual(states(vault), { api: ["up-to-date"] });
});
