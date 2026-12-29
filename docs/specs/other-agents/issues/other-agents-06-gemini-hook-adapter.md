---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: other-agents
status: ready-for-agent
blocked-by: ["[[other-agents-04-checks-apart-from-claude-io]]", "[[other-agents-05-pre-commit]]"]
---
# 06: Gemini CLI hook adapter

Back to [[other-agents - spec]]

**What to build:** the validation script gains `gemini-hook`, and `install` can add it for a repo.
- **`gemini-hook`:** reads Gemini CLI's `AfterTool` input for a file write, runs the same checks as the Claude note hook, and writes Gemini's output as context for the agent. It never blocks, as with Claude.
- **`install`:** adds an `AfterTool` hook matching `write_file|replace` to the repo's Gemini settings, merged with what is there.

See [[other-agents - spec|the spec]].

- [ ] Gemini-shaped input for a note write returns Gemini-shaped output with the same problems the Claude hook reports
- [ ] A write to a file that is not a note produces no output
- [ ] `install` merges the hook into existing Gemini settings and changes nothing on a second run
