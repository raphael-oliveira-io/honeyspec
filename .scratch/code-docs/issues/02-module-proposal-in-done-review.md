# 02: Module proposal in the done review

**What to build:** when a ticket moves to done, the done review also lists the folders the work touched that no module note covers.
- **Touched folders:** taken from the working tree against `HEAD`, new files included. With nothing pending, the last commit's files are used.
- **Left out:**
  - folders covered by a module note's `code`, directly or through a parent folder;
  - folders on the project note's `no-module-note`;
  - `docs/`, `_Hub/` and ignored folders.
- **What the agent is told:** propose a grouping to the user, write a module note only on a yes, and add declined folders to `no-module-note`.

It is context only and never an error.

See [the spec](../spec.md).

**Blocked by:** 01; done-review 01 (the done review and the real-git test helper)

**Status:** ready-for-agent

- [ ] A done ticket with uncommitted changes in an uncovered folder lists that folder
- [ ] A covered folder, a folder under a covering parent, and a declined folder are not listed
- [ ] With nothing pending, the last commit's folders are used
- [ ] Changes under `docs/` are never listed
- [ ] The review tells the agent to ask, write only on a yes, and record a no
