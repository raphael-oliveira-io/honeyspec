# 05: Code docs in existing vaults

**What to build:** running `update-vault` on an older vault adds `## Modules`, `## Research` and `no-module-note` to project notes that lack them. It adds each once, never changes what is there, and lists them in its plan. Changed blocks are replaced through the existing outdated-block path.

See [the spec](../spec.md).

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] An older project note gains the sections and the field
- [ ] A second run adds nothing
- [ ] The update-vault plan lists these additions
