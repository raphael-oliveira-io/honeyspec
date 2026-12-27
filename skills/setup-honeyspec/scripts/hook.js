#!/usr/bin/env node
// The note hook for agents other than Claude Code (which runs check-obsidian-note.js directly): reads the agent's
// hook input on stdin, finds the files the tool wrote, and runs the same note check on each.
//
// Usage: node hook.js <event name>
//   Codex:      PostToolUse, on apply_patch (its matcher also accepts Edit|Write). The paths are in the patch.
//   Gemini CLI: AfterTool, on write_file|replace. The path is tool_input.file_path, as in Claude Code.
// The event name is echoed back in hookSpecificOutput, as both agents expect. Exit codes match the Claude hook:
// 0 with context, or 2 with the problems on stderr when the vault uses `hook-mode: block`.

const fs = require("fs");
const path = require("path");
const { review, hookReply } = require("./check-obsidian-note");

// The files a tool call wrote, as absolute paths, from Claude-style input (tool_input.file_path) or from a Codex
// apply_patch (its "*** Add File:", "*** Update File:" and "*** Move to:" lines). Deleted files are left out.
function writtenFiles(input) {
  const cwd = input?.cwd || process.cwd();
  const ti = input?.tool_input || {};
  const files = [];
  if (typeof ti.file_path === "string") files.push(ti.file_path);
  const patch = typeof ti.command === "string" ? ti.command : typeof ti.input === "string" ? ti.input : typeof ti.patch === "string" ? ti.patch : "";
  for (const line of patch.split(/\r?\n/)) {
    const m = line.match(/^\*\*\* (?:Add File|Update File|Move to): (.+?)\s*$/);
    if (m) files.push(m[1]);
  }
  // An updated file that was then moved lives at its new path only.
  const moved = new Set();
  const lines = patch.split(/\r?\n/);
  lines.forEach((l, i) => {
    const u = l.match(/^\*\*\* Update File: (.+?)\s*$/);
    if (u && /^\*\*\* Move to: /.test(lines[i + 1] || "")) moved.add(u[1]);
  });
  return [...new Set(files.filter((f) => !moved.has(f)).map((f) => path.resolve(cwd, f)))]
    .filter((f) => f.toLowerCase().endsWith(".md") && fs.existsSync(f));
}

function main() {
  const eventName = process.argv[2] || "PostToolUse";
  let input;
  try { input = JSON.parse(fs.readFileSync(0, "utf8") || "{}"); } catch { return 0; }
  let reviews;
  try { reviews = writtenFiles(input).map((f) => review(f, input?.session_id)); } catch { return 0; }
  const reply = hookReply(reviews, eventName);
  if (reply.stderr) process.stderr.write(reply.stderr);
  if (reply.stdout) process.stdout.write(reply.stdout);
  return reply.code;
}

if (require.main === module) process.exit(main());

module.exports = { writtenFiles };
