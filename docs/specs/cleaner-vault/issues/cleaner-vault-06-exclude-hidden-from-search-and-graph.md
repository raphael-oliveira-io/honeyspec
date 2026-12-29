---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: cleaner-vault
status: done
blocked-by: ["[[cleaner-vault-05-hide-root-files-and-agents-config]]"]
---
# 06: Exclude hidden non-note files from search and the graph

Back to [[cleaner-vault - spec]]

**What to build:** hiding also takes the files out of Obsidian's search and graph.
- `hide` adds the planned folders and files to the vault's excluded files as an explicit list.
- The repo's block in `honeyspec.css` records its keep list and the entries `hide` added.
- Running `hide` again replaces the repo's own entries.
- `show` removes only those entries and keeps the data and build folders the setup excluded with `--ignore`, including an entry that was there before `hide` ran.
- The note hook skips excluded files and matches a folder entry at any depth. The entries `hide` adds must match only from the vault's root, so notes in a folder of the same name under `docs/` are still checked.

See [[cleaner-vault - spec|the spec]].

- [x] After `hide`, the excluded files list holds the repo's hidden folders and files
- [x] The repo's block records the keep list and the added entries
- [x] Rerunning `hide` with another keep list leaves no duplicates or stale entries
- [x] `show` removes the repo's entries and leaves the `--ignore` entries
- [x] Two repos in one vault keep separate entries
- [x] After hiding a root `research/`, the hook still checks a note in `docs/research/`
- [x] The hook still checks `GLOSSARY.md` after `hide`

## Implementation notes

- The record is a comment in the repo's block: `/* honeyspec:record {"keep":[…],"excluded":[…]} */`. The note hook reads it to know which entries match only from the vault's root.
- An entry that was already in the excluded files is not recorded, so `show` leaves it. A folder given to `--ignore` after `hide` leaves the record and becomes the user's.
- Obsidian matches an entry as the start of a path. A hidden file whose name starts a shown path gets no entry, and is only hidden in the explorer.
- When `app.json` is not valid JSON, `hide` and `show` change nothing and say why.
- The first check failed on `--ignore` after `hide`. It was fixed and the second check passed.
- Checked in Obsidian 1.16.2 with throwaway vaults: hidden files leave search, and the graph even with orphans on. Obsidian took the new list while open.
