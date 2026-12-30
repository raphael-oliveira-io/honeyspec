---
note-type: spec
project: honeyspec
tags: [spec, honeyspec]
created: 2026-11-20
feature: done-review
status: done
---
# Done review: keep the vault true when a ticket is done

Back to [[honeyspec]]

## Problem Statement

When a ticket is done, the code has changed, but the notes that describe it do not change with it. The project note, the Hub's architecture and contract notes, and the feature's spec can go on describing the system as it was. Nothing tells the agent to look at them. Each write is checked on its own, so some problems only show across notes and nothing catches them: wikilinks that point nowhere, `blocked-by` entries naming tickets that do not exist, and spec checklists that disagree with tickets other than the one just written.

ADR 0002 settled where this belongs. Keeping existing notes true is **representation**, so it is in scope. Writing new documentation, running code checks and recording status dates are not. The hooks stay read-only. The profile's block in `issue-tracker.md` still says the plugin changes "where files go and how they are named, never what a skill does". That wording is now narrower than the plugin, which already asks for progress lists and cross-repo `blocked-by` reads.

## Solution

When the agent's write moves a ticket to done, the note hook adds a **done review** to the context it returns. It does this once per ticket per session, and it never blocks. The review has two parts:

1. **Notes to check.** The hook names the notes that may describe what the ticket changed: the project note, the Hub notes the project note links to, and the feature's spec. It asks the agent to update any of them that no longer match the code. It only edits notes that already exist, and "nothing to change" is a normal outcome.
2. **Sweep.** The hook lists the problems it finds in the ticket's repo and in the cross-repo `blocked-by` links to and from that repo: broken wikilinks, `blocked-by` entries naming missing notes, and spec checklists that disagree with their tickets.

The review is switched on by a profile rule, `done-review`, which names the status value that means done. The Matt profile switches it on with `done`. The `issue-tracker.md` block is reworded to state the representation principle.

## User Stories

1. As an agent finishing a ticket, I want to be told which existing notes might now be wrong, so that the vault keeps describing the code as it is.
2. As an agent, I want those notes named, not a generic "review the docs", so that I can open them and decide quickly.
3. As an agent, I want to be told that finding nothing to change is normal, so that I do not invent edits to satisfy the reminder.
4. As an agent, I want to be told to edit only notes that already exist, so that I do not write new documentation the user did not ask for.
5. As a user, I want the agent to check the notes when the work closes, so that I do not find the architecture note outdated weeks later.
6. As a user, I want the reminder only when a ticket really moves to done, not on every later write to a done ticket, so that it stays meaningful.
7. As an agent, I want the reminder once per ticket per session, so that touching a done ticket again (fixing a typo) does not repeat it.
8. As an agent in a new session that edits a ticket already marked done in the last commit, I want no reminder, so that old work does not trigger reviews.
9. As an agent writing a brand-new ticket file that starts as done, or working in a repo with no commits, I want the reminder once, so that work never committed still gets reviewed.
10. As an agent, I want no reminder when a ticket becomes `wontfix`, so that work that changed no code does not ask for a review.
11. As an agent, I want the sweep to report broken wikilinks in the ticket's repo, so that links that point nowhere are fixed while the context is fresh.
12. As an agent, I want the sweep to report `blocked-by` entries that name a note no one can find in the vault, so that blockers are not silently ignored.
13. As an agent, I want the sweep to report spec checklists in the repo that disagree with their tickets, so that progress stays correct beyond the one ticket I wrote.
14. As an agent, I want cross-repo `blocked-by` links to and from this repo checked too, so that a dependency on another repo is not broken without anyone seeing it.
15. As an agent, I want problems in unrelated repos left out of the sweep, so that I am not asked to fix what this session cannot touch.
16. As a user with `hook-mode: block`, I want the done review never to block a write, so that a review reminder cannot stop the work.
17. As an agent, I want a format error in the note and the done review to arrive together in one message, so that I fix the note and do the review in one pass.
18. As a user, I want the done review switched on by the profile, so that an SDD whose "done" is called something else, or that has no tickets, is not affected.
19. As a maintainer of a profile, I want to name the done status as data in the profile, so that adding the review to another SDD needs no code.
20. As a user of a vault whose profile does not enable `done-review`, I want no change in behaviour, so that the update is safe.
21. As a user reading the vault's block in `issue-tracker.md`, I want it to state what the plugin may and may not change in the same terms as ADR 0002, so that the agent and I share one rule.
22. As a user, I want the plugin never to write the date of a status change or any other file on its own, so that the hooks stay predictable and the agent's edits never conflict with them.
23. As a user running the hook by hand on a ticket, I want the format check only and no done review, so that the command-line check stays the same.

