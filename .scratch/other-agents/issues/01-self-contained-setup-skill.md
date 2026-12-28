# 01: Self-contained setup skill

**What to build:** both skills work when installed with `npx skills`, which copies only the skill folders.
- The profiles move inside the setup skill's folder, beside its templates, and the profile loader and the plugin read them from there.
- `update-vault` describes its scripts as the sibling setup skill's scripts, not as `<plugin>/` paths.
- The Claude plugin works as before.

See [the spec](../spec.md).

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] All existing tests pass with the profiles in their new place
- [ ] A test that copies only the two skill folders side by side runs the scaffold successfully from that copy
- [ ] `update-vault` names its scripts as the sibling setup skill's scripts
