---
note-type: spec
project: honeyspec
feature: convert-existing-specs
status: ready-for-agent
created: 2026-12-28
tags: [spec, honeyspec]
---
# Convert existing files into the vault format

Back to [[honeyspec]] · [[convert-existing-specs - brief]]

## Problem Statement

A repo often has specs, tickets and ADRs before Honeyspec is set up in it. The setup changes only how new notes are written, so these existing files stay out of the vault:

- Specs and tickets sit in `.scratch/`, which Obsidian does not show.
- They have no frontmatter, no `Back to` line and no wikilinks, so they are missing from the graph.
- Their names repeat across features (`spec.md`, `01-<slug>.md`), and ADR names lack the project prefix, so wikilinks to them would be ambiguous.

The user opens a new vault and sees none of the work already done. Converting it by hand means renaming, moving and relinking dozens of files, with a real chance of losing something. This repo alone has 9 specs, 46 tickets and 7 ADRs.

## Solution

A new skill, `/honeyspec:convert-existing`, converts one project's existing files into the vault format. The user runs it when they want. It shows a plan with every file's new name and everything it had to work out, asks once, and then moves and rewrites the files. What the files say does not change. Git holds the originals, and the commit is left to the user.

The setup and `update-vault` never convert anything. When they finish and the project has existing files, they say what they found and suggest the command.

## User Stories

### Finding out

1. As a user who has just set up a vault, I want to be told how many existing files are out of the format, so that I know my earlier work can be brought in.
2. As a user of an older vault, I want `update-vault` to suggest the conversion when it finishes, so that I learn about it after updating the plugin.
3. As a user, I want the setup and `update-vault` to only suggest the command, so that my files are never rewritten by something I ran for another reason.
4. As a user who decided not to convert, I want no warning at session start, so that I am not reminded in every session.

### Planning

5. As a user, I want to see a plan before anything changes, so that I can stop if it is not what I expect.
6. As a user, I want the plan to show each file's current and new path, so that I can check the names.
7. As a user, I want the plan to show the creation date chosen for each note, so that I can spot a wrong one.
8. As a user, I want the plan to list each case where a ticket and its spec's checklist disagree, so that I know which status was used.
9. As a user, I want guesses marked as guesses, so that I can look at those first.
10. As a user, I want files that will not be converted to be listed, so that nothing is left behind without my knowing.
11. As a user, I want the plan to list the README, code and other files that mention an old path, with the new one, so that I can fix them myself.
12. As a user, I want to confirm the whole plan once, so that I do not answer a question per file.
13. As a user, I want to refuse the plan and find my repo exactly as it was, so that looking costs nothing.

### Safety

14. As a user, I want the conversion to refuse to start when a file it would change has uncommitted changes, so that git always has the original.
15. As a user, I want it to refuse when a file to convert is not in git, and to tell me which ones, so that I can commit them first.
16. As a user, I want it to stop when a new name is already taken, so that nothing is overwritten.
17. As a user, I want the text of my files to stay identical apart from a known list of changes, so that I can trust the result without rereading it all.
18. As a user, I want text that does not fit the frontmatter to stay in the body, so that the reason behind a blocker is not lost.
19. As a user, I want the frontmatter fields I already had to be kept, so that my own properties survive.
20. As a user, I want no copy left at the old place, so that an agent never reads an outdated file.
21. As a user, I want to be told what changed and how to undo it if writing fails halfway, so that I can get back to a clean state.
22. As a user, I want the result left uncommitted, so that I can review the diff and commit it myself.

### Specs and tickets

23. As a user, I want specs, tickets and maps moved to the project's visible specs folder, so that Obsidian shows them.
24. As a user, I want their names to include the feature, so that every name is unique in the vault.
25. As a user, I want status and blocker lines to become properties, so that Obsidian can read them.
26. As a user, I want blockers in the same feature to become wikilinks, so that the graph shows the dependencies.
27. As a user, I want blockers that name another feature to be linked too, so that dependencies between features are not lost.
28. As a user, I want an existing checklist brought in line with its tickets, with its extra text kept, so that progress is right from the start.
29. As a user, I want a spec with tickets but no checklist to get one, so that every spec shows its progress.
30. As a user, I want a ticket's own status to win over the checklist, so that the most direct record is the one kept.

### ADRs, glossary and links

