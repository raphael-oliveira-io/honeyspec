---
note-type: spec
project: honeyspec
tags: [spec, honeyspec]
created: 2026-11-20
feature: cleaner-vault
status: done
---
# Cleaner vault: views by default, hiding non-note files by choice

Back to [[honeyspec]]

## Problem Statement

Opening the vault in Obsidian shows much more than notes:

- Every repo's root files (`README.md`, `CLAUDE.md`, `AGENTS.md`, `package.json`…) and the SDD's config in `docs/agents/` sit in the file explorer next to the specs and tickets.
- Hiding code folders today only changes the explorer. Those folders still show in search and in the graph, and every markdown file inside them (a `README.md` under `src/`, say) becomes a lone node in the graph.
- Nothing gives an overview of the work. To see which tickets are open across projects, or which specs and ADRs a project has, the user opens spec after spec or reads the hand-kept tables.
- In the graph, every note looks the same, links have no direction, and lone nodes and links to notes that do not exist yet add noise. The example vault looks better only because its graph was set up by hand.

None of this can be fixed by moving files, because the SDD and the code expect them where they are.

## Solution

Following ADR 0003:

- **Views and colours by default.** The setup writes three Bases views into the Hub: Tickets, Specs and ADRs. The entry note shows the open tickets and all specs and ADRs. Each project note shows its own tickets, specs and ADRs. The graph gets one colour per project, or one per `note-type` in a single-repo vault. A new vault's graph also gets the look of the `honeyspec-example` vault: arrows, sizes, distances, and orphans off. Once written, all of it belongs to the user and is never overwritten.
- **Hiding non-note files by choice.** The existing per-project hide question now covers all **non-note files**: code folders, root files and `docs/agents/`, with exceptions the user names. Hiding takes them out of the explorer, search and the graph at once. The script that does this is renamed to match.
- **Existing vaults.** `update-vault` lists the missing views, colours and embeds, and asks about them apart from its repairs. When a repo still uses the older, narrower hide, `update-vault` says so and gives the command to apply the wider one. When a folder or root file added later is not yet excluded from search and the graph, `vault-status` reports it and `update-vault` fixes it.

## User Stories

