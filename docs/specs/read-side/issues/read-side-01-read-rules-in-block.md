---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-19
feature: read-side
status: ready-for-agent
blocked-by: []
---
# 01: Read rules in the issue-tracker block

Back to [[read-side - spec]]

**What to build:** the "Obsidian format" block in `profiles/mattpocock/append/docs/agents/issue-tracker.md` also covers reading: which place holds the status and the blockers, how to find a blocker in another repo, and when a ticket is unblocked. Existing repos get it through `/honeyspec:update-vault` (outdated blocks). See [[read-side - spec|the spec]].

- [ ] The block says that frontier, claim and resolve use the frontmatter only and add no `Status:` line
- [ ] The block says how to find a blocker in another repo, and that `done` and `resolved` free a ticket
- [ ] The block says that a `wontfix` or missing blocker still blocks, and that the user is told
- [ ] A vault with the older block is reported as outdated, and the update brings the new text in
- [ ] Agents asked for the next ticket, in a throwaway vault of two repos, skip a blocker that is open, `wontfix` or missing, and take the ticket whose blocker is `done`
