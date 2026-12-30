// The index note of a feature, written by index-notes.js beside Spec Kit's files.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { node } = require("./vault-helpers");
const { TASKS, read, write, feature, handVault } = require("./speckit-helpers");

const INDEX = "api/specs/001-add/api - 001-add.md";
const run = (vault, ...argv) => node(vault, "index-notes.js", "--repo", "api", ...argv);
const field = (text, name) => text.match(new RegExp(`^${name}: (.*)$`, "m"))?.[1];
const files = (dir) => Object.fromEntries(fs.readdirSync(dir, { recursive: true }).map((f) => path.join(dir, f)).filter((f) => fs.statSync(f).isFile()).map((f) => [f, read(f)]));

test("a feature gets an index with its files, status, progress and progress per phase", () => {
  const vault = handVault({ api: feature("001-add", { "specs/001-add/research.md": "# R\n", "specs/001-add/notes/a#b.md": "x\n" }) });
  const before = files(path.join(vault, "api"));
  const r = run(vault);
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  const today = new Date().toISOString().slice(0, 10);
  assert.strictEqual(read(vault, INDEX), `---
note-type: index
project: api
feature: 001-add
status: in-progress
progress: 3/4
tags: [index, api]
created: ${today}
---
# 001-add

Back to [[api - specs]]

<!-- honeyspec:index-begin -->
## Files

- [[./spec|spec.md]]
- [[./plan|plan.md]]
- [[./tasks|tasks.md]]
- [[./research|research.md]]
- [[./checklists/requirements|checklists/requirements.md]]
- \`contracts/api.yaml\`
- \`notes/a#b.md\`

## Progress

| Phase | Done |
|---|---|
| Phase 1: Setup (Shared Infrastructure) | 2/2 |
| Phase 2: User Story 1 - Add \\| list (Priority: P1) | 1/2 |
<!-- honeyspec:index-end -->
`);
  // Nothing of the SDD's changed.
  const after = files(path.join(vault, "api"));
  for (const [f, text] of Object.entries(before)) assert.strictEqual(after[f], text, f);
});

test("the status follows the tasks: none is specifying, all done is done, and a task without a number counts", () => {
  const vault = handVault({ api: feature("001-add") });
  const tasks = path.join(vault, "api/specs/001-add/tasks.md");
  const after = (text) => {
    if (text === null) fs.rmSync(tasks); else fs.writeFileSync(tasks, text);
    assert.strictEqual(run(vault).status, 0);
    const index = read(vault, INDEX);
    return [field(index, "status"), field(index, "progress")];
  };
  assert.deepStrictEqual(after(TASKS.replace("- [ ] T004", "- [x] T004")), ["done", "4/4"]);
  assert.deepStrictEqual(after(TASKS.replace("- [ ] T004", "- [x] T004") + "\n- [ ] Write the docs\n"), ["in-progress", "4/5"]);
  assert.deepStrictEqual(after("- [ ] T001 Before any phase\n<!-- - [ ] T002 not yet -->\n"), ["in-progress", "0/1"]);
  assert.match(read(vault, INDEX), /\| \(no phase\) \| 0\/1 \|/);
  assert.deepStrictEqual(after("# Tasks\n"), ["specifying", undefined]);
  assert.deepStrictEqual(after(null), ["specifying", undefined]);
});

test("the user's text and frontmatter keys survive, and a second run changes nothing", () => {
  const vault = handVault({ api: feature("001-add") });
  run(vault);
  const file = path.join(vault, INDEX);
  const mine = read(file).replace("created: ", "aliases:\n  - adding\ncreated: ").replace("tags: [index, api]", "tags: [index, api, mine]")
    .replace("<!-- honeyspec:index-begin -->", "My notes.\n\n<!-- honeyspec:index-begin -->") + "\n## Mine\n\nMore.\n";
  fs.writeFileSync(file, mine);
  assert.match(run(vault).stdout, /up to date/);
  assert.strictEqual(read(file), mine);
  write(vault, { "api/specs/001-add/tasks.md": TASKS.replace("- [ ] T004", "- [X] T004") });
  assert.match(run(vault).stdout, /Updated/);
  assert.strictEqual(read(file), mine.replace("in-progress", "done").replace("3/4", "4/4").replace("| 1/2 |", "| 2/2 |"));
});

test("--dry-run writes nothing", () => {
  const vault = handVault({ api: feature("001-add") });
  const r = run(vault, "--dry-run");
  assert.match(r.stdout, /Nothing was written[\s\S]*Created[\s\S]*api - 001-add\.md/);
  assert.ok(!fs.existsSync(path.join(vault, INDEX)));
});

