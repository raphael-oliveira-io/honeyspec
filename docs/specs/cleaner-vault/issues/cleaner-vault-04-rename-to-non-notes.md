---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: cleaner-vault
status: done
blocked-by: []
---
# 04: Rename code-folders to non-notes

Back to [[cleaner-vault - spec]]

**What to build:** `code-folders.js` becomes `non-notes.js`, with the same `list`, `hide` and `show` commands, arguments and behaviour. This is a prefactor so later tickets start from the new name; nothing the user sees changes apart from the script's name.
- The new name goes into the `setup-honeyspec` and `update-vault` skills, the script's own tests, the migration tests and [[honeyspec - current state]].
- Older specs and ADRs keep the old name, as a record of when they were written.
- The CSS snippet keeps its name and markers, so vaults that already hide folders keep working.

See [[cleaner-vault - spec|the spec]].

- [x] The script, both skills, the tests and the current-state note use the new name
- [x] No reference to `code-folders.js` is left outside older specs and ADRs
- [x] `hide` and `show` still work on a vault whose snippet was written before the rename
- [x] All existing tests pass unchanged apart from the name

## Implementation notes

- The test file is renamed with the script, to `tests/non-notes.test.js`.
- The setup skill's section heading "Code folders in the file explorer" stays until ticket 05 rewrites that section.
