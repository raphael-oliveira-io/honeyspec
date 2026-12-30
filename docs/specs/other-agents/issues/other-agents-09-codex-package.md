---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-12-29
feature: other-agents
status: done
blocked-by: ["[[other-agents-04-checks-apart-from-claude-io]]"]
---
# 09: Codex package

Back to [[other-agents - spec]]

Built before this ticket was written, and recorded here in the review of 2026-12-29.

**What was built:** Honeyspec installs in Codex as a plugin with its own hooks.
- `.codex-plugin/plugin.json` points at the shared skills and at `hooks/codex-hooks.json`.
- The note check reads every note from an `apply_patch`, with paths relative to the session's folder. A moved note is checked at its new path, and a deleted one is skipped.
- The session-start warning runs as in Claude Code.

It has not been tried in the Codex app yet: that is [[other-agents-11-manual-tests]].

See [[other-agents - spec|the spec]].

- [x] Every note in a patch is checked, and a valid patch says nothing
- [x] `hook-mode: block` returns the problems as a blocking error
- [x] The Claude Code and Codex manifests carry the same name and version
- [x] Every hook command runs a script that exists
