---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: done-review
status: ready-for-agent
blocked-by: []
---
# 04: Reword the issue-tracker block as representation

Back to [[done-review - spec]]

**What to build:** the Matt profile's block for `issue-tracker.md` replaces "they change where files go and how they are named, never what a skill does" with the representation principle of ADR 0002. The plugin changes how the work is written and kept true in the vault, and it never adds work to the skills' cycle or changes what they decide. Existing repos then show as having an outdated block, and `update-vault` brings them up to date. If the read-side spec has already changed this block, adjust that text instead of writing a second one. See [[done-review - spec|the spec]].

- [ ] The block states the representation principle in the terms of ADR 0002
- [ ] Scaffold tests pass with the new text
- [ ] A vault set up with the old block is reported as outdated by `vault-status`
