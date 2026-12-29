---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-12-29
feature: other-agents
status: ready-for-agent
blocked-by: []
---
# 10: Remove the Gemini CLI extension

Back to [[other-agents - spec]]

**What to build:** the Gemini CLI extension leaves the repo before any release carries it ([[honeyspec-0009-each-agent-package-carries-its-hooks]]).
- Remove `tools/gemini-extension.js`, `tests/gemini-extension.test.js`, the `build:gemini` command, the `dist/` entry in `.gitignore` if nothing else uses it, and `.github/workflows/release.yml`, which exists only to attach the extension.
- Remove the Gemini input and wording from the shared hook and its tests. Keep the tests of behaviour that Codex shares, such as `hook-mode: block`, with Codex input.
- In the README, move Gemini CLI to the `npx skills` row.
- Update [[honeyspec - current state]].

Its test also fails on Windows from Git Bash, whose `tar` rejects `C:` paths. Removing it settles that.

See [[other-agents - spec|the spec]].

- [ ] No Gemini build, workflow or hook code is left
- [ ] All tests pass, from Git Bash on Windows too
- [ ] The README no longer offers a Gemini CLI extension
