---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-12-28
feature: convert-existing-specs
status: ready-for-agent
blocked-by: ["[[convert-existing-specs-07-adrs-maps-glossary]]"]
---
# 08: Handle references to old names

Back to [[convert-existing-specs - spec]]

**What to build:** Notes that already pointed at a file's old name keep working after the conversion. Wikilinks in the project's own notes and in the Hub are updated. Notes in other projects, the README, code and any other file that is not a note are never changed: the plan lists each one with the new path, so the user can fix them.

- [ ] Wikilinks to an old name are updated in the project and the Hub, keeping display text and section
- [ ] A wikilink whose old name fits more than one file is left alone and listed in the plan
- [ ] A note or Hub file that would be updated is held to the same git refusals as a converted file
- [ ] References in other projects and in files that are not notes are listed with the new path, and those files are unchanged
- [ ] Text inside code blocks is not changed
