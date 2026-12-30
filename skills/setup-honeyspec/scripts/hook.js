#!/usr/bin/env node
// The note hook for agents other than Claude Code (which runs check-obsidian-note.js directly): reads the agent's
// hook input on stdin, finds the files the tool wrote, and runs the same note check on each.
//
// Usage: node hook.js <event name>|antigravity|copilot
//   Codex: PostToolUse, on apply_patch (its matcher also accepts Edit|Write). The paths are in the patch.
//   Antigravity: PostToolUse, on write_file|edit_file, run as `hook.js antigravity`. The path is toolCall.args.Path.
//   It reads a hook's text only from overwriteResult, which replaces the tool's own result, so the answer is that result
//   followed by the problems ({} when there are none). It ignores a hook that fails, so `hook-mode: block` only warns.
//   overwriteResult needs Antigravity CLI 1.5.21, and the tool's result reaches the hook from 1.5.22.
//   GitHub Copilot: PostToolUse, run as `hook.js copilot`. The CLI, and VS Code's Copilot harness for a plugin in a folder on
//   disk, send tool_input and cwd. For a plugin with no such folder, VS Code runs the hook itself and sends toolArgs and
//   workingDirectory. VS Code's deprecated Local harness is not supported. The path is in `path` (it may be relative), or the tool input is the text of an apply_patch.
//   It reads only a top-level additionalContext and shows the agent nothing from a hook that fails, so `hook-mode: block` only warns.
// The event name is echoed back in hookSpecificOutput, as Codex expects. Exit codes match the Claude hook:
// 0 with context, or 2 with the problems on stderr when the vault uses `hook-mode: block`.

const fs = require("fs");
const path = require("path");
const { review, hookReply, contextText } = require("./check-obsidian-note");

// The files an apply_patch wrote (Codex, and Copilot with GPT-5 models), as absolute paths (its "*** Add File:", "*** Update File:" and "*** Move to:" lines). Deleted files are left out.
function writtenFiles(input) {
  const cwd = input?.cwd || process.cwd();
  const ti = input?.tool_input || {};
  const files = [];
  const patch = typeof ti === "string" ? ti : typeof ti.command === "string" ? ti.command : typeof ti.input === "string" ? ti.input : typeof ti.patch === "string" ? ti.patch : "";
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

// Antigravity's answer to one file write.
function antigravityReply(input) {
  const file = input?.toolCall?.args?.Path;
  // A failed write keeps its error message.
  if (typeof file !== "string" || input.error || !path.isAbsolute(file)) return {};
  const text = contextText([review(file, input.conversationId)]);
  return text ? { overwriteResult: [input.result, text].filter(Boolean).join("\n\n") } : {};
}

// Copilot's answer to one file write.
function copilotReply(input) {
  const cwd = input.cwd || input.workingDirectory || process.cwd();
  let args = input.tool_input ?? input.toolArgs;
  // The camelCase input may carry the arguments as JSON text; a patch is text that is not JSON.
  if (typeof args === "string") try { args = JSON.parse(args); } catch {}
  // When VS Code runs the hook itself it ignores the matcher, so a file that was only read must not be checked.
  const tool = input.tool_name || input.toolName;
  if (!/^(Write|Edit|create|edit|str_replace_editor|apply_patch)$/.test(tool || "")) return {};
  const files = typeof args?.path === "string" ? [path.resolve(cwd, args.path)] : writtenFiles({ cwd, tool_input: args });
  const session = input.session_id || input.sessionId;
  const text = contextText(files.map((f) => review(f, session)));
  return text ? { additionalContext: text } : {};
}

function main() {
  const translate = { antigravity: antigravityReply, copilot: copilotReply }[process.argv[2]];
  if (translate) {
    let reply = {};
    try { reply = translate(JSON.parse(fs.readFileSync(0, "utf8") || "{}")); } catch {}
    process.stdout.write(JSON.stringify(reply));
    return 0;
  }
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
