---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-12-28
feature: convert-existing-specs
status: ready-for-agent
blocked-by: ["[[convert-existing-specs-04-convert-specs-and-tickets]]"]
---
# 05: Create and align the ticket checklists

Back to [[convert-existing-specs - spec]]

**What to build:** After a conversion, every spec with tickets has a `## Tickets` section that matches them. A missing section is created. An existing one gets the right links, statuses, checkboxes and status line, and keeps any extra text on its lines. A ticket's own status wins over the checklist, and the plan lists each case where they disagree.

- [ ] A spec with tickets and no section gets one, with a line per ticket in order
- [ ] An existing section is corrected, and extra text on a line stays
- [ ] A ticket missing from an existing section is added to it
- [ ] The status line says which tickets are done and which comes next
- [ ] A disagreement uses the ticket's status and is shown in the plan
- [ ] A ticket with no status takes the checklist's, and `needs-triage` when neither has one
- [ ] A status outside the triage labels is kept as written
- [ ] The note check is silent on every converted spec and ticket
