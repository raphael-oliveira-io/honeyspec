---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: cleaner-vault
status: done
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

- [x] A new top-level folder or root file in a hiding repo gives the outdated-exclusions notice
- [x] A hidden folder that gains a note gives the same notice, and the refresh shows it again
- [x] A repo that does not hide reports nothing new
- [x] A repo on the older hide gets its own notice
- [x] With either notice the repo stays `up-to-date`, the hooks say nothing and `convert-existing` still plans
- [x] The refresh keeps the repo's keep list
- [x] The update-vault plan lists the refresh and the widen command, and runs only the refresh

## Implementation notes

- `vault-status.js --json` gives each repo a `notices` list. An outdated list comes with the entries to add, the ones to remove and the recorded keep list, so `update-vault` can show and apply the refresh.
- A hidden folder or file that was deleted from the disk gives no notice: its entry changes nothing in Obsidian, and build folders come and go.
- An entry the user removed by hand from Obsidian's excluded files gives no notice, because the comparison is with the repo's record.
- `update-vault` refreshes the lists after the other repairs, because those can create a root file (`CLAUDE.md`).
