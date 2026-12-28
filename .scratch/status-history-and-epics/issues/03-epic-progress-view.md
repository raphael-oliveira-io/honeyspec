# 03: Epic progress view

**What to build:** an epic note shows its goal's progress. The Matt profile ships an Epic `.base` whose view lists the tickets whose `feature` is in the embedding epic's `features`, grouped by project and then by status. The epic template embeds it. The scaffold writes it once, and afterwards it belongs to the user.

See [the spec](../spec.md).

**Blocked by:** 02; cleaner-vault 01 (`.base` files carried by the profile and written once)

**Status:** ready-for-agent

- [ ] A new multi-repo vault has the Epic `.base`, and the epic template embeds it
- [ ] An edited Epic `.base` is left untouched by a second run
- [ ] The view filters on the embedding epic's features and groups by project and status