1. As a user opening the vault, I want the Hub's entry note to show the open tickets of every project grouped by status, so that I see what is in progress without opening specs.
2. As a user, I want the entry note to show every spec and every ADR grouped by project, so that I can find any of them from one place.
3. As a user opening a project note, I want to see that project's tickets, specs and ADRs, so that I get its state without filtering anything.
4. As a user, I want the views to update by themselves as notes change, so that they never go stale like a hand-kept table.
5. As a user, I want to open each view on its own as well as embedded, so that I can sort and filter it in full screen.
6. As a user of a vault with several repos, I want each project to have its own colour in the graph, so that I see which project a note belongs to. With a single repo, I want one colour per note type instead, so that I can tell specs, tickets and ADRs apart.
7. As a user with my own graph colour groups, I want the setup to add its groups beside mine, so that my groups are kept.
8. As a user who edited a view or a colour, I want later setups and updates to leave my edits alone, so that customising the vault is safe.
9. As a user setting up a repo, I want one question about hiding non-note files, with a list of exactly what would be hidden and what stays shown, so that I decide once and knowing what changes.
10. As a user, I want root files such as `README.md` and `CLAUDE.md` and the SDD's config in `docs/agents/` to be part of that list, so that the explorer shows notes and nothing else.
11. As a user, I want to keep specific folders or files shown, such as the `README.md`, so that hiding is not all or nothing.
12. As a user who chose to hide, I want the hidden files gone from search and the graph too, so that the graph has no lone nodes from the code.
13. As a user, I want code folders created later to be hidden in the explorer straight away, so that the explorer stays clean without rerunning anything.
14. As a user running `update-vault`, I want to be told when a folder or root file created later still shows in search and the graph, and to fix it there, so that the exclusion catches up without me tracking it.
15. As a user who changes their mind, I want `show` to bring everything back, so that hiding is reversible.
16. As a user, I want `show` to remove only what `hide` added to the excluded list, so that the data and build folders I excluded at setup stay excluded.
17. As a user of an existing vault, I want `update-vault` to offer the views, the colours and the embeds that are missing, so that my vault gets them without a new setup.
18. As a user of an existing vault whose notes already embed a view, I want nothing added twice, so that my notes stay tidy.
19. As a user of an existing repo that hides code folders the old way, I want `update-vault` to tell me that hiding now covers more and give me the command, rather than widen my choice by itself, so that what I hide stays my decision.
20. As a user on an Obsidian version without Bases, I want the vault to keep working, with the embeds simply not rendering, so that nothing breaks.
21. As a user, I want the README to say which Obsidian version the views need, so that I know why they might not render.
22. As an agent, I want the Projects table and the spec's `## Tickets` checklist to stay as they are, so that my skills and the hook keep reading the markdown they read today.
23. As a user of a single-repo vault, I want to know that my hide choice, views and colours are committed with the repo, so that I know my team gets them too.
24. As a maintainer of a profile, I want to define the views and the colours for the profile's own note types in the profile, so that another SDD can bring its own without code.
25. As a user, I want the hook not to validate the `.base` files as notes, so that the views never trigger warnings.
26. As a user opening the graph of a new vault, I want arrows, readable sizes and no orphans, so that it looks like the example vault without setting it up by hand.
27. As a user with graph settings of my own, I want only missing colour groups added to them, so that my graph keeps its look.
28. As a user who deleted a view or a colour on purpose, I want to refuse it in `update-vault` without refusing the repairs, so that it does not come back against my will.
29. As a user who hides non-note files, I want notes in the repo's root, such as `GLOSSARY.md`, to stay shown and checked by the hook, so that hiding never takes a note away.
30. As a user, I want a stray markdown file to stop keeping a whole code folder shown, so that folders such as `tests/` are hidden as I expect.
31. As a user converting existing files, I want an outdated exclusion list not to block the conversion, so that a new folder in my repo does not stop me.

## Implementation Decisions

- **Profile.** The profile gains:
  - its Bases view definitions, as the three `.base` files the scaffold copies;
  - `graph-colors`, the colour for each of the profile's note types, used in single-repo vaults.

  The core sets colours for the core note types (`hub`, `project`, `adr`, `glossary`) and the palette for projects. The Matt profile defines Tickets, Specs and ADRs, and colours for `spec`, `ticket`, `brief` and `map`.
