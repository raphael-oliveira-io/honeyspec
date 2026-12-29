---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: other-agents
status: ready-for-agent
blocked-by: []
---
# 02: SDD detection in any agent's skill folder

Back to [[other-agents - spec]]

**What to build:** the setup's SDD check accepts Matt's skills wherever an agent reads them.
- **Accepted folders:** the profile lists the skill folders it accepts: `.claude/skills/`, `.agents/skills/`, and the per-agent folders `npx skills` uses. Finding all the required skills in any of them counts, and so does the enabled Claude plugin.
- **The copy step:** "copy to `.claude/skills/`" is offered only when the skills are in `.agents/skills/` and nowhere Claude Code reads, and the step says it is for Claude Code.

See [[other-agents - spec|the spec]].

- [ ] A repo with the skills only in `.agents/skills/` counts as configured in vault status
- [ ] A repo with the skills in `.claude/skills/`, or with the plugin enabled, still counts
- [ ] The copy step appears only in the Claude-only case and says so
