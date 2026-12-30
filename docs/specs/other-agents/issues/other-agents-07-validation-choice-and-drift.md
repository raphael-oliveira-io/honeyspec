---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: other-agents
status: ready-for-agent
blocked-by: ["[[other-agents-05-pre-commit]]"]
---
# 07: Validation choice in the setup, and its drift

Back to [[other-agents - spec]]

> [!note] Next version
> Not part of 0.3.0.

**What to build:** the setup offers the pre-commit hook. The agents' own hooks come with their packages, so there is nothing to ask about them.
- **The question:** asked once per vault.
- **Recording and installing:** the choice is recorded as `validation: [pre-commit]`, or an empty list, in the Note-Conventions frontmatter, and the setup runs `install` for each repo.
- **Drift:** `vault-status` reports a repo where the chosen hook is missing, or where its copy of the scripts is older than the installed plugin. `update-vault` lists it in its plan and reinstalls it.
- **README:** it explains the pre-commit option.

See [[other-agents - spec|the spec]].

- [ ] Note-Conventions records the choice
- [ ] A repo missing the chosen hook, or with an old copy, is reported as drift; a matching repo is up to date
- [ ] The update-vault plan lists the reinstall, and running it fixes the repo
- [ ] The setup asks before installing anything
- [ ] The README explains the option
