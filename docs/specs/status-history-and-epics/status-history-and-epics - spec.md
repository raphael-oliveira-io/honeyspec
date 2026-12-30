---
note-type: spec
project: honeyspec
tags: [spec, honeyspec]
created: 2026-11-20
feature: status-history-and-epics
status: done
---
# Status history on tickets, and epics across projects

Back to [[honeyspec]]

## Problem Statement

A ticket in the vault shows when it was created, but not when its status changed. To learn when it went to `ready-for-agent` or when it was done, the user has to leave Obsidian and dig through `git log`.

A goal that spans projects has one spec per repo (ADR 0001), but it has no name or note of its own. Its specs are spread across repos and linked only through `blocked-by` between tickets. Nobody can open one note and see the whole goal or how far along each project is.

## Solution

Following ADR 0004:

- **Status history (steer mode).** Each ticket keeps a `status-history` list in its frontmatter, with one `"<status> <YYYY-MM-DD>"` item per status change.
  - The agent appends to it whenever it changes `status`.
  - When a write changes a ticket's status compared with the last commit and the history does not end with the new status, the note hook warns.
  - Old tickets need no backfill. Their history starts at their next change.
  - Auditing past changes stays with `git log`, in any mode.
- **Epics.** A goal that spans two or more projects gets an **epic** note in the Hub. It lists the features of the goal, links each project's spec, and shows a view of the goal's tickets grouped by project and status.
  - In steer mode, the agent creates the epic note when it writes the first spec for such a goal, and adds each later spec's feature to it in the same change.
  - The entry note lists every epic under `## Epics`.

## User Stories

1. As a user reading a ticket in Obsidian, I want to see the date of each status change, so that I know when work started and when it was done without leaving the vault.
2. As a user, I want the history to read as plain lines such as `done 2026-11-20`, so that it is clear in the properties panel.
3. As an agent changing a ticket's status, I want the block to tell me to append the new status and today's date to `status-history`, so that I keep the history as part of the change.
4. As an agent, I want a warning when I changed a ticket's status but the history does not end with it, so that I fix the history in the same change.
5. As an agent editing an old ticket without changing its status, I want no warning about a missing history, so that old tickets do not flood me.
6. As an agent creating a new ticket, I want its first status to count as a change, so that new tickets start their history from day one.
7. As a user, I want auditing past status changes to rely on `git log`, so that nothing needs backfilling.
8. As a user of a profile that does not switch the history on, I want no new checks, so that the update is safe.
9. As a user with `hook-mode: block`, I want a history warning never to block a write, so that bookkeeping cannot stop the work.
10. As a user planning a goal that spans projects, I want an epic note in the Hub that names it, so that the goal has one place.
11. As a user, I want the epic note to link each project's spec, so that I can go from the goal to every part of it and see them together in the graph.
12. As a user, I want the epic note to show its tickets grouped by project and status, so that I see each project's progress on the goal at a glance.
13. As a user, I want the entry note to list every epic, so that I find the cross-project goals from the vault's entry point.
14. As an agent writing the first spec of a goal that spans projects, I want the block to tell me to create the epic note from the Hub template and add my feature to it, so that the epic exists from the start.
15. As an agent writing a later spec for an existing epic, I want to add my feature and spec link to that epic in the same change, so that sessions in other repos see it.
16. As an agent creating an epic, I want to add it to the entry note's `## Epics` list in the same change, so that the epic is linked from its parent.
17. As an agent, I want a warning when an epic note has no `features` field, so that its view is never silently empty.
18. As an agent, I want the existing incoming-link warning to cover epics, so that an epic missing from `## Epics` is noticed.
19. As a user of a single-repo vault, I want no epics offered, so that the vault does not gain a concept it cannot use.
20. As a user who edited an epic's view, I want later setups and updates to leave it alone, so that my changes stay.
21. As a user of an existing vault, I want `update-vault` to add the epic template, the epic view and the `## Epics` section where they are missing, so that I can start using epics without a new setup.
22. As a user of an existing vault, I want the new block text to be reported as an outdated block and brought in by `update-vault`, so that my repos learn the new instructions.
23. As a user, I want the specs themselves left unchanged by epics, so that membership lives in one place.
24. As a user who writes ticket-to-story links on my own, I want the plugin to neither require nor remove them, so that that choice stays mine.

