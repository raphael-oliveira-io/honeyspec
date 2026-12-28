---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-12-28
feature: convert-existing-specs
status: done
blocked-by: ["[[convert-existing-specs-08-old-name-references]]", "[[convert-existing-specs-09-run-again]]"]
---
# 10: Suggest the conversion from the setup and update-vault

Back to [[convert-existing-specs - spec]]

**What to build:** When the setup or `update-vault` finishes and a project has existing files, the user is told how many of each kind were found and which command converts them, to run when they want. Neither skill converts anything or asks to. There is no warning at session start. The README describes the conversion and no longer says that notes from before the setup are only left alone.

- [x] Both skills run the plan at the end and name `/honeyspec:convert-existing` only when it finds something
- [x] `update-vault` reports it per project in a vault of several repos
- [x] Neither skill asks whether to convert
- [x] The session-start hook is unchanged
- [x] The README covers what is converted, what stays, the git requirement and that the commit is the user's
- [x] The manual test checklist gains a scenario for the conversion
