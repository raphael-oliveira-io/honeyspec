# Issue tracker: Local Markdown

Issues and specs for this repo live as markdown files in `.scratch/`.

## Conventions

- One feature per directory: `.scratch/<feature-slug>/`
- The spec is `.scratch/<feature-slug>/spec.md`
- Implementation issues are one file per ticket at `.scratch/<feature-slug>/issues/<NN>-<slug>.md`, numbered from `01`, never a single combined tickets file
- Triage state is recorded as a `Status:` line near the top of each issue file (see `triage-labels.md` for the role strings)
- Comments and conversation history append to the bottom of the file under a `## Comments` heading

## When a skill says "publish to the issue tracker"

Create a new file under `.scratch/<feature-slug>/` (creating the directory if needed).

## When a skill says "fetch the relevant ticket"

Read the file at the referenced path. The user will normally pass the path or the issue number directly.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a file with one **child** file per ticket.

- **Map**: `.scratch/<effort>/map.md` (the Notes / Decisions-so-far / Fog body).
- **Child ticket**: `.scratch/<effort>/issues/NN-<slug>.md`, numbered from `01`, with the question in the body. A `Type:` line records the ticket type (`research`/`prototype`/`grilling`/`task`); a `Status:` line records `claimed`/`resolved`.
- **Blocking**: a `Blocked by: NN, NN` line near the top. A ticket is unblocked when every file it lists is `resolved`.
- **Frontier**: scan `.scratch/<effort>/issues/` for files that are open, unblocked, and unclaimed; first by number wins.
- **Claim**: set `Status: claimed` and save before any work.
- **Resolve**: append the answer under an `## Answer` heading, set `Status: resolved`, then append a context pointer (gist + link) to the map's Decisions-so-far in `map.md`.

<!-- honeyspec:begin -->
## Obsidian format (overrides the paths and file names above)

This repo lives in an Obsidian vault (the folder that holds `_Hub`). Everything above still holds, with these changes so Obsidian can see and link the files. They change how the work is written and kept true in the vault: where files go, their names, frontmatter, links, progress lists and the existing notes that describe what was built. They never add work to a skill's cycle (code, tests, new documentation) and never change what a skill decides.

- **Folder:** use `docs/specs/<feature-slug>/` instead of `.scratch/<feature-slug>/`. Obsidian hides folders that start with a dot.
- **File names must be unique in the vault**, because Obsidian links by file name:
  - spec: `docs/specs/<feature-slug>/<feature-slug> - spec.md`
  - map: `docs/specs/<feature-slug>/<feature-slug> - map.md`
  - optional brief: `docs/specs/<feature-slug>/<feature-slug> - brief.md`
  - issues: `docs/specs/<feature-slug>/issues/<feature-slug>-<NN>-<slug>.md`
- **Frontmatter:** every file starts with YAML. The `Status:` and `Blocked by:` lines move into it; any other line a skill writes (such as wayfinder's `Type:`) stays where the skill puts it.
  ```yaml
  ---
  note-type: spec | ticket | brief | map
  project: honeyspec
  tags: [<note-type>, honeyspec]
  created: YYYY-MM-DD
  feature: <feature-slug>
  status: <the Status value the skill would write>
  blocked-by: ["[[<feature-slug>-01-<slug>]]"]   # issues only; [] when nothing blocks
  status-history: ["<status> YYYY-MM-DD"]   # issues only; one item per status change, newest last
  ---
  ```
- **Status history:** whenever an issue's `status:` changes, append `"<status> <YYYY-MM-DD>"` with today's date to its `status-history`, in the same edit. A new issue starts with its first status. An older issue without the field starts it at its next change: do not fill in past changes.
- **Reading status and blockers:** wherever the text above reads or sets `Status:` or `Blocked by:` (frontier, claim, resolve), use only the frontmatter's `status:` and `blocked-by:`, and add no such line to the body. If the body still has one, the frontmatter wins. To check a blocker, find the file with the wikilink's name anywhere in the vault, not only in this repo (skip dot folders and `node_modules`), and read its `status:`. A ticket is unblocked when every blocker is `done` or `resolved`, in this repo or another. A blocker that is `wontfix`, or that you cannot find, still blocks: leave the ticket and its `blocked-by` as they are, and tell the user which blocker it is. If you are choosing a ticket, go on to the next free one.
- **Features that cross projects:** this repo keeps its own spec and issues, under a feature slug of its own (never the same slug as another repo's spec). An issue that waits on an issue in another repo lists it by wikilink in `blocked-by`, such as `["[[store-currency-pair-01-<slug>]]"]`. When the work here turns out to be needed **before** an issue in another repo, add this repo's issue to that issue's `blocked-by` and to its line in that repo's spec checklist, in the same change: the other repo's sessions cannot know it otherwise.
- **Links** between spec, issues, map and Hub notes are wikilinks `[[...]]`. Right below the title: `Back to [[honeyspec]]` in specs, maps and briefs, `Back to [[<feature-slug> - spec]]` in issues.
- **Progress:** the spec has a `## Tickets` section. When publishing issues, write this section in the spec **first**, listing every issue about to be created, then write the issue files: a `**Status:** NN done → **next: NN**` line and one checklist item per issue, in order, such as `` - [x] [[<feature-slug>-01-<slug>]] · `done` `` or `` - [ ] [[<feature-slug>-02-<slug>]] · `ready-for-agent` · blocked by 01 ``. **Whenever an issue's `status:` changes, update that checklist and the status line in the same change, editing the spec first and the issue after.**
- **Reviews:** when `/code-review` found a spec that is a note in this vault (or an issue of one), save its final report as `docs/specs/<feature-slug>/<feature-slug> - review <YYYY-MM-DD>.md`, right after presenting it and before fixing anything. With no such spec, save nothing.
  - A second review on the same day gets ` 2` at the end of the name, then ` 3`. Never write over an older review.
  - Frontmatter: `note-type: review`, `project: honeyspec`, `tags: [review, honeyspec]`, `created: YYYY-MM-DD`, `feature: <feature-slug>`. Right below the title: `Back to [[<feature-slug> - spec]]`, then one line saying what was reviewed (the spec or issue, and the fixed point).
  - Then the report word for word, with its `## Standards` and `## Spec` sections. Change only two things: a markdown link to a file becomes a wikilink (a note) or the path in code (any other file), and a secret becomes `[removed]`. Do not edit the report after the fixes.
  - Before writing the note, add a line such as `- [[<feature-slug> - review <YYYY-MM-DD>]]: issue 02` to the spec's `## Reviews` section, at the end of the spec. Create the section with the first review. Commit both on the branch that was reviewed.
  - This only records what the skill already produced: do not write more than the report.
- **Pull requests:** when you open a pull request, add `pr: <url>` to the frontmatter of the note it closes: the spec when it closes the whole spec, otherwise each issue it closes. If another pull request replaces it, replace the URL. Commit and push that change on the pull request's branch. Record only the link, never a copy of the body.
<!-- honeyspec:end -->
