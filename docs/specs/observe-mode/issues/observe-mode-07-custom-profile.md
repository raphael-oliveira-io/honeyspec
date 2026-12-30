---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: observe-mode
status: ready-for-agent
blocked-by: ["[[observe-mode-05-observe-mode-setup]]"]
---
# 07: Custom profile

Back to [[observe-mode - spec]]

**What to build:** a user whose SDD has no official profile can still set up a vault.
- **Questions:** the setup offers "other SDD" and asks for the folder holding one folder per feature, which files are specs, which is the task file, and a name.
- **What it writes:** the vault's own profile, `_Hub/profile.json`, with `mode: observe`, `custom: true` and the globs. Note-Conventions records `sdd: custom`.
- **Refused:** a features folder that Obsidian cannot show (a name starting with a dot), one outside the repo, and an SDD without one folder per feature.
- **Warning:** the setup says the profile is untested and observe-only.
- **Its indexes:** they list each feature's files by path, with status "has tasks" or "no tasks" and no progress numbers.

See [[observe-mode - spec|the spec]].

- [ ] The custom-profile answers produce the vault's profile with the agreed fields
- [ ] A fixture SDD gets feature and project indexes without progress numbers
- [ ] The hook exempts that SDD's files as in observe mode
- [ ] Vault status and update-vault work for the custom profile
