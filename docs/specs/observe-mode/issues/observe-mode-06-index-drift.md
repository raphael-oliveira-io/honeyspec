---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: observe-mode
status: ready-for-agent
blocked-by: ["[[observe-mode-04-project-index]]", "[[observe-mode-05-observe-mode-setup]]"]
---
# 06: Index drift

Back to [[observe-mode - spec]]

**What to build:** stale indexes are noticed and fixed.
- **Hook:** after a write inside a feature folder, the note hook warns when that feature's index differs from what the index script would derive, and names the command. It never writes and never blocks, and it warns once per session until the index is written again.
- **Vault status:** reports missing, stale and damaged feature and project indexes for observe-mode repos.
- **`update-vault`:** lists the regeneration in its plan and runs the index script.
- **Manual checklist:** it gains a run on a real `specify init` repo through `/speckit-specify`, `/speckit-plan`, `/speckit-tasks` and `/speckit-implement`, with indexes kept current.

See [[observe-mode - spec|the spec]].

- [ ] Checking a task in `tasks.md` without regenerating draws the stale-index warning
- [ ] Vault status reports a feature folder with no index and one with a stale index
- [ ] After update-vault the repo is up to date
- [ ] The manual checklist has the Spec Kit run
