// Index notes that fall behind: what the note hook, the session start and vault status say, and how they are fixed.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { SCRIPTS, node, makeVault } = require("./vault-helpers");
const { TASKS, read, write, feature, observeVault, status } = require("./speckit-helpers");

let sessions = 0;
const newSession = () => `index-drift-${process.pid}-${Date.now()}-${++sessions}`;
const hook = (script, input) => {
  const r = spawnSync(process.execPath, [path.join(SCRIPTS, script)], { input: JSON.stringify(input), encoding: "utf8" });
  return { status: r.status, stderr: r.stderr, context: r.stdout ? JSON.parse(r.stdout).hookSpecificOutput.additionalContext : "" };
};
const afterWrite = (file, session = newSession()) => hook("check-obsidian-note.js", { session_id: session, tool_input: { file_path: file } });
const atStart = (cwd) => hook("session-start.js", { cwd }).context;
const DONE = TASKS.replace("- [ ] T004", "- [X] T004");
const tasks = (vault) => path.join(vault, "api/specs/001-add/tasks.md");

test("ticking a task warns that the index is out of date, with a command that fixes it", () => {
  const { vault } = observeVault({ api: feature("001-add") });
  assert.strictEqual(afterWrite(tasks(vault)).context, "");
  fs.writeFileSync(tasks(vault), DONE);
  const before = read(vault, "api/specs/001-add/api - 001-add.md");
  const { context, status: code } = afterWrite(tasks(vault));
  assert.strictEqual(code, 0);
  assert.match(context, /\[\[api - 001-add\]\] and \[\[api - specs\]\] are out of date/);
  assert.doesNotMatch(context, /update-vault|Fix the note/);
  assert.strictEqual(read(vault, "api/specs/001-add/api - 001-add.md"), before, "the hook writes nothing");
  const [, script, repo] = context.match(/node "([^"]+)" --repo "([^"]+)"/);
  assert.strictEqual(spawnSync(process.execPath, [script, "--repo", repo], { cwd: path.join(vault, "api") }).status, 0);
  assert.strictEqual(afterWrite(tasks(vault)).context, "");
});

test("the warning comes once per session until the index is written again", () => {
  const { vault } = observeVault({ api: feature("001-add") });
  const session = newSession();
  fs.writeFileSync(tasks(vault), TASKS.replace("- [X] T003", "- [ ] T003"));
  assert.match(afterWrite(tasks(vault), session).context, /out of date/);
  fs.writeFileSync(tasks(vault), DONE);
  assert.strictEqual(afterWrite(tasks(vault), session).context, "");
  assert.match(afterWrite(tasks(vault)).context, /out of date/);
  node(vault, "index-notes.js");
  fs.writeFileSync(tasks(vault), TASKS);
  assert.match(afterWrite(tasks(vault), session).context, /out of date/);
});

test("with hook-mode: block a stale index does not block", () => {
  const { vault } = observeVault({ api: feature("001-add") });
  const nc = path.join(vault, "_Hub", "Note-Conventions.md");
  fs.writeFileSync(nc, read(nc).replace(/^sdd:/m, "hook-mode: block\nsdd:"));
  fs.writeFileSync(tasks(vault), DONE);
  const r = afterWrite(tasks(vault));
  assert.deepStrictEqual([r.status, r.stderr], [0, ""]);
  assert.match(r.context, /out of date/);
});

test("a new feature, a file that is not markdown and a write outside specs/", () => {
  const { vault } = observeVault({ api: feature("001-add") });
  write(vault, { "api/specs/002-list/spec.md": "# List\n" });
  assert.match(afterWrite(path.join(vault, "api/specs/002-list/spec.md")).context, /\[\[api - 002-list\]\]/);
  assert.strictEqual(afterWrite(path.join(vault, "api/docs/api.md")).context, "");
  node(vault, "index-notes.js");
  write(vault, { "api/specs/001-add/contracts/more.yaml": "x\n" });
  assert.match(afterWrite(path.join(vault, "api/specs/001-add/contracts/more.yaml")).context, /\[\[api - 001-add\]\] is out of date/);
});

test("vault status tells missing, stale and damaged indexes apart, and the script fixes the first two", () => {
  const { vault } = observeVault({ api: { ...feature("001-add"), ...feature("002-list"), ...feature("003-del") }, web: {} });
  const index = (f) => path.join(vault, `api/specs/${f}/api - ${f}.md`);
  fs.rmSync(index("001-add"));
  write(vault, { "api/specs/002-list/research.md": "# R\n" });
  fs.writeFileSync(index("003-del"), read(index("003-del")).replace("<!-- honeyspec:index-end -->", ""));
  const s = status(vault);
  assert.deepStrictEqual(s.api.states, ["missing-index", "stale-index", "damaged-index"]);
  assert.deepStrictEqual(s.api.indexes, [
    { file: "specs/001-add/api - 001-add.md", state: "missing" }, { file: "specs/002-list/api - 002-list.md", state: "stale" },
    { file: "specs/003-del/api - 003-del.md", state: "damaged" }]);
  assert.deepStrictEqual(s.web.states, ["up-to-date"]);
  assert.strictEqual(node(vault, "index-notes.js", "--repo", "api").status, 1);
  assert.deepStrictEqual(status(vault).api.states, ["damaged-index"]);
  fs.rmSync(index("003-del"));
  assert.strictEqual(node(vault, "index-notes.js", "--repo", "api").status, 0);
  assert.deepStrictEqual(status(vault).api.states, ["up-to-date"]);
  fs.rmSync(path.join(vault, "web/specs/web - specs.md"));
  assert.deepStrictEqual(status(vault).web.states, ["missing-index"]);
});

test("a session start in the repo or the vault names the index and the command, apart from the vault format", () => {
  const { vault } = observeVault({ api: feature("001-add"), web: {} });
  assert.strictEqual(atStart(vault), "");
  fs.writeFileSync(tasks(vault), DONE);
  for (const dir of [vault, path.join(vault, "api")]) {
    assert.match(atStart(dir), /^honeyspec: The index notes of api are out of date \(specs\/001-add\/api - 001-add\.md, specs\/api - specs\.md\)\. Tell the user, and if they agree run: node "/);
    assert.doesNotMatch(atStart(dir), /update-vault/);
  }
  assert.strictEqual(atStart(path.join(vault, "web")), "");
  fs.rmSync(path.join(vault, "api/AGENTS.md"));
  assert.match(atStart(vault), /api is not in the vault format: the vault blocks are missing \(AGENTS\.md\)\.[\s\S]*update-vault[\s\S]*index notes of api/);
});

test("a steer-mode vault never has index states", () => {
  const s = status(makeVault("api"));
  assert.deepStrictEqual([s.api.states, s.api.indexes], [["up-to-date"], []]);
});
