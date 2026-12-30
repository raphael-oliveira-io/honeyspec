// What broke, or could break in silence, when features built apart were merged: each test crosses two of them.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { SCRIPTS, node, makeRepo, makeVault, commitAll } = require("./vault-helpers");
const { read, write, feature, observeVault, status } = require("./speckit-helpers");

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-together-"));
const ok = (r) => { assert.strictEqual(r.status, 0, r.stdout + r.stderr); return r.stdout; };
const git = (cwd, ...argv) => spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", "-c", "maintenance.auto=false", ...argv], { cwd, encoding: "utf8" });

test("setup messages + Spec Kit: an SDD without skills in its profile is never said to be installed", () => {
  const repo = tmp();
  const r = node(repo, "check-sdd.js", "--sdd", "speckit", "--repo", ".");
  assert.strictEqual(r.status, 1);
  assert.match(r.stdout, /GitHub Spec Kit is not set up in /);
  assert.match(r.stdout, /specify init --here/);
  assert.doesNotMatch(r.stdout, /skills are/);
});

test("setup messages + another SDD: a folder that is no git repo is refused before anything is written", () => {
  const dir = tmp();
  write(dir, { "openspec/changes/a/proposal.md": "# Why\n" });
  const r = node(dir, "scaffold.js", "hub", "--vault", ".", "--sdd", "custom", "--system", "Sys", "--folder", ".",
    "--sdd-name", "OpenSpec", "--features", "openspec/changes", "--spec-files", "proposal.md");
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /git init -b main/);
  assert.deepStrictEqual(fs.readdirSync(dir), ["openspec"]);
});

test("check at commit + index notes: a session in _Hub is told that its hook is missing", () => {
  const { vault } = observeVault({ api: feature("001-pay"), web: {} });
  commitAll(path.join(vault, "_Hub"), "2026-12-30T12:00:00Z");
  ok(node(vault, "validation.js", "choice", "--vault", ".", "--set", "pre-commit"));
  const session = (cwd) => spawnSync(process.execPath, [path.join(SCRIPTS, "session-start.js")], { cwd, encoding: "utf8", input: JSON.stringify({ session_id: "s", cwd }) }).stdout;
  for (const cwd of [vault, path.join(vault, "_Hub")]) assert.match(session(cwd), /_Hub is not in the vault format: the pre-commit hook this vault chose is missing/);
  assert.deepStrictEqual(status(vault)._Hub.states, ["missing-validation"]);
});

test("check at commit + Spec Kit: its files pass, a bad note is reported, and a staged epic is compared with the staged indexes", () => {
  const { vault } = observeVault({ api: feature("001-pay"), web: feature("001-pay") });
  for (const r of ["api", "web", "_Hub"]) {
    fs.rmSync(path.join(vault, r, ".git"), { recursive: true, force: true });
    commitAll(path.join(vault, r), "2026-12-30T12:00:00Z");
  }
  ok(node(vault, "validation.js", "choice", "--vault", ".", "--set", "pre-commit"));
  ok(node(vault, "validation.js", "install", "--vault", "."));
  const commit = (r) => { git(path.join(vault, r), "add", "-A"); return git(path.join(vault, r), "commit", "-q", "-m", "x"); };

  write(vault, { "api/specs/001-pay/spec.md": "# Changed\n" });
  let r = commit("api");
  assert.deepStrictEqual([r.status, r.stderr], [0, ""]);
  write(vault, { "api/docs/bad.md": "# Bad\n" });
  r = commit("api");
  assert.strictEqual(r.status, 0);
  assert.match(r.stderr, /docs\/bad\.md[\s\S]*Missing YAML frontmatter/);

  const epic = (features) => `---\nnote-type: epic\nproject: system\ntags: [epic, system]\ncreated: 2026-12-30\nfeatures: [${features}]\n---\n# pay\n\nBack to [[Sys]]\n`;
  write(vault, { "_Hub/epics/pay - epic.md": epic("api - 001-pay, web - 001-pay"), "_Hub/Sys.md": `${read(vault, "_Hub/Sys.md")}\n- [[pay - epic]]\n` });
  r = commit("_Hub");
  assert.deepStrictEqual([r.status, r.stderr], [0, ""]);
  write(vault, { "_Hub/epics/pay - epic.md": epic("api - 001-pay, web - 002-gone") });
  assert.match(commit("_Hub").stderr, /'features' lists "web - 002-gone"/);
});

test("check at commit + converting files: a missing hook does not stop the conversion, other problems do", () => {
  const vault = makeVault("api", "web");
  fs.rmSync(path.join(vault, "api", ".git"), { recursive: true });
  commitAll(path.join(vault, "api"), "2026-12-30T12:00:00Z");
  ok(node(vault, "validation.js", "choice", "--vault", ".", "--set", "pre-commit"));
  assert.deepStrictEqual(status(vault).api.states, ["missing-validation"]);
  const plan = () => node(vault, "convert-existing.js", "plan", "--vault", ".", "--folder", "api");
  ok(plan());
  const tracker = path.join(vault, "api", "docs", "agents", "issue-tracker.md");
  fs.writeFileSync(tracker, fs.readFileSync(tracker, "utf8").replace("Status history", "Status past"));
  const r = plan();
  assert.strictEqual(r.status, 1);
  assert.match(r.stdout + r.stderr, /vault blocks are outdated[\s\S]*update-vault first/);
  assert.doesNotMatch(r.stdout + r.stderr, /pre-commit/);
});

