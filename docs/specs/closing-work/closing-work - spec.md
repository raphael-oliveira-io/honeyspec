---
note-type: spec
project: honeyspec
tags: [spec, honeyspec]
created: 2026-12-30
feature: closing-work
status: ready-for-agent
---
# Closing work: done means done, and finished specs close

Back to [[honeyspec]]

## Problem Statement

The vault can say two things about finished work that are not true.

- **A finished spec stays open.** When the last ticket of a spec is done, nothing tells the agent to change the spec's status: neither Matt's skills nor the vault's block in `issue-tracker.md`. In the published example vault, both specs are still `ready-for-agent` although all their tickets are done. Anyone who asks what is left to build, a person or an agent, sees finished work as pending.
- **An unfinished ticket can be marked done.** An agent can set a ticket to `done` with acceptance criteria not ticked, or while a ticket that blocks it is still open, and the note hook says nothing.

The done review ([[done-review - spec]]) does not cover either. It asks whether notes still describe the code, and reports broken links, missing blockers and checklists that disagree with their tickets.

## Solution

When a ticket moves to done, the done review also reports what looks unfinished: acceptance criteria not ticked, and blockers still open. When a ticket was the last open one of its spec, the review tells the agent to close the spec. If a ticket is opened in a closed spec, it tells the agent to reopen the spec. The block in `issue-tracker.md` states these rules, so the agent usually follows them before the hook has to say anything.

The hook only reads and warns. The agent makes the change, and the user decides the cases that are not clear.

## User Stories

1. As a user, I want a spec to close when its last ticket closes, so that the list of open specs shows only work that is left.
2. As an agent choosing what to do next, I want finished specs marked as done, so that I do not take them for pending work.
3. As a user, I want to be asked when every ticket of a spec was dropped, so that nobody records as done a spec that delivered nothing.
4. As a user, I want a spec I left in `needs-triage` or `needs-info` not to be closed without asking me.
5. As a user, I want a closed spec to reopen when a ticket is added to it or reopened, so that new work is not hidden in a finished spec.
6. As a user with older specs that were never closed, I want them listed the next time a ticket is done in that repo, so that I can fix them without a separate cleanup.
7. As a user, I want to know when a ticket is marked done with acceptance criteria not ticked, so that I can see what was left out.
8. As an agent, I want to be told not to tick a criterion just to clear the message, so that a tick keeps its meaning.
9. As an agent, I want to know when the ticket I finished still has an open blocker, so that I fix the wrong status or the wrong link.
10. As an agent that edits the spec first and the ticket after, as the block says, I want no warning between the two edits.
11. As an agent, I want one ordered message when the last ticket is done, so that its parts do not contradict each other.
12. As a user with `hook-mode: block`, I want none of this to block a write.
13. As a user whose profile does not switch these checks on, I want no change in behaviour.

## Implementation Decisions

### Unfinished tickets

- **When:** a ticket moves to the done status against git `HEAD`, once per ticket per session. This is the done review's own trigger.
- **Acceptance criteria:** every unticked checkbox in the ticket, at any depth and with any list marker, outside code. The whole ticket counts, because Matt's skills also write criteria under a heading and in comments. At most five are quoted, shortened.
- **Blockers:** a blocker whose note exists, in any repo of the vault, and whose status is not closed. A missing blocker is already reported by the sweep. A `wontfix` blocker is not reported.
- **Not checked:** tickets that become `resolved`, which answer a question, or `wontfix`, which deliver nothing.
- **Not in the sweep.** A criterion left open on purpose would come back at every done ticket.

### Closing a spec

- **A spec is ready to close when all of these hold:**
  - it has at least one ticket, and at least one ticket is `done`;
  - every ticket file in the feature's tickets folder is closed, listed in the spec or not;
  - every ticket linked in `## Tickets` exists and is closed, ticked or not;
  - `## Tickets` has no unticked item without a link.
