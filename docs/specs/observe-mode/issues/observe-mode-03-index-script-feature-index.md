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

**What to build:** a new index script writes one index note per feature, beside the feature's files, named `<project> - <feature-folder>.md` ([[honeyspec-0010-observe-mode-details|0010]]).
- **Frontmatter:** `note-type: index`, `project`, `feature`, a derived `status`, and `progress`.
- **Status and progress:** for Spec Kit they are counted from `tasks.md` checkboxes. Every checkbox outside code counts. "Specifying" means no `tasks.md` or no tasks in it, "in-progress" means open tasks, and "done" means all are checked.
- **Body:** links relative to the index to every markdown file, other files in `code`, and a table of progress per phase.
- **Managed region:** generated content sits between `<!-- honeyspec:index-begin -->` and `<!-- honeyspec:index-end -->`. Regeneration rewrites only that region and its own frontmatter keys. An index without exactly one pair of markers is left alone and reported.
- **Derive-only mode:** returns what it would write without writing.

See [[observe-mode - spec|the spec]].

- [ ] A feature with tasks gets the right links, status, progress and per-phase progress
- [ ] No `tasks.md` gives "specifying", and all tasks checked gives "done"
- [ ] Text written outside the markers survives regeneration
- [ ] A second run changes nothing, and derive-only writes nothing
- [ ] The index note passes the note hook
- [ ] Two repos with the same feature folder get indexes with different names
- [ ] An index with a damaged marker is left as it is and reported
- [ ] A renamed feature folder keeps its index, renamed, with the user's text
