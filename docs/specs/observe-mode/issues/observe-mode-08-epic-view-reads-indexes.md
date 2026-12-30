---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: observe-mode
status: ready-for-agent
blocked-by: ["[[observe-mode-03-index-script-feature-index]]", "[[status-history-and-epics-03-epic-progress-view]]"]
---
# 08: Epic view reads index notes

Back to [[observe-mode - spec]]

**What to build:** in an observe-mode vault, an epic shows progress. The Epic view also matches index notes (`note-type: index`) whose `feature` and `project` are in the epic's features, showing their status and progress.

See [[observe-mode - spec|the spec]].

**Blocked by:** 03; status-history-and-epics 03 (the Epic view)

- [ ] The Epic view definition matches index notes as well as tickets
- [ ] An observe-mode fixture with an epic lists its features' index notes with progress
