# 02: Hook warns on body Status / Blocked by lines

**What to build:** `check-obsidian-note.js` warns when a spec, ticket, brief or map has a `Status:` or `Blocked by:` line in its body (outside frontmatter and outside the spec's `**Status:** … → **next: NN**` progress line), telling the agent to keep the value in frontmatter only. See [the spec](../spec.md).

**Blocked by:** None (can start immediately)

**Status:** needs-triage

- [ ] A ticket with `Status: claimed` in the body gets the warning; its frontmatter-only twin does not
- [ ] The spec's `**Status:** 01 done → **next: 02**` line is not flagged
- [ ] Follows `hook-mode` like other note problems
- [ ] Tests cover all of the above
