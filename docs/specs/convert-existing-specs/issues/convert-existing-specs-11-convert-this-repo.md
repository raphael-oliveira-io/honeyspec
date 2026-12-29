---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-12-28
feature: convert-existing-specs
status: done
blocked-by: ["[[convert-existing-specs-01-root-glossary-link]]", "[[convert-existing-specs-08-old-name-references]]", "[[convert-existing-specs-09-run-again]]", "[[convert-existing-specs-12-back-line-in-code-block]]"]
---
# 11: Convert this repo's own files

Back to [[convert-existing-specs - spec]]

**What to build:** This repo's own specs, tickets and ADRs are converted with the finished command, as the last manual test. The user reviews and confirms the plan. It covers the hard cases: four tickets whose blockers name another feature, a spec with tickets and no checklist, ADRs that link to each other, and a file that is neither spec nor ticket.

- [x] The plan is reviewed and confirmed by the user
- [x] The 9 specs, 46 tickets and 7 older ADRs are in the vault format, and the note check is silent on each
- [x] The manual test checklist file is listed as not converted and stays where it is
- [x] The diff shows no text lost
- [x] The converted notes show in Obsidian's explorer and graph, linked to the project note
- [x] A second run finds nothing to convert
- [x] Any problem found is fixed in the plugin, with a test, and not by hand in the notes
