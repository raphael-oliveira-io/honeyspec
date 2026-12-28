# 05: Epics in existing vaults

**What to build:** running `update-vault` on a vault set up before epics existed adds the epic template, the Epic `.base` and the entry note's `## Epics` where they are missing. It adds each once, never changes what is there, and lists them in its plan.

See [the spec](../spec.md).

**Blocked by:** 02, 03

**Status:** ready-for-agent

- [ ] An older vault gains the epic template, the Epic `.base` and `## Epics`
- [ ] A second run adds nothing
- [ ] The update-vault plan lists these additions
