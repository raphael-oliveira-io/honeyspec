---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-12-30
feature: closing-work
status: ready-for-agent
blocked-by: ["[[done-review-01-done-reminder]]", "[[done-review-02-repo-sweep]]", "[[read-side-01-read-rules-in-block]]"]
---
# 01: Warn when a done ticket looks unfinished

Back to [[closing-work - spec]]

**What to build:** when a ticket moves to done, the done review starts with what looks unfinished: acceptance criteria not ticked, and blockers whose notes are still open. The texts are in the spec. The Matt profile switches it on with `unfinished: true` in its `done-review` rule. The `issue-tracker.md` block tells the agent to tick each acceptance criterion as it verifies it, before setting the issue to `done`, and never to tick one that is not met. See [[closing-work - spec|the spec]].

- [ ] A ticket that moves to `done` with unticked criteria gets the warning, which quotes at most five and counts the rest
- [ ] Criteria under a heading, nested or in comments count; boxes in fenced or indented code do not
- [ ] An open blocker is reported, also when it is in another repo of the vault
- [ ] A closed blocker says nothing, and a missing one is reported only by the sweep
- [ ] No warning for a ticket already `done` at `HEAD`, or one that becomes `resolved` or `wontfix`
- [ ] It comes once per ticket per session, never blocks with `hook-mode: block`, and does not appear in a run by hand
- [ ] A profile without `unfinished` produces no warning
- [ ] The block carries the instruction, and an older block is reported as outdated
- [ ] In a real session on a copy of the example vault with one criterion not met, the agent leaves it unticked and tells the user
