---
note-type: spec
project: honeyspec
tags: [spec, honeyspec]
created: 2026-11-20
feature: code-docs
status: ready-for-agent
---
# Code documentation in the vault

Back to [[honeyspec]]

## Problem Statement

The vault shows the work (specs, tickets) and some knowledge (ADRs, glossaries), but little about the code itself.

- Some of what agents produce is lost or scattered. A `/code-review` report exists only in chat. A PR lives on GitHub, and nothing in the vault points to it. `/research` writes a file wherever it sees fit, with no agreed place, format or link.
- Some documentation is never written. No note explains what a module does, so a user who opens the vault learns how the work was planned but not how the code is organised.

## Solution

Following ADR 0005:

- **Module notes, proposed and confirmed.** When a ticket is done, the done review lists the folders the work touched that no module note covers. The agent asks the user whether to write a module note. On a yes it writes one in the project's `modules` folder and lists it under the project note's `## Modules`. On a no, the folder goes on the project note's `no-module-note` list and is not proposed again. Once written, a module note is kept true by the done review, like any existing note.
- **Research in a known place.** Research about one project goes in the project's `research` folder and is listed under the project note's `## Research`. Research that spans projects goes in the Hub's `research` folder and is listed from the entry note. The spec that prompted it links it.
- **Code reviews recorded.** When `/code-review` finds a spec, its report is saved verbatim in the feature's folder as a review note, and the spec links it.
- **PR links.** The spec or ticket that a PR closes records the PR's URL.

## User Stories

1. As a user, I want a note per module that explains what it does, its main pieces and how it connects, so that I can understand the code from the vault.
2. As a user, I want the agent to propose a module note when a ticket touches code that has none, so that the notes appear without my having to remember them.
3. As a user, I want nothing written until I say yes, so that I decide which modules deserve a note.
4. As a user who says no for a folder, I want never to be asked again about it, so that the proposal does not become noise.
5. As a user who changes my mind, I want to remove a folder from the declined list and be asked again, so that the choice is reversible.
6. As an agent closing a ticket, I want the done review to name the touched folders that no module note covers, so that I can propose a sensible grouping to the user.
7. As an agent, I want folders already covered by a module note's `code` left out, so that I only propose what is missing.
8. As an agent marking a ticket done before committing, I want the touched folders taken from the uncommitted changes, new files included, so that the proposal matches this ticket's work.
9. As an agent marking a ticket done after committing, I want the touched folders taken from the last commit, so that the proposal still works.
10. As an agent on an integration branch, I want the proposal limited to this ticket's changes, not the whole branch, so that other tickets' work is not mixed in.
11. As an agent writing a module note, I want a short template with the folders it covers in its frontmatter, so that every module note has the same shape.
12. As an agent, I want a warning when a module note has no `code` or is not listed from the project note, so that module notes stay connected.
13. As a user, I want existing module notes in the done review's list of notes to check, so that they stay true as the code changes.
14. As an agent running `/research` in a project, I want the block to tell me where the note goes, its frontmatter and its parent, so that research is never lost in a random folder.
15. As an agent running research that serves several projects, I want it to go in the Hub, so that it is not tied to one repo.
16. As a user, I want the spec that prompted a research to link it, so that I can follow why it was done.
17. As an agent finishing `/code-review` with a spec found, I want the block to tell me to save the report verbatim as a review note in the feature's folder, so that the review outlives the chat.
18. As a user, I want the spec to link its reviews, so that I can see every review of the feature.
19. As an agent running `/code-review` with no spec, I want no review note written, so that a review with no feature does not create orphan notes.
20. As an agent opening a PR for a spec with `/implement-spec`, I want to record its URL on the spec, so that the vault points to it.
21. As an agent opening a PR for a ticket with `/implement`, I want to record its URL on the ticket, so that each ticket points to its PR.
22. As a user, I want the vault to hold only the PR's link and never a copy of its body, so that nothing drifts from GitHub.
23. As a user of an existing vault, I want the new block text reported as outdated and brought in by `update-vault`, so that my repos learn the new instructions.
24. As a user of an existing vault, I want `update-vault` to add `## Modules` and `## Research` to project notes that lack them, so that the new notes have a parent.
25. As a user, I want `/implement-spec`'s exploration notes left where the skill puts them, so that the skill works as designed.

## Implementation Decisions

- **Prerequisite.** The module proposal extends the done review from done-review ticket 01. It also reuses that ticket's real-git test helper.
- **Module note type (core).**
  - **Fields:** `note-type: module` joins the core types, with `project` and a required `code` list of folders relative to the repo.
  - **Name and place:** `<project> - <module>`, in the project's `docs/modules/` folder.
  - **Template:** `Back to` the project note, and three short sections: what it does, its main pieces, how it connects.
  - **Parent:** the project-note template gains a `## Modules` section.
