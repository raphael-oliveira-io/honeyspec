# 06: Index drift

**What to build:** stale indexes are noticed and fixed.
- **Hook:** after a write inside a feature folder, the note hook warns when that feature's index differs from what the index script would derive, and names the command. It never writes and never blocks.
- **Vault status:** reports a missing or stale feature index, and a missing or stale project index, for observe-mode repos.
- **`update-vault`:** lists the regeneration in its plan and runs the index script.
- **Manual checklist:** it gains a run on a real `specify init` repo through `/speckit-specify`, `/speckit-plan`, `/speckit-tasks` and `/speckit-implement`, with indexes kept current.

See [the spec](../spec.md).

**Blocked by:** 04, 05

**Status:** ready-for-agent

- [ ] Checking a task in `tasks.md` without regenerating draws the stale-index warning
- [ ] Vault status reports a feature folder with no index and one with a stale index
- [ ] After update-vault the repo is up to date
- [ ] The manual checklist has the Spec Kit run
