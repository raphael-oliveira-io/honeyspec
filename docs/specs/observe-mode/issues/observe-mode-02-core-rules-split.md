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
- **Exempt:** files matched by the profile's feature globs are exempt from unique names and required frontmatter.
- **Still checked:** wikilinks only and every other core rule. Notes the plugin or the user writes, index notes included, are checked as before.
- **Steer mode:** unchanged.

See [[observe-mode - spec|the spec]].

- [ ] Spec Kit's `spec.md`, `plan.md` and `tasks.md` in two features draw no frontmatter or duplicate-name warning
- [ ] A user note without frontmatter in the same vault is still flagged
- [ ] A steer-mode vault reports exactly what it did before
