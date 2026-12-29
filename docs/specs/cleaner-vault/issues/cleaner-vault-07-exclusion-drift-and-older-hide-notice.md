---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: cleaner-vault
status: ready-for-agent
blocked-by: ["[[cleaner-vault-06-exclude-hidden-from-search-and-graph]]"]
---
# 07: Notices for outdated exclusions and the older hide

Back to [[cleaner-vault - spec]]

**What to build:** `vault-status` reports two notices for a repo that hides its non-note files.
- **Outdated exclusions:** what `hide` would hide now differs from the entries recorded in the repo's block, because of a new top-level folder, a new root file, or a hidden folder that now holds notes.
- **Older hide:** the repo's block has no record, so it still hides only folders.

Notices sit beside the repo's `states` and never change them. The session-start and note hooks do not compute or show them, and `convert-existing` still runs.

The `update-vault` plan shows the exclusion lists to refresh, and fixes them by running `hide` again with the recorded keep list. For repos on the older hide, the plan gives the command to widen it and does not run that command. Both also show when every repo is `up-to-date`.

See [[cleaner-vault - spec|the spec]].

- [ ] A new top-level folder or root file in a hiding repo gives the outdated-exclusions notice
- [ ] A hidden folder that gains a note gives the same notice, and the refresh shows it again
- [ ] A repo that does not hide reports nothing new
- [ ] A repo on the older hide gets its own notice
- [ ] With either notice the repo stays `up-to-date`, the hooks say nothing and `convert-existing` still plans
- [ ] The refresh keeps the repo's keep list
- [ ] The update-vault plan lists the refresh and the widen command, and runs only the refresh
