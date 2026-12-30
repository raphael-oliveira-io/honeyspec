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

> [!note] Next version
> Not part of 0.3.0.

**What to build:** a new validation script with `install` and `pre-commit`.
- **`install`:**
  - It copies the scripts and profiles the hook needs into the repo's git directory, with the version they came from. The hook runs that copy, so a plugin update cannot break it.
  - It creates the repo's pre-commit hook, or adds a marked block calling the copy to an existing one.
  - When husky or `core.hooksPath` is in use, it leaves the hooks alone and prints the line to add.
- **`pre-commit`:** runs the note checks on staged notes. For tickets whose status differs from `HEAD`, it adds the done review and the `status-history` check when those exist. It prints problems and exits 0, or 1 on an error under `hook-mode: block`.

Tests use the real-git helper from done-review 01 if it has landed, and add it otherwise.

See [[other-agents - spec|the spec]].

- [ ] `install` creates a hook, adds a marked block to an existing one without losing its content, and changes nothing on a second run
- [ ] The hook still works after the folder it was installed from is gone
- [ ] Under `core.hooksPath`, `install` leaves the hooks alone and prints the line
- [ ] A real `git commit` of a broken note warns and succeeds; with `hook-mode: block` it fails
- [ ] A commit of notes that pass prints nothing

## Grill (2026-12-30)

Answered by a subagent in Raphael's place, at their request.

- **Which version of a note is checked?** The staged one, also for the spec's checklist and the repo's other notes. Otherwise a fix without `git add` would let a broken note through in block mode.
- **Where does the block go in an existing hook?** Right after its first line. At the end it would never run in a hook that ends with `exec` or `exit`. Accepted cost: a formatter that runs later in the hook can change a note after the check.
- **Which hooks are left alone?** Those of husky and `core.hooksPath`, also set globally, and a hook that is a link, is not a shell script, is not executable or has damaged markers. When it is not certain how a hook runs, the user gets the line to add.
- **What does the line look like?** It does nothing for a teammate without the copy. It must not end in `[ -f … ] && …`, which would make a hook fail when the file is absent. **Permanent:** people will commit it.
- **No Node, or a crash?** One message, and the commit goes on, also in block mode. A broken tool is not a note error.
- **What is copied?** Only what the check loads. With everything copied, every plugin update would make every repo's copy old.
- **Does `_Hub` get the hook?** Yes, when it is a repo of its own. It holds notes.
- **Merges?** Notes that came unchanged from the other branch are not checked. In block mode they would stop the merge.
- **Who can install?** Only a vault that recorded `validation: [pre-commit]`. `install` refuses otherwise.
- **The done review and the `status-history` check?** Neither exists yet, so nothing is built for them here. The first has its own ticket, [[other-agents-13-done-review-at-commit]]. The second is connected by its own spec.
