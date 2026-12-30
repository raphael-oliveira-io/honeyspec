---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: code-docs
status: done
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

- [x] A new project note has `## Modules`, `## Research` and `no-module-note`
- [x] The module template exists with the agreed shape
- [x] A module note without `code`, or with `code: []`, is reported
- [x] A module note that no note links to gets the incoming-link warning
- [x] Note-Conventions names the new note types and where module notes go
- [x] A complete, linked module note passes in silence
