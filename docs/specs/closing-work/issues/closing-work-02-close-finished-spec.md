---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-12-30
feature: closing-work
status: ready-for-agent
blocked-by: ["[[closing-work-01-unfinished-ticket-warning]]"]
---
# 02: Close the spec with its last ticket

Back to [[closing-work - spec]]

**What to build:** when a ticket closes and its spec is ready to close, or every ticket was dropped, the note hook tells the agent to set the spec to `done`, or to ask the user in the unclear cases. The rule for "ready to close", the texts and their order are in the spec. The Matt profile switches it on with a `spec-status` rule. The `issue-tracker.md` block says to close the spec with its last ticket and to update its row in the project note if that shows the stage. The glossary gains "Closed". See [[closing-work - spec|the spec]].

- [ ] Closing the last open ticket of an open spec gives the reminder, also when that ticket becomes `wontfix`
- [ ] No reminder while another ticket is open, a listed ticket has no file, or `## Tickets` has an unticked item without a link
- [ ] No reminder when every ticket is `resolved`
- [ ] When every ticket is `wontfix`, or the spec is `needs-triage` or `needs-info`, the agent is told to ask the user
- [ ] When the ticket also has unfinished points, the reminder says to settle them first
- [ ] Setting the spec to `done` while the last ticket is still open says nothing, and the ticket write after it gives no reminder
- [ ] With the ticket written first, there is one reminder, also when one patch closes several tickets
- [ ] A ticket that becomes `resolved` or `wontfix` gives only this message: no unfinished points, no notes to check, no sweep
- [ ] It never blocks, and a profile without `spec-status` produces no reminder
- [ ] The message keeps the order: unfinished, close the spec, notes to check, sweep
- [ ] The block carries the instruction, with the cases where the agent asks first, and an older block is reported as outdated
