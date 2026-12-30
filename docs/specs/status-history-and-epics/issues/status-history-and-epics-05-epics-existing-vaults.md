---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: status-history-and-epics
status: ready-for-agent
blocked-by: ["[[status-history-and-epics-02-epic-note-new-vaults]]", "[[status-history-and-epics-03-epic-progress-view]]"]
---
# 05: Epics in existing vaults

Back to [[status-history-and-epics - spec]]

**What to build:** running `update-vault` on a vault set up before epics existed adds the epic template, the Epic `.base` and the entry note's `## Epics` where they are missing. It adds each once, never changes what is there, and lists them with the missing views and colours, which it asks about apart from the repairs. A single-repo vault is offered none of them.

See [[status-history-and-epics - spec|the spec]].

- [ ] An older vault gains the epic template, the Epic `.base` and `## Epics`
- [ ] A second run adds nothing
- [ ] The update-vault plan lists these additions
- [ ] A single-repo vault is offered none
