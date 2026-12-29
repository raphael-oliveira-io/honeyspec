---
status: accepted
note-type: adr
project: honeyspec
tags: [adr, honeyspec]
created: 2026-11-20
---

# A cleaner vault without moving files: views by default, hiding by choice (amends 0001)

Back to [[honeyspec]]

> [!note] Revised on 2026-12-29, before implementation
> After a review against version 0.2.13: colours by project in a vault of several repos, the graph's look in new vaults, what counts as a note, where an outdated exclusion list is reported, and a separate question before `update-vault` adds views and colours.

ADR 0001 let the user hide a repo's code folders from Obsidian's file explorer with a CSS snippet. The vault still looked noisy. Root files (`README.md`, `CLAUDE.md`, `package.json`…) and the SDD's config (`docs/agents/`) stayed in the explorer, and hidden code folders still showed in search and in the graph, where every stray markdown file under `src/` became a lone node. Nothing gave an overview of tickets, specs and ADRs across projects either. The fix must not move any file, since the SDD and the code expect them where they are.

## Decisions

- **What only adds is on by default; what hides is asked.** Bases views and graph colours add ways to look at notes the plugin already defines, and nobody loses anything, so the setup writes them. Hiding takes the user's own content out of view, so it stays a neutral question per project, as in 0001. The one exception is the graph's look in a new vault, below.
- **A new vault's graph starts with a readable look.** It has arrows, larger nodes and lines, more distance between nodes, and hides orphans and links to notes that do not exist yet. This hides something without asking, but each setting is one switch in Obsidian's graph panel, and a vault that already has a `graph.json` keeps its own settings. The values come from the public example vault, `honeyspec-example`. Its search filter (`-file:CLAUDE -path:agents`) is left out, because it matches part of a name or path and would hide real notes, such as an ADR with "claude" in its name.
- **Non-note files, one choice per project.** The question covers everything in a project that is not a note: code folders, root files and `docs/agents/`. `--keep` names exceptions, files included. One question rather than three, because `list` shows exactly what would go.
- **A note is a markdown file with `note-type` in its frontmatter, or one with a glossary name from the profile**, outside the folders the note hook already skips. Any other markdown is a non-note file. A root file that is a note, such as `GLOSSARY.md`, stays shown, and so does a folder that holds a note. Until now any markdown other than a README kept its folder shown, so one stray file under `tests/` was enough. Hiding a note would also stop the hook from checking it, because the hook skips Obsidian's excluded files.
- **Hidden means hidden everywhere.** The same choice hides from the explorer (the CSS snippet, by exclusion, so later code folders are hidden too) and from search and the graph (Obsidian's Excluded files). Hidden in the explorer but present in the graph would make no sense to someone who chose to hide.
- **Excluded files is an explicit list.** Obsidian's regex entries there are undocumented and reported as unreliable, so "everything except `docs/`" cannot be expressed. `hide` writes the folders and files from its plan. `show` removes only the entries `hide` added, never the data and build folders from `--ignore`. When the plan no longer matches the list (a new top-level folder or root file, or a hidden folder that now holds notes), `vault-status` reports it and `update-vault` refreshes the list. This is a notice, not one of the repo's states: the hooks stay silent about it and `convert-existing` still runs, because the repo is in the vault format.
- **Each repo's keep list and excluded entries are recorded in its block of `honeyspec.css`**, so `hide` can run again with the same choice and `show` knows what to remove. A block without this record is the older, folders-only hide.
- **The script is renamed** from `code-folders.js` to `non-notes.js`, with the same `list`, `hide` and `show` commands.
- **Bases views live in the profile.** "Tickets by status" and "specs by project" depend on the profile's note types and `status` field, so the view definitions ship with the profile, like `workflow.md`. The core ships none for now. There are three `.base` files in `_Hub/`:
  - **Tickets:** an "Open" view (not `done`, `resolved` or `wontfix`, grouped by status) and a "This project" view.
  - **Specs:** an "All" view (grouped by project) and a "This project" view.
  - **ADRs:** an "All" view (grouped by project) and a "This project" view.

  The entry note embeds the "Open" and "All" views. The project-note template embeds "This project", which filters on `this.project`.
- **Views sit beside the markdown, not in its place.** The Projects table and the spec's `## Tickets` checklist stay, because agents read markdown and the hook checks the checklist. The views are for people reading the vault in Obsidian.
- **Graph colours by project, or by note type with one repo.** A note gets one colour, so the two cannot be combined. In a vault of several repos, `_Hub` and each project have a colour group by path, and a project added later takes the next colour of the core's palette. In a single-repo vault that would leave almost every note the same colour, so there is one group per `note-type`: the core sets the colours for core types (`hub`, `project`, `adr`, `glossary`), and the profile for its own (`graph-colors` in `profile.json`). Groups are added to the user's own groups, never in place of them.
- **Written once, then the user's.** `.base` files and colour groups are written only when missing and never overwritten. `vault-status` never reports them as outdated. This is the opposite of the blocks in `docs/agents/`, which the plugin manages. People will edit their views, and fighting those edits would be worse than missing an improved default.
- **Existing vaults.** `update-vault` lists the missing `.base` files, colour groups and `## Views` sections, and asks about them apart from the rest of its plan. Something missing may have been deleted on purpose, and the user must be able to refuse it without refusing the repairs. It does not widen a repo's existing hide choice to root files, `docs/agents/` or exclusion. Its plan says that `hide` now covers more and gives the command to apply it.
- **No Obsidian version check.** The plugin cannot see the installed version, and Bases is a core plugin from 1.9. On older versions the embed does not render and nothing breaks. The README states the minimum, and the setup does not touch `core-plugins.json`.

## Considered and rejected

- **Bases as ` ```base ` blocks inside the entry note.** A view would then exist only there, and the entry note would grow long. `.base` files can be embedded by view (`![[Tickets.base#Open]]`) and opened on their own.
- **Replacing the Projects table or the `## Tickets` checklist with views.** Agents do not run Bases.
- **Colours by note type in every vault.** With several repos, seeing which project a note belongs to says more than seeing its type.
- **Remembering which views and colours the user deleted.** The question in `update-vault` is enough, without another record to keep.
- **Keeping the views and colours managed and refreshed on plugin updates.** This was rejected for the reason given under "Written once, then the user's".

## Consequences

- Setup step 3's hide question, the setup skill's "Code folders in the file explorer" section and the single-repo split steps must be rewritten for non-note files and `non-notes.js`.
- `vault-status` gains notices beside the states: an outdated exclusion list, and a repo on the older hide.
- When a single-repo vault is split into several repos, its note-type groups stay and win over the new project groups. The split steps tell the user to delete them to get colours by project.
- In a single-repo vault, `.obsidian/` is committed, so the hide choice, views and colours are shared with the team. In a vault of several repos, they live in the parent folder, outside any repo.
- When Obsidian is open, it may write its own in-memory settings over `graph.json`, `app.json` or `appearance.json`. This risk already existed and is unchanged.