## Implementation Decisions

- **Profile rule.** `rules` gains `done-review` with the status value that means done (`{ "status": "done" }` in the Matt profile). If the rule is missing, the hook does nothing new. As ADR 0001 requires, the profile only switches the check on and gives its parameter.
- **Transition detection.** After a write to a note of type `ticket` whose frontmatter `status` equals the done value, the hook reads the same file's version at git `HEAD` of its repo. If that version does not exist (new file, repo with no commits, not a git repo) or its `status` differs, the write counts as the transition. The same works for Write and Edit, so the hook does not depend on what the tool reports.
- **Once per ticket per session.** The hook uses the same marker-in-temp-folder approach as the drift warning, keyed by session and ticket path. A missing session id falls back to the same shared key the drift warning uses.
- **Candidate notes.** In order: the project note (the note the project registers, the one ADRs are listed in), the Hub notes the project note links to, and the feature's spec. Only notes that exist are named, as wikilinks. The review text says to update only existing notes that no longer match, and that "nothing to change" is normal.
- **Sweep scope.** The sweep covers every note under the ticket's repo, plus the `blocked-by` entries in other repos that point into this repo and the entries in this repo that point out. It checks:
  - wikilinks that resolve to no note in the vault, using the same name and path resolution as the incoming-link check;
  - `blocked-by` entries naming a missing note;
  - for every spec in the repo with a `## Tickets` section, each ticket against its checklist line, reusing the existing ticket-progress comparison.
- **Output.** The done review is added to the same `additionalContext` as the note check and the drift warning, in one message. It is never an error. With `hook-mode: block`, a format error still exits 2, and the done review travels with it marked as not blocking, the same way drift does.
- **By hand.** When the hook is run by hand with a file path, it never adds the done review.
- **Module shape.** The sweep's link and progress checks are factored so the per-write check and the sweep share one implementation. The sweep is reached only through the hook.
- **Block wording.** The Matt profile's `issue-tracker.md` block replaces "never what a skill does" with the representation principle. The plugin changes how the work is written and kept true in the vault, and it never adds work to the skills' cycle or changes what they decide. `vault-status` then reports existing repos as having an outdated block, and `update-vault` brings them up to date. That already works and needs no change.
- **Not built:** no hook writes files, no status-date field, no instructions in `AGENTS.md`.

## Testing Decisions

- Tests check external behaviour only: what the hook prints and how it exits, given a vault on disk and a PostToolUse payload. They do not test the internal functions.
- One seam: the note hook run as a process, with `tool_input.file_path` and `session_id` on stdin. Prior art: `tests/check-obsidian-note.test.js` and `tests/write-drift.test.js`, with throwaway vaults from `tests/vault-helpers.js`.
- The transition is detected against `HEAD`, so these tests use real git repos, made by `commitAll` in the vault helper. Existing tests keep the fake `.git` folder.
- Cases to cover:
  - the reminder fires when a ticket moves to done against `HEAD`;
  - it does not fire when the ticket was already done at `HEAD`, or for `wontfix`;
  - it fires once per session and again in a new session;
  - it fires for a new ticket file;
  - the candidate notes are named;
  - the sweep reports a broken link, a missing `blocked-by` target, a disagreeing checklist in another spec of the same repo, and a cross-repo `blocked-by` problem;
  - a problem in an unrelated repo is not reported;
  - `hook-mode: block` does not block on the review;
  - a profile without `done-review` produces no review;
  - a by-hand run produces no review.
- The block wording is covered by the existing scaffold tests, which render the profile's blocks.

## Grill decisions

Taken on 2026-12-30, before implementation. Raphael delegated the grill, so an agent answered in Raphael's place after reading the code and trying the sweep on this vault and on a new one. Raphael has not confirmed them yet. Where one differs from the text above, this section wins.

