#!/usr/bin/env node
// Claude Code SessionStart hook: when the session opens inside a vault, tells the agent which repos are out of
// the vault format and how to fix them (vault-status.js decides). It never blocks and says nothing when the
// vault is up to date or the session is outside a vault.

const fs = require("fs");
const { driftWarning } = require("./vault-status");

function main() {
  let cwd;
  try { cwd = JSON.parse(fs.readFileSync(0, "utf8") || "{}").cwd; } catch { return 0; }
  if (!cwd) return 0;
  let warning = "";
  try { warning = driftWarning(cwd); } catch { return 0; }
  if (!warning) return 0;
  process.stdout.write(JSON.stringify({
    systemMessage: "honeyspec: some repos are out of the vault format",
    hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: warning },
  }));
  return 0;
}

process.exit(main());
