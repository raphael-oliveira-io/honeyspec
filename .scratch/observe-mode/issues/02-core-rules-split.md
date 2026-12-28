# 02: Core rules split in the note hook

**What to build:** in an observe-mode vault, the note hook stops flagging the SDD's own files.
- **Exempt:** files matched by the profile's feature globs are exempt from unique names and required frontmatter.
- **Still checked:** wikilinks only and every other core rule. Notes the plugin or the user writes, index notes included, are checked as before.
- **Steer mode:** unchanged.

See [the spec](../spec.md).

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Spec Kit's `spec.md`, `plan.md` and `tasks.md` in two features draw no frontmatter or duplicate-name warning
- [ ] A user note without frontmatter in the same vault is still flagged
- [ ] A steer-mode vault reports exactly what it did before