- **Everything dropped** is a separate case: the same conditions, except that every ticket is `wontfix`. The spec is then not ready to close, and the agent asks the user.
- **When:** a ticket goes from open to any closed status, `resolved` and `wontfix` included, and its spec is still open and either ready to close or with everything dropped. Once per spec in one tool call.
- **Only the closing message** comes when the ticket became `resolved` or `wontfix`: no unfinished points, no notes to check, no sweep. ADR 0002 keeps the done review out of `wontfix`, and this does not change it: the closing message is about the spec, not about whether notes still describe the code.
- **Ask instead:** when everything was dropped, or when the spec is `needs-triage` or `needs-info`, the agent asks the user and changes nothing.
- **Reopening:** when a ticket becomes open and its spec is `done`, the agent sets the spec to `ready-for-agent`. For a `wontfix` spec it asks the user. A ticket becomes open in two cases:
  - it is closed at `HEAD` and open now;
  - `HEAD` does not have it, and this is the first write of it that the hook sees in the session. The hook marks every ticket write for this. Without the mark, each edit to a ticket not committed yet would look like a new ticket, and an agent that sets the spec to `done` and then ticks the last criteria would be told to reopen it.

  The message comes at most once per ticket per session, for the same reason.
- **Only ticket writes are checked.** The block edits the spec first and the ticket after, so checking the spec's own write would warn about correct work.
- **Other specs of the repo** come in the sweep, in both directions, grouped in one line per case (close, ask, reopen), after the checklists and before the links. Grouping keeps a vault with many old specs from using up the sweep's limit. The written ticket's own spec is left out of it.
- **The Stage column** of the project note is mentioned in the message and in the block, but never checked: each vault writes it in its own way.

### The message

When a ticket becomes `done`, everything goes in the done review, in this order: what is unfinished, closing the spec, notes to check, sweep. For `resolved` and `wontfix` the closing message comes alone, and so does the reopening message. `<done>` and `<open>` come from the profile. `[[X]]` is the ticket, `[[S]]` the spec and `[[P]]` the project note. The `wontfix` in the texts is the ticket's status as written, not a fixed word. The part about the row is left out when there is no project note.

| Case | Text |
|---|---|
| Criteria | `[[X]] is now done, but these acceptance criteria are not ticked: "…", "…" (and N more). Tick one only if you checked that it is met. If one is not met or was dropped, leave it unticked and tell the user which one and why. Do not tick, delete or reword a criterion to clear this message.` |
| Blocker | `[[X]] is done, but its blocker [[Y]] is still <status>. If Y is finished, its status is out of date; if X never needed it, the link is wrong. Fix what is clearly wrong here, otherwise tell the user.` |
| Close | `Every ticket of [[S]] is closed, but the spec is still <status>. Set its status to <done>, and update its row in [[P]] if that shows the stage. If work is still planned that has no ticket, leave the spec open and tell the user.` |
| Close, with unfinished points above | `[[X]] was the last open ticket of [[S]]. Once the points above are settled, set the spec to <done>, and update its row in [[P]] if that shows the stage.` |
| Spec in triage | `Every ticket of [[S]] is closed, but the spec is <status>. Ask the user whether it is <done>; do not change it yourself.` |
| All `wontfix` | `Every ticket of [[S]] is wontfix, so nothing was delivered. Ask the user whether the spec is wontfix too; do not set it to <done>.` |
| Reopen | `[[X]] is open, but [[S]] is <done>. Set the spec to <open>, and update its row in [[P]] if that shows the stage.` |

When several closing cases apply, the order is: all `wontfix`, spec in triage, unfinished points, close.

### Profile and block

- **`done-review` gains `unfinished: true`**, which switches on the criteria and blocker checks.
- **A new rule, `spec-status`**, switches on closing and reopening: `{ "done": "done", "open": "ready-for-agent", "ask": ["needs-triage", "needs-info"] }`.
- Both use the `done` and `closed` lists that `ticket-progress` already has. Without them the hook does nothing new.
- **The block gains** three instructions: tick an issue's acceptance criteria as each one is verified, before setting it to `done`, and never tick one that is not met; set the spec to `done` when its last ticket closes, but ask the user first when every ticket is `wontfix` or the spec is `needs-triage` or `needs-info`; set it back to `ready-for-agent` when a ticket is added or reopened. Existing repos then show an outdated block until `update-vault` runs.
- **The glossary gains "Closed":** a ticket that needs no more work, finished (`done`, `resolved`) or dropped (`wontfix`). In the profile that is the `done` and `closed` lists together, and `closed` alone holds the dropped ones.

