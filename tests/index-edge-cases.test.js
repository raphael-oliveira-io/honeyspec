// Cases found by reviewing and using index notes, one test each.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { SCRIPTS, node } = require("./vault-helpers");
const { TASKS, read, write, feature, handVault, observeVault, status } = require("./speckit-helpers");

const INDEX = "api/specs/001-add/api - 001-add.md";
const DONE = TASKS.replace("- [ ] T004", "- [X] T004");
const run = (vault, ...argv) => node(vault, "index-notes.js", "--repo", "api", ...argv);
const check = (vault, rel) => node(vault, "check-obsidian-note.js", path.join(vault, rel));

test("frontmatter lines of the user's below the script's own keys survive, whatever their keys look like", () => {
  const vault = handVault({ api: feature("001-add") });
  run(vault);
  const file = path.join(vault, INDEX);
  fs.writeFileSync(file, read(file).replace("progress: 3/4\n", "progress: 3/4\nresponsável: Ana\nnext step: call Bob\n# my comment\n"));
  write(vault, { "api/specs/001-add/tasks.md": DONE });
  run(vault);
  assert.match(read(file), /progress: 4\/4\nresponsável: Ana\nnext step: call Bob\n# my comment\ntags:/);
});

test("a merge conflict in a key of the user's is left for them", () => {
  const vault = handVault({ api: feature("001-add") });
  run(vault);
  const file = path.join(vault, INDEX);
  const broken = read(file).replace("created:", "<<<<<<< HEAD\nowner: Ana\n=======\nowner: Bob\n>>>>>>> other\ncreated:");
  fs.writeFileSync(file, broken);
  assert.strictEqual(run(vault).status, 1);
  assert.strictEqual(read(file), broken);
});

test("the setup goes on when docs/<Repo>.md is there but is no project note", () => {
  const { vault, out } = observeVault({ api: { "docs/api.md": "# API reference\n" } });
  assert.match(out, /To do by hand[\s\S]*'note-type: project' and 'project: api'/);
  assert.match(read(vault, "_Hub/Sys.md"), /\[\[api\]\]/);
  assert.ok(!fs.existsSync(path.join(vault, "api/specs")));
});

test("a file of the SDD's that cannot be read does not break the note check", (t) => {
  const vault = handVault({ api: { ...feature("001-add"), "docs/research.md": "---\nnote-type: note\nproject: api\ntags: [note]\ncreated: 2026-12-30\n---\n# R\n\nBack to [[api]]\n" } });
  try { fs.symlinkSync("nowhere.md", path.join(vault, "api/specs/001-add/research.md")); } catch { return t.skip("this system does not allow symlinks"); }
  const r = check(vault, "api/docs/research.md");
  assert.strictEqual(r.stderr, "");
  assert.match(r.stdout, /Never rename the files of GitHub Spec Kit/);
});

test("a feature folder renamed only in case keeps one index, with the new name", () => {
  const vault = handVault({ api: feature("001-Add") });
  run(vault);
  const root = path.join(vault, "api/specs");
  fs.renameSync(path.join(root, "001-Add"), path.join(root, "tmp"));
  fs.renameSync(path.join(root, "tmp"), path.join(root, "001-add"));
  const r = run(vault);
  assert.strictEqual(r.status, 0, r.stdout);
  assert.deepStrictEqual(fs.readdirSync(path.join(root, "001-add")).filter((f) => f.startsWith("api")), ["api - 001-add.md"]);
  assert.match(run(vault).stdout, /up to date/);
});

test("a project name in quotes stays out of the file names", () => {
  const vault = handVault({ api: feature("001-add") });
  const note = path.join(vault, "api/docs/api.md");
  fs.writeFileSync(note, read(note).replace("project: api", 'project: "api"'));
  assert.strictEqual(run(vault).status, 0);
  assert.ok(fs.existsSync(path.join(vault, INDEX)));
  assert.ok(!status(vault).api.states.some((s) => s.endsWith("-index")));
});

test("a checkbox in an indented code block is not a task", () => {
  const vault = handVault({ api: feature("001-add", { "specs/001-add/tasks.md": "- [x] T001 One\n\n  ```text\n  - [ ] T002 example\n  ```\n" }) });
  run(vault);
  assert.match(read(vault, INDEX), /^progress: 1\/1$/m);
});

test("a feature folder called specs does not share the project index's name, and one with # is not a broken link", () => {
  const vault = handVault({ api: { ...feature("specs"), ...feature("fix#12") } });
  assert.strictEqual(run(vault).status, 0);
  assert.ok(fs.existsSync(path.join(vault, "api/specs/specs/api - specs (feature).md")));
  assert.match(read(vault, "api/specs/api - specs.md"), /\| `fix#12` \| in-progress/);
});

test("the index of an archived feature goes, and one with the user's text waits for them", () => {
  const vault = handVault({ api: { ...feature("001-add"), ...feature("002-list") } });
  run(vault);
  fs.appendFileSync(path.join(vault, "api/specs/002-list/api - 002-list.md"), "\nMine.\n");
  fs.mkdirSync(path.join(vault, "api/specs/archive"));
  for (const f of ["001-add", "002-list"]) fs.renameSync(path.join(vault, "api/specs", f), path.join(vault, "api/specs/archive", f));
  assert.deepStrictEqual(status(vault).api.states.filter((s) => s.endsWith("-index")), ["stale-index", "damaged-index"]);
  const r = run(vault);
  assert.strictEqual(r.status, 1);
  assert.match(r.stdout, /Deleted \(1\):\n {2}api\/specs\/archive\/001-add\/api - 001-add\.md[\s\S]*To do by hand \(1\):\n {2}api\/specs\/archive\/002-list\/api - 002-list\.md was left as it is: it belongs to no feature/);
  assert.match(read(vault, "api/specs/archive/002-list/api - 002-list.md"), /Mine/);
  assert.strictEqual(read(vault, "api/specs/archive/001-add/spec.md"), feature("001-add")["specs/001-add/spec.md"]);
});

test("the warning comes back in the same session after an update, also when the index is the same as before", () => {
  const { vault } = observeVault({ api: feature("001-add") });
  const file = path.join(vault, "api/specs/001-add/tasks.md"), session = `edge-${process.pid}-${Date.now()}`;
  const hook = () => spawnSync(process.execPath, [path.join(SCRIPTS, "check-obsidian-note.js")], { encoding: "utf8", input: JSON.stringify({ session_id: session, tool_input: { file_path: file } }) }).stdout;
  for (const text of [DONE, TASKS, DONE]) {
    fs.writeFileSync(file, text);
    assert.match(hook(), /out of date/);
    assert.strictEqual(hook(), "");
    run(vault);
  }
});

test("a full conversion plan says why it refuses, also with a stale index", () => {
  const { vault } = observeVault({ api: feature("001-add") });
  fs.writeFileSync(path.join(vault, "api/specs/001-add/tasks.md"), DONE);
  assert.match(node(vault, "convert-existing.js", "plan", "--vault", ".", "--folder", "api").stderr, /^GitHub Spec Kit keeps its own file format/);
});

test("a custom SDD's other files are left alone, and an edited profile.json works", () => {
  const vault = fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-custom-"));
  write(vault, { "api/.git/x": "", "api/openspec/specs/auth/spec.md": "# Auth\n", "api/openspec/changes/a/proposal.md": "# A\n", "api/openspec/other/b/proposal.md": "# B\n" });
  const ok = (r) => assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  ok(node(vault, "scaffold.js", "hub", "--vault", ".", "--sdd", "custom", "--system", "Sys", "--folder", "api", "--sdd-name", "OpenSpec", "--features", "openspec/changes", "--spec-files", "proposal.md"));
  ok(node(vault, "scaffold.js", "project", "--vault", ".", "--repo", "api", "--project", "api"));
  assert.strictEqual(check(vault, "api/openspec/specs/auth/spec.md").stdout, "");
  const profile = JSON.parse(read(vault, "_Hub/profile.json"));
  profile.features = { folder: "openspec/other/", files: ["proposal.md", ""] };
  delete profile.validation;
  write(vault, { "_Hub/profile.json": JSON.stringify(profile) });
  ok(node(vault, "index-notes.js"));
  assert.ok(fs.existsSync(path.join(vault, "api/openspec/other/b/api - b.md")));
  assert.ok(!status(vault).api.states.includes("no-sdd"));
  assert.strictEqual(check(vault, "api/openspec/other/b/proposal.md").stdout, "");
  profile.features.files = [""];
  write(vault, { "_Hub/profile.json": JSON.stringify(profile) });
  assert.match(node(vault, "index-notes.js").stderr, /cannot be used/);
});

test("the index of an archived feature waits for the user when they changed its title, tags or frontmatter", () => {
  const changes = {
    "001-title": (t) => t.replace("# 001-title\n", "# Add item: agreed with Ana\n"),
    "002-tags": (t) => t.replace("tags: [index, api]", "tags: [index, api, urgent]"),
    "003-comment": (t) => t.replace("status: in-progress", "status: in-progress\n# ask Ana"),
    "004-list": (t) => t.replace("tags: [index, api]", "tags:\n  - index\n  - api"),
    "005-same": (t) => t,
    "2026": (t) => t,
  };
  const vault = handVault({ api: Object.assign({}, ...Object.keys(changes).map((f) => feature(f))) });
  run(vault);
  fs.mkdirSync(path.join(vault, "api/specs/archive"));
  const at = (f) => `api/specs/archive/${f}/api - ${f}.md`;
  for (const [f, change] of Object.entries(changes)) {
    fs.renameSync(path.join(vault, "api/specs", f), path.join(vault, "api/specs/archive", f));
    const before = read(vault, at(f));
    fs.writeFileSync(path.join(vault, at(f)), change(before));
  }
  assert.strictEqual(run(vault).status, 1);
  assert.deepStrictEqual(Object.keys(changes).filter((f) => fs.existsSync(path.join(vault, at(f)))), ["001-title", "002-tags", "003-comment"]);
});

test("the project note never takes the name of one of the SDD's files", () => {
  const files = { ...feature("001-add"), "specs/001-add/contracts/api.md": "# API\n" };
  assert.throws(() => observeVault({ api: files }), /like api\/specs\/001-add\/contracts\/api\.md[\s\S]*--repo name \(for example api-project\) and pass --folder api\./);
  const { vault } = observeVault({ web: files });
  const again = (...argv) => node(vault, "scaffold.js", "project", "--vault", ".", "--repo", "web", "--project", "web", ...argv);
  write(vault, { "web/specs/001-add/contracts/web.md": "# Web\n" });
  assert.strictEqual(again().status, 0, "a repo that is set up already can be repaired");
});
