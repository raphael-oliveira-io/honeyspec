# 02: Graph colours by note type

**What to build:** a vault set up from scratch colours each note type differently in the graph.
- The core sets colours for `hub`, `project`, `adr` and `glossary`.
- The Matt profile sets colours for `spec`, `ticket`, `brief` and `map` in a `graph-colors` field.
- The scaffold adds one colour group per note type to the graph settings, and only the groups whose note-type query is missing. The user's own groups are kept.

See [the spec](../spec.md).

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] A new vault has one colour group per core and profile note type
- [ ] The user's own colour groups are kept and come first
- [ ] A second run adds no duplicate groups and leaves a changed colour as the user set it
