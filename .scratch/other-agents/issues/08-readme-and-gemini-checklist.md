# 08: README and the Gemini CLI checklist

**What to build:** the README and the manual checklist cover other agents.
- **README:**
  - Claude Code is fully supported, Gemini CLI is tested, and Codex is listed as tested once it is. Other agents that read `AGENTS.md` and run `SKILL.md` are listed as expected.
  - It explains installing with `npx skills`, the pre-commit and Gemini options, and the `context.fileName` setting.
- **Manual checklist:** it gains an end-to-end run in Gemini CLI on the example vault: setup, a spec and tickets through Matt's skills, the hook firing on a bad note, and `update-vault`.

See [the spec](../spec.md).

**Blocked by:** 01, 02, 03, 07

**Status:** ready-for-agent

- [ ] The README states tested and expected agents and the Gemini setting
- [ ] The manual checklist has the Gemini CLI run
