# 04: Review notes and PR links

**What to build:** the Matt profile's `issue-tracker.md` block adds two instructions, and `note-type: review` becomes a work-note type the hook knows, with `feature` required.
- **Reviews:** when `/code-review` found a spec, the agent saves the report verbatim (Standards and Spec sections) as `<feature> - review <YYYY-MM-DD>` in the feature's folder. The note has `Back to` the spec, and the spec gets a line under `## Reviews`. With no spec, nothing is saved.
- **PR links:** the note a PR closes gets `pr: <url>`. That is the spec under `/implement-spec` and the ticket under `/implement`, recorded by the agent that opens the PR.

Existing repos then show an outdated block.

See [the spec](../spec.md).

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] The block carries the review and PR instructions
- [ ] A review note without `feature` gets a warning; a complete one passes
- [ ] An older block is reported as outdated by vault status
