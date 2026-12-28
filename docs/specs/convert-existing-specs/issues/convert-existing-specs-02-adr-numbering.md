---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-12-28
feature: convert-existing-specs
status: ready-for-agent
blocked-by: []
---
# 02: Number new ADRs after the unprefixed ones too

Back to [[convert-existing-specs - spec]]

**What to build:** An agent writing an ADR takes the number after the highest one in the folder, whether or not the older ADRs carry the project prefix. Two decisions of a project never share a number. The rule changes in the profile's domain block and in its section of Note-Conventions, and existing vaults receive it through `update-vault`.

- [ ] Both texts say to count ADRs with and without the prefix
- [ ] System ADRs in the Hub keep their own numbering
- [ ] A vault with the older text is reported as having outdated blocks, and `update-vault`'s commands bring in the new text
- [ ] The existing scaffold and vault-status tests pass
