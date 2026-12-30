---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: code-docs
status: ready-for-agent
blocked-by: ["[[code-docs-01-module-note-and-project-sections]]", "[[done-review-01-done-reminder]]"]
---
# 02: Module proposal in the done review

Back to [[code-docs - spec]]

**What to build:** when a ticket moves to done, the done review also lists the folders the work touched that no module note covers.
- **Touched folders:** taken from the working tree against `HEAD`, new files included. With no code pending, the last commit's files are used, and for a merge the files that differ from either parent.
- **Left out:**
  - folders covered by a module note's `code`, directly or through a parent folder;
  - folders on the project note's `no-module-note` (`src/**` also covers what is under `src`);
  - the repo's root, `docs/`, `_Hub/`, folders that start with a dot and the plugin's skip list, but not what Obsidian hides.
- **What the agent is told:** propose a grouping to the user, write a module note only on a yes, and add declined folders to `no-module-note`. A folder that belongs to a module with a note goes in that note's `code` instead.
- **Existing module notes:** the ones that cover a touched folder join the notes to check.

It is context only and never an error.

See [[code-docs - spec|the spec]] and its grill decisions.

**Blocked by:** 01; done-review 01 (the done review and the real-git test helper)

- [ ] A done ticket with uncommitted changes in an uncovered folder lists that folder
- [ ] A covered folder, a folder under a covering parent, and a declined folder are not listed
- [ ] With nothing pending, the last commit's folders are used
- [ ] After a merge, the ticket's folder is listed whichever side it came from
- [ ] Changes under `docs/` are never listed
- [ ] A repo that hides its non-note files still gets the proposal
- [ ] A folder is proposed once per session
- [ ] The module notes that cover a touched folder are named, and the others are not
- [ ] The review tells the agent to ask, write only on a yes, and record a no
