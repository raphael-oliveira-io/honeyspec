---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: cleaner-vault
status: ready-for-agent
blocked-by: []
---
# 02: Graph look and colours in new vaults

Back to [[cleaner-vault - spec]]

**What to build:** the graph of a vault set up from scratch looks like the `honeyspec-example` vault, with no setup by hand.
- **Look:** when the vault has no `graph.json`, the scaffold writes one with the values listed in the spec: arrows on, orphans off, links to missing notes hidden, and the example's sizes and distances. The example's search filter, zoom and panel state are left out.
- **Colours with several repos:** one group for `_Hub` and one per project, by path. The project mode adds the group of a new project with the next free palette colour.
- **Colours with a single repo:** one group per note type. The core sets colours for `hub`, `project`, `adr` and `glossary`; the Matt profile sets them for `spec`, `ticket`, `brief` and `map` in a `graph-colors` field.
- **An existing `graph.json`** only gains the missing groups, after the user's own. A group that already targets the same folder or note type counts as present.
- The README no longer says that the colours are set by hand.

See [[cleaner-vault - spec|the spec]].

- [ ] A new vault's `graph.json` has orphans off, arrows on and the values in the spec, with an empty search filter
- [ ] In a vault of several repos, `_Hub` and each project have a group, and a project added later gets a colour not in use
- [ ] A single-repo vault has one group per core and profile note type
- [ ] A vault with its own `graph.json` keeps every setting and gains only the missing groups, after its own
- [ ] The example vault's `path:prices` group counts as present, so no second group is added for `prices/`
- [ ] A second run adds no duplicate groups and leaves a changed colour as the user set it
- [ ] Checked in Obsidian: the first matching group wins, `note-type` queries colour the nodes, and the graph looks like the example's
- [ ] The README describes the colours the plugin sets
