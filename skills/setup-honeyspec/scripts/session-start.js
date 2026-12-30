#!/usr/bin/env node
// SessionStart hook of Claude Code, Codex, Antigravity and GitHub Copilot: when the session opens inside a vault, tells the agent which repos are out of
// the vault format and how to fix them (vault-status.js decides). It never blocks and says nothing when the
// vault is up to date or the session is outside a vault.
// Antigravity (run as `session-start.js antigravity`) takes the text in injectSteps, and its versions before 1.5.4
// name the session's folder only in workspacePaths.
// Copilot (run as `session-start.js copilot`) reads only a top-level additionalContext. When VS Code runs the hook itself (a plugin with no
// folder on disk), the session's folder is workingDirectory.

const fs = require("fs");
const { driftWarning } = require("./vault-status");

function main() {
  const antigravity = process.argv[2] === "antigravity";
  let cwd;
  try {
    const input = JSON.parse(fs.readFileSync(0, "utf8") || "{}");
    cwd = input.cwd || input.workingDirectory || input.workspacePaths?.[0];
  } catch { return 0; }
  if (!cwd) return 0;
  let warning = "";
  try { warning = driftWarning(cwd); } catch { return 0; }
  if (antigravity) {
    process.stdout.write(JSON.stringify(warning ? { injectSteps: [{ systemMessage: { systemMessage: warning } }] } : {}));
    return 0;
  }
  if (!warning) return 0;
  if (process.argv[2] === "copilot") {
    process.stdout.write(JSON.stringify({ additionalContext: warning }));
    return 0;
  }
  process.stdout.write(JSON.stringify({
    systemMessage: "honeyspec: some repos are out of the vault format",
    hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: warning },
  }));
  return 0;
}

process.exit(main());
