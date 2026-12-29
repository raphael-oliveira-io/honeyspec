---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: other-agents
status: done
blocked-by: []
---
# 03: Vault rules in the SDD's file, and a root AGENTS.md

Back to [[other-agents - spec]]

**What to build:** the vault rules reach any agent.
- **Which file:** in a single-repo vault, the scaffold writes the rules into whichever of `CLAUDE.md` or `AGENTS.md` holds the SDD's "Agent skills" block, as a plain instruction to read `_Hub/Note-Conventions.md`. `AGENTS.md` never gets an `@` import.
- **Claude Code beside `AGENTS.md`:** `CLAUDE.md` holds `@AGENTS.md` and `@_Hub/Note-Conventions.md`. It is created when missing. An existing one keeps its content and gains only the import it lacks, in a marked block. When the repo keeps it at `.claude/CLAUDE.md`, they go there, with paths relative to that file.
- **Vault root:** a vault of several repos gets a root `AGENTS.md` beside its `CLAUDE.md`, with the same rules in a managed block and no import.
- **Existing vaults:** `vault-status` reports rules that are missing, outdated or in the wrong file, and `update-vault` lists the fix in its plan and applies it. When the rules move to `AGENTS.md`, the old block leaves `CLAUDE.md`.
- **Gemini:** when a repo has `.gemini/`, the setup tells the user to set Gemini CLI's `context.fileName` to `AGENTS.md`, and writes nothing to Gemini's settings.

See [[other-agents - spec|the spec]].

- [x] A repo whose SDD block is in `AGENTS.md` gets the vault rules there, with no `@` import, and a `CLAUDE.md` with the two imports
- [x] An existing `CLAUDE.md` or `.claude/CLAUDE.md` keeps its content and does not import the same file twice
- [x] A repo whose SDD block is in `CLAUDE.md` gets the rules there, with the import
- [x] A new vault of several repos has both root files with the same rules
- [x] A missing root `AGENTS.md`, and rules in the wrong file, are reported as drift
- [x] `update-vault` fixes both, and running it again changes nothing
- [x] The setup's Gemini hint appears only when `.gemini/` exists

Decided while building it:
- `scaffold.js rules` applies the fix, and `update-vault` runs it. `vault-status` calls the problem `vault-rules`. The root of a vault of several repos shows it as an entry named "The vault folder", because it belongs to no repo.
- A root `CLAUDE.md` with no block, as versions up to 0.2.x wrote it, stays as it is while it imports Note-Conventions.
- A `CLAUDE.md` that is a link to `AGENTS.md` counts as the same file: it holds the rules once, with no import.
- A file where a marker of the block is missing or repeated is left alone and reported, so no text is lost.
- In a vault of several repos, a repo's own `CLAUDE.md` is still left alone, as before: the imports are added only where the rules are, at the vault's root.
- The short block in each repo of such a vault now also says to read Note-Conventions before writing a note.
