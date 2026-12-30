## Obsidian format (overrides the paths and file names above)

This repo lives in an Obsidian vault (the folder that holds `{{HUB}}`). Everything above still holds, with these changes so Obsidian can see and link the files. They change how the work is written and kept true in the vault: where files go, their names, frontmatter, links, progress lists and the existing notes that describe what was built. They never add work to a skill's cycle (code, tests, new documentation) and never change what a skill decides.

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
  status-history: ["<status> YYYY-MM-DD"]   # issues only; one item per status change, newest last
  ---
  ```
- **Status history:** whenever an issue's `status:` changes, append `"<status> <YYYY-MM-DD>"` with today's date to its `status-history`, in the same edit. A new issue starts with its first status. An older issue without the field starts it at its next change: do not fill in past changes.
- **Features that cross projects:** this repo keeps its own spec and issues, under a feature slug of its own (never the same slug as another repo's spec). An issue that waits on an issue in another repo lists it by wikilink in `blocked-by`, such as `["[[store-currency-pair-01-<slug>]]"]`. When the work here turns out to be needed **before** an issue in another repo, add this repo's issue to that issue's `blocked-by` and to its line in that repo's spec checklist, in the same change: the other repo's sessions cannot know it otherwise.
{{#SEVERAL_REPOS}}
- **Epics:** a goal that spans two or more projects has one epic note in the Hub, `{{HUB}}/epics/<epic-slug> - epic.md`, which links the spec each project has for it. When a spec you write serves such a goal, keep its epic in the same change, before the spec:
  - No epic for the goal yet: add `- [[<epic-slug> - epic|<goal>]]: <one line>` under `## Epics` in `{{HUB}}/{{SYSTEM}}.md` (add that section if it is not there), then create the epic from `{{HUB}}/templates/Epic template.md`. Without that template, follow section 6 of Note-Conventions. List every spec the goal already has, in any project, and yours.
  - The epic exists: add this spec's feature slug to its `features` and a link to the spec under `## Specs`.
  - Specs do not mention their epic: the epic is the only list.
{{/SEVERAL_REPOS}}
- **Links** between spec, issues, map and Hub notes are wikilinks `[[...]]`. Right below the title: `Back to [[{{REPO}}]]` in specs, maps and briefs, `Back to [[<feature-slug> - spec]]` in issues.
- **Progress:** the spec has a `## Tickets` section. When publishing issues, write this section in the spec **first**, listing every issue about to be created, then write the issue files: a `**Status:** NN done → **next: NN**` line and one checklist item per issue, in order, such as `` - [x] [[<feature-slug>-01-<slug>]] · `done` `` or `` - [ ] [[<feature-slug>-02-<slug>]] · `ready-for-agent` · blocked by 01 ``. **Whenever an issue's `status:` changes, update that checklist and the status line in the same change, editing the spec first and the issue after.**
