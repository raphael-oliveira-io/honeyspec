---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-19
feature: read-side
status: ready-for-agent
blocked-by: []
---
# 02: Hook warns on body Status / Blocked by lines

Back to [[read-side - spec]]

**What to build:** `check-obsidian-note.js` warns when a spec, brief, map or ticket has a `Status:` or `Blocked by:` line in its body that repeats a frontmatter field, and tells the agent to keep the value in the frontmatter only. The exact lines are in [[read-side - spec#Decisions|the spec's decisions]].

- [ ] A ticket with `Status: claimed` in the body gets the warning, which names both values; the same ticket without the line does not
- [ ] The spec's `**Status:** 01 done → **next: 02**` line is not flagged
- [ ] Remarks, list items, code and lines below the first section are not flagged
- [ ] It is a warning, and does not block with `hook-mode: block`
- [ ] The profile rule `frontmatter-only` switches it on, and Note-Conventions states the rule
- [ ] Tests cover all of the above
