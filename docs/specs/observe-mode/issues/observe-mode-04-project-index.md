---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: observe-mode
status: ready-for-agent
blocked-by: ["[[observe-mode-03-index-script-feature-index]]"]
---
# 04: Project index

Back to [[observe-mode - spec]]

**What to build:** the index script also writes the project index, `<project> - specs`, in the specs folder. It has one line per feature (link, status, progress) inside the same managed markers. Each feature index has `Back to` the project index. Names stay unique across repos because the project name is part of the file name.

See [[observe-mode - spec|the spec]].

- [ ] The project index lists every feature with status and progress
- [ ] Two repos in one vault get project indexes with different names
- [ ] Feature indexes link back to it
- [ ] A repo with no feature yet gets a project index that says so
