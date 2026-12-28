# 03: Research notes in a known place

**What to build:** `/research` output lands in the vault in a known place.
- `note-type: research` is a knowledge-note type that the hook knows.
- The Matt profile's `domain.md` block tells the agent where research goes:
  - research about one project goes in the project's research folder, with `Back to` the project note and a line under its `## Research`;
  - research that spans projects goes in the Hub's research folder, with the entry note as parent;
  - the spec that prompted it links it.

Existing repos then show an outdated block.

See [the spec](../spec.md).

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] The `domain.md` block carries the research rules
- [ ] A research note following the rules passes the hook
- [ ] An older block is reported as outdated by vault status