31. As a user, I want ADRs to gain the project prefix and keep their number, so that mentions such as "ADR 0003" stay right.
32. As a user, I want the project glossary to keep its name and gain only its frontmatter and `Back to` line, so that the SDD's skills still find it.
33. As a user, I want relative links between converted files to become wikilinks, so that they work in Obsidian after the move.
34. As a user, I want wikilinks that already point at an old name to be updated, so that notes written after the setup do not break.
35. As a user, I want each converted spec and ADR listed in the project note, so that nothing floats loose in the graph.
36. As a user writing a new ADR, I want its number to follow the older ADRs too, so that two decisions never share a number.

### Running it again

37. As a user, I want to run it again and have finished files skipped, so that it is always safe to run.
38. As a user whose spec landed in `.scratch/` after the setup, I want a new run to bring in only that spec, so that I do not fix it by hand.
39. As a user, I want a file that is only partly in the format to be completed, so that hand-started conversions are finished.

### Others

40. As a user of a vault with several repos, I want to convert one project at a time, so that each plan is small enough to review.
41. As a user of a single-repo vault, I want the same command to work, so that the layout does not matter.
42. As a user of a single-repo vault, I want no false warning that nothing links to my glossary, so that I can trust the note check.
43. As the author of a profile, I want to describe the SDD's older layout in the profile, so that the script needs no change for another SDD.

## Implementation Decisions

The central decision is in [[honeyspec-0008-convert-existing-files-by-script]].

### Modules

- **Conversion script (new).** A command-line script like the plugin's others, with two modes. *Plan* writes nothing and returns, for one project, what would be converted, what would not, and any reason to refuse, readable by a person or as JSON. *Apply* computes the same plan again and carries it out.
- **`convert-existing` skill (new).** Checks Node, runs the plan, settles what is ambiguous, shows the plan, asks once, applies it and reports. It runs in the vault folder, like `update-vault`.
- **Profile (changed).** Describes the older layout as data: where specs, tickets, maps and ADRs sat, how the status and blocker lines are written, and which wording means "no blocker".
- **Profile's ADR rule (changed).** Both the domain block and the profile's section of Note-Conventions number a new ADR after the highest number in the folder, with or without the project prefix. Existing vaults get the new text through `update-vault`, as with any block change.
- **Setup and `update-vault` skills (changed).** Both run the plan at the end and, when it finds something, say how many files of each kind and name the command.
- **Note check (changed).** A glossary at the vault's root counts as linked when a note links it by its plain name. Elsewhere in the vault a glossary still has to be linked by path.
- **README (changed).** It says that notes from before the setup are left alone. It must now also describe the conversion.

### What is converted

- Specs, tickets, maps, ADRs and the project glossary of one project already registered in the vault. A project that is not set up, or is out of the vault format, is refused with a pointer to the setup or `update-vault`.
- The feature slug is the name of the feature's folder. The project slug comes from the project note.
- Any other file stays where it is and is listed as not converted.
- A file that already follows the format is skipped. One that follows it in part gains only what is missing.

### What changes in a file

- The name and folder, as Note-Conventions defines them. The glossary keeps both.
- The frontmatter gains the fields that are missing. Fields already there are kept.
- The closed list of body changes:
  - status and blocker lines leave the body for the frontmatter;
  - relative links between converted files become wikilinks, keeping their text;
  - wikilinks to an old name point to the new one;
  - the `Back to` line is added below the title;
  - the `## Tickets` checklist is created, or its links, statuses, checkboxes and status line are corrected. Extra text on a line stays.
- Everything else stays the same, line endings included. The script checks this for each file before the first write. A file that would change in any other way is not converted, and the plan says so.

### Values

- **`created`** is the oldest of the first commit date and the file's dates on disk.
- **Status** comes from the ticket, then from the spec's checklist, then `needs-triage`. A status outside the triage labels is kept as written.
- **Blockers** written as plain numbers are resolved inside the feature. The profile's "no blocker" wording gives an empty list.
- **Ambiguous blockers** are returned by the plan as open items. The agent proposes an answer for each and passes the answers back to the script. The final plan shows them as guesses. When an item has no answer, the original line stays in the body, `blocked-by` holds only what is certain, and the report says so. Explanations beside a resolved blocker also stay in the body.

### Refusals

- The script refuses before changing anything when a file it would change is not in git or has uncommitted changes, or when a new name is already taken in the vault. It names every file concerned, not only the first.
- Unrelated uncommitted changes in the repo do not stop it.
- It never renumbers and never overwrites.

### Links from elsewhere

- Wikilinks to old names are updated in the project's own notes and in the Hub.
- Notes in other projects, the README, code and other files that are not notes are never changed. The plan lists them with the new path.

### Applying

