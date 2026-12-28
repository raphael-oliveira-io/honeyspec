# 06: Exclude hidden non-note files from search and the graph

**What to build:** hiding also takes the files out of Obsidian's search and graph.
- `hide` adds the planned folders and files to the vault's excluded files as an explicit list and records which entries are its own.
- Running `hide` again replaces the repo's own entries.
- `show` removes only those entries and keeps the data and build folders the setup excluded with `--ignore`.

See [the spec](../spec.md).

**Blocked by:** 05

**Status:** ready-for-agent

- [ ] After `hide`, the excluded files list holds the repo's hidden folders and files
- [ ] Rerunning `hide` with another keep list leaves no duplicates or stale entries
- [ ] `show` removes the repo's entries and leaves the `--ignore` entries
- [ ] Two repos in one vault keep separate entries
