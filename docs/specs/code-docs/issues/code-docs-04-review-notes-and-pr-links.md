---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: code-docs
status: ready-for-agent
blocked-by: []
---
# 04: Review notes and PR links

Back to [[code-docs - spec]]

**What to build:** the Matt profile's `issue-tracker.md` block adds two instructions, and `note-type: review` becomes a work-note type the hook knows, with `feature` required.
- **Reviews:** when `/code-review` found a spec, the agent saves the report verbatim (Standards and Spec sections) as `<feature> - review <YYYY-MM-DD>` in the feature's folder. The note has `Back to` the spec, and the spec gets a line under `## Reviews`. With no spec, nothing is saved. A second review on the same day gets ` 2`. Only links to files and secrets are changed in the report.
- **PR links:** the note a PR closes gets `pr: <url>`. That is the spec when the PR closes all of it, otherwise each ticket it closes, recorded by the agent that opens the PR.

Existing repos then show an outdated block.

See [[code-docs - spec|the spec]] and its grill decisions.

- [ ] The block carries the review and PR instructions
- [ ] A review note without `feature` is reported; a complete one passes
- [ ] An older block is reported as outdated by vault status
