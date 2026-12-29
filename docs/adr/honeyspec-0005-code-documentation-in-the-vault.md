---
status: accepted
note-type: adr
project: honeyspec
tags: [adr, honeyspec]
created: 2026-11-20
---

# Code documentation in the vault: record what skills produce, propose what nobody writes (clarifies 0002)

Back to [[honeyspec]]

The vault holds the work (specs, tickets) and some knowledge (ADRs, glossaries), but most of what is known about the code is missing. Some of it is produced and then lost. `/code-review` reports only in chat (since `mattpocock-skills` 1.3.2, `/implement-spec` also comments the reports on its PR, but they still do not reach the vault), a PR body lives on GitHub, `/research` writes a file without an agreed place, and `/implement-spec`'s exploration notes sit outside the repo. Some of it is never written at all, such as a note per module.

ADR 0002 keeps new documentation out of the SDD's cycle. This ADR says what may enter the vault, where it lives and who writes it.

## Decisions

- **Recording what a skill already produced is representation. Changing what it produces, or when, is not.** Each output is judged against this rule.
- **Work notes and knowledge notes.** Work notes track a piece of work, or record it at a moment: spec, brief, map, ticket, epic, review. Knowledge notes describe the system and stay true after the work closes: ADR, glossary, research, module. For both kinds, what concerns one project lives in its repo's `docs/`, and what spans projects lives in the Hub. A note about one repo's code kept in the Hub would not travel with the code (branch, PR, a session opened in that repo).
- **The plugin may propose new documentation, never create it without a yes** (clarifies ADR 0002). Who decides that a module deserves a note is the user. The agent asks, and writes only on a yes.
- **Module notes.**
  - **Shape:** `note-type: module` is a core type, since it depends on no SDD. The note lives in `docs/modules/<project> - <module>.md` with `code: [<folders>]`, the folders the module covers. It has `Back to` the project note, whose `## Modules` section is its parent. The template is short: what the module does, its main pieces, how it connects to the others. The agent fills it from the code.
  - **Proposal:**
    - When a ticket moves to done, the done review lists the folders the work touched that no module note's `code` covers.
    - "Touched" means the working tree compared with git `HEAD`, new files included. With nothing pending, the hook uses the files of the last commit. Comparing the branch with `main` would mix tickets on an integration branch.
    - The hook does not decide what a module is: the agent proposes a sensible grouping to the user.
  - **Declining:** a no adds the folder to `no-module-note: [...]` in the project note, and the hook skips listed folders. A per-session marker would ask again every session. Removing a folder from the list makes the hook ask again.
  - **Upkeep:** once created, a module note is an existing note, so the done review keeps it true (ADR 0002).
- **Research.** A research note about one project lives in `docs/research/` with `note-type: research`, and the project note's `## Research` section is its parent. Research that serves several projects lives in the Hub's research folder, and the entry note is its parent. The spec that prompted it links it. The instruction goes in the profile's `domain.md` block, beside the ADR and glossary rules.
- **Code review.**
  - **What is recorded:** the report is recorded verbatim, with its Standards and Spec sections, as `<feature> - review <YYYY-MM-DD>` in the feature's folder. The spec links it.
  - **When:** only when the review found a spec. Otherwise it stays in chat.
  - **Who:** the agent writes it at the end of `/code-review`, by instruction in the `issue-tracker.md` block, which that skill already reads to find the spec.
  - **Type:** it is a work note: it describes a change at a moment and does not stay true.
- **PR link, not PR copy.** The note a PR closes gets `pr: <url>`: the spec under `/implement-spec`, which opens one PR per spec, or the ticket under `/implement`. The implementing agent records it by instruction in the block. `/pr` only writes the body and does not read the tracker.

## Considered and rejected

- **Agents creating module notes on their own when tickets close.** That adds documentation work to the cycle, which ADR 0002 rules out, and it would be the second exception to that rule in a week.
- **Module notes only when a person remembers to ask.** Nothing prompts it, so the notes would rarely exist.
- **Exploration notes from `/implement-spec` in the vault.** The skill keeps them outside the repo on purpose, as throwaway context for its subagents. Inside the repo they would land on the integration branch and in the diff `/code-review` reads.
- **A copy of the PR body in the vault.** GitHub is the source, and a copy drifts on the first edit.
- **Per-project knowledge in the Hub.** It breaks the split between Hub and project, and the notes would not travel with the code.

## Consequences

- The done review (done-review spec) gains the module proposal.
- The core gains the `module` note type and template. The project-note template gains `## Modules` and `## Research`, and `no-module-note` in its frontmatter.
- The Matt profile's blocks gain the research, review and PR instructions. Existing repos see outdated blocks until `update-vault` runs.
- The `issue-tracker.md` block now carries instructions from ADRs 0002, 0004 and this one, plus the read-side spec. Its wording should be reconciled in one pass.
