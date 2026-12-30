// The plugin manifests for each agent agree, and every hook points at a script that exists.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const json = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8"));

test("every agent's manifest carries the same name and version", () => {
  const claude = json(".claude-plugin/plugin.json");
  const codex = json(".codex-plugin/plugin.json");
  const antigravity = json(".antigravity-plugin/plugin.json");
  const copilot = json(".plugin/plugin.json");
  const listed = json(".claude-plugin/marketplace.json").plugins.find((p) => p.name === claude.name);
  assert.strictEqual(codex.name, claude.name);
  assert.strictEqual(codex.version, claude.version);
  assert.strictEqual(antigravity.name, claude.name);
  assert.strictEqual(antigravity.version, claude.version);
  assert.strictEqual(copilot.name, claude.name);
  assert.strictEqual(copilot.version, claude.version);
  assert.strictEqual(listed.version, claude.version);
  // The setup skill carries its version too, because `npx skills` copies only the skill folders.
  assert.strictEqual(json("skills/setup-honeyspec/package.json").version, claude.version);
});

test("every hook command of every agent runs a script that exists", () => {
  const codex = json(".codex-plugin/plugin.json");
  for (const file of ["hooks/hooks.json", codex.hooks, "hooks.json", ".plugin/plugin.json"]) {
    const scripts = JSON.stringify(json(file)).match(/skills\/setup-honeyspec\/scripts\/[\w-]+\.js/g);
    assert.ok(scripts && scripts.length, file);
    for (const s of scripts) assert.ok(fs.existsSync(path.join(ROOT, s)), `${file}: ${s}`);
  }
});

test("Antigravity's hooks use its own events, tool names and paths from the plugin's root", () => {
  const [check, start] = Object.values(json("hooks.json"));
  assert.strictEqual(check.PostToolUse[0].matcher, "write_file|edit_file");
  // SessionStart takes the commands directly, with no matcher group.
  for (const h of [check.PostToolUse[0].hooks[0], start.SessionStart[0]]) {
    assert.strictEqual(h.type, "command");
    assert.match(h.command, /^node \.\/skills\/setup-honeyspec\/scripts\/[\w-]+\.js antigravity$/);
  }
});

// VS Code reads hooks/hooks.json (Claude Code's) before a hooks path in this manifest, and Copilot CLI ignores a
// nested { hooks: {...} }, so the events sit directly in the manifest. Neither passes a hook's `args` on.
test("Copilot's hooks are written in its manifest, as plain commands from the plugin's root", () => {
  const { hooks } = json(".plugin/plugin.json");
  assert.deepStrictEqual(Object.keys(hooks), ["PostToolUse", "SessionStart"]);
  // Copilot matches the Claude names of its tools: create is Write, and edit and apply_patch are Edit.
  assert.strictEqual(hooks.PostToolUse[0].matcher, "Write|Edit");
  for (const [{ hooks: [h] }] of Object.values(hooks)) {
    assert.match(h.command, /^node "\$\{PLUGIN_ROOT\}\/skills\/setup-honeyspec\/scripts\/[\w-]+\.js" copilot$/);
    assert.strictEqual(h.args, undefined);
  }
});

test("every SKILL.md fits in what Antigravity loads: the first 24000 bytes of the body", () => {
  const skills = path.join(ROOT, "skills");
  for (const name of fs.readdirSync(skills)) {
    // Counted with Windows line endings, as git may check the file out there.
    const text = fs.readFileSync(path.join(skills, name, "SKILL.md"), "utf8").replace(/\r?\n/g, "\r\n");
    const body = text.replace(/^---\r\n[\s\S]*?\r\n---\r\n/, "");
    assert.ok(Buffer.byteLength(body) < 24000, `${name}: ${Buffer.byteLength(body)} bytes`);
  }
});
