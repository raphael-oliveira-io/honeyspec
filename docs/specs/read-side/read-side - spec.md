---
note-type: spec
project: honeyspec
tags: [spec, honeyspec]
created: 2026-11-19
feature: read-side
status: done
---
# Read side: the skills read back what the vault format writes

Back to [[honeyspec]]

## Problem Statement

The profile's block in `docs/agents/issue-tracker.md` tells the skills where the vault keeps each ticket's status and blockers. It covers writing them. Reading them back has gaps, checked again on 2026-12-30 against version 0.3.0:

- **Finished blockers.** The local tracker's rule is "a ticket is unblocked when every file it lists is `resolved`". Tickets built with `/implement` end as `done`, so read literally a finished blocker never frees anything.
- **Blockers in another repo.** `blocked-by` can hold `[[<other-repo-feature>-01-<slug>]]`, and nothing says how to find that file, or what to do when it is missing. A session opened inside one repo can treat the ticket as free, or as blocked for good.
- **Literal `Status:` lines.** The tracker's text says "set `Status: claimed`". An agent that follows it literally writes a body line beside the frontmatter field, and the two disagree. The block already says that these lines move to the frontmatter, so this is a safety net: no real case has been recorded.

## Solution

- The `issue-tracker.md` block gains one item on reading. Frontier, claim and resolve use `status` and `blocked-by` in the frontmatter only. A blocker's file is found by name anywhere in the vault. The item says which statuses free a ticket and what to do with a blocker that does not.
- The note hook warns when the body of a spec, brief, map or ticket repeats a frontmatter field as a `Status:` or `Blocked by:` line.

## Decisions

From a grill on 2026-12-30. Raphael delegated the answers, and a subagent gave them in his place. The ones he may want to change are marked.

> [!decision] Is ticket 02 still worth building, now that the block says the lines move? (for Raphael to confirm)
> Yes, but narrow. A missing field is already an error, so only a value written in both places is left. It is a safety net and must not raise false alarms.

> [!decision] When does a blocker count as finished? (for Raphael to confirm)
> At `done` or `resolved`, in this repo or another. `wontfix` still blocks: the work was never delivered, so whether the waiting ticket still makes sense is the user's call. The agent names the blocker to the user.

> [!decision] Does the warning block with `hook-mode: block`? (for Raphael to confirm)
> No. It is a guess about prose in a note whose frontmatter is valid. The checklist check is a warning too.

- **A blocker that cannot be found still blocks.** The agent leaves the link, tells the user and goes on to the next free ticket. Starting too early costs more than waiting, and a repo that is not cloned looks the same as a typo.
- **The blocker's status is what the local copy says.** The agent does not fetch or pull other repos.
- **Finding the file:** by name, anywhere in the vault and not only in this repo, skipping dot folders and `node_modules`, which can hold copies. The block already says which folder the vault is.
- **Lines checked:** only above the first `##` section, outside code, not indented, plain or bold, never list items. The value must be one the frontmatter can hold: one word for the status, and numbers, ticket names, links or "None" for blockers. Lower down, such a line can be ordinary text. A stray line there is missed on purpose. The spec's progress line sits below `## Tickets`, so it is never checked.
- **Lines with a remark are left alone.** `/convert-existing` keeps them on purpose, such as the one in [[observe-mode-08-epic-view-reads-indexes]]. A blocker written with its title, such as "01 (Totals page)", looks the same as a remark, so it gives no warning either.
- **Note types:** spec, brief, map and ticket. Not ADRs: no skill picks work by an ADR's status, and older ones carry it as text.
- **Profile:** the rule `frontmatter-only` lists the note types and switches the check on. The labels come from `existing.lines`, which the conversion already uses.
- **When both places disagree, the frontmatter wins for reading.** The hook does not just say "delete the line", because the line can hold the newer value. It says to move the value first.
- **Note-Conventions** says that the two fields are never repeated in the body, since the hook enforces that note.
- **No ADR and no glossary term.** Everything here is easy to reverse, and [[honeyspec-0002-representation-not-format]] already covers reading blockers across repos.

## Out of Scope

- Checking that a blocker exists when a ticket is written. That belongs to the sweep of [[done-review - spec]].
- The opening sentence of the block, which [[done-review-04-representation-block-wording]] rewrites.

## Tickets

**Status:** all done

- [x] [[read-side-01-read-rules-in-block|01-read-rules-in-block]] · `done`
- [x] [[read-side-02-hook-warns-on-body-status|02-hook-warns-on-body-status]] · `done`
