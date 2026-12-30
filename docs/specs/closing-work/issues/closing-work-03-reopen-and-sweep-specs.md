---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-12-30
feature: closing-work
status: ready-for-agent
blocked-by: ["[[closing-work-02-close-finished-spec]]", "[[done-review-02-repo-sweep]]"]
---
# 03: Reopen specs, and report the other specs of the repo

Back to [[closing-work - spec]]

**What to build:** when a ticket is added or reopened in a spec that is `done`, the note hook tells the agent to set the spec back to `ready-for-agent`. For a `wontfix` spec, the agent asks the user. The sweep of the done review also reports the repo's other specs whose status disagrees with their tickets, in one line per case: close, ask, reopen. The `issue-tracker.md` block says to reopen the spec. See [[closing-work - spec|the spec]].

- [ ] A new open ticket, or one that becomes open against `HEAD`, gives the reopen message when its spec is `done`
- [ ] An edit that keeps the ticket's status gives no message, also for a ticket not committed yet: create it, set the spec to `done`, tick a criterion, and nothing is said
- [ ] The message comes at most once per ticket per session
- [ ] A `wontfix` spec gives the question instead
- [ ] The spec set to `ready-for-agent` first and the ticket written after gives no message
- [ ] The sweep lists the repo's other specs that are ready to close or should be open, grouped by case, after checklists and before links
- [ ] The written ticket's own spec is not repeated in the sweep, and specs of other repos are left out
- [ ] A vault with more than 20 unclosed specs still shows its broken links
- [ ] On a copy of the example vault with both specs open, a done ticket leads to its own spec being closed
- [ ] The block carries the instruction, and an older block is reported as outdated
