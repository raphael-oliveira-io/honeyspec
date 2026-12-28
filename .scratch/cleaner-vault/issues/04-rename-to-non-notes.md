# 04: Rename code-folders to non-notes

**What to build:** the code-folders script becomes the non-notes script, with the same `list`, `hide` and `show` commands, arguments and behaviour. The setup skill and the tests use the new name. This is a prefactor so later tickets start from the new name; nothing the user sees changes apart from the command name.

See [the spec](../spec.md).

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] The script, its tests and every reference in the setup skill use the new name
- [ ] All existing tests pass unchanged apart from the name
