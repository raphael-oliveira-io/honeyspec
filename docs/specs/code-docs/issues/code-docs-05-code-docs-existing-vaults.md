---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: code-docs
status: ready-for-agent
blocked-by: ["[[code-docs-01-module-note-and-project-sections]]"]
---
# 05: Code docs in existing vaults

Back to [[code-docs - spec]]

**What to build:** running `update-vault` on an older vault adds `## Modules`, `## Research` and `no-module-note` to project notes that lack them. It adds each once, never changes what is there, and lists them in its plan, in the question about views and colours, which the user can refuse. Changed blocks are replaced through the existing outdated-block path.

See [[code-docs - spec|the spec]] and its grill decisions.

- [ ] An older project note gains the sections and the field
- [ ] A second run adds nothing
- [ ] The update-vault plan lists these additions