## Testing Decisions

- The seam is the done review's: the note hook run as a process on a throwaway vault with real git repos. Tests check what it prints and how it exits, not internal functions.
- Prior art: the done review's tests, with `commitAll` in the vault helper.
- Each case in the message table has a test. So do the silent cases: spec first and ticket after, boxes in code, a profile without the rules, a run by hand.
- The block's text is covered by the scaffold and vault-status tests.
- One real agent session on the example vault, to see whether the agent leaves unmet criteria unticked. No test can show that.

## Grill decisions

Taken on 2026-12-30, before implementation. Raphael delegated the grill, so an agent answered in Raphael's place, in two rounds, after reading the code and trying cases on a copy of the example vault. Raphael has not confirmed them yet.

> [!decision] The two that matter most
> **Who closes the spec?** The agent, without asking, when at least one ticket is done and none is open, unless the spec is still in triage. ADR 0002 allows it: the status only sums up what was already decided on the tickets.
>
> **What if a criterion is not met?** The ticket may stay `done`. The hook warns once and the agent tells the user. It never refuses the status.

| # | Question | Decision | Why |
|---|---|---|---|
| 1 | New spec, or more tickets in `done-review`? | New spec | `done-review` is already closed on its branch |
| 2 | Does "every ticket closed" always mean finished? | No, at least one must be `done` | A wayfinder's `resolved` tickets share the folder, and would close a spec nobody has built |
| 3 | What if a ticket is listed but not written yet, or written but not listed? | Both keep the spec open while they are open or missing | The file is the truth, and the list shows what is planned |
| 4 | How does a user keep a finished spec open on purpose? | With an unticked item in `## Tickets` that links no ticket | No new field |
| 5 | Which status does a reopened spec take? | Always `ready-for-agent` | It says that work remains; the ticket says who does it |
| 6 | Should reopening a ticket for a small fix flip the spec too? | Yes | The hook cannot know the reason. An edit that keeps the status changes nothing |
| 7 | Do briefs and wayfinder maps close too? | No | No skill picks work by a brief's status, and a map can have parts without tickets yet |
| 8 | Warn about a `wontfix` blocker? | No | It matters before a ticket starts ([[read-side - spec]]), not after it is done |
| 9 | Warn at session start about specs never closed? | No, only in the sweep | It would come back in every session |
| 10 | Does this need an ADR? | No | ADR 0002 covers it, and it is easy to reverse |

## Out of Scope

- Refusing or undoing a status. The hooks stay read-only.
- Checking that a ticked criterion is really met.
- Closing briefs and maps, and checking the Stage column.
- Writing dates on specs.

## Further Notes

- **Limits:** the hook does not see files written by a shell command, or notes in a worktree outside the vault. The sweep finds those specs at the next done ticket.
- An open ticket that was written in an earlier session and never committed counts as new at its first write in the next one, so it can give one reopening message too many.
- A repo that renamed its triage labels gets the direct text instead of the question.
- ADR 0004 gives `status-history` to tickets only, partly because specs rarely change status. This spec makes them change a little more. `git log` still has the dates.
- **Order:** build it after the `done-review` and `read-side` branches are merged. They change the same hook and block. Releasing the three together makes users update their blocks once.
- The two specs of the example vault need `done` by hand, in that repo.
- The idea and its first test come from the research of 2026-12-30. In this repo's history, no ticket was marked done with an open criterion (34 versions checked), so that check is a safeguard. The spec that stays open is a real case.

## Tickets

**Status:** none done → **next: 01**

- [ ] [[closing-work-01-unfinished-ticket-warning|01-unfinished-ticket-warning]] · `ready-for-agent` · blocked by done-review 01 and 02, read-side 01
- [ ] [[closing-work-02-close-finished-spec|02-close-finished-spec]] · `ready-for-agent` · blocked by 01
- [ ] [[closing-work-03-reopen-and-sweep-specs|03-reopen-and-sweep-specs]] · `ready-for-agent` · blocked by 02, done-review 02
