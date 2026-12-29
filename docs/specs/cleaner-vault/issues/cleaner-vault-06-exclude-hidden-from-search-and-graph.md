---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: cleaner-vault
status: ready-for-agent
blocked-by: ["[[cleaner-vault-05-hide-root-files-and-agents-config]]"]
---
# 06: Exclude hidden non-note files from search and the graph

Back to [[cleaner-vault - spec]]

**What to build:** hiding also takes the files out of Obsidian's search and graph.
- `hide` adds the planned folders and files to the vault's excluded files as an explicit list and records which entries are its own.
- Running `hide` again replaces the repo's own entries.
- `show` removes only those entries and keeps the data and build folders the setup excluded with `--ignore`.

See [[cleaner-vault - spec|the spec]].

- [ ] After `hide`, the excluded files list holds the repo's hidden folders and files
- [ ] Rerunning `hide` with another keep list leaves no duplicates or stale entries
- [ ] `show` removes the repo's entries and leaves the `--ignore` entries
- [ ] Two repos in one vault keep separate entries
