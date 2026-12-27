// A vault written by the plugin under its old name, sdd-vault, is renamed in place by the update.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { node, makeVault } = require("./vault-helpers");

const read = (...p) => fs.readFileSync(path.join(...p), "utf8");
const FILES = ["_Hub/Note-Conventions.md", "api/AGENTS.md", "api/docs/agents/domain.md", "api/docs/agents/issue-tracker.md"];
const SNIPPETS = [".obsidian", "snippets"];

// Turns a fresh vault into what 0.1.2 would have written.
function makeOldVault() {
  const vault = makeVault("api");
  fs.mkdirSync(path.join(vault, "api", "src"));
  assert.strictEqual(node(vault, "code-folders.js", "hide", "--vault", ".", "--folder", "api").status, 0);
  const fresh = Object.fromEntries(FILES.map((f) => [f, read(vault, f)]));
  for (const f of FILES) fs.writeFileSync(path.join(vault, f), fresh[f].replaceAll("honeyspec", "sdd-vault"));
  const css = read(vault, ...SNIPPETS, "honeyspec.css");
  fs.writeFileSync(path.join(vault, ...SNIPPETS, "sdd-vault.css"), css.replaceAll("honeyspec", "sdd-vault"));
  fs.unlinkSync(path.join(vault, ...SNIPPETS, "honeyspec.css"));
  fs.writeFileSync(path.join(vault, ".obsidian", "appearance.json"), JSON.stringify({ enabledCssSnippets: ["mine", "sdd-vault"] }));
  return { vault, fresh, css };
}
const status = (vault) => JSON.parse(node(vault, "vault-status.js", "--vault", ".", "--json").stdout)[0];
const snippets = (vault) => JSON.parse(read(vault, ".obsidian", "appearance.json")).enabledCssSnippets;

test("blocks under the old name count as outdated, and the update renames everything", () => {
  const { vault, fresh, css } = makeOldVault();
  assert.deepStrictEqual(status(vault).states, ["outdated-blocks"]);

  assert.strictEqual(node(vault, "scaffold.js", "conventions", "--vault", ".").status, 0);
  for (const f of FILES) assert.strictEqual(read(vault, f), fresh[f], f);
  assert.strictEqual(read(vault, ...SNIPPETS, "honeyspec.css"), css);
  assert.ok(!fs.existsSync(path.join(vault, ...SNIPPETS, "sdd-vault.css")));
  assert.deepStrictEqual(snippets(vault), ["mine", "honeyspec"]);
  assert.deepStrictEqual(status(vault).states, ["up-to-date"]);
});

test("setting up a repo in an old vault does not add a second block", () => {
  const { vault, fresh } = makeOldVault();
  const s = node(vault, "scaffold.js", "project", "--vault", ".", "--repo", "api", "--project", "api");
  assert.strictEqual(s.status, 0, s.stdout + s.stderr);
  for (const f of FILES) assert.strictEqual(read(vault, f), fresh[f], f);
});

test("code-folders reads an old vault without changing it, and renames the snippet when it writes", () => {
  const { vault } = makeOldVault();
  assert.match(node(vault, "code-folders.js", "list", "--vault", ".", "--folder", "api").stdout, /Now: code folders are hidden/);
  assert.ok(fs.existsSync(path.join(vault, ...SNIPPETS, "sdd-vault.css")), "list changes nothing");
  assert.strictEqual(node(vault, "code-folders.js", "show", "--vault", ".", "--folder", "api").status, 0);
  assert.deepStrictEqual(fs.readdirSync(path.join(vault, ...SNIPPETS)), ["honeyspec.css"]);
  assert.deepStrictEqual(snippets(vault), ["mine"]);
});
