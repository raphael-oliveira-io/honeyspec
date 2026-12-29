---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: other-agents
status: ready-for-agent
blocked-by: ["[[other-agents-01-self-contained-setup-skill]]", "[[other-agents-02-sdd-detection-any-agent]]", "[[other-agents-03-rules-in-the-sdd-file]]", "[[other-agents-07-validation-choice-and-drift]]"]
---
# 08: README and the Gemini CLI checklist

Back to [[other-agents - spec]]

**What to build:** the README and the manual checklist cover other agents.
- **README:**
  - Claude Code is fully supported, Gemini CLI is tested, and Codex is listed as tested once it is. Other agents that read `AGENTS.md` and run `SKILL.md` are listed as expected.
  - It explains installing with `npx skills`, the pre-commit and Gemini options, and the `context.fileName` setting.
- **Manual checklist:** it gains an end-to-end run in Gemini CLI on the example vault: setup, a spec and tickets through Matt's skills, the hook firing on a bad note, and `update-vault`.

See [[other-agents - spec|the spec]].

- [ ] The README states tested and expected agents and the Gemini setting
- [ ] The manual checklist has the Gemini CLI run
