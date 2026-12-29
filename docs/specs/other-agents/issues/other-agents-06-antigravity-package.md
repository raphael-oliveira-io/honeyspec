---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: other-agents
status: done
blocked-by: ["[[other-agents-04-checks-apart-from-claude-io]]"]
---
# 06: Antigravity CLI package

Back to [[other-agents - spec]]

This replaces the Gemini CLI hook adapter ([[honeyspec-0009-each-agent-package-carries-its-hooks]]).

**What to build:** `agy plugin install https://github.com/raphael-oliveira-io/honeyspec` installs the skills and hooks that fire.
- **Package:** `.antigravity-plugin/plugin.json`, and a `hooks.json` at the repo's root in [Antigravity's format](https://antigravity.google/docs/hooks). Commands use paths relative to the plugin's root.
- **Note check (`PostToolUse`):** the path is in `toolCall.args`. The hook answers with `overwriteResult`, holding the tool's original result followed by the problems, or `{}` when there is nothing to say. It never blocks, because Antigravity ignores a failing hook.
- **Session start:** the drift warning goes back through `injectSteps`.
- **Drift warning in the note check:** still once per session, using `conversationId`.

Checked in real sessions on 2026-12-29:
- The write tools are `write_file` and `edit_file`, and the path is in `toolCall.args.Path`, as documented.
- With `agy` 1.6.5, the package showed the agent both the session-start warning and the problems of a bad note.
- With 1.4.12 the note check ran but its answer was ignored. By `agy`'s changelog, `overwriteResult` works from 1.5.21 and the tool's result reaches the hook from 1.5.22, so **1.5.22 is the oldest version supported**.
- A write that failed gets `{}`, so its error message stays.

See [[other-agents - spec|the spec]].

- [x] `agy plugin validate` passes on the repo
- [x] Antigravity-shaped input for a bad note returns the original result followed by the same problems the Claude hook reports
- [x] A write that is not a note, or is outside a vault, returns `{}`
- [x] The session-start warning comes back in `injectSteps`
- [x] The manifests test covers the new manifest's version and its hook commands
- [x] The hook is seen firing in a real `agy` session
- [x] The Claude Code and Codex hooks still pass their tests
