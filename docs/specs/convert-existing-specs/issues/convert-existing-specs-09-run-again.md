---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-12-28
feature: convert-existing-specs
status: ready-for-agent
blocked-by: ["[[convert-existing-specs-05-ticket-checklists]]", "[[convert-existing-specs-06-ambiguous-blockers]]", "[[convert-existing-specs-07-adrs-maps-glossary]]"]
---
# 09: Run it again and complete partial files

Back to [[convert-existing-specs - spec]]

**What to build:** Running the conversion again is always safe. Files already in the format are skipped, and only what is missing is handled: a spec that landed in the older folder after the setup, or a file already in the right folder but without frontmatter.

- [ ] A second run right after a conversion says there is nothing to convert and changes nothing
- [ ] A new spec or ticket in the older folder is converted alone, also when its feature is already in the vault
- [ ] A new ticket for a converted feature joins that spec's checklist
- [ ] A file in the new folder with missing fields, name or `Back to` line gains only what is missing
- [ ] Blocker lines left unresolved in an earlier run are not reported as files to convert