- The result for every file is computed and checked in memory, and only then written.
- If the repo changed between the confirmed plan and the apply, so that the plan is no longer the same, the script refuses and asks for a new plan.
- The project note gains a row in Specs for each converted spec and an item in Decisions for each converted ADR, unless it already links them.
- Afterwards the note check runs on every converted note and the skill shows what it says. Nothing is committed.

## Testing Decisions

- Tests check external behaviour only: what a script prints, how it exits and what is on disk afterwards. They do not test internal functions.
- **One main seam: the conversion script run as a process** on a throwaway vault. Prior art: the scaffold, vault-status and code-folders tests, and the shared vault helpers.
- The vault helper gains a way to make a repo a real git repo with a commit, because the refusals and dates depend on git. The done-review spec needs the same helper: whichever is built first adds it. Existing tests keep the fake `.git` folder.
- Cases to cover:
  - plan mode changes nothing on disk;
  - a project with specs, tickets, a map, ADRs and a glossary is converted, and the note check is silent on every result;
  - the body is identical outside the closed list, with both LF and CRLF line endings;
  - no file is left at the old place;
  - a file that is not in git, one with uncommitted changes and a name already taken each refuse, name the file and change nothing;
  - a ticket and a checklist that disagree, a ticket with no status, and a spec with no checklist;
  - blockers: none, several numbers, another feature, and one left without an answer;
  - extra text in a checklist line and beside a blocker survives;
  - own frontmatter fields survive;
  - `created` takes the older date, whether it comes from git or from the disk;
  - wikilinks to old names are updated in the project and the Hub, and only listed for other projects and for files that are not notes;
  - an unrecognised file stays and is listed;
  - a second run changes nothing, and a run after a new file lands in `.scratch/` converts only that file;
  - a plan that no longer matches the repo is refused;
  - a single-repo vault and a vault of several repos.
- **The glossary warning** is tested at the note check's existing seam, the hook run as a process: a root glossary linked by its plain name passes, and one that nothing links to still gets the warning.
- The ADR numbering text is covered by the existing scaffold and vault-status tests, which render the profile's blocks.
- The skills are prose. They are covered by the scripts they call and by the manual checklist, which gains a scenario for the conversion.
- Converting this repo's own files is the final manual test.

## Out of Scope

- Converting feature by feature, or every project of the vault in one run.
- Converting on its own from the setup, `update-vault` or a hook.
- Changing the vault format, apart from the ADR numbering rule.
- Editing the README, code or any other file that is not a note, in the user's repo.
- Existing ADRs or other notes in the Hub, and existing files of SDDs other than the profile's.
- Renumbering ADRs or tickets.
- Committing or pushing the result.
- An undo command. Git does that.

## Further Notes

- Until this repo is converted, its new ADRs continue from 0008, by hand, because the numbering rule in its `docs/agents/` still counts only prefixed names.
- Four tickets in this repo have blockers that name another feature and carry an explanation (`code-docs` 02, `observe-mode` 08, and `status-history-and-epics` 01 and 03). They are the real cases for ambiguous blockers.
- The `repo-drift` spec has five tickets and no checklist, so it is the real case for creating one.
- The done-review spec plans a sweep for broken links and checklists. The conversion does not depend on it.

## Tickets

**Status:** none done → **next: 01**

- [ ] [[convert-existing-specs-01-root-glossary-link]] · `ready-for-agent`
- [ ] [[convert-existing-specs-02-adr-numbering]] · `ready-for-agent`
- [ ] [[convert-existing-specs-03-conversion-plan]] · `ready-for-agent`
- [ ] [[convert-existing-specs-04-convert-specs-and-tickets]] · `ready-for-agent` · blocked by 03
- [ ] [[convert-existing-specs-05-ticket-checklists]] · `ready-for-agent` · blocked by 04
- [ ] [[convert-existing-specs-06-ambiguous-blockers]] · `ready-for-agent` · blocked by 04
- [ ] [[convert-existing-specs-07-adrs-maps-glossary]] · `ready-for-agent` · blocked by 04
- [ ] [[convert-existing-specs-08-old-name-references]] · `ready-for-agent` · blocked by 07
- [ ] [[convert-existing-specs-09-run-again]] · `ready-for-agent` · blocked by 05, 06, 07
- [ ] [[convert-existing-specs-10-suggest-conversion]] · `ready-for-agent` · blocked by 08, 09
- [ ] [[convert-existing-specs-11-convert-this-repo]] · `ready-for-human` · blocked by 01, 08, 09
