# 03: Views and colours in existing vaults

**What to build:** running `update-vault` on a vault set up before views and colours existed adds what is missing.
- It adds the missing `.base` files and colour groups.
- It adds a `## Views` section with the embeds to the entry note and to each project note that does not already embed that view's `.base`.
- Its plan lists these additions before anything is written.
- It never changes what is already there.

See [the spec](../spec.md).

**Blocked by:** 01, 02

**Status:** ready-for-agent

- [ ] An older vault gets the three `.base` files, the colour groups and the `## Views` sections
- [ ] A note that already embeds a view gets no second embed of it
- [ ] Running it twice adds nothing the second time
- [ ] The update-vault plan lists the views, colours and embeds it will add
