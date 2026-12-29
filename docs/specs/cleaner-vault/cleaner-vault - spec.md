---
note-type: spec
project: honeyspec
tags: [spec, honeyspec]
created: 2026-11-20
feature: cleaner-vault
status: ready-for-agent
---
# Cleaner vault: views by default, hiding non-note files by choice

Back to [[honeyspec]]

## Problem Statement

Opening the vault in Obsidian shows much more than notes:

- Every repo's root files (`README.md`, `CLAUDE.md`, `AGENTS.md`, `package.json`…) and the SDD's config in `docs/agents/` sit in the file explorer next to the specs and tickets.
- Hiding code folders today only changes the explorer. Those folders still show in search and in the graph, and every markdown file inside them (a `README.md` under `src/`, say) becomes a lone node in the graph.
- Nothing gives an overview of the work. To see which tickets are open across projects, or which specs and ADRs a project has, the user opens spec after spec or reads the hand-kept tables.
- In the graph, every note looks the same, so specs, tickets and ADRs cannot be told apart at a glance.

None of this can be fixed by moving files, because the SDD and the code expect them where they are.

## Solution

Following ADR 0003:

- **Views and colours by default.** The setup writes three Bases views into the Hub: Tickets, Specs and ADRs. The entry note shows the open tickets and all specs and ADRs. Each project note shows its own tickets, specs and ADRs. The graph gets one colour per `note-type`. Once written, the views and colours belong to the user and are never overwritten.
- **Hiding non-note files by choice.** The existing per-project hide question now covers all **non-note files**: code folders, root files and `docs/agents/`, with exceptions the user names. Hiding takes them out of the explorer, search and the graph at once. The script that does this is renamed to match.
- **Existing vaults.** `update-vault` adds the missing views, colours and embeds. When a repo still uses the older, narrower hide, `update-vault` says so and gives the command to apply the wider one. A folder added later that is not yet excluded from search and the graph is reported as drift and fixed by `update-vault`.

## User Stories

1. As a user opening the vault, I want the Hub's entry note to show the open tickets of every project grouped by status, so that I see what is in progress without opening specs.
2. As a user, I want the entry note to show every spec and every ADR grouped by project, so that I can find any of them from one place.
3. As a user opening a project note, I want to see that project's tickets, specs and ADRs, so that I get its state without filtering anything.
4. As a user, I want the views to update by themselves as notes change, so that they never go stale like a hand-kept table.
5. As a user, I want to open each view on its own as well as embedded, so that I can sort and filter it in full screen.
6. As a user, I want each note type to have its own colour in the graph, so that I can tell specs, tickets and ADRs apart at a glance.
7. As a user with my own graph colour groups, I want the setup to add its groups beside mine, so that my groups are kept.
8. As a user who edited a view or a colour, I want later setups and updates to leave my edits alone, so that customising the vault is safe.
9. As a user setting up a repo, I want one question about hiding non-note files, with a list of exactly what would be hidden and what stays shown, so that I decide once and knowing what changes.
10. As a user, I want root files such as `README.md` and `CLAUDE.md` and the SDD's config in `docs/agents/` to be part of that list, so that the explorer shows notes and nothing else.
11. As a user, I want to keep specific folders or files shown, such as the `README.md`, so that hiding is not all or nothing.
12. As a user who chose to hide, I want the hidden files gone from search and the graph too, so that the graph has no lone nodes from the code.
13. As a user, I want code folders created later to be hidden in the explorer straight away, so that the explorer stays clean without rerunning anything.
14. As a user, I want to be told when a folder created later still shows in search and the graph, and to fix it with `update-vault`, so that the exclusion catches up without me tracking it.
15. As a user who changes their mind, I want `show` to bring everything back, so that hiding is reversible.
16. As a user, I want `show` to remove only what `hide` added to the excluded list, so that the data and build folders I excluded at setup stay excluded.
17. As a user of an existing vault, I want `update-vault` to add the views, the colours and the embeds that are missing, so that my vault gets them without a new setup.
18. As a user of an existing vault whose notes already embed a view, I want nothing added twice, so that my notes stay tidy.
19. As a user of an existing repo that hides code folders the old way, I want `update-vault` to tell me that hiding now covers more and give me the command, rather than widen my choice by itself, so that what I hide stays my decision.
20. As a user on an Obsidian version without Bases, I want the vault to keep working, with the embeds simply not rendering, so that nothing breaks.
21. As a user, I want the README to say which Obsidian version the views need, so that I know why they might not render.
22. As an agent, I want the Projects table and the spec's `## Tickets` checklist to stay as they are, so that my skills and the hook keep reading the markdown they read today.
23. As a user of a single-repo vault, I want to know that my hide choice, views and colours are committed with the repo, so that I know my team gets them too.
24. As a maintainer of a profile, I want to define the views and the colours for the profile's own note types in the profile, so that another SDD can bring its own without code.
25. As a user, I want the hook not to validate the `.base` files as notes, so that the views never trigger warnings.

## Implementation Decisions

- **Profile.** The profile gains:
  - its Bases view definitions, as the three `.base` files the scaffold copies;
  - `graph-colors`, the colour for each of the profile's note types.

  The core sets colours for the core note types (`hub`, `project`, `adr`, `glossary`). The Matt profile defines Tickets, Specs and ADRs, and colours for `spec`, `ticket`, `brief` and `map`.
