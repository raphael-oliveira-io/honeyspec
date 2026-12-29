// Runs the note hook as Claude Code does after a write, in vaults where a repo is out of the vault format.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { SCRIPTS, makeVault } = require("./vault-helpers");

let sessions = 0;
const newSession = () => `write-drift-${process.pid}-${Date.now()}-${++sessions}`;

// What the hook tells the agent after a write ("" when nothing), and its exit code.
function afterWrite(file, session) {
  const r = spawnSync(process.execPath, [path.join(SCRIPTS, "check-obsidian-note.js")], {
    input: JSON.stringify({ session_id: session, hook_event_name: "PostToolUse", tool_input: { file_path: file } }), encoding: "utf8",
  });
  const context = r.stdout ? JSON.parse(r.stdout).hookSpecificOutput.additionalContext : "";
  return { context, stderr: r.stderr, status: r.status };
}

function write(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return file;
}

function dropBlock(file) {
  fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace(/\n*<!-- honeyspec:begin -->[\s\S]*<!-- honeyspec:end -->\n?/, "\n"));
}

// A vault whose api repo lost its issue-tracker block, as after rerunning the SDD's own setup.
function driftedVault() {
  const vault = makeVault("api", "web");
  dropBlock(path.join(vault, "api", "docs", "agents", "issue-tracker.md"));
  return vault;
}

test("a write under .scratch/ in a drifted repo warns about the repo", () => {
  const vault = driftedVault();
  const { context, status } = afterWrite(write(path.join(vault, "api", ".scratch", "f", "spec.md"), "# spec\n"), newSession());
  assert.strictEqual(status, 0);
  assert.match(context, /api is not in the vault format/);
  assert.match(context, /\/honeyspec:update-vault/);
});

test("the warning comes once per repo per session, and again in a new session", () => {
  const vault = driftedVault();
  const session = newSession();
  const a = write(path.join(vault, "api", ".scratch", "f", "spec.md"), "# spec\n");
  const b = write(path.join(vault, "api", ".scratch", "f", "issues", "01-x.md"), "# 01\n");
  assert.match(afterWrite(a, session).context, /update-vault/);
  assert.strictEqual(afterWrite(b, session).context, "");
  assert.match(afterWrite(b, newSession()).context, /update-vault/);
});

test("a write in an up-to-date repo of the same vault says nothing about drift", () => {
  const vault = driftedVault();
  const { context } = afterWrite(write(path.join(vault, "web", ".scratch", "f", "spec.md"), "# spec\n"), newSession());
  assert.strictEqual(context, "");
});

test("with hook-mode: block, drift alone does not block", () => {
  const vault = driftedVault();
  const nc = path.join(vault, "_Hub", "Note-Conventions.md");
  fs.writeFileSync(nc, fs.readFileSync(nc, "utf8").replace(/^sdd:/m, "hook-mode: block\nsdd:"));
  const { context, status } = afterWrite(write(path.join(vault, "api", ".scratch", "f", "spec.md"), "# spec\n"), newSession());
  assert.strictEqual(status, 0);
  assert.match(context, /update-vault/);
});

test("a note-format problem and drift come together in one message", () => {
  const vault = driftedVault();
  const { context, status } = afterWrite(write(path.join(vault, "api", "docs", "loose.md"), "# no frontmatter\n"), newSession());
  assert.strictEqual(status, 0);
  assert.match(context, /frontmatter/i);
  assert.match(context, /update-vault/);
});

test("in Antigravity the drift warning comes once per conversation, after the tool's own result", () => {
  const vault = driftedVault();
  const file = write(path.join(vault, "api", ".scratch", "f", "spec.md"), "# spec\n");
  const conversationId = newSession();
  const after = () => JSON.parse(spawnSync(process.execPath, [path.join(SCRIPTS, "hook.js"), "antigravity"], {
    input: JSON.stringify({ conversationId, error: "", result: "Saved.", toolCall: { name: "write_file", args: { Path: file } } }), encoding: "utf8",
  }).stdout);
  assert.match(after().overwriteResult, /^Saved\.\n\nhoneyspec: api is not in the vault format/);
  assert.deepStrictEqual(after(), {});
});