- **Project note.** It gains `## Modules`, `## Research`, and `no-module-note: []` in its frontmatter. The scaffold adds missing sections to existing project notes and only adds.
- **Module proposal in the done review.**
  - **Touched files:** after the review's candidate notes, the hook lists the folders containing the files the work touched: the working tree against `HEAD`, new files included, or the last commit's files when nothing is pending.
  - **What it leaves out:** a folder is dropped if any module note's `code` covers it (the same folder or a parent), or if it is on the project note's `no-module-note` list. Paths under the vault's ignored folders and notes folders (`docs/`, `_Hub/`) are not code and never listed.
  - **What it tells the agent:** propose a grouping to the user, write a module note only on a yes, and add declined folders to `no-module-note`.
  - **Severity:** context only, never an error.
- **Research (domain block).** The Matt profile's `domain.md` block adds three rules:
  - a project's research goes in `docs/research/` with `note-type: research`, `Back to` the project note, and a line under its `## Research`;
  - research that spans projects goes in the Hub's research folder, with the entry note as parent;
  - the spec that prompted it links it.
- **Review (issue-tracker block).**
  - **What to save:** when `/code-review` found a spec, save its report verbatim (Standards and Spec sections) as `<feature> - review <YYYY-MM-DD>` in the feature folder, with `note-type: review`, the feature's frontmatter, and `Back to` the spec.
  - **Spec link:** the spec gains a `## Reviews` line linking it.
  - **No spec:** no note.
- **PR link (issue-tracker block).** The note a PR closes gets `pr: <url>`: the spec under `/implement-spec`, the ticket under `/implement`. The implementing agent writes it when it opens the PR.
- **Validation.** The hook knows the new note types: `module` and `research` as knowledge notes, `review` as a work note. Required fields: `code` for module, `feature` for review. The core rules apply as for any note.
- **Existing vaults.** Changed blocks show as outdated in `vault-status`, and `update-vault` replaces them. That already works. `update-vault` also adds the missing project-note sections.
- **Not built:**
  - agent-created module notes without a yes;
  - exploration notes in the vault;
  - copies of PR bodies;
  - per-project knowledge in the Hub;
  - any change to how `/code-review`, `/research`, `/pr` or `/implement-spec` work beyond where their outputs are recorded.

## Testing Decisions

- Tests check what the hook prints and what the scaffold writes, from throwaway vaults. They never test internal functions.
- **Note hook as a process** (prior art: the note-hook tests, and the real-git helper from done-review ticket 01):
  - **Uncovered folders:** a done ticket with uncommitted changes in a folder no module covers lists that folder. A covered folder, a folder under a covering parent, and a folder on `no-module-note` are not listed.
  - **Where touched files come from:** with nothing pending, the last commit's folders are used. Changes under `docs/` are never listed.
  - **New note types:** a module note without `code` is reported, and so is one not linked from `## Modules`. Research and review notes follow the core rules and their required fields.
- **Scaffold as a process** (prior art: the scaffold tests):
  - a new project note has `## Modules`, `## Research` and `no-module-note`;
  - an existing project note gains them once;
  - the module template exists;
  - the `domain.md` and `issue-tracker.md` blocks carry the research, review and PR instructions;
  - an older block is reported as outdated by vault status.
- The skills' following of the instructions (saving reviews, recording PR links) is prose and is covered by the manual checklist, not by automated tests.

## Out of Scope

- Module notes written without the user's yes.
- `/implement-spec` exploration notes in the vault.
- Copies of PR bodies.
- Per-project knowledge notes in the Hub.
- Changing what any SDD skill produces or when.
- Backfilling module notes, research or reviews for existing code.

## Further Notes

- Decided in ADR 0005, which clarifies ADR 0002. Glossary terms: **Work notes**, **Knowledge notes**.
- The `issue-tracker.md` block now carries instructions from ADRs 0002, 0004 and 0005 and from the read-side spec. Its wording should be reconciled in one pass, in whichever of those tickets lands last.

## Tickets

**Status:** none done → **next: 01**

- [ ] [[code-docs-01-module-note-and-project-sections|01-module-note-and-project-sections]] · `ready-for-agent`
- [ ] [[code-docs-02-module-proposal-in-done-review|02-module-proposal-in-done-review]] · `ready-for-agent` · blocked by 01, done-review 01
- [ ] [[code-docs-03-research-notes|03-research-notes]] · `ready-for-agent` · blocked by 01
- [ ] [[code-docs-04-review-notes-and-pr-links|04-review-notes-and-pr-links]] · `ready-for-agent`
- [ ] [[code-docs-05-code-docs-existing-vaults|05-code-docs-existing-vaults]] · `ready-for-agent` · blocked by 01
