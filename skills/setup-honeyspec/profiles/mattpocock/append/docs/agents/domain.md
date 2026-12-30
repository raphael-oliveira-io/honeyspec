## System context ({{SYSTEM}})

This repo is one project of the {{SYSTEM}} system. Before exploring, also read:

- `{{HUB}}/System Glossary.md`: terms shared by all projects. Terms in `{{GLOSSARY}}.md` must not contradict it.
- The contract notes in `{{HUB}}/` (for example a shared database or API).
- `{{HUB}}/adr/`: decisions that cross projects.

A decision that affects more than one project becomes an ADR in `{{HUB}}/adr/`. A local decision becomes an ADR in this repo's `docs/adr/`.

## Obsidian format (overrides the file names in the glossary and ADR formats)

This repo lives in an Obsidian vault. Follow `{{HUB}}/Note-Conventions.md`. The skills' sections and content stay the same; only the file name and frontmatter change:

- **ADRs:** name them `{{PROJECT}}-NNNN-<slug>.md` in `docs/adr/` (`system-NNNN-<slug>.md` in `{{HUB}}/adr/`). To number, add one to the highest NNNN in the folder the ADR goes in, counting every ADR there, with or without the prefix. Frontmatter:
  ```yaml
  ---
  note-type: adr
  project: {{PROJECT}}
  status: proposed | accepted | deprecated | superseded
  tags: [adr, {{PROJECT}}]
  created: YYYY-MM-DD
  ---
  ```
  Right below the title: `Back to [[{{REPO}}]]`. Every new ADR goes into the "Decisions" list of `docs/{{REPO}}.md`.
  When a new ADR replaces an old one, do not delete the old one (the ADR format says to): set its `status: superseded` and add `superseded-by: "[[<new ADR>]]"`, so the links to it keep working.
- **`{{GLOSSARY}}.md`:** keeps its name and structure, with frontmatter `note-type: glossary`, `project: {{PROJECT}}`, `tags: [glossary, {{PROJECT}}]`, `created: YYYY-MM-DD`. Right below the title: `Back to [[{{REPO}}]] · [[System Glossary]]`.
- **Research notes:** what `/research` writes goes in the vault, with the skill's own content and sources. The agent that does the research needs this rule, so pass it on.
  - Research about this project: `docs/research/{{PROJECT}} - research <topic>.md`, with `Back to [[{{REPO}}]]` right below the title and a line under `## Research` in `docs/{{REPO}}.md`.
  - Research that serves several projects: `{{HUB}}/research/system - research <topic>.md`, with `project: system`, `Back to [[{{SYSTEM}}]]` and a line under `## Research` in `{{HUB}}/{{SYSTEM}}.md`.
  - Frontmatter: `note-type: research`, `project: {{PROJECT}}`, `tags: [research, {{PROJECT}}]`, `created: YYYY-MM-DD`. Add the `## Research` section to the parent note if it is missing.
  - The brief or spec that prompted the research links the note. A spec written later links the research it used.
