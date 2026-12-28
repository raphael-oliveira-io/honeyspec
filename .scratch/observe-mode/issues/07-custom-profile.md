# 07: Custom profile

**What to build:** a user whose SDD has no official profile can still set up a vault.
- **Questions:** the setup offers "other SDD" and asks for the folder holding one folder per feature, which files are specs, which is the task file, and a name.
- **What it writes:** the vault's own profile in the Hub, beside Note-Conventions, with `mode: observe`, `custom: true` and the globs. Note-Conventions records `sdd: custom`.
- **Warning:** the setup says the profile is untested and observe-only.
- **Its indexes:** they list each feature's files by path, with status "has tasks" or "no tasks" and no progress numbers.

See [the spec](../spec.md).

**Blocked by:** 05

**Status:** ready-for-agent

- [ ] The custom-profile answers produce the vault's profile with the agreed fields
- [ ] A fixture SDD gets feature and project indexes without progress numbers
- [ ] The hook exempts that SDD's files as in observe mode
- [ ] Vault status and update-vault work for the custom profile
