---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-16
feature: repo-drift
status: done
blocked-by: []
---
# 04: Refresh the profile section of Note-Conventions

Back to [[repo-drift - spec]]

**What to build:** the scaffold can rewrite only the text between the profile markers in `_Hub/Note-Conventions.md` with the installed profile's text, leaving the rest of the note alone. A test also pins that running the project mode on a repo with an old block replaces it and changes nothing else. See [[repo-drift - spec|the spec]].

- [x] After the profile text changes, the refresh rewrites only the marked section
- [x] Text the user wrote elsewhere in Note-Conventions is kept
- [x] Running it twice changes nothing the second time
- [x] The project mode replaces an old block in place and leaves the rest of the file as it was
