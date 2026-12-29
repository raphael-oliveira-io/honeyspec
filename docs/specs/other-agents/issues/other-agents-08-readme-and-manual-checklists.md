---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: other-agents
status: done
blocked-by: ["[[other-agents-02-sdd-detection-any-agent]]", "[[other-agents-03-rules-in-the-sdd-file]]", "[[other-agents-06-antigravity-package]]", "[[other-agents-10-remove-gemini-extension]]"]
---
# 08: README and a manual checklist per agent

Back to [[other-agents - spec]]

**What to build:** the README and the manual checklists cover every tested agent.
- **README:**
  - Claude Code, the Codex app and Antigravity CLI are listed as tested. Gemini CLI and the other agents that run `SKILL.md` are listed as expected, installed with `npx skills` and with no automatic note check.
  - It gives each agent's install commands.
  - For Codex, it says how to trust the hooks: `/hooks` in the CLI, and "Review hooks" or Settings > Hooks in the desktop app.
  - It keeps the `context.fileName` setting for Gemini CLI.
- **Manual checklists:** three new notes in English, written for any maintainer, with no personal paths or accounts. They live in `docs/manual-tests/`, are linked from [[honeyspec]], and are named `manual-test-claude-code`, `manual-test-codex-app` and `manual-test-antigravity-cli`. Each one covers, step by step with the expected result:
  - installing the plugin in that agent, and trusting its hooks where needed;
  - the setup on a throwaway repo;
  - a spec and tickets through Matt's skills;
  - the hook reporting a bad note, and staying silent on a good one;
  - the session-start warning on a repo that is out of the vault format, and `update-vault` fixing it.

See [[other-agents - spec|the spec]].

- [x] The README states the tested and expected agents, their install commands and how to trust the Codex hooks
- [x] Each tested agent has its own checklist in English
- [x] The checklists hold no personal information
- [x] The checklists follow Note-Conventions and are linked from the project note

Decided while building it:
- The checklists install the branch under test from a local clone, because `main` still holds the previous release until 0.3.0 is out. The README gives the commands for users.
- The boxes in the checklists stay unticked in git: whoever runs one ticks a copy, or ticket 11.