## Implementation Decisions

- **Prerequisites.** This spec builds on two tickets from other features. It reuses the comparison with the ticket's version at git `HEAD` from done-review ticket 01, and the `.base` files that the profile carries and the scaffold writes once, from cleaner-vault ticket 01. Its tickets should block on those rather than build them again.
- **Status history check.**
  - **Switch:** the profile gains a `status-history` rule that switches the check on. The Matt profile switches it on for tickets.
  - **When it runs:** only when a ticket's status differs from its version at `HEAD`. A new file or a repo with no commits counts as a change.
  - **What it checks:** the hook warns if `status-history` is missing, or if its last item is not `<current status> <date>`.
  - **What it does not check:** that the date is today, or that earlier items are in order.
  - **Severity:** a warning, never an error, in any `hook-mode`.
- **Status history in the block.** The Matt profile's `issue-tracker.md` block adds the field to the ticket frontmatter example. Every status change appends `"<status> <YYYY-MM-DD>"`, and a new ticket starts with its first status. Existing repos see the block as outdated, and `update-vault` brings it in. That path already exists.
- **Epic note type (core).**
  - **Fields:** `note-type: epic` joins the core note types with `project: system`, the base fields and a required `features` list of feature slugs.
  - **Template:** a Hub template gives the frontmatter, `Back to [[<entry note>]]`, a list of spec links, and the embedded epic view.
  - **File name:** `<epic-slug> - epic`, unique in the vault like other notes. Epic notes live in an epics folder of the Hub.
- **Entry note.** The entry-note template gains an `## Epics` section, which in a single-repo vault holds a line saying that epics need two or more projects. The scaffold adds the section to an existing entry note when it is missing, and only adds.
- **Epic view (profile).**
  - **Content:** the Matt profile ships an Epic `.base` whose view lists the tickets whose `feature` is in `this.features`, grouped by project and then by status.
  - **Writing:** it is written once and then belongs to the user, as in ADR 0003.
- **Epic in the block.** The block tells the agent four things:
  - when a spec serves a goal that spans projects, create the epic note from the template if it is missing, or add to the existing one;
  - add the spec's feature to `features` and a link to the spec, in the same change as the spec;
  - add a new epic to the entry note's `## Epics`;
  - leave the spec's own frontmatter unchanged.
- **Single-repo vault.** Its block leaves out the epic instructions, and its entry note's `## Epics` says why.
- **Not built:**
  - backfilling history from git;
  - history on specs or ADRs;
  - a git-derived timeline;
  - an `epic:` field on specs;
  - an agent-kept progress table;
  - ticket-to-story links;
  - anything specific to observe mode.

## Testing Decisions

- Tests check what the hook prints and how it exits, and what the scaffold writes, from throwaway vaults. They never test internal functions.
- **Note hook as a process** (prior art: the note-hook tests, and the real-git vault helper from done-review ticket 01):
  - **Status history:**
    - it warns on a status change without a matching last history item;
    - it stays quiet on a matching history;
    - it stays quiet on an edit with no status change, even with no history;
    - a new ticket file counts as a change;
    - nothing happens when the profile does not enable the rule;
    - `hook-mode: block` does not block on it.
  - **Epic notes:**
    - it reports a missing `features` field;
    - an epic not linked from the entry note gets the incoming-link warning;
    - a complete epic passes in silence.
- **Scaffold as a process** (prior art: the scaffold tests):
  - a new multi-repo vault has the epic template, the Epic `.base` and `## Epics` in the entry note;
  - a single-repo vault has the explanatory line and no epic instructions in its block;
  - an existing entry note gains `## Epics` once;
  - an edited Epic `.base` is left untouched;
  - the block text carries the history and epic instructions, and an older block is reported as outdated by vault status.

## Grill decisions

Taken on 2026-12-30, before implementation. Raphael delegated the grill, so an agent answered in Raphael's place after reading the code and trying the note check on a sample vault. Raphael has not confirmed them yet. Where one differs from the text above, this section wins.

> [!decision] The epic template is not an epic
> **Where does the template live?** In `_Hub/templates/Epic template.md`, a folder the note check skips. Real epics are `_Hub/epics/<epic-slug> - epic.md`. Ticket 02 gave the template the epic's own name, but `<` is not allowed in Windows file names, and a template among the epics would be checked and listed as one.

