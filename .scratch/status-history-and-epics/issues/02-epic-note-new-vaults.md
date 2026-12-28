# 02: Epic note in new vaults

**What to build:** a new vault of several repos can hold epics.
- **Note type:** `note-type: epic` joins the core note types, with `project: system` and a required `features` list.
- **Template:** the Hub gets an epic template named `<epic-slug> - epic`, in an epics folder. It has `Back to` the entry note and a list of spec links.
- **Entry note:** the template gains `## Epics`. In a single-repo vault, that section holds a line saying that epics need two or more projects.
- **The hook:** validates epic notes like any other note, reports a missing `features`, and warns through the existing incoming-link check when the entry note does not link the epic.

See [the spec](../spec.md).

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] A new multi-repo vault has the epic template and `## Epics` in the entry note
- [ ] A single-repo vault's `## Epics` holds the explanatory line
- [ ] An epic without `features` gets a warning
- [ ] An epic not linked from the entry note gets the incoming-link warning
- [ ] A complete epic linked from `## Epics` passes in silence
