---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: observe-mode
status: ready-for-agent
blocked-by: ["[[observe-mode-01-speckit-profile-and-detection]]"]
---
# 03: Index script: feature index

Back to [[observe-mode - spec]]

**What to build:** a new index script writes one index note per feature, beside the feature's files, named after its folder.
- **Frontmatter:** `note-type: index`, `project`, `feature`, a derived `status`, and `progress`.
- **Status and progress:** for Spec Kit they are counted from `tasks.md` checkboxes. "Specifying" means no `tasks.md`, "in-progress" means open tasks, and "done" means all are checked.
- **Body:** path links to every feature file that exists, and progress per phase.
- **Managed region:** generated content sits between `<!-- sdd-vault:index-begin -->` and `<!-- sdd-vault:index-end -->`. Regeneration rewrites only that region and the frontmatter.
- **Derive-only mode:** returns what it would write without writing.

See [[observe-mode - spec|the spec]].

- [ ] A feature with tasks gets the right links, status, progress and per-phase progress
- [ ] No `tasks.md` gives "specifying", and all tasks checked gives "done"
- [ ] Text written outside the markers survives regeneration
- [ ] A second run changes nothing, and derive-only writes nothing
- [ ] The index note passes the note hook