> [!decision] `features` missing or empty
> **What does the hook say?** A missing `features` is reported like any other missing required field, so it blocks with `hook-mode: block`. The user stories call it a warning, but the spec calls it required. An empty list is a warning, because its view would be silently empty too.

> [!decision] Only vaults of several repos are offered epics
> **What does an existing single-repo vault get?** Nothing. A new one gets the `## Epics` line, but `update-vault` does not add it to an old one: nothing it can use is missing. No single-repo vault gets the template or `Epic.base`.

| # | Question | Decision | Why |
|---|---|---|---|
| 1 | How is the view grouped? | By project, with the status as the sort order inside each group | A Bases view takes only one `groupBy` |
| 2 | Where does `update-vault` offer the additions? | In its separate question, with the views and colours, through `scaffold.js views` | ADR 0003: something missing may have been deleted on purpose |
| 3 | How are statuses compared? | By the status word, as in the done review: `done (PR 12)` is `done`. History items hold only the word and the date | A note added to the status is not a change |
| 4 | What about a converted or renamed ticket? | The conversion does not warn and invents no history. An edit before the next commit does warn, but without claiming that the status changed: it says to leave the history if the ticket already had that status | To git it is a new file, and new files count. The same goes for a folder without git |
| 5 | Does a check run by hand look at the history? | No, as with the done review | The history is about a write, and by hand there is none |
| 6 | What does the warning say? | The exact item to add, with today's date on this machine | The agent fixes it in one edit. UTC would give tomorrow's date in the evening in Brazil |
| 7 | Which changes count? | Every status, whichever skill writes it, and a new ticket's first one | The rule is about tickets, not about done |
| 8 | How does a single-repo vault's block leave epics out? | The profile's text has a section that is only kept with several repos | The scaffold and the vault status render the same text, so they always agree |
| 9 | Does Note-Conventions mention both? | Yes, briefly, in the profile's section | It is the only part that `update-vault` refreshes |
| 10 | What if the user refused the template? | The block and Note-Conventions say enough to write an epic without it | A refusal must not leave a broken instruction |
| 11 | In which order does the agent write? | Entry note, epic, spec | Each new note is already linked when the hook checks it |
| 12 | Who adds the first spec when a second project joins the goal later? | Whoever creates the epic lists every spec the goal already has | No other session will do it |
| 13 | Does an epic have a status? | No | It is finished when its tickets are, and the view shows that |
| 14 | How does the core know the epic's view? | `epic-view` in `profile.json` names it | The view belongs to the profile and the template to the core |
| 15 | What happens when a single-repo vault grows to several? | The hub command writes the template and the view. The split steps say to replace the `## Epics` line and to run `update-vault` | The hub command never changes an entry note that exists |
| 16 | Does this need an ADR? | No | ADR 0004 holds the decisions, and all of this is easy to reverse |

> [!question] Epics inside one project
> Research on ticket types suggested that an epic could also group several specs of one project. ADR 0004 asks for two or more projects, and this spec keeps that. A large goal inside one repo still has no note of its own.

## Out of Scope

- Observe mode, and any design for it.
- Backfilling `status-history` from git, or history on specs and ADRs.
- A Hub timeline generated from git.
- An `epic:` field on specs.
- A progress table that the agent maintains in the epic.
- Links from tickets to user stories, in either direction.
- A hook that writes any file.

## Further Notes

- Decided in ADR 0004. The glossary term is **Epic**. ADR 0002 sets the boundary: the agent records the history and the hooks only read.
- The read-side and done-review specs also change the Matt profile's `issue-tracker.md` block. The block wording should be reconciled once, in whichever ticket lands last.

## Tickets

**Status:** all done

- [x] [[status-history-and-epics-01-status-history|01-status-history]] · `done` · blocked by done-review 01
- [x] [[status-history-and-epics-02-epic-note-new-vaults|02-epic-note-new-vaults]] · `done`
- [x] [[status-history-and-epics-03-epic-progress-view|03-epic-progress-view]] · `done` · blocked by 02, cleaner-vault 01
- [x] [[status-history-and-epics-04-epic-instructions-in-block|04-epic-instructions-in-block]] · `done` · blocked by 02
- [x] [[status-history-and-epics-05-epics-existing-vaults|05-epics-existing-vaults]] · `done` · blocked by 02, 03
