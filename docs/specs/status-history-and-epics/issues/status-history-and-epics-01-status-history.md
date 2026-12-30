---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: status-history-and-epics
status: ready-for-agent
blocked-by: ["[[done-review-01-done-reminder]]"]
---
# 01: Status history on tickets

Back to [[status-history-and-epics - spec]]

**What to build:** tickets keep a `status-history` list of `"<status> <YYYY-MM-DD>"` items, and the agent appends one at every status change.
- **Profile rule:** a `status-history` rule in the Matt profile switches the check on.
- **The hook:** when a write changes a ticket's status compared with its version at git `HEAD`, the note hook warns if the history is missing or does not end with the new status. A new file or a repo with no commits counts as a change. The hook does not check the date or the order of earlier items. It warns and never blocks, and it gives the exact item to add. A check run by hand and the conversion of existing files skip it (see the spec's grill decisions).
- **The block:** the Matt profile's `issue-tracker.md` block adds the field to the ticket frontmatter example and says to append at every status change. Existing repos then show an outdated block.

See [[status-history-and-epics - spec|the spec]].

**Blocked by:** done-review 01 (the comparison with `HEAD`)

- [ ] A status change without a matching last history item gets a warning
- [ ] A matching history passes in silence
- [ ] An edit with no status change gets no warning, even with no history
- [ ] A new ticket file counts as a change
- [ ] A profile without the rule produces no check, and `hook-mode: block` never blocks on it
- [ ] `done (PR 12)` counts as `done`, and the conversion of existing files gives no history warning
- [ ] The block carries the instruction, and an older block is reported as outdated