- **Views.**
  - **Tickets:** "Open" (note type `ticket`, status not `done` or `wontfix`, grouped by status, with project and feature as columns) and "This project" (the tickets whose `project` equals the embedding note's, grouped by status).
  - **Specs and ADRs:** "All" (grouped by project, with status) and "This project".
  - **Where they show:** the entry-note template embeds Tickets "Open" and Specs and ADRs "All". The project-note template embeds the three "This project" views.
- **Scaffold, hub mode.** It writes the three `.base` files into the Hub and adds the colour groups to the graph settings, each only when missing. A colour group is missing when no group has the same note-type query. The user's groups and any existing `.base` file are never changed.
- **Scaffold, existing notes.** When `update-vault` runs, the scaffold adds a `## Views` section with the embeds to the entry note and to each project note that does not already embed that view's `.base`. It only adds and never rewrites what is there.
- **Non-note files script.** The code-folders script is renamed to the non-notes script, with the same `list`, `hide` and `show` commands and arguments.
  - **What `hide` plans:** every top-level folder except `docs/`, `_Hub/` in a single-repo vault, folders holding notes and `--keep`, as today. On top of that, every root file of the repo and `docs/agents/`, minus `--keep`, which now accepts file names.
  - **Explorer:** the CSS rule hides folders by exclusion, as today, and adds rules for the planned root files and `docs/agents/`.
  - **Search and graph:** `hide` adds the planned folders and files to Obsidian's excluded files as an explicit list, and records which entries it added. Running `hide` again replaces the repo's own entries.
  - **`show`:** removes the repo's CSS rule and only the excluded entries `hide` recorded. Entries from `--ignore` stay.
  - **`list`:** prints hidden and shown folders and files, and whether the repo uses the older folders-only hide.
- **Vault status.** `vault-status` reports two new things for a repo that hides its non-note files. Both are reported, never blocking.
  - **Drift:** a top-level folder that `hide` would hide but that is missing from the repo's excluded entries. `update-vault` fixes it by running `hide` again with the repo's existing keep list.
  - **Notice:** a repo that hides with the older folders-only rule. This is not drift, because widening the choice is the user's call.
- **update-vault skill.** Its plan gains three kinds of line:
  - views, colours and embeds to add;
  - exclusion lists to refresh;
  - repos still on the older hide, with the `hide` command to widen it, which the skill does not run.
- **setup-sdd-vault skill.** Step 3's hide question, the section on code folders in the file explorer and the steps for splitting a single-repo vault are rewritten for non-note files and the renamed script, in the terms of ADR 0003.
- **No version check.** The setup does not check the Obsidian version or switch the Bases core plugin on. The README states that the views need Obsidian 1.9 or later.
- **Unchanged:** the Projects table, the spec's `## Tickets` checklist and the note hook's checks. The hook keeps validating only markdown files, so `.base` files are not notes to it.

## Testing Decisions

- Tests check what each script writes to disk and prints, from a throwaway vault, and never its internal functions.
- Three existing seams, each run as a command-line process:
  - **Scaffold** (prior art: the scaffold tests):
    - the hub mode writes the three views and the colour groups;
    - a second run, or a vault with a changed `.base` and its own colour groups, is left as it was apart from what is missing;
    - the entry and project notes embed the right views;
    - on an existing vault, a `## Views` section is added once and never twice.
  - **Non-notes script** (prior art: the code-folders tests, renamed with the script):
    - `list` shows root files and `docs/agents/`;
    - `--keep` keeps a file shown;
    - `hide` writes the excluded entries;
    - `show` removes only those and leaves `--ignore` entries;
    - a single-repo vault keeps `_Hub/` and `docs/` shown;
    - rerunning `hide` replaces the repo's entries without duplicates.
  - **Vault status** (prior art: the vault-status tests):
    - a new top-level folder in a hiding repo is reported as drift;
    - a repo that does not hide reports nothing new;
    - a repo on the older hide gets the notice and is not marked as drift.
- The update-vault and setup skills are prose. They are covered by the scripts they call and by the manual checklist.

## Out of Scope

- Moving or renaming any file of the SDD or of the code.
- Replacing the Projects table or the `## Tickets` checklist with views.
- Refreshing views or colours the user already has when the plugin updates.
- Widening an existing repo's hide choice without the user running `hide`.
- Checking the Obsidian version or editing Obsidian's core-plugin settings.
- Views or colours for other SDDs' profiles, and the observe mode proposed in `other-sdds`.
- Regex entries in Obsidian's excluded files.

## Further Notes

- Decided in ADR 0003, which amends ADR 0001's code-folders decision. The glossary term is **Non-note files**.
- Adding a `## Views` section to existing entry and project notes was not discussed explicitly. It follows ADR 0003's rule that whatever only adds is on by default.
- If Obsidian is open while the scaffold or the script writes its settings, Obsidian may write its in-memory settings back over them. The setup already tells the user to reload; the same applies here.

## Tickets

**Status:** none done → **next: 01**

- [ ] [[cleaner-vault-01-bases-views-new-vaults|01-bases-views-new-vaults]] · `ready-for-agent`
- [ ] [[cleaner-vault-02-graph-colours|02-graph-colours]] · `ready-for-agent`
- [ ] [[cleaner-vault-03-views-and-colours-existing-vaults|03-views-and-colours-existing-vaults]] · `ready-for-agent` · blocked by 01, 02
- [ ] [[cleaner-vault-04-rename-to-non-notes|04-rename-to-non-notes]] · `ready-for-agent`
- [ ] [[cleaner-vault-05-hide-root-files-and-agents-config|05-hide-root-files-and-agents-config]] · `ready-for-agent` · blocked by 04
- [ ] [[cleaner-vault-06-exclude-hidden-from-search-and-graph|06-exclude-hidden-from-search-and-graph]] · `ready-for-agent` · blocked by 05
- [ ] [[cleaner-vault-07-exclusion-drift-and-older-hide-notice|07-exclusion-drift-and-older-hide-notice]] · `ready-for-agent` · blocked by 06
