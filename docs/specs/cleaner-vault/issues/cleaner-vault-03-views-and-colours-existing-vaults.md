---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: cleaner-vault
status: ready-for-agent
blocked-by: ["[[cleaner-vault-01-bases-views-new-vaults]]", "[[cleaner-vault-02-graph-colours]]"]
---
# 03: Views and colours in existing vaults

Back to [[cleaner-vault - spec]]

**What to build:** running `update-vault` on a vault set up before views and colours existed adds what is missing.
- It adds the missing `.base` files and colour groups.
- It adds a `## Views` section with the embeds to the entry note and to each project note that does not already embed that view's `.base`.
- Its plan lists these additions before anything is written.
- It never changes what is already there.

See [[cleaner-vault - spec|the spec]].

- [ ] An older vault gets the three `.base` files, the colour groups and the `## Views` sections
- [ ] A note that already embeds a view gets no second embed of it
- [ ] Running it twice adds nothing the second time
- [ ] The update-vault plan lists the views, colours and embeds it will add
