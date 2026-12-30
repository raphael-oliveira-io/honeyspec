## Obsidian format (overrides the paths and file names above)

This repo lives in an Obsidian vault (the folder that holds `{{HUB}}`). Everything above still holds, with these changes so Obsidian can see and link the files. They change where files go and how they are named, never what a skill does.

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
  project: {{PROJECT}}
  tags: [<note-type>, {{PROJECT}}]
  created: YYYY-MM-DD
  feature: <feature-slug>
  status: <the Status value the skill would write>
  blocked-by: ["[[<feature-slug>-01-<slug>]]"]   # issues only; [] when nothing blocks
  ---
  ```
- **Reading status and blockers:** wherever the text above reads or sets `Status:` or `Blocked by:` (frontier, claim, resolve), use only the frontmatter's `status:` and `blocked-by:`, and add no such line to the body. If the body still has one, the frontmatter wins. To check a blocker, find the file with the wikilink's name anywhere in the vault, not only in this repo (skip dot folders and `node_modules`), and read its `status:`. A ticket is unblocked when every blocker is `done` or `resolved`, in this repo or another. A blocker that is `wontfix`, or that you cannot find, still blocks: leave the ticket and its `blocked-by` as they are, and tell the user which blocker it is. If you are choosing a ticket, go on to the next free one.
- **Features that cross projects:** this repo keeps its own spec and issues, under a feature slug of its own (never the same slug as another repo's spec). An issue that waits on an issue in another repo lists it by wikilink in `blocked-by`, such as `["[[store-currency-pair-01-<slug>]]"]`. When the work here turns out to be needed **before** an issue in another repo, add this repo's issue to that issue's `blocked-by` and to its line in that repo's spec checklist, in the same change: the other repo's sessions cannot know it otherwise.
- **Links** between spec, issues, map and Hub notes are wikilinks `[[...]]`. Right below the title: `Back to [[{{REPO}}]]` in specs, maps and briefs, `Back to [[<feature-slug> - spec]]` in issues.
- **Progress:** the spec has a `## Tickets` section. When publishing issues, write this section in the spec **first**, listing every issue about to be created, then write the issue files: a `**Status:** NN done → **next: NN**` line and one checklist item per issue, in order, such as `` - [x] [[<feature-slug>-01-<slug>]] · `done` `` or `` - [ ] [[<feature-slug>-02-<slug>]] · `ready-for-agent` · blocked by 01 ``. **Whenever an issue's `status:` changes, update that checklist and the status line in the same change, editing the spec first and the issue after.**
