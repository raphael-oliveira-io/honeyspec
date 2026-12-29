---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: other-agents
status: done
blocked-by: []
---
# 02: SDD detection in any agent's skill folder

Back to [[other-agents - spec]]

**What to build:** the setup's SDD check accepts Matt's skills wherever the running agent reads them.
- **Accepted folders:** the profile lists the skill folders it accepts. In another agent, finding all the required skills in any of them counts. In Claude Code, `.claude/skills/` or the enabled plugin counts.
- **The copy step:** "copy to `.claude/skills/`" is offered only in Claude Code, when the skills are in `.agents/skills/` and nowhere Claude Code reads. When the check cannot see whether the plugin is on, it asks before offering the copy.
- **User-level skills:** when the skills are not in the repo, the check asks the agent to look at the skills available in its session. In Claude Code only names that start with `mattpocock-skills:` count. In any other agent, the question names the required skills and accepts them with or without a prefix. It also has the agent look in its user-level skill folders, because Codex does not list the skills that only the user can call. The setup skill's instructions say the same.

See [[other-agents - spec|the spec]].

- [x] A repo with the skills only in `.agents/skills/` counts as configured for another agent
- [x] A repo with the skills in `.claude/skills/`, or with the plugin enabled, still counts
- [x] The copy step appears only for Claude Code and says so
- [x] For another agent, the check's question names the required skills and accepts them without a prefix
- [x] A repo with the skills in `.agents/skills/` and the plugin enabled is not told to copy
- [x] For Claude Code, the question still asks for the plugin's prefix

Built with it: `convert-existing` names its scripts as the sibling setup skill's scripts, as `update-vault` already did, because `npx skills` installs it too.
