---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: status-history-and-epics
status: done
blocked-by: ["[[status-history-and-epics-02-epic-note-new-vaults]]"]
status-history: ["done 2026-12-30"]
---
# 04: Epic instructions in the block

Back to [[status-history-and-epics - spec]]

**What to build:** in steer mode, the agent keeps epics as it writes specs. The Matt profile's `issue-tracker.md` block tells it what to do when a spec serves a goal that spans projects:
- create the epic note from the Hub template if it is missing, with every spec the goal already has, or add to the existing one;
- add the spec's feature to `features` and a link to the spec, in the same change as the spec;
- add a new epic to the entry note's `## Epics`;
- leave the spec's own frontmatter unchanged.

A single-repo vault's block leaves these instructions out.

See [[status-history-and-epics - spec|the spec]].

- [x] A multi-repo vault's block carries the epic instructions
- [x] A single-repo vault's block has none
- [x] An older block is reported as outdated by vault status
