---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-12-28
feature: convert-existing-specs
status: ready-for-agent
blocked-by: ["[[convert-existing-specs-03-conversion-plan]]"]
---
# 04: Convert specs and tickets

Back to [[convert-existing-specs - spec]]

**What to build:** The user runs `/honeyspec:convert-existing` in the vault folder, sees the plan, confirms once, and the project's specs and tickets are moved into the vault format: names, frontmatter, `Back to` line, wikilinks between them, and blockers written as plain numbers. Each spec gets a row in the project note. The text stays identical outside the closed list in the spec, and nothing is written when a check fails. The result is left uncommitted.

- [ ] Status and blocker lines move to the frontmatter; "no blocker" wording gives an empty list; fields already in the frontmatter are kept
- [ ] A ticket with no status gets `needs-triage` until the checklist is read (ticket 05)
- [ ] Relative links between converted files become wikilinks that keep their text
- [ ] No file is left at the old place
- [ ] It refuses, names every file concerned and changes nothing when a file it would change is not in git or has uncommitted changes, or when a new name is already taken in the vault
- [ ] Unrelated uncommitted changes do not stop it
- [ ] Every result is computed and checked in memory before the first write; a file that would change outside the closed list is not converted, and the plan says so
- [ ] Text and line endings are preserved, tested with LF and CRLF
- [ ] A plan that no longer matches the repo is refused
- [ ] If writing fails halfway, the output says what changed and how to undo it with git
- [ ] A blocker it cannot resolve keeps its line in the body and is reported
- [ ] The note check is silent on converted specs and tickets, apart from the checklist (ticket 05)
- [ ] The skill checks Node first, asks once, runs the note check on every result and commits nothing