test("an index with CRLF line endings is not stale, and keeps them when it changes", () => {
  const vault = handVault({ api: feature("001-add") });
  run(vault);
  const file = path.join(vault, INDEX);
  fs.writeFileSync(file, read(file).replace(/\n/g, "\r\n"));
  assert.match(run(vault).stdout, /up to date/);
  write(vault, { "api/specs/001-add/tasks.md": TASKS.replace("- [ ] T004", "- [X] T004").replace(/\n/g, "\r\n") });
  run(vault);
  assert.strictEqual(field(read(file).replace(/\r\n/g, "\n"), "progress"), "4/4");
  assert.doesNotMatch(read(file), /[^\r]\n/);
});

test("an index without one pair of markers is left as it is, and the other features still get theirs", () => {
  const vault = handVault({ api: { ...feature("001-add"), ...feature("002-list") } });
  run(vault);
  const file = path.join(vault, INDEX);
  for (const broken of [read(file).replace("<!-- honeyspec:index-end -->\n", ""), read(file) + "<!-- honeyspec:index-begin -->\n", "# My own file\n"]) {
    fs.writeFileSync(file, broken);
    fs.rmSync(path.join(vault, "api/specs/002-list/api - 002-list.md"));
    const r = run(vault);
    assert.strictEqual(r.status, 1);
    assert.match(r.stdout, /To do by hand \(1\):\n {2}api\/specs\/001-add\/api - 001-add\.md was left/);
    assert.strictEqual(read(file), broken);
    assert.ok(fs.existsSync(path.join(vault, "api/specs/002-list/api - 002-list.md")));
  }
});

test("what a merge conflict leaves in an index goes away", () => {
  const vault = handVault({ api: feature("001-add") });
  run(vault);
  const file = path.join(vault, INDEX), good = read(file);
  fs.writeFileSync(file, good.replace("progress: 3/4", "<<<<<<< HEAD\nprogress: 1/4\n=======\nprogress: 2/4\n>>>>>>> other")
    .replace("## Progress", "<<<<<<< HEAD\n## Progress\n=======\n## Old\n>>>>>>> other"));
  run(vault);
  assert.strictEqual(read(file), good);
});

test("a renamed feature folder keeps its index, renamed, with the user's text", () => {
  const vault = handVault({ api: feature("001-add") });
  run(vault);
  fs.appendFileSync(path.join(vault, INDEX), "\nMine.\n");
  fs.renameSync(path.join(vault, "api/specs/001-add"), path.join(vault, "api/specs/001-create"));
  assert.match(run(vault).stdout, /api\/specs\/001-create\/api - 001-add\.md → api\/specs\/001-create\/api - 001-create\.md \(update the links to \[\[api - 001-add\]\]\)/);
  const index = read(vault, "api/specs/001-create/api - 001-create.md");
  assert.match(index, /^feature: 001-create$[\s\S]*^# 001-create$[\s\S]*Mine\.\n$/m);
  assert.ok(!fs.existsSync(path.join(vault, "api/specs/001-create/api - 001-add.md")));
  assert.match(run(vault).stdout, /up to date/);
});

test("only a direct child with one of Spec Kit's files is a feature, and a folder named by a number stays text", () => {
  const vault = handVault({ api: { "specs/archive/000-old/spec.md": "# Old\n", "specs/empty/notes.txt": "x", "specs/7/spec.md": "# Seven\n" } });
  assert.strictEqual(run(vault).status, 0);
  assert.deepStrictEqual(fs.readdirSync(path.join(vault, "api/specs"), { recursive: true }).filter((f) => /api - \d/.test(f)).map((f) => path.basename(f)), ["api - 7.md"]);
  assert.strictEqual(field(read(vault, "api/specs/7/api - 7.md"), "feature"), '"7"');
});

test("two repos with the same feature folder get indexes with different names", () => {
  const vault = handVault({ api: feature("001-add"), web: feature("001-add") });
  // From the vault folder, every repo.
  assert.strictEqual(node(vault, "index-notes.js").status, 0);
  assert.ok(fs.existsSync(path.join(vault, INDEX)));
  assert.ok(fs.existsSync(path.join(vault, "web/specs/001-add/web - 001-add.md")));
});

test("it runs from inside the repo, and refuses other folders and steer-mode vaults", () => {
  const vault = handVault({ api: feature("001-add"), web: feature("001-add") });
  assert.strictEqual(node(path.join(vault, "api", "docs"), "index-notes.js").status, 0);
  assert.ok(fs.existsSync(path.join(vault, INDEX)));
  const other = node(path.join(vault, "api"), "index-notes.js", "--repo", "../web");
  assert.strictEqual(other.status, 1);
  assert.match(other.stderr, /outside the current folder/);
  assert.match(run(handVault({ api: feature("001-add") }, "mattpocock")).stderr, /has no index notes/);
  assert.match(run(vault, "--feature", "009-none").stderr, /No feature 009-none/);
});
