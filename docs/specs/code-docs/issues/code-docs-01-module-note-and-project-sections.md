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
- **The hook:** validates module notes. It reports a missing `code`, and gives the incoming-link warning when no note links to it.

See [[code-docs - spec|the spec]] and its grill decisions.

- [ ] A new project note has `## Modules`, `## Research` and `no-module-note`
- [ ] The module template exists with the agreed shape
- [ ] A module note without `code`, or with `code: []`, is reported
- [ ] A module note that no note links to gets the incoming-link warning
- [ ] Note-Conventions names the new note types and where module notes go
- [ ] A complete, linked module note passes in silence
