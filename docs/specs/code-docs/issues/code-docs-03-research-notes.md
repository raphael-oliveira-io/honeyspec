---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: code-docs
status: ready-for-agent
blocked-by: ["[[code-docs-01-module-note-and-project-sections]]"]
---
# 03: Research notes in a known place

Back to [[code-docs - spec]]

**What to build:** `/research` output lands in the vault in a known place.
- `note-type: research` is a knowledge-note type that the hook knows.
- The Matt profile's `domain.md` block tells the agent where research goes:
  - research about one project goes in the project's research folder, with `Back to` the project note and a line under its `## Research`;
  - research that spans projects goes in the Hub's research folder, with the entry note as parent;
  - the brief or spec that prompted it links it, and so does a spec written later.
- Notes are named `<project> - research <topic>`, or `system - research <topic>` in the Hub.
- The config block and section 6 of Note-Conventions also say where research goes, because `/research` does not read `domain.md`.

Existing repos then show an outdated block.

See [[code-docs - spec|the spec]] and its grill decisions.

- [ ] The `domain.md` block carries the research rules, and the config block points to them
- [ ] A research note following the rules passes the hook
- [ ] An older block is reported as outdated by vault status
