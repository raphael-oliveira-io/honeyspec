---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: cleaner-vault
status: ready-for-agent
blocked-by: []
---
# 04: Rename code-folders to non-notes

Back to [[cleaner-vault - spec]]

**What to build:** the code-folders script becomes the non-notes script, with the same `list`, `hide` and `show` commands, arguments and behaviour. The setup skill and the tests use the new name. This is a prefactor so later tickets start from the new name; nothing the user sees changes apart from the command name.

See [[cleaner-vault - spec|the spec]].

- [ ] The script, its tests and every reference in the setup skill use the new name
- [ ] All existing tests pass unchanged apart from the name
