---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: other-agents
status: ready-for-agent
blocked-by: ["[[other-agents-04-checks-apart-from-claude-io]]"]
---
# 06: Antigravity CLI package

Back to [[other-agents - spec]]

This replaces the Gemini CLI hook adapter ([[honeyspec-0009-each-agent-package-carries-its-hooks]]).

**What to build:** `agy plugin install https://github.com/raphael-oliveira-io/honeyspec` installs the skills and hooks that fire. Today it reports the hooks as installed, but copies them in Claude's format, which is not the one Antigravity documents.
- **Package:** `.antigravity-plugin/plugin.json`, and a `hooks.json` at the repo's root in [Antigravity's format](https://antigravity.google/docs/hooks). Commands use paths relative to the plugin's root.
- **Note check (`PostToolUse`):** the path is in `toolCall.args`. The hook answers with `overwriteResult`, holding the tool's original result followed by the problems, or `{}` when there is nothing to say. It never blocks, because Antigravity ignores a failing hook.
- **Session start:** the drift warning goes back through `injectSteps`.
- **Drift warning in the note check:** still once per session, using `conversationId`.

The documentation names the write tools `write_file` and `edit_file`, and says older names are retired. Confirm the names and the input in a real session before fixing the matcher: the version on the author's PC was 1.4.12 while its changelog listed 1.6.5.

See [[other-agents - spec|the spec]].

- [ ] `agy plugin validate` passes on the repo
- [ ] Antigravity-shaped input for a bad note returns the original result followed by the same problems the Claude hook reports
- [ ] A write that is not a note, or is outside a vault, returns `{}`
- [ ] The session-start warning comes back in `injectSteps`
- [ ] The manifests test covers the new manifest's version and its hook commands
- [ ] The hook is seen firing in a real `agy` session
- [ ] The Claude Code and Codex hooks still pass their tests
