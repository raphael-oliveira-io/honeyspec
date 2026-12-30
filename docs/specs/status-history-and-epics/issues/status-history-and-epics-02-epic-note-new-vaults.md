---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: status-history-and-epics
status: done
blocked-by: []
status-history: ["done 2026-12-30"]
---
# 02: Epic note in new vaults

Back to [[status-history-and-epics - spec]]

**What to build:** a new vault of several repos can hold epics.
- **Note type:** `note-type: epic` joins the core note types, with `project: system` and a required `features` list.
- **Template:** the Hub gets `_Hub/templates/Epic template.md`, for epics named `_Hub/epics/<epic-slug> - epic.md`. A single-repo vault does not get it. It has `Back to` the entry note and a list of spec links.
- **Entry note:** the template gains `## Epics`. In a single-repo vault, that section holds a line saying that epics need two or more projects.
- **The hook:** validates epic notes like any other note, reports a missing `features` as a missing field, warns about an empty one, and warns through the existing incoming-link check when the entry note does not link the epic.

See [[status-history-and-epics - spec|the spec]].

- [x] A new multi-repo vault has the epic template and `## Epics` in the entry note
- [x] A single-repo vault's `## Epics` holds the explanatory line
- [x] An epic without `features` is reported, and one with an empty list gets a warning
- [x] An epic not linked from the entry note gets the incoming-link warning
- [x] A complete epic linked from `## Epics` passes in silence
