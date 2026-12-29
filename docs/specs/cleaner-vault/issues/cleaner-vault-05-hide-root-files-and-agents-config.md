---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: cleaner-vault
status: ready-for-agent
blocked-by: ["[[cleaner-vault-04-rename-to-non-notes]]"]
---
# 05: Hide root files and the SDD's config from the explorer

Back to [[cleaner-vault - spec]]

**What to build:** the hide choice covers all non-note files.
- `list` and `hide` include the repo's root files and `docs/agents/` along with code folders.
- `--keep` accepts file names as well as folders.
- `list` prints the folders and files that would be hidden and those that stay shown.
- The setup skill's step 3, its section on hiding and its single-repo split steps are rewritten in terms of non-note files, following ADR 0003.

See [[cleaner-vault - spec|the spec]].

- [ ] `list` shows root files and `docs/agents/` among what would be hidden
- [ ] After `hide`, the snippet hides those files and `docs/agents/` in the explorer
- [ ] `--keep README.md` keeps that file shown
- [ ] A single-repo vault still keeps `_Hub/` and `docs/` shown
- [ ] The setup skill asks one neutral question about non-note files
