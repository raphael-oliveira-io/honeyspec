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

**What to build:** running `update-vault` on a vault set up before views and colours existed offers what is missing.
- The scaffold gains a `views` mode that covers the whole vault in one run. It adds the missing `.base` files and colour groups, and a `## Views` section with the embeds to the entry note and to each project note that does not already embed that view's `.base`.
- `views --dry-run` lists the additions and writes nothing.
- `update-vault` shows that list and asks about it apart from the repairs, so the user can refuse it and still apply them. It does this even when every repo is `up-to-date`, and asks nothing when nothing is missing.
- It never changes what is already there. The graph follows ticket 02: a vault with a `graph.json` gains only the missing groups.

See [[cleaner-vault - spec|the spec]].

- [ ] An older vault gets the three `.base` files, the colour groups and the `## Views` sections, also when every repo is `up-to-date`
- [ ] A note that already embeds a view gets no second embed of it
- [ ] Running it twice adds nothing the second time
- [ ] `--dry-run` lists every addition and leaves the vault unchanged
- [ ] The orphans setting of an existing `graph.json` does not change
- [ ] `update-vault` asks about the additions on their own, and refusing them still applies the repairs
