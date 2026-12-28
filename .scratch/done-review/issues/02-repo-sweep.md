# 02: Repo sweep on done

**What to build:** the done review also lists the problems the per-write check cannot see, across the ticket's repo: wikilinks that resolve to no note in the vault, `blocked-by` entries naming a missing note, and specs whose `## Tickets` checklist disagrees with their tickets. Problems in other repos are left out. The per-write check and the sweep share one implementation of link resolution and of the ticket-progress comparison. Factor those first so the per-write tests stay green. See [the spec](../spec.md).

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Existing hook tests pass unchanged after the factoring
- [ ] A broken wikilink anywhere in the ticket's repo is reported
- [ ] A `blocked-by` entry in the repo naming a missing note is reported
- [ ] A disagreeing checklist in another spec of the same repo is reported
- [ ] A problem in an unrelated repo is not reported
- [ ] A clean repo adds no sweep lines to the review
