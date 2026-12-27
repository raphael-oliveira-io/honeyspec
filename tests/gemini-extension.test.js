// Builds the Gemini CLI extension into a temp folder and checks what Gemini CLI reads from it.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const ROOT = path.join(__dirname, "..");
const TOOL = path.join(ROOT, "tools", "gemini-extension.js");

test("the Gemini extension carries the skills, the profiles and Gemini's own hooks", () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-gemini-"));
  const r = spawnSync(process.execPath, [TOOL, "--out", out], { encoding: "utf8" });
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  const dir = path.join(out, "gemini-extension");
  const plugin = JSON.parse(fs.readFileSync(path.join(ROOT, ".claude-plugin", "plugin.json"), "utf8"));
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, "gemini-extension.json"), "utf8"));
  assert.strictEqual(manifest.name, plugin.name);
  assert.strictEqual(manifest.version, plugin.version);
  for (const f of ["skills/setup-honeyspec/SKILL.md", "skills/update-vault/SKILL.md", "skills/setup-honeyspec/profiles/mattpocock/profile.json"])
    assert.ok(fs.existsSync(path.join(dir, f)), f);

  // Only events Gemini CLI knows, and every command runs a script that is in the extension.
  const hooks = JSON.parse(fs.readFileSync(path.join(dir, "hooks", "hooks.json"), "utf8")).hooks;
  assert.deepStrictEqual(Object.keys(hooks).sort(), ["AfterTool", "SessionStart"]);
  for (const group of Object.values(hooks)) for (const h of group[0].hooks) {
    const script = h.command.match(/\$\{extensionPath\}(.+?\.js)/)[1].replace(/\$\{\/\}/g, "/");
    assert.ok(fs.existsSync(path.join(dir, script)), script);
  }
  assert.ok(fs.statSync(path.join(out, "honeyspec-gemini.tar.gz")).size > 0);
});
