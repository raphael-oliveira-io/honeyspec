---
note-type: spec
project: honeyspec
tags: [spec, honeyspec]
created: 2026-11-19
feature: read-side
status: needs-triage
---
# Read side: the skills read back what the vault format writes

Back to [[honeyspec]]

## Problem Statement

The profile's blocks in `docs/agents/issue-tracker.md` override how the SDD's skills write specs and tickets, and since the skills take their read rules (frontier, claim, resolve) from that same file, reading mostly follows. Two gaps remain, checked against `mattpocock-skills` 1.3.1:

- **Cross-repo blockers.** In the vault, `blocked-by` can hold `[[<other-repo-feature>-01-<slug>]]`. The local tracker's rule is "a ticket is unblocked when every file it lists is resolved", but nothing tells the agent how to find a wikilinked file in another repo. A session opened inside the repo can treat the ticket as free, or stall.
- **Literal `Status:` lines.** The tracker template says "set `Status: claimed`" / "`Status: resolved`" and "a `Blocked by: NN` line near the top". The agent can follow that literally and write a body line beside (or instead of) the frontmatter field. The next step then reads one of the two and they disagree. The note hook checks frontmatter and the spec checklist, not stray body lines.

## Solution

- The `issue-tracker.md` block says that frontier, claim and resolve read and write `status` and `blocked-by` in frontmatter only, and how to resolve a wikilink in `blocked-by`: find the file by name anywhere in the vault (the folder that holds `_Hub`), and read its `status:`.
- The note hook warns when a spec, ticket, brief or map has a `Status:` or `Blocked by:` line in its body.

## Tickets

**Status:** none done → **next: 01**

- [ ] [[read-side-01-read-rules-in-block|01-read-rules-in-block]] · `needs-triage`
- [ ] [[read-side-02-hook-warns-on-body-status|02-hook-warns-on-body-status]] · `needs-triage`
