// Setting up a vault over Spec Kit repos, end to end, and that Matt Pocock's vaults do not change.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { node, makeVault } = require("./vault-helpers");
const { read, feature, observeVault, status } = require("./speckit-helpers");

const BLOCK = /<!-- honeyspec:begin -->[\s\S]*run Honeyspec's `update-index` skill[\s\S]*<!-- honeyspec:end -->/;
const check = (vault, rel) => node(vault, "check-obsidian-note.js", path.join(vault, rel)).stdout;
const list = (dir) => fs.readdirSync(dir, { recursive: true }).map(String).filter((f) => fs.statSync(path.join(dir, f)).isFile()).map((f) => f.replace(/\\/g, "/")).sort();
const specKitFiles = (repo) => Object.fromEntries(list(repo).filter((f) => /^(\.specify|specs)\//.test(f) && !/ - .*\.md$/.test(f)).map((f) => [f, read(repo, f)]));

test("a vault of several repos: Spec Kit's files stay as they were, and every feature is linked from the start", () => {
  let before;
  const { vault, out } = observeVault({ api: feature("001-add"), web: {} }, (v) => { before = specKitFiles(path.join(v, "api")); });
  assert.deepStrictEqual(specKitFiles(path.join(vault, "api")), before);
  assert.doesNotMatch(out, /To do by hand|undefined|\{\{/);
  assert.match(read(vault, "api/docs/api.md"), /\[\[api - specs\]\]/);
  assert.match(read(vault, "api/specs/api - specs.md"), /\[\[api - 001-add\\\|001-add\]\] \| in-progress \| 3\/4/);
  assert.match(read(vault, "web/specs/web - specs.md"), /No features yet/);
  for (const r of ["api", "web"]) {
    assert.match(read(vault, r, "AGENTS.md"), BLOCK);
    assert.strictEqual(read(vault, r, "CLAUDE.md"), "@AGENTS.md\n");
    assert.deepStrictEqual(status(vault)[r].states, ["up-to-date"]);
  }
  const notes = list(vault).filter((f) => f.endsWith(".md") && !/\.specify|AGENTS|CLAUDE/.test(f));
  assert.ok(notes.length > 12, notes.join());
  for (const f of notes) {
    assert.strictEqual(check(vault, f), "", f);
    if (!/^api\/specs\/001-add\/(?!api - )/.test(f)) assert.doesNotMatch(read(vault, f), /undefined|\{\{/, f);
  }
});

test("the vault rules and Note-Conventions keep the agent away from Spec Kit's files, and name no glossary file", () => {
  const { vault } = observeVault({ api: {} });
  for (const f of ["AGENTS.md", "CLAUDE.md", "_Hub/Note-Conventions.md"]) assert.match(read(vault, f), /stay exactly as (it|GitHub Spec Kit) writes them/, f);
  for (const f of ["AGENTS.md", "CLAUDE.md"]) assert.doesNotMatch(read(vault, f), /apply the conventions on top/);
  assert.doesNotMatch(read(vault, "_Hub/System Glossary.md"), /GLOSSARY\.md/);
  assert.ok(!fs.existsSync(path.join(vault, "_Hub", "Tickets.base")));
});

test("in a single-repo vault the rules and the block are in AGENTS.md, and CLAUDE.md imports it", () => {
  const { vault } = observeVault({ ".": feature("001-add") });
  assert.match(read(vault, "AGENTS.md"), BLOCK);
  assert.match(read(vault, "AGENTS.md"), /honeyspec:vault-begin/);
  assert.match(read(vault, "CLAUDE.md"), /@AGENTS\.md\n@_Hub\/Note-Conventions\.md/);
  assert.doesNotMatch(read(vault, "CLAUDE.md"), BLOCK);
  assert.deepStrictEqual(status(vault)["."].states, ["up-to-date"]);
  assert.match(read(vault, ".obsidian/graph.json"), /note-type\\":index/);
  assert.strictEqual(check(vault, "specs/001-add/app - 001-add.md"), "");
});

test("a CLAUDE.md of the repo's own gets the block too, unless it imports AGENTS.md", () => {
  const { vault } = observeVault({ api: { "CLAUDE.md": "# Mine\n" }, web: { "CLAUDE.md": "See @AGENTS.md\n", "AGENTS.md": "# Ours\n" }, app: { ".claude/CLAUDE.md": "# Inside\n" } });
  assert.match(read(vault, "api/CLAUDE.md"), /^# Mine\n/);
  assert.match(read(vault, "api/CLAUDE.md"), BLOCK);
  assert.strictEqual(read(vault, "web/CLAUDE.md"), "See @AGENTS.md\n");
  assert.match(read(vault, "web/AGENTS.md"), /^# Ours\n/);
  assert.match(read(vault, "app/.claude/CLAUDE.md"), BLOCK);
  assert.ok(!fs.existsSync(path.join(vault, "app/CLAUDE.md")));
  for (const s of Object.values(status(vault))) assert.deepStrictEqual(s.states, ["up-to-date"]);
  fs.rmSync(path.join(vault, "web/AGENTS.md"));
  assert.deepStrictEqual(status(vault).web.states, ["missing-blocks"]);
  assert.deepStrictEqual(status(vault).web.blocks, ["AGENTS.md"]);
});

test("running the setup again changes nothing, and a deleted graph colour stays deleted", () => {
  const { vault } = observeVault({ api: feature("001-add") });
  const graph = path.join(vault, ".obsidian", "graph.json");
  fs.writeFileSync(graph, JSON.stringify({ ...JSON.parse(read(graph)), colorGroups: [] }));
  const all = () => Object.fromEntries(list(vault).map((f) => [f, read(vault, f)]));
  const before = all();
  assert.strictEqual(node(vault, "scaffold.js", "project", "--vault", ".", "--repo", "api", "--project", "api").status, 0);
  assert.deepStrictEqual(all(), before);
});

test("a project note that was already there and does not link the project's index is reported", () => {
  const note = "---\nnote-type: project\nproject: api\ntags: [project]\ncreated: 2026-12-30\n---\n# api\n\nBack to [[Sys]]\n";
  const { vault, out } = observeVault({ api: { "docs/api.md": note } });
  assert.match(out, /Link \[\[api - specs\]\] from /);
  assert.strictEqual(read(vault, "api/docs/api.md"), note);
});

test("the setup's last steps work: the conversion says nothing, and hiding keeps specs/ shown", () => {
  const { vault } = observeVault({ api: { ...feature("001-add"), "src/a.js": "" } });
  const counts = node(vault, "convert-existing.js", "plan", "--vault", ".", "--counts", "--folder", "api");
  assert.deepStrictEqual([counts.status, counts.stdout, counts.stderr], [0, "", ""]);
  const plan = node(vault, "convert-existing.js", "plan", "--vault", ".", "--folder", "api");
  assert.strictEqual(plan.status, 1);
  assert.match(plan.stderr, /never converted/);
  const hide = node(vault, "non-notes.js", "hide", "--vault", ".", "--folder", "api").stdout;
  assert.match(hide, /Hidden in api: src\//);
  assert.match(hide, /Still shown: docs\/, specs\//);
  assert.strictEqual(node(vault, "scaffold.js", "views", "--vault", ".", "--dry-run").stdout, "No view, colour, embed, section or epic template is missing.\n");
  assert.strictEqual(node(vault, "scaffold.js", "conventions", "--vault", ".").status, 0);
  assert.strictEqual(node(vault, "scaffold.js", "rules", "--vault", ".").status, 0);
  assert.deepStrictEqual(status(vault).api.states, ["up-to-date"]);
});

test("the texts of a Matt Pocock vault do not mention index notes", () => {
  const vault = makeVault("api");
  for (const f of list(vault).filter((f) => /\.(md|base)$/.test(f) && !f.includes("/.claude/"))) assert.doesNotMatch(read(vault, f), /index note|update-index|undefined|\{\{/, f);
  assert.match(read(vault, "_Hub/System Glossary.md"), /Each project has its own `GLOSSARY\.md` at its repo root/);
});
