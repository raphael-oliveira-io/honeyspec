// The notes about the code: modules, research, reviews and PR links, in vaults built by the scaffold.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { SCRIPTS, node, makeVault } = require("./vault-helpers");

test("a new project note has a place for modules and research, and passes the note check", () => {
  const vault = makeVault("api");
  const file = path.join(vault, "api", "docs", "api.md");
  const text = fs.readFileSync(file, "utf8");
  assert.match(text, /^no-module-note: \[\]$/m);
  assert.deepStrictEqual(text.match(/^## .*$/gm), ["## Specs", "## Decisions", "## Domain", "## Modules", "## Research", "## Views"]);
  assert.strictEqual(node(vault, "check-obsidian-note.js", file).stdout, "");
});

test("the module template has the agreed shape, and Note-Conventions names the type", () => {
  const template = fs.readFileSync(path.join(SCRIPTS, "..", "templates", "module.md"), "utf8");
  assert.match(template, /^note-type: module$[\s\S]*^code: \[/m);
  assert.match(template, /^Back to \[\[/m);
  assert.deepStrictEqual(template.match(/^## .*$/gm), ["## What it does", "## Main pieces", "## How it connects"]);
  const conventions = fs.readFileSync(path.join(makeVault("api"), "_Hub", "Note-Conventions.md"), "utf8");
  assert.match(conventions, /^note-type: .*\| module \| research \| review \|/m);
  assert.match(conventions.split("profile:begin")[1], /docs\/modules\/<project> - <module>\.md/);
});
