---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: cleaner-vault
status: ready-for-agent
blocked-by: ["[[cleaner-vault-06-exclude-hidden-from-search-and-graph]]"]
---
# 07: Exclusion drift and the older-hide notice

Back to [[cleaner-vault - spec]]

**What to build:** `vault-status` reports two new things for a repo that hides its non-note files.
- **Drift:** a top-level folder that `hide` would hide but that is missing from the repo's excluded entries.
- **Notice:** a repo that still uses the older, folders-only hide. This is not drift.

The `update-vault` plan shows exclusion lists to refresh, and fixes them by running `hide` again with the repo's keep list. For repos on the older hide, the plan gives the command to widen it and does not run that command.

See [[cleaner-vault - spec|the spec]].

- [ ] A new top-level folder in a hiding repo is reported as drift
- [ ] A repo that does not hide reports nothing new
- [ ] A repo on the older hide gets the notice and is not marked as drift
- [ ] The update-vault plan lists the refresh and the widen command, and runs only the refresh
