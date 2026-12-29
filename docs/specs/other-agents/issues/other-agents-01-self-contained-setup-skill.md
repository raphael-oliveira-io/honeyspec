---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: other-agents
status: ready-for-agent
blocked-by: []
---
# 01: Self-contained setup skill

Back to [[other-agents - spec]]

**What to build:** both skills work when installed with `npx skills`, which copies only the skill folders.
- The profiles move inside the setup skill's folder, beside its templates, and the profile loader and the plugin read them from there.
- `update-vault` describes its scripts as the sibling setup skill's scripts, not as `<plugin>/` paths.
- The Claude plugin works as before.

See [[other-agents - spec|the spec]].

- [ ] All existing tests pass with the profiles in their new place
- [ ] A test that copies only the two skill folders side by side runs the scaffold successfully from that copy
- [ ] `update-vault` names its scripts as the sibling setup skill's scripts
