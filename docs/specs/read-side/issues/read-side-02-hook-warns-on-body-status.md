---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-19
feature: read-side
status: needs-triage
blocked-by: []
---
# 02: Hook warns on body Status / Blocked by lines

Back to [[read-side - spec]]

**What to build:** `check-obsidian-note.js` warns when a spec, ticket, brief or map has a `Status:` or `Blocked by:` line in its body (outside frontmatter and outside the spec's `**Status:** … → **next: NN**` progress line), telling the agent to keep the value in frontmatter only. See [[read-side - spec|the spec]].

- [ ] A ticket with `Status: claimed` in the body gets the warning; its frontmatter-only twin does not
- [ ] The spec's `**Status:** 01 done → **next: 02**` line is not flagged
- [ ] Follows `hook-mode` like other note problems
- [ ] Tests cover all of the above
