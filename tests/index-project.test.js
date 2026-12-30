// The project index: every feature of a repo in one note.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { node } = require("./vault-helpers");
const { TASKS, read, write, feature, handVault } = require("./speckit-helpers");

const check = (vault, rel) => node(vault, "check-obsidian-note.js", path.join(vault, rel)).stdout;

test("the project index lists every feature with its status and progress, and goes back to the project note", () => {
  const vault = handVault({ api: { ...feature("002-list"), ...feature("001-add"), "specs/003-idea/spec.md": "# Idea\n" } });
  assert.strictEqual(node(vault, "index-notes.js", "--repo", "api").status, 0);
  const index = read(vault, "api/specs/api - specs.md");
  assert.match(index, /^---\nnote-type: index\nproject: api\ntags: \[index, api\]\ncreated: /);
  assert.ok(index.includes(`# api - specs

Back to [[api]]

<!-- honeyspec:index-begin -->
| Feature | Status | Progress |
|---|---|---|
| [[api - 001-add\\|001-add]] | in-progress | 3/4 |
| [[api - 002-list\\|002-list]] | in-progress | 3/4 |
| [[api - 003-idea\\|003-idea]] | specifying |  |
<!-- honeyspec:index-end -->
`), index);
  assert.match(read(vault, "api/specs/001-add/api - 001-add.md"), /^Back to \[\[api - specs\]\]$/m);
});

test("every index passes the note check, and so do the user's notes a feature's index links", () => {
  const vault = handVault({ api: feature("001-add", { "specs/001-add/mine.md": "---\nnote-type: note\nproject: api\ntags: [note]\ncreated: 2026-12-30\n---\n# Mine\n\nBack to [[api - 001-add]]\n" }), web: feature("001-add") });
  assert.strictEqual(node(vault, "index-notes.js").status, 0);
  for (const f of ["api/specs/api - specs.md", "api/specs/001-add/api - 001-add.md", "web/specs/web - specs.md", "web/specs/001-add/web - 001-add.md", "api/specs/001-add/mine.md", "api/docs/api.md"])
    assert.strictEqual(check(vault, f), "", f);
});

test("a repo with no feature yet gets a project index that says so", () => {
  const vault = handVault({ api: {} });
  assert.strictEqual(node(vault, "index-notes.js").status, 0);
  assert.match(read(vault, "api/specs/api - specs.md"), /index-begin -->\nNo features yet\.\n<!--/);
});

test("--feature writes that feature's index and the project's, and no other", () => {
  const vault = handVault({ api: { ...feature("001-add"), ...feature("002-list") } });
  node(vault, "index-notes.js");
  const done = TASKS.replace("- [ ] T004", "- [X] T004");
  write(vault, { "api/specs/001-add/tasks.md": done, "api/specs/002-list/tasks.md": done });
  assert.strictEqual(node(vault, "index-notes.js", "--repo", "api", "--feature", "specs/001-add/").status, 0);
  assert.match(read(vault, "api/specs/001-add/api - 001-add.md"), /status: done/);
  assert.match(read(vault, "api/specs/002-list/api - 002-list.md"), /status: in-progress/);
  assert.strictEqual(read(vault, "api/specs/api - specs.md").match(/done \| 4\/4/g).length, 2);
});

test("a new project name renames every index of the repo", () => {
  const vault = handVault({ api: feature("001-add") });
  node(vault, "index-notes.js");
  const note = path.join(vault, "api/docs/api.md");
  fs.writeFileSync(note, read(note).replace("project: api", "project: backend"));
  assert.strictEqual(node(vault, "index-notes.js").status, 0);
  assert.match(read(vault, "api/specs/001-add/backend - 001-add.md"), /project: backend[\s\S]*Back to \[\[backend - specs\]\]/);
  assert.match(read(vault, "api/specs/backend - specs.md"), /^# backend - specs$/m);
  assert.deepStrictEqual(fs.readdirSync(path.join(vault, "api/specs")).sort(), ["001-add", "backend - specs.md"]);
});
