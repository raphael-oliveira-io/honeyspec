---
note-type: note
project: honeyspec
created: 2026-12-28
tags: [note, honeyspec]
---
# honeyspec - current state

Back to [[honeyspec]]

What the code does at version 0.2.1, when this repo became its own vault. The terms are defined in `GLOSSARY.md`.

## What it does today

- **Two skills.** `setup-honeyspec` sets up a vault, one repo at a time. `update-vault` finds every repo that drifted from the vault format and fixes them in one pass.
- **Two hooks**, declared in `hooks/hooks.json`. After a `Write` or `Edit`, `check-obsidian-note.js` checks the note. At session start, `session-start.js` lists the repos that are out of the vault format. Outside a vault both do nothing.
- **Scripts**, in `skills/setup-honeyspec/scripts/`, plain Node 22 with no dependencies:

| Script | Job |
|---|---|
| `scaffold.js` | Creates the Hub and project notes, writes the marked blocks, registers the repo |
| `check-sdd.js` | Checks that the SDD is configured in a repo |
| `check-obsidian-note.js` | Validates one note |
| `vault-status.js` | Reports the state of each repo in the vault |
| `code-folders.js` | Shows or hides code folders in Obsidian's explorer, with a CSS snippet |
| `migrate.js` | Renames what the plugin wrote under its old name, sdd-vault |
| `profile.js`, `vault.js`, `session-start.js` | Profile loading, shared vault logic, session-start warning |

- **One profile**, `profiles/mattpocock/`: what "configured" means, extra frontmatter fields, hook rules, blocks and templates.
- **Tests** in `tests/`, run with `npm test`. Their sample SDD repo is in `tests/fixtures/sdd-repo/`, apart from this repo's own config.

## Known problems

Taken from the existing specs in `.scratch/`, whose names are in parentheses:

- Root files and the SDD's config clutter the explorer, hidden code folders still show in search and in the graph, and no view gives an overview of the work (`cleaner-vault`).
- When a ticket is done, nothing tells the agent to update the notes that describe the system, and problems that span several notes go unnoticed (`done-review`).
- A ticket does not record when its status changed, and a goal that spans projects has no note of its own (`status-history-and-epics`).
- Review reports and research do not reach the vault in an agreed place, and no note explains a module (`code-docs`).
- The plugin works fully only in Claude Code (`other-agents`).
- Only Matt Pocock's skills are supported (`other-sdds`, `observe-mode`).
- Two gaps in how the skills read the vault format back: blockers in another repo and literal `Status:` lines (`read-side`).

## Notes not in the vault format yet

This repo's own older notes predate the vault. Its specs and tickets are in `.scratch/`, which Obsidian does not show. The ADRs in `docs/adr/` and `GLOSSARY.md` lack the vault's frontmatter and links, and the ADR names lack the `honeyspec-` prefix. See [[convert-existing-specs - brief]].
