# 03: Sweep cross-repo blockers

**What to build:** the sweep also checks the `blocked-by` links that cross the repo boundary: entries in other repos that point at this repo's tickets, and entries in this repo that point at other repos. A missing target is reported either way. Other problems in those other repos stay out. See [the spec](../spec.md).

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] A ticket in another repo whose `blocked-by` names a missing ticket of this repo is reported
- [ ] A ticket in this repo whose `blocked-by` names a missing ticket in another repo is reported
- [ ] A broken link in another repo that does not involve this repo is not reported