test("code docs + Spec Kit: its project notes are not offered the parts for module notes", () => {
  const { vault } = observeVault({ api: feature("001-pay"), web: {} });
  assert.doesNotMatch(ok(node(vault, "scaffold.js", "views", "--vault", ".", "--dry-run")), /Modules|Research|no-module-note/);
});

test("done review + history + body fields + module notes: one write gets all of them, in every agent's format", () => {
  const vault = makeVault("api", "web");
  const ticket = (st, body = "") => `---\nnote-type: ticket\nproject: api\ntags: [ticket, api]\ncreated: 2026-12-30\nfeature: f\nstatus: ${st}\nblocked-by: []\nstatus-history: ["ready-for-agent 2026-12-30"]\n---\n# 01\n\nBack to [[f - spec]]\n\n${body}`;
  const rel = "api/docs/specs/f/issues/f-01-x.md";
  write(vault, { [rel]: ticket("ready-for-agent"),
    "api/docs/specs/f/f - spec.md": "---\nnote-type: spec\nproject: api\ntags: [spec, api]\ncreated: 2026-12-30\nfeature: f\nstatus: ready-for-agent\n---\n# f\n\nBack to [[api]]\n\n## Tickets\n\n- [x] [[f-01-x]] · `done`\n" });
  fs.rmSync(path.join(vault, "api", ".git"), { recursive: true });
  commitAll(path.join(vault, "api"), "2026-12-30T12:00:00Z");
  write(vault, { [rel]: ticket("done", "Status: done\n"), "api/src/pay/a.js": "1\n" });
  const file = path.join(vault, rel), id = `${process.pid}-${Date.now()}`;
  const run = (script, argv, input) => JSON.parse(ok(spawnSync(process.execPath, [path.join(SCRIPTS, script), ...argv], { encoding: "utf8", input: JSON.stringify(input) })));
  const said = {
    claude: run("check-obsidian-note.js", [], { session_id: `a${id}`, tool_input: { file_path: file } }).hookSpecificOutput.additionalContext,
    codex: run("hook.js", ["PostToolUse"], { session_id: `b${id}`, cwd: vault, tool_input: { command: `*** Begin Patch\n*** Update File: ${rel}\n*** End Patch\n` } }).hookSpecificOutput.additionalContext,
    antigravity: run("hook.js", ["antigravity"], { conversationId: `c${id}`, result: "ok", toolCall: { name: "edit_file", args: { Path: file } } }).overwriteResult,
    copilot: run("hook.js", ["copilot"], { session_id: `d${id}`, cwd: vault, tool_name: "Edit", tool_input: { path: rel } }).additionalContext,
  };
  for (const [agent, text] of Object.entries(said))
    for (const part of [/status-history does not end with it/, /The body has "Status: done"/, /Done review: \[\[f-01-x\]\] is now done/, /Module notes:[\s\S]*`src\/pay`/]) assert.match(text, part, agent);
});

test("several repos: two of them cannot start with the same feature, whose notes would share their names", () => {
  const vault = makeVault("api", "web");
  const add = (repo, name) => node(vault, "scaffold.js", "project", "--vault", ".", "--repo", repo, "--project", repo, "--feature", name);
  makeRepo(path.join(vault, "shop"));
  const before = fs.readdirSync(path.join(vault, "shop"), { recursive: true }).sort();
  for (const name of ["f", "F"]) {
    const r = add("shop", name);
    assert.strictEqual(r.status, 1, r.stdout);
    assert.match(r.stderr, /api\/docs\/specs\/f\/f - brief\.md[\s\S]*Nothing was written/);
  }
  assert.deepStrictEqual(fs.readdirSync(path.join(vault, "shop"), { recursive: true }).sort(), before);
  ok(add("shop", "shop-f"));
  ok(add("api", "f"));
});

test("check at commit + Codex: when .git cannot be written, the user gets the command to run", { skip: process.platform === "win32" || process.getuid?.() === 0 }, () => {
  const vault = makeVault("api");
  commitAll(path.join(vault, "api"), "2026-12-30T12:00:00Z");
  ok(node(vault, "validation.js", "choice", "--vault", ".", "--set", "pre-commit"));
  const dir = path.join(vault, "api", ".git");
  fs.chmodSync(dir, 0o555);
  const r = node(vault, "validation.js", "install", "--vault", ".");
  fs.chmodSync(dir, 0o755);
  assert.strictEqual(r.status, 1);
  assert.match(r.stdout, /not installed: EACCES/);
  assert.match(r.stdout, /in their own terminal/);
  const command = /^node "(.+)" install --vault "(.+)"$/m.exec(r.stdout);
  ok(spawnSync(process.execPath, [command[1], "install", "--vault", command[2]], { cwd: vault, encoding: "utf8" }));
  assert.ok(fs.existsSync(path.join(dir, "honeyspec", "pre-commit")));
});

test("code docs + Matt's /code-review: the block every session loads says to save the report", () => {
  const vault = makeVault("api");
  assert.match(read(vault, "api/AGENTS.md"), /\/code-review[^\n]*saving its report as a note[^\n]*issue-tracker\.md/);
  assert.match(read(vault, "api/docs/agents/issue-tracker.md"), /Reviews/);
});
