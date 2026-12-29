---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: cleaner-vault
status: ready-for-agent
blocked-by: []
---
# 01: Bases views in new vaults

Back to [[cleaner-vault - spec]]

**What to build:** a vault set up from scratch opens with three Bases views in the Hub: Tickets ("Open" and "This project"), Specs ("All" and "This project") and ADRs ("All" and "This project").
- The Matt profile carries the view definitions.
- "Open" leaves out tickets that are `done`, `resolved` or `wontfix`.
- The scaffold's hub mode writes each `.base` file only when it is missing.
- The entry-note template embeds Tickets "Open" and Specs and ADRs "All". The project-note template embeds the three "This project" views, which filter on the embedding note's project.
- The README states that the views need Obsidian 1.9 or later.
- The Projects table and the `## Tickets` checklist stay as they are.

See [[cleaner-vault - spec|the spec]].

- [ ] A new vault has the three `.base` files in the Hub, with the views named above
- [ ] "Open" does not list `done`, `resolved` or `wontfix` tickets
- [ ] The entry note and a new project note embed the right views
- [ ] In Obsidian, "This project" in a project note lists only that project's notes
- [ ] A second hub run leaves an edited `.base` file untouched
- [ ] The note hook does not report `.base` files
- [ ] The README states the minimum Obsidian version
