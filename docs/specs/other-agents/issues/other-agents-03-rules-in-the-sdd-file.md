---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: other-agents
status: ready-for-agent
blocked-by: []
---
# 03: Vault rules in the SDD's file, and a root AGENTS.md

Back to [[other-agents - spec]]

**What to build:** the vault rules reach any agent.
- **Which file:** the scaffold writes them into whichever of `CLAUDE.md` or `AGENTS.md` holds the SDD's "Agent skills" block, as a plain instruction to read `_Hub/Note-Conventions.md`. Only `CLAUDE.md` also gets the `@` import.
- **Vault root:** a vault of several repos gets a root `AGENTS.md` beside its `CLAUDE.md`, with the same managed block, and `vault-status` reports it when it is missing or outdated.
- **Gemini:** when a repo has `.gemini/`, the setup tells the user to set Gemini CLI's `context.fileName` to `AGENTS.md`, and writes nothing to Gemini's settings.

See [[other-agents - spec|the spec]].

- [ ] A repo whose SDD block is in `AGENTS.md` gets the vault rules there, with no `@` import
- [ ] A repo whose SDD block is in `CLAUDE.md` gets them there, with the import
- [ ] A new vault of several repos has both root files with the same block
- [ ] A missing root `AGENTS.md` is reported as drift
- [ ] The setup's Gemini hint appears only when `.gemini/` exists
