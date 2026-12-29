---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: other-agents
status: ready-for-agent
blocked-by: ["[[other-agents-04-checks-apart-from-claude-io]]"]
---
# 05: Pre-commit validation

Back to [[other-agents - spec]]

**What to build:** a new validation script gains `install` and `pre-commit`.
- **`install`:** creates the repo's pre-commit hook, or adds a marked block calling the script to an existing one. When husky or `core.hooksPath` is in use, it writes nothing and prints the line to add.
- **`pre-commit`:** runs the note checks on staged notes. For tickets whose status differs from `HEAD`, it adds the done review and the `status-history` check when those exist. It prints problems and exits 0, or 1 on an error under `hook-mode: block`.

Tests use the real-git helper from done-review 01 if it has landed, and add it otherwise.

See [[other-agents - spec|the spec]].

- [ ] `install` creates a hook, adds a marked block to an existing one without losing its content, and changes nothing on a second run
- [ ] Under `core.hooksPath`, `install` writes nothing and prints the line
- [ ] A real `git commit` of a broken note warns and succeeds; with `hook-mode: block` it fails
- [ ] A commit of notes that pass prints nothing
