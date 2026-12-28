---
note-type: brief
project: honeyspec
feature: convert-existing-specs
status: needs-triage
created: 2026-12-28
tags: [brief, honeyspec]
---
# convert-existing-specs - brief

Back to [[honeyspec]]

> [!note] What this note is
> The input for `/grill-with-docs`. It gathers what we already know and the proposed ideas, but **it is not the spec**. The grilling confirms or drops each point and writes the glossary and ADRs, then `/to-spec` writes `convert-existing-specs - spec`.

## 1. Problem

A repo often has specs, tickets and ADRs before Honeyspec is set up in it. The setup changes only how new notes are written, so the older ones stay out of the vault format:

- Specs and tickets sit in `.scratch/`, which Obsidian does not show.
- They have no frontmatter, no `Back to` line and no wikilinks, so they are missing from the graph.
- Their names (`spec.md`, `01-<slug>.md`) repeat across features, and ADR names lack the project prefix.

## 2. What exists today / what stays the same

- The setup never changes notes that were there before it. The hook checks them only when they are next written, and it skips `.scratch/`.
- `update-vault` fixes a repo's configuration (blocks, registration, Note-Conventions). It does not touch specs, tickets or ADRs, and that stays so.
- The target format already exists, in [[Note-Conventions]] and the profile. This feature does not change it.

This repo is a real case to convert: 9 specs, 46 tickets and 7 ADRs. What they show:

- Status and blockers are written as body lines: `Status:` in specs, `**Status:**` and `**Blocked by:**` in tickets.
- Most blockers are plain numbers (`01, 02`), but some point at another feature and carry prose: `01; done-review 01 (the done review and the real-git test helper)`.
- Specs and tickets link to each other with relative markdown links. ADRs do too, and are also mentioned in prose (`ADR 0003`).
- Eight specs have a `## Tickets` checklist. `repo-drift` has five tickets and no such section.
- The ADRs already have frontmatter, with only `status`.
- Git gives a wrong creation date here: the files were first committed on 2026-12-28, but were written in November.
- `.scratch/` also holds a file that is neither spec nor ticket, `checklist-teste-manual.md`.

## 3. Proposed changes

- Honeyspec converts specs, tickets and ADRs written before the setup, from `.scratch/` and `docs/adr/`, into the vault format: names, frontmatter, wikilinks and ticket checklists.
- The conversion is separate from `update-vault`.
- It shows a plan before changing anything.
- It never loses content.

Decided in the grilling, round 1:

- **A skill of its own**, `/honeyspec:convert-existing`. The setup converts nothing (see round 3).
- **A script does the mechanical work** (plan, names, frontmatter, links, checklists). The agent handles only what is ambiguous.
- **The body stays identical except for a closed list of changes:** status and blocker lines move to the frontmatter, relative links become wikilinks, and the `Back to` line and a missing `## Tickets` section are added. Text that does not fit the frontmatter stays in the body. The script checks this before writing and does not convert a file that changes in any other way.
- **Files are moved, with no copy left behind.** The conversion refuses to start when a file to convert has uncommitted changes or is not in git, so git is the backup.
- **Maps and the project glossary are converted too.** The glossary keeps its name and gains only frontmatter and the `Back to` line. Files it does not recognise stay where they are and are listed in the plan as not converted.
- **One run converts one whole repo**, already set up in the vault, with one confirmation for the whole plan.
- **`created` is the oldest** of the first commit date and the file's dates on disk. The plan shows it for each note.

Decided in round 2:

- **References:** links between converted files become wikilinks. Mentions in prose (`ADR 0003`) stay as they are, since the number does not change. Files that are not notes (README, code) are listed in the plan with the new path and are not changed.
- **A ticket wins over the spec's checklist** when their status differs. A ticket with no status takes the checklist's, and `needs-triage` when neither has one. The plan shows each case.
- **A target name that already exists stops the conversion** before anything changes, and the user resolves it. Nothing is renumbered or overwritten.
- **The ADR numbering rule is fixed as part of this feature.** Today the block in `docs/agents/domain.md` counts only ADRs with the same prefix, so the next ADR in this repo would be `honeyspec-0001`, clashing with the older `0001`. It must count ADRs without a prefix too.
- **Ambiguous blockers:** the agent proposes a reading, marked in the plan as a guess, and confirming the plan accepts it. If it cannot resolve one, the original line stays in the body, `blocked-by` gets only what is certain, and the final report says so.
- **Running it again** skips what is already in the format and handles only what is missing, including a file already in `docs/specs/` without frontmatter.
- **The project note** gains a row in Specs for each spec and an item in Decisions for each ADR. What it already holds does not change.
- **Ending:** everything is computed and checked in memory before the first write. Then the validator runs on every note and the skill shows the result, without committing. If writing fails halfway, it says what changed and how to undo it with git.
- **The older layout is described in the profile** (paths, `Status:` and `Blocked by:` lines). The script only interprets what the profile declares.

Decided in round 3:

- **The name is `convert-existing`.** The files it converts are called **existing files** in the project glossary.
- **An existing `## Tickets` checklist is brought in line too:** the link, the status and the checkbox of each ticket, plus the `**Status:** … → next: NN` line. Extra text on a line stays. This joins the closed list of body changes from round 1.
- **The setup and `update-vault` only suggest it.** When they finish and existing files are waiting, they say what was found and name the command, for the user to run when they want. Neither converts anything or asks to. There is no warning at session start.
- **Recorded as an ADR:** [[honeyspec-0008-convert-existing-files-by-script]].
- **Wikilinks that already point at a file's old name** are updated to the new one.
- **The note check is fixed for single-repo vaults.** It only accepts a link to the glossary with a folder in it (`[[<repo>/GLOSSARY]]`), so a `GLOSSARY.md` at the vault's root always gets a false "no note links to" warning, even when `[[GLOSSARY]]` is linked.

## 4. Out of scope

- Converting feature by feature, or the whole vault in one run.
- Changing the vault format itself, apart from the ADR numbering rule.
- Editing README, code or any other file that is not a note.
- Committing the result.

## 5. Open questions for the grilling

None left. The user confirmed the shared understanding on 2026-12-28.

## 6. Loose ideas
- Use this repo's own notes as the first real conversion.

## 7. Next steps (SDD)
- [x] Fill in sections 1 to 6
- [x] `/grill-with-docs` on this brief
- [x] `/to-spec` → [[convert-existing-specs - spec]]
- [x] `/to-tickets` → 11 tickets, listed in [[convert-existing-specs - spec]]
- [ ] `/implement`, ticket by ticket
