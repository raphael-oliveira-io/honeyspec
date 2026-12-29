---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-15
feature: repo-drift
status: done
blocked-by: []
---
# 01: Vault status

Back to [[repo-drift - spec]]

**What to build:** a command, run from the vault folder, that lists every repo of the vault with its state: up to date, missing blocks, outdated blocks, not registered, or no SDD (with the SDD's missing steps). A repo can be both not registered and missing blocks. The vault's repos are the git repos directly under the vault (except `_Hub`) plus the folders in the entry note's Projects table; in a single-repo vault, the vault folder itself. Expected block text is rendered as the scaffold renders it, with the repo's own values. Outside a vault it reports nothing. See [[repo-drift - spec|the spec]].

- [x] Each state is reported on a throwaway vault: up to date, a block removed, a block with old text, a repo missing from the Projects table, a repo without the SDD's config
- [x] A nested repo listed in the Projects table is checked
- [x] A single-repo vault reports its one repo
- [x] A folder outside any vault reports nothing and exits 0
- [x] The module is usable from other scripts (the hooks and the update skill read it)
- [x] Only top-level config files of each repo are read (no deep scan)