- **Views.**
  - **Tickets:** "Open" (note type `ticket`, status not `done`, `resolved` or `wontfix`, grouped by status, with project and feature as columns) and "This project" (the tickets whose `project` equals the embedding note's, grouped by status).
  - **Specs and ADRs:** "All" (grouped by project, with status) and "This project".
  - **Where they show:** the entry-note template embeds Tickets "Open" and Specs and ADRs "All". The project-note template embeds the three "This project" views.
- **Graph colours.**
  - **Several repos:** one group for `_Hub` and one per project, by the project's path in the vault, such as `path:"prices/"`. The palette starts with the example vault's colours: `_Hub` `#A78BFA`, then `#3B9EFF` and `#FF9A3C` for the first two projects. A new project takes the first palette colour no group uses, and the palette starts over when all are used.
  - **Single repo:** one group per core and profile note type, by the `note-type` property.
  - **Missing:** a group is missing when no existing group targets the same folder (with or without quotes and the final slash) or has the same note-type query. The user's groups stay as they are and come first.
- **Graph look.** When the vault has no `graph.json`, the scaffold writes one with these values from the example vault, and leaves out its search filter, zoom and panel state:
  - `showOrphans: false`, `hideUnresolved: true`, `showTags: false`, `showAttachments: false`;
  - `showArrow: true`, `textFadeMultiplier: -1.5`, `nodeSizeMultiplier: 1.3`, `lineSizeMultiplier: 1.2`;
  - `centerStrength: 0.518713248970312`, `repelStrength: 14`, `linkStrength: 1`, `linkDistance: 160`.

  When the file exists, only missing colour groups are added to it.
- **Scaffold, new vaults.** The hub mode writes the three `.base` files into the Hub and the graph settings, and the project mode adds the project's colour group. An existing `.base` file is never changed.
- **Scaffold, existing vaults.** A new `views` mode covers the whole vault in one run: the missing `.base` files, the missing colour groups, and a `## Views` section with the embeds in the entry note and in each project note that does not already embed that view's `.base`. It only adds and never rewrites what is there. With `--dry-run` it lists what it would add and writes nothing. `update-vault` needs its own mode because it never runs the hub mode, and it runs the project mode only for repos that need a repair.
- **What counts as a note.** A markdown file with `note-type` in its frontmatter, or one with a glossary name from the profile, outside the folders the note hook skips (such as `templates/`). The scripts and the hook share this definition.
- **Non-note files script.** The code-folders script is renamed to the non-notes script, with the same `list`, `hide` and `show` commands and arguments.
  - **What `hide` plans:** every top-level folder except `docs/`, `_Hub/` in a single-repo vault, folders holding notes and `--keep`. On top of that, `docs/agents/` and every root file of the repo that is not a note, minus `--keep`, which now accepts file names. Folders and files whose name starts with a dot are left out, because Obsidian does not show them.
  - **Explorer:** the CSS rule hides folders by exclusion, as today, and adds rules for the planned root files and `docs/agents/`.
  - **Search and graph:** `hide` adds the planned folders and files to Obsidian's excluded files as an explicit list. Running `hide` again replaces the repo's own entries.
  - **Record:** the repo's block in `honeyspec.css` records its keep list and the excluded entries `hide` added. A block without this record is the older hide.
  - **`show`:** removes the repo's CSS rule and only the excluded entries `hide` recorded. Entries from `--ignore` stay.
  - **`list`:** prints hidden and shown folders and files, and whether the repo uses the older folders-only hide.
- **Vault status.** `vault-status` reports two notices for a repo that hides its non-note files. They sit beside the repo's `states` and never change them, so an `up-to-date` repo stays `up-to-date`, the session-start and note hooks say nothing, and `convert-existing` still runs. The hooks do not compute them, because that means looking for notes in the repo's folders.
  - **Outdated exclusions:** what `hide` would hide now differs from the repo's recorded entries, because of a new top-level folder, a new root file, or a hidden folder that now holds notes. `update-vault` fixes it by running `hide` again with the recorded keep list.
  - **Older hide:** the repo hides with the folders-only rule. Widening the choice is the user's call.
- **update-vault skill.** Its plan gains:
  - exclusion lists to refresh, applied with the rest of the plan;
  - repos still on the older hide, with the `hide` command to widen it, which the skill does not run;
  - the views, colours and embeds that are missing, listed one by one from `views --dry-run`. They get one question of their own, so the user can refuse them and still apply the repairs. Nothing is asked when nothing is missing.

  It does all this even when every repo is `up-to-date`, where today it stops early.
- **setup-honeyspec skill.** Step 3's hide question, the section on code folders in the file explorer, the skill's description and the steps for splitting a single-repo vault are rewritten for non-note files and the renamed script, in the terms of ADR 0003. The split steps also say to delete the note-type colour groups to get colours by project.
- **No version check.** The setup does not check the Obsidian version or switch the Bases core plugin on. The README states that the views need Obsidian 1.9 or later. It also stops saying that the graph colours are set by hand, and describes hiding in terms of non-note files.
- **Note hook.** It keeps validating only markdown files, so `.base` files are not notes to it. It already skips Obsidian's excluded files, and matches a folder entry at any depth. The entries `hide` adds must only match from the vault's root, or hiding `research/` would also stop the checks on `docs/research/`.
- **Unchanged:** the Projects table and the spec's `## Tickets` checklist.

## Testing Decisions

- Tests check what each script writes to disk and prints, from a throwaway vault, and never its internal functions.
- Three existing seams, each run as a command-line process:
  - **Scaffold** (prior art: the scaffold tests):
    - the hub mode writes the three views and the graph settings, with orphans off;
    - colour groups are by project in a vault of several repos and by note type in a single-repo vault;
    - a project added later gets the next palette colour;
    - an existing `graph.json` only gains the missing groups;
    - a second run, or a vault with a changed `.base` and its own colour groups, is left as it was apart from what is missing;
    - the entry and project notes embed the right views;
    - on an existing vault, the `views` mode adds a `## Views` section once and never twice, and `--dry-run` lists the additions and writes nothing.
  - **Non-notes script** (prior art: the code-folders tests, renamed with the script):
    - `list` shows root files and `docs/agents/`;
    - a root note and a folder with a note stay shown, and a folder with only loose markdown is hidden;
    - `--keep` keeps a file shown;
    - `hide` writes the excluded entries;
    - `show` removes only those and leaves `--ignore` entries;
    - a single-repo vault keeps `_Hub/` and `docs/` shown;
    - rerunning `hide` replaces the repo's entries without duplicates.
  - **Vault status** (prior art: the vault-status tests):
    - a new top-level folder or root file in a hiding repo gives the notice and leaves the repo `up-to-date`, with no warning from the hooks;
    - a repo that does not hide reports nothing new;
    - a repo on the older hide gets its notice and stays `up-to-date`.
- The update-vault and setup skills are prose. They are covered by the scripts they call. Their conversation is checked by hand, in a real session.

## Out of Scope

- Moving or renaming any file of the SDD or of the code.
- Replacing the Projects table or the `## Tickets` checklist with views.
- Refreshing views or colours the user already has when the plugin updates.
- Changing the look of a graph that already has settings, orphans included.
- Colours by status, such as done tickets in green.
- Widening an existing repo's hide choice without the user running `hide`.
- Checking the Obsidian version or editing Obsidian's core-plugin settings.
- Views or colours for other SDDs' profiles, and the observe mode proposed in `other-sdds`.
- Regex entries in Obsidian's excluded files.

## Further Notes

- Decided in [[honeyspec-0003-cleaner-vault-views-and-non-note-files|ADR 0003]], which amends ADR 0001's code-folders decision. The glossary terms are **Note** and **Non-note files**.
- Reviewed on 2026-12-29 against version 0.2.13 and the `honeyspec-example` vault.
- Two things about Obsidian were assumed, and checked in Obsidian 1.16.2 while building ticket 02: the first matching colour group wins, and a graph group can query the `note-type` property.
- The `CLAUDE.md` at the root of a vault with several repos belongs to no project, so no hide choice covers it. It stays in the explorer.
- If Obsidian is open while the scaffold or the script writes its settings, Obsidian may write its in-memory settings back over them. The setup already tells the user to reload; the same applies here. For the graph a reload was not enough: with a graph tab open, one zoom writes the old settings back. Since 0.2.16 the scaffold does not write the graph while `workspace.json` lists a graph tab, and the skills ask the user to close it.

## Tickets

**Status:** 01–07 done

- [x] [[cleaner-vault-01-bases-views-new-vaults|01-bases-views-new-vaults]] · `done`
- [x] [[cleaner-vault-02-graph-colours|02-graph-colours]] · `done`
- [x] [[cleaner-vault-03-views-and-colours-existing-vaults|03-views-and-colours-existing-vaults]] · `done`
- [x] [[cleaner-vault-04-rename-to-non-notes|04-rename-to-non-notes]] · `done`
- [x] [[cleaner-vault-05-hide-root-files-and-agents-config|05-hide-root-files-and-agents-config]] · `done`
- [x] [[cleaner-vault-06-exclude-hidden-from-search-and-graph|06-exclude-hidden-from-search-and-graph]] · `done`
- [x] [[cleaner-vault-07-exclusion-drift-and-older-hide-notice|07-exclusion-drift-and-older-hide-notice]] · `done`
