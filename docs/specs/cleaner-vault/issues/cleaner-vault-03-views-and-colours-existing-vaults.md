---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: cleaner-vault
status: done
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

- [x] An older vault gets the three `.base` files, the colour groups and the `## Views` sections, also when every repo is `up-to-date`
- [x] A note that already embeds a view gets no second embed of it
- [x] Running it twice adds nothing the second time
- [x] `--dry-run` lists every addition and leaves the vault unchanged
- [x] The orphans setting of an existing `graph.json` does not change
- [x] `update-vault` asks about the additions on their own, and refusing them still applies the repairs

## Implementation notes

- In an existing note, the embeds join its `## Views` section. Without one, the section goes at the end of the note. The rest of the note keeps its bytes.
- An embed counts as present whatever its view, alias or path. One in a code block or in inline code does not.
- Repos with no project note are left out: the setup gives them their colour and embeds. A project that `update-vault` sets up as new also brings its own, even when the user refuses the additions to the rest of the vault.
- `--dry-run` does not rename what the plugin wrote under its old name either, because it writes nothing. The other modes refuse the option.
