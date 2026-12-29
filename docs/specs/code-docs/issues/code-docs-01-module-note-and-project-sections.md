---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: code-docs
status: ready-for-agent
blocked-by: []
---
# 01: Module note and project-note sections

Back to [[code-docs - spec]]

**What to build:** a project can hold module notes.
- **Note type:** `note-type: module` joins the core types, with a required `code` list of folders relative to the repo.
- **Template:** the module template is named `<project> - <module>` and lives in the project's modules folder. It has `Back to` the project note and three short sections: what it does, its main pieces, how it connects.
- **Project note:** the project-note template gains `## Modules`, `## Research` and `no-module-note: []` in its frontmatter.
- **The hook:** validates module notes. It reports a missing `code`, and gives the incoming-link warning when the note is not listed from `## Modules`.

See [[code-docs - spec|the spec]].

- [ ] A new project note has `## Modules`, `## Research` and `no-module-note`
- [ ] The module template exists with the agreed shape
- [ ] A module note without `code` gets a warning
- [ ] A module note not linked from `## Modules` gets the incoming-link warning
- [ ] A complete, linked module note passes in silence
