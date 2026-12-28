---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-12-28
feature: convert-existing-specs
status: done
blocked-by: []
---
# 01: Accept a glossary at the vault's root

Back to [[convert-existing-specs - spec]]

**What to build:** In a single-repo vault, the note check stops warning that nothing links to the project glossary when a note links it by its plain name. A glossary elsewhere in the vault still has to be linked by path, because several can share the name.

- [x] A root glossary linked by its plain name, with or without display text, passes in silence
- [x] A root glossary that nothing links to still gets the warning
- [x] In a vault of several repos, a repo's glossary linked only by its plain name still gets the warning
- [x] The existing note check tests pass unchanged
