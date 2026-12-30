---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: observe-mode
status: ready-for-agent
blocked-by: ["[[observe-mode-01-speckit-profile-and-detection]]"]
---
# 02: Core rules split in the note hook

Back to [[observe-mode - spec]]

**What to build:** in an observe-mode vault, the note hook stops flagging the SDD's own files.
- **Exempt:** markdown under the profile's features folder without `note-type` is exempt from every note rule, and `.specify/` is ignored ([[honeyspec-0010-observe-mode-details|0010]]).
- **Still checked:** notes the plugin or the user writes, index notes included, also inside a feature folder. A user's note that shares a name with an SDD file is told to rename itself, never the SDD's file.
- **Steer mode:** unchanged.

See [[observe-mode - spec|the spec]].

- [ ] Spec Kit's `spec.md`, `plan.md` and `tasks.md` in two features draw no warning, also with the relative link of Spec Kit's plan template
- [ ] A user note without frontmatter in the same vault is still flagged
- [ ] A steer-mode vault reports exactly what it did before
