---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: other-agents
status: ready-for-agent
blocked-by: ["[[other-agents-05-pre-commit]]", "[[other-agents-06-gemini-hook-adapter]]"]
---
# 07: Validation choice in the setup, and its drift

Back to [[other-agents - spec]]

**What to build:** the setup asks which validation triggers to use.
- **The questions:** the pre-commit hook is asked once per vault. The Gemini adapter is asked per repo, when the setup detects `.gemini/` or the user says they use Gemini CLI.
- **Recording and installing:** the choice is recorded as `validation: [...]` in the Note-Conventions frontmatter, and the setup runs `install` for each repo.
- **Drift:** `vault-status` reports a repo where a chosen trigger is missing as drift. `update-vault` lists it in its plan and reinstalls it.

See [[other-agents - spec|the spec]].

- [ ] Note-Conventions records the chosen triggers
- [ ] A repo missing a chosen trigger is reported as drift; a matching repo is up to date
- [ ] The update-vault plan lists the reinstall, and running it fixes the repo
- [ ] The setup asks before installing anything
