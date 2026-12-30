---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: done-review
status: ready-for-agent
blocked-by: ["[[done-review-02-repo-sweep]]"]
---
# 03: Sweep cross-repo blockers

Back to [[done-review - spec]]

**What to build:** the sweep also checks the `blocked-by` links that cross the repo boundary: entries in other repos that point at this repo's tickets, and entries in this repo that point at other repos. A missing target is reported either way. A missing target counts as this repo's when its name starts with one of this repo's features and a number, or its path names the repo's folder. Other problems in those other repos stay out. See [[done-review - spec|the spec]].

- [ ] A ticket in another repo whose `blocked-by` names a missing ticket of this repo is reported
- [ ] A ticket in this repo whose `blocked-by` names a missing ticket in another repo is reported
- [ ] A broken link in another repo that does not involve this repo is not reported
