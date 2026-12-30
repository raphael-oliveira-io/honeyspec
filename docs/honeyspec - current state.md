---
note-type: note
project: honeyspec
created: 2026-12-28
tags: [note, honeyspec]
---
# honeyspec - current state

Back to [[honeyspec]]

What the code does. Written at version 0.2.1, when this repo became its own vault, updated for the vault's views, graph and hidden files at 0.2.17, and for other agents at 0.3.0 (not released yet). The terms are defined in `GLOSSARY.md`.

## What it does today

- **Skills.** `setup-honeyspec` sets up a vault, one repo at a time. `update-vault` finds every repo that drifted from the vault format and fixes them in one pass. `convert-existing` brings files written before the setup into the format. `update-index` writes the index notes of an SDD in observe mode.
- **Two hooks**, declared in `hooks/hooks.json`. After a `Write` or `Edit`, `check-obsidian-note.js` checks the note. At session start, `session-start.js` lists the repos that are out of the vault format. Outside a vault both do nothing.
- **Codex runs the same two checks** through `.codex-plugin/plugin.json` and `hooks/codex-hooks.json`, and **Antigravity CLI** through `.antigravity-plugin/plugin.json` and the root `hooks.json`.
- **Scripts**, in `skills/setup-honeyspec/scripts/`, plain Node 22 with no dependencies:

| Script | Job |
|---|---|
| `scaffold.js` | Creates the Hub and project notes, the Bases views and the graph's look and colours, writes the marked blocks, registers the repo. Its `views` mode adds missing views and colours to an existing vault. While Obsidian has the graph tab open it holds the graph's changes, because the tab would write its old settings back |
| `graph.js`, `views.js` | What the graph and the views of a vault are missing |
| `check-sdd.js` | Checks that the SDD is configured in a repo |
| `indexes.js`, `index-notes.js` | What the index notes of an observe-mode repo should hold, and the command that writes them |
| `check-obsidian-note.js` | Validates one note |
| `hook.js` | The note check for agents other than Claude Code: finds the files the agent wrote and runs the same check on each |
| `vault-status.js` | Reports the state of each repo in the vault, and notices about its hidden files |
| `non-notes.js` | Shows or hides a repo's non-note files in Obsidian's explorer, search and graph |
| `hide.js`, `notes.js` | What hiding covers and records, and what counts as a note |
| `migrate.js` | Renames what the plugin wrote under its old name, sdd-vault |
| `rules.js` | Where the vault rules go, `CLAUDE.md` or `AGENTS.md`, and what is wrong with them |
| `profile.js`, `vault.js`, `session-start.js` | Profile loading, shared vault logic, session-start warning |

- **Profiles**, in `skills/setup-honeyspec/profiles/`. `mattpocock` steers the SDD and `speckit` observes it ([[honeyspec-0007-steer-and-observe-modes|0007]]). `custom` is for any other SDD, with the vault's own `_Hub/profile.json`. Each has: what "configured" means, extra frontmatter fields, hook rules, blocks and templates.
- **Tests** in `tests/`, run with `npm test`. Their sample SDD repo is in `tests/fixtures/sdd-repo/`, apart from this repo's own config.

## Known problems

Taken from the existing specs in `.scratch/`, whose names are in parentheses:

- When a ticket is done, nothing tells the agent to update the notes that describe the system, and problems that span several notes go unnoticed (`done-review`).
- A ticket does not record when its status changed, and a goal that spans projects has no note of its own (`status-history-and-epics`).
- Review reports and research do not reach the vault in an agreed place, and no note explains a module (`code-docs`).
- Outside Claude Code, no full cycle has been tested by hand yet (`other-agents`).
- Two gaps in how the skills read the vault format back: blockers in another repo and literal `Status:` lines (`read-side`).

## Notes not in the vault format yet

This repo's own older notes predate the vault. Its specs and tickets are in `.scratch/`, which Obsidian does not show. The ADRs in `docs/adr/` and `GLOSSARY.md` lack the vault's frontmatter and links, and the ADR names lack the `honeyspec-` prefix. See [[convert-existing-specs - brief]].
