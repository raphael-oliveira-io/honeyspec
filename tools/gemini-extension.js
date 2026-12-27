#!/usr/bin/env node
// Builds the Gemini CLI extension from this repo: dist/gemini-extension/ and dist/honeyspec-gemini.tar.gz.
//
// Gemini CLI reads its hooks only from hooks/hooks.json, which in this repo holds the Claude Code hooks, so the
// extension is a separate folder: the same skills (profiles included), a gemini-extension.json and Gemini's own hooks.
// The release workflow attaches the archive to each GitHub release, and `gemini extensions install
// https://github.com/raphael-oliveira-io/honeyspec` installs a release's single asset before it would clone the repo.
//
// Usage: node tools/gemini-extension.js [--out <dir>]   (default: dist/ in the repo)

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const ARCHIVE = "honeyspec-gemini.tar.gz";
const SCRIPTS = "${extensionPath}${/}skills${/}setup-honeyspec${/}scripts${/}";

// Gemini's hooks: the same scripts as in Claude Code. hook.js reads Gemini's write_file|replace input. Timeouts are ms.
const HOOKS = {
  description: "Gemini CLI hooks for Honeyspec. Same checks as in Claude Code: a warning at session start when a vault repo is out of the vault format, and a check of every note written inside an opt-in vault.",
  hooks: {
    AfterTool: [{
      matcher: "write_file|replace",
      hooks: [{ type: "command", name: "honeyspec-note-check", command: `node "${SCRIPTS}hook.js" AfterTool`, timeout: 10000 }],
    }],
    SessionStart: [{
      hooks: [{ type: "command", name: "honeyspec-session-start", command: `node "${SCRIPTS}session-start.js"`, timeout: 10000 }],
    }],
  },
};

function build(out) {
  const plugin = JSON.parse(fs.readFileSync(path.join(ROOT, ".claude-plugin", "plugin.json"), "utf8"));
  const dir = path.join(out, "gemini-extension");
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(path.join(dir, "hooks"), { recursive: true });
  for (const p of ["skills", "LICENSE", "CREDITS.md"]) fs.cpSync(path.join(ROOT, p), path.join(dir, p), { recursive: true });
  const manifest = { name: plugin.name, version: plugin.version, description: plugin.description };
  fs.writeFileSync(path.join(dir, "gemini-extension.json"), JSON.stringify(manifest, null, 2) + "\n");
  fs.writeFileSync(path.join(dir, "hooks", "hooks.json"), JSON.stringify(HOOKS, null, 2) + "\n");
  const archive = path.join(out, ARCHIVE);
  fs.rmSync(archive, { force: true });
  // The files sit at the archive's root, where Gemini CLI looks for gemini-extension.json.
  execFileSync("tar", ["-czf", archive, "-C", dir, "."]);
  return { dir, archive };
}

function main() {
  const i = process.argv.indexOf("--out");
  const out = path.resolve(i === -1 ? path.join(ROOT, "dist") : process.argv[i + 1]);
  const { dir, archive } = build(out);
  console.log(`Gemini CLI extension in ${dir}\nArchive: ${archive}`);
  return 0;
}

if (require.main === module) process.exit(main());

module.exports = { build, HOOKS, ARCHIVE };
