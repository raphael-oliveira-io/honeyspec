---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-12-30
feature: other-agents
status: ready-for-human
blocked-by: ["[[other-agents-04-checks-apart-from-claude-io]]"]
---
# 12: GitHub Copilot package

Back to [[other-agents - spec]]

**What to build:** `copilot plugin install honeyspec@honeyspec` installs the skills and hooks that fire, as [[honeyspec-0009-each-agent-package-carries-its-hooks]] does for the other agents.

Without its own manifest, Copilot CLI 1.0.129 installs the Claude Code plugin and the three skills load, but no hook works: it ignores a hook's `args`, so it runs `node` alone, and it reports Antigravity's `hooks.json` as invalid.

- **Package:** `.plugin/plugin.json`. Copilot CLI and VS Code both read it before `.claude-plugin/plugin.json`, and Codex does not read it.
- **Hooks inside the manifest, with the events directly under `hooks`.** With a path there, VS Code 1.151 reads Claude Code's `hooks/hooks.json` first. Copilot CLI ignores a nested `{ "hooks": { ... } }`.
- **Note check:** `hook.js copilot`. The path is in `path` and may be relative. GPT-5 models send the text of an `apply_patch` instead. For a plugin with no folder on disk, VS Code runs the hooks itself: it sends camelCase fields (`toolArgs`, `workingDirectory`) and ignores the matcher, so the script skips tools that do not write. A plugin installed on disk gets the same input as in the CLI.
- **Answer:** a top-level `additionalContext`, the only field Copilot passes to the model. A hook that exits 2 shows its text to the user only, so `hook-mode: block` just warns.
- **VS Code's Local harness is not supported.** It is deprecated and leaves in February 2027. It uses other tool names and reads the answer from another field, so there the note check does nothing.
- **Session start:** `session-start.js copilot`, with the same top-level field.

Checked on 2026-12-30:
- Copilot CLI 1.0.129 against a scripted model server: the model received the session-start warning and the problems of a bad note, after `create`, `edit` and `apply_patch`, also with `hook-mode: block`.
- VS Code 1.151.1: only its code was read, no session was run.
- Codex 0.180 still loads its own hooks, and `claude plugin validate --strict` passes.

See [[other-agents - spec|the spec]].

- [x] Copilot-shaped input for a bad note returns the same problems the Claude hook reports
- [x] A file that is no note, is outside a vault or was only read returns `{}`
- [x] The session-start warning comes back in `additionalContext`
- [x] The manifests test covers the new manifest's version and its hook commands
- [x] The hooks fire in Copilot CLI and their text reaches the model
- [ ] [[manual-test-github-copilot]] passes with a real account in Copilot CLI
- [ ] The same note check is seen in VS Code's Copilot harness
- [ ] `agy plugin validate` still passes on the repo
