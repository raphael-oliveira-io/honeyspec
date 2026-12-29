---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-15
feature: repo-drift
status: done
blocked-by: ["[[repo-drift-01-vault-status]]"]
---
# 02: Warn at session start

Back to [[repo-drift - spec]]

**What to build:** a SessionStart hook. Inside a repo of a vault that is not up to date, it tells the agent the repo's state in one line and the action: in a vault with several repos, open a session in the vault folder and run `/sdd-vault:update-vault`; in a single-repo vault, run it here; for "no SDD", the SDD's missing steps. In the vault folder itself, one line per repo that is not up to date. Up to date or outside a vault: no output. Always exits 0. See [[repo-drift - spec|the spec]].

- [x] Session start inside a drifted repo prints that repo's state and the action
- [x] Session start in the vault folder with two drifted repos prints two lines
- [x] An up-to-date vault, and a folder outside any vault, print nothing
- [x] Exit code is 0 in every case, including `hook-mode: block`
- [x] The plugin's hooks file registers the SessionStart hook
