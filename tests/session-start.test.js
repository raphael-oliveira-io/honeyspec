// Runs the SessionStart hook as Claude Code does (JSON on stdin) in throwaway vaults.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { SCRIPTS, makeRepo, makeVault } = require("./vault-helpers");

// The context the hook gives the agent when a session opens in cwd ("" when it says nothing), and its exit code.
function sessionStart(cwd) {
  const r = spawnSync(process.execPath, [path.join(SCRIPTS, "session-start.js")], {
    input: JSON.stringify({ hook_event_name: "SessionStart", session_id: "s1", cwd, source: "startup" }), encoding: "utf8",
  });
  const context = r.stdout ? JSON.parse(r.stdout).hookSpecificOutput.additionalContext : "";
  return { context, status: r.status };
}

function dropBlock(file) {
  fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace(/\n*<!-- honeyspec:begin -->[\s\S]*<!-- honeyspec:end -->\n?/, "\n"));
}

test("a session inside a drifted repo is told what is wrong and to run update-vault from the vault folder", () => {
  const vault = makeVault("api", "web");
  dropBlock(path.join(vault, "api", "docs", "agents", "domain.md"));
  const { context, status } = sessionStart(path.join(vault, "api"));
  assert.strictEqual(status, 0);
  assert.match(context, /api/);
  assert.match(context, /docs\/agents\/domain\.md/);
  assert.match(context, /open a session in the vault folder/i);
  assert.match(context, /\/honeyspec:update-vault/);
  assert.doesNotMatch(context, /web/, "only this repo is reported");
});

test("Antigravity gets the warning in injectSteps, also when only workspacePaths names the folder", () => {
  const vault = makeVault("api", "web");
  dropBlock(path.join(vault, "api", "docs", "agents", "domain.md"));
  const start = (input) => {
    const r = spawnSync(process.execPath, [path.join(SCRIPTS, "session-start.js"), "antigravity"], { input: JSON.stringify(input), encoding: "utf8" });
    assert.strictEqual(r.status, 0);
    return r.stdout;
  };
  const api = path.join(vault, "api");
  const expected = { injectSteps: [{ systemMessage: { systemMessage: sessionStart(api).context } }] };
  assert.deepStrictEqual(JSON.parse(start({ hookEventName: "SessionStart", cwd: api, workspacePaths: [api] })), expected);
  assert.deepStrictEqual(JSON.parse(start({ workspacePaths: [api] })), expected);
  assert.deepStrictEqual(JSON.parse(start({ workspacePaths: [path.join(vault, "web")] })), {});
});

test("Copilot gets the warning in a top-level additionalContext, from the CLI and from VS Code", () => {
  const vault = makeVault("api", "web");
  dropBlock(path.join(vault, "api", "docs", "agents", "domain.md"));
  const start = (input) => {
    const r = spawnSync(process.execPath, [path.join(SCRIPTS, "session-start.js"), "copilot"], { input: JSON.stringify(input), encoding: "utf8" });
    assert.strictEqual(r.status, 0);
    return r.stdout;
  };
  const api = path.join(vault, "api");
  const expected = { additionalContext: sessionStart(api).context };
  assert.deepStrictEqual(JSON.parse(start({ hook_event_name: "SessionStart", cwd: api })), expected);
  assert.deepStrictEqual(JSON.parse(start({ sessionId: "s", workingDirectory: api })), expected);
  assert.strictEqual(start({ cwd: path.join(vault, "web") }), "");
});

test("a session inside a repo without the SDD gets the SDD's missing steps", () => {
  const vault = makeVault("api");
  fs.mkdirSync(path.join(vault, "bare", ".git"), { recursive: true });
  const { context } = sessionStart(path.join(vault, "bare"));
  assert.match(context, /setup-matt-pocock-skills/);
  assert.doesNotMatch(context, /update-vault/);
});

test("a session in the vault folder lists one line per repo that needs attention", () => {
  const vault = makeVault("api", "web", "ok");
  dropBlock(path.join(vault, "api", "docs", "agents", "domain.md"));
  makeRepo(path.join(vault, "new"));
  const { context, status } = sessionStart(vault);
  assert.strictEqual(status, 0);
  const lines = context.split("\n").filter((l) => l.startsWith("- "));
  assert.strictEqual(lines.length, 2, context);
  assert.match(context, /- api/);
  assert.match(context, /- new/);
  assert.match(context, /\/honeyspec:update-vault/);
});

test("in a single-repo vault the warning says to run update-vault here", () => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-session-"));
  makeRepo(repo);
  const run = (...argv) => spawnSync(process.execPath, [path.join(SCRIPTS, "scaffold.js"), ...argv], { cwd: repo });
  run("hub", "--vault", ".", "--sdd", "mattpocock", "--system", "Sys", "--glossary", "GLOSSARY");
  run("project", "--vault", ".", "--repo", "App", "--project", "app", "--feature", "f", "--folder", ".");
  dropBlock(path.join(repo, "docs", "agents", "domain.md"));
  const { context } = sessionStart(path.join(repo, "docs"));
  assert.match(context, /run \/honeyspec:update-vault here/i);
});

test("an up-to-date vault and a folder outside any vault get no message", () => {
  const vault = makeVault("api");
  assert.deepStrictEqual(sessionStart(path.join(vault, "api")), { context: "", status: 0 });
  assert.deepStrictEqual(sessionStart(vault), { context: "", status: 0 });
  assert.deepStrictEqual(sessionStart(os.tmpdir()), { context: "", status: 0 });
});

test("hook-mode: block does not make drift block the session", () => {
  const vault = makeVault("api");
  const nc = path.join(vault, "_Hub", "Note-Conventions.md");
  fs.writeFileSync(nc, fs.readFileSync(nc, "utf8").replace(/^sdd:/m, "hook-mode: block\nsdd:"));
  dropBlock(path.join(vault, "api", "docs", "agents", "domain.md"));
  const { context, status } = sessionStart(path.join(vault, "api"));
  assert.strictEqual(status, 0);
  assert.match(context, /update-vault/);
});

test("the plugin registers the hook on SessionStart", () => {
  const hooks = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "hooks", "hooks.json"), "utf8")).hooks;
  assert.ok(hooks.SessionStart.some((h) => h.hooks.some((c) => c.args.some((x) => /session-start\.js$/.test(x)))));
});
