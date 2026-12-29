---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-16
feature: repo-drift
status: done
blocked-by: ["[[repo-drift-01-vault-status]]"]
---
# 03: Warn on write

Back to [[repo-drift - spec]]

**What to build:** the existing note hook also checks the repo that holds the written file and, when it is not up to date, adds the same one-line warning as session start, once per repo per session (keyed by the session id it receives). The warning is context, never an error, whatever `hook-mode` says. Writes to `.scratch/` inside a vault repo count. See [[repo-drift - spec|the spec]].

- [x] A write in a drifted repo adds the warning
- [x] A second write in the same repo and session does not repeat it; a new session does
- [x] With `hook-mode: block`, drift alone still exits 0
- [x] A write under `.scratch/` in a drifted repo is warned about
- [x] Note-format problems behave as before