> [!decision] Narrower than the spec and ADR 0002
> **Which Hub notes are named?** The ones the project note links to, except the entry note, Note-Conventions and ADRs. The entry note is an index that every project note links to, Note-Conventions holds writing rules, and an ADR records a decision and should not be edited to match the code. Naming them in every review would teach the agent to skip the list.

> [!decision] Wider than "resolves to no note"
> **Is a link to a file that is not a note broken?** No. Every project note embeds `Tickets.base`, `Specs.base` and `ADRs.base`, so the literal reading would report false problems in every vault. A link is broken when it points to no file Obsidian can see, including files in its excluded folders. Dot folders and `node_modules` do not count.

| # | Question | Decision | Why |
|---|---|---|---|
| 1 | What about notes in the repo that describe the code, such as a current-state note? | The line for the project note adds "and the notes it links to that describe the code" | No new rule to maintain; module notes come with [[code-docs - spec]] |
| 2 | Is a plain glossary link in a vault of several repos broken? | No | It is ambiguous, but it points somewhere |
| 3 | Which files does the sweep read? | Only notes: `note-type` in the frontmatter, or a glossary | Other markdown holds examples and text that only looks like links |
| 4 | Does the sweep read `_Hub/`? | Only in a single-repo vault | The scope is the ticket's repo, and the Hub of a larger vault is a repo of its own |
| 5 | Does the sweep repeat the checklist problems of the ticket just written? | No | The note check already reports them in the same message |
| 6 | What about tickets without a spec, or whose spec has no `## Tickets`? | The sweep says nothing | The spec limits it to specs with that section |
| 7 | How long can the list be? | 20 problems and "and N more", in this order: blockers, checklists, links | A long list is not read, and the cut must not hide the more serious ones |
| 8 | Two tickets done in one patch (Codex)? | One reminder each, and the sweep once | The sweep is the same for both |
| 9 | Must every problem in the sweep be fixed? | No: fix what is clearly wrong, leave links to notes planned for later, tell the user when unsure | Linking to a note not written yet is a normal Obsidian habit, and some problems are older than the ticket |
| 10 | How does the sweep know that a missing blocker in another repo was meant for this one? | Its name starts with a feature of this repo and a number, or its path names the repo's folder | Otherwise nobody can tell, and it stays silent, also when the whole feature is gone from this repo |
| 11 | Does `resolved` trigger the review? | No, only `done` | `resolved` closes a wayfinder question, which changes no code |
| 12 | How are statuses compared? | As the checklist check does, so `done (PR 12)` is still done | Adding a PR number to a done ticket is not a transition |
| 13 | What if git cannot read the last commit? | It counts as a transition, once per session | A missed review is silent; an extra one costs one message |
| 14 | What if there is no note to name and no problem? | The hook says nothing | |
| 15 | Do the other "never what a skill does" texts change? | Only the `issue-tracker.md` block, and the profile's `adaptation.md`, which describes that block | The others are about the setup or the writing rules, and are still true |
| 16 | Is a `blocked-by` entry without `[[ ]]`, such as `[pay-09-x]`, reported? | Not by this review | It is a format problem of that note, for the note check to report if it is ever needed |
| 17 | Does this need an ADR? | No | ADR 0002 holds the decision, and all of this is easy to reverse |

## Out of Scope

- Creating new notes or documentation of any kind, including comments, docstrings and READMEs in code.
- Running code checks (tests, lint, build) or adding process instructions to `AGENTS.md`.
- Recording the date of a status change. `git log` already holds it.
- A hook that writes or fixes files itself.
- A sweep of the whole vault beyond the ticket's repo and its cross-repo blockers.
- Profiles other than Matt's, and the observe mode proposed in `other-sdds`.

## Further Notes

- Decided in ADR 0002, which amends ADR 0001. The glossary term is **Representation**.
- The read-side spec ([[read-side - spec]]) also touches `blocked-by` across repos and the `issue-tracker.md` block. If both are built, the block wording should be written once to cover both.

## Tickets

**Status:** 01–04 done

- [x] [[done-review-01-done-reminder|01-done-reminder]] · `done`
- [x] [[done-review-02-repo-sweep|02-repo-sweep]] · `done` · blocked by 01
- [x] [[done-review-03-cross-repo-blockers-sweep|03-cross-repo-blockers-sweep]] · `done` · blocked by 02
- [x] [[done-review-04-representation-block-wording|04-representation-block-wording]] · `done`
