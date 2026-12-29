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

**What to build:** the setup's SDD check accepts Matt's skills wherever the running agent reads them. The repo's folders are done. What is left is skills installed for the user.
- **Accepted folders (done):** the profile lists the skill folders it accepts. In another agent, finding all the required skills in any of them counts. In Claude Code, `.claude/skills/` or the enabled plugin counts.
- **The copy step (done):** "copy to `.claude/skills/`" is offered only in Claude Code, when the skills are in `.agents/skills/` and nowhere Claude Code reads.
- **User-level skills (to build):** when the skills are not in the repo, the check asks the agent to look at the skills available in its session, and today it accepts only names that start with `mattpocock-skills:`. In an agent other than Claude Code, it must name the required skills and accept them with or without a prefix. The setup skill's instructions say the same.

See [[other-agents - spec|the spec]].

- [x] A repo with the skills only in `.agents/skills/` counts as configured for another agent
- [x] A repo with the skills in `.claude/skills/`, or with the plugin enabled, still counts
- [x] The copy step appears only for Claude Code and says so
- [ ] For another agent, the check's question names the required skills and accepts them without a prefix
- [ ] For Claude Code, the question still asks for the plugin's prefix
