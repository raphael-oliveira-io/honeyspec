---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-12-28
feature: convert-existing-specs
status: ready-for-agent
blocked-by: ["[[convert-existing-specs-04-convert-specs-and-tickets]]"]
---
# 07: Convert ADRs, maps and the glossary

Back to [[convert-existing-specs - spec]]

**What to build:** The same command also converts the project's ADRs, maps and glossary. ADRs gain the project prefix and keep their number, and each is listed under Decisions in the project note. Maps move beside their feature's spec. The glossary keeps its name and place and gains only its frontmatter and `Back to` line.

- [ ] ADRs are renamed with the same number and slug, and keep the status and any other field they had
- [ ] An ADR with no status is given `accepted`, and the plan shows it
- [ ] Relative links between ADRs, and from specs and tickets to ADRs, become wikilinks
- [ ] Mentions in prose, such as "ADR 0003", are unchanged
- [ ] A map moves to its feature's folder with the map's name and frontmatter
- [ ] The glossary's text is unchanged apart from the `Back to` line, under either glossary name the profile allows
- [ ] Items already in the project note are not repeated
- [ ] The refusals and checks of ticket 04 apply to these files too
