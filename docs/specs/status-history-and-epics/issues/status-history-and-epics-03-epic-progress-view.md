---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: status-history-and-epics
status: done
blocked-by: ["[[status-history-and-epics-02-epic-note-new-vaults]]", "[[cleaner-vault-01-bases-views-new-vaults]]"]
status-history: ["done 2026-12-30"]
---
# 03: Epic progress view

Back to [[status-history-and-epics - spec]]

**What to build:** an epic note shows its goal's progress. The Matt profile ships an Epic `.base` whose view lists the tickets whose `feature` is in the embedding epic's `features`, grouped by project and sorted by status (a Bases view has one `groupBy`). The epic template embeds it. A single-repo vault gets neither. The scaffold writes it once, and afterwards it belongs to the user.

See [[status-history-and-epics - spec|the spec]].

**Blocked by:** 02; cleaner-vault 01 (`.base` files carried by the profile and written once)

- [x] A new multi-repo vault has the Epic `.base`, and the epic template embeds it
- [x] An edited Epic `.base` is left untouched by a second run
- [x] The view filters on the embedding epic's features and groups by project, sorted by status
