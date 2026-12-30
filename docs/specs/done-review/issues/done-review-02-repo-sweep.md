---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: done-review
status: ready-for-agent
blocked-by: ["[[done-review-01-done-reminder]]"]
---
# 02: Repo sweep on done

Back to [[done-review - spec]]

**What to build:** the done review also lists the problems the per-write check cannot see, across the ticket's repo: wikilinks that point to no file Obsidian can see, `blocked-by` entries naming a missing note, and specs whose `## Tickets` checklist disagrees with their tickets. Problems in other repos are left out. The per-write check and the sweep share one implementation of link resolution and of the ticket-progress comparison. Factor those first so the per-write tests stay green. See [[done-review - spec|the spec]].

- [ ] Existing hook tests pass unchanged after the factoring
- [ ] A broken wikilink anywhere in the ticket's repo is reported
- [ ] A `blocked-by` entry in the repo naming a missing note is reported
- [ ] A disagreeing checklist in another spec of the same repo is reported
- [ ] A problem in an unrelated repo is not reported
- [ ] A link to a `.base` file or an image, and a link in code, is not reported
- [ ] At most 20 problems are listed, and two tickets done in one patch list them once
- [ ] A clean repo adds no sweep lines to the review
