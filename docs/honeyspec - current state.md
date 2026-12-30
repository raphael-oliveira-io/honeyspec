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
- **Two hooks**, declared in `hooks/hooks.json`. After a `Write` or `Edit`, `check-obsidian-note.js` checks the note. When the write moves a ticket to `done`, it also gives a done review: the notes that may now be wrong, and the problems across the repo's notes. When a ticket's status changed and its `status-history` does not end with it, it gives the item to add. At session start, `session-start.js` lists the repos that are out of the vault format. Outside a vault both do nothing.
- **Codex runs the same two checks** through `.codex-plugin/plugin.json` and `hooks/codex-hooks.json`, and **Antigravity CLI** through `.antigravity-plugin/plugin.json` and the root `hooks.json`. **GitHub Copilot** runs them through `.plugin/plugin.json`, which holds its hooks.
- **Scripts**, in `skills/setup-honeyspec/scripts/`, plain Node 22 with no dependencies:

| Script | Job |
|---|---|
| `scaffold.js` | Creates the Hub and project notes, the Bases views and the graph's look and colours, writes the marked blocks, registers the repo. Its `views` mode adds missing views, colours and epic parts to an existing vault. While Obsidian has the graph tab open it holds the graph's changes, because the tab would write its old settings back |
| `graph.js`, `views.js` | What the graph and the views of a vault are missing |
| `check-sdd.js` | Checks that the SDD is configured in a repo |
| `indexes.js`, `index-notes.js` | What the index notes of an observe-mode repo should hold, and the command that writes them |
| `check-obsidian-note.js` | Validates one note |
| `modules.js` | Which module notes describe the code a ticket touched, and which touched folders have none |
| `done-review.js`, `progress.js`, `links.js` | The done review, the comparison of a ticket with its spec's checklist, and what wikilinks point to |
| `status-history.js` | The check that a changed status was added to the ticket's history |
| `epics.js` | What a vault of several repos needs for epics, notes in the Hub for goals that span projects: the template, the view and the entry note's section |
| `hook.js` | The note check for agents other than Claude Code: finds the files the agent wrote and runs the same check on each |
| `vault-status.js` | Reports the state of each repo in the vault, and notices about its hidden files |
| `non-notes.js` | Shows or hides a repo's non-note files in Obsidian's explorer, search and graph |
| `hide.js`, `notes.js` | What hiding covers and records, and what counts as a note |
| `validation.js` | The check at commit: records the vault's choice, installs the pre-commit hook with its copy of the check, and runs the check on staged notes |
| `migrate.js` | Renames what the plugin wrote under its old name, sdd-vault |
| `rules.js` | Where the vault rules go, `CLAUDE.md` or `AGENTS.md`, and what is wrong with them |
| `lines.js` | Reading a note line by line, for the note check and the conversion |
| `profile.js`, `vault.js`, `session-start.js` | Profile loading, shared vault logic, session-start warning |

- **Profiles**, in `skills/setup-honeyspec/profiles/`. `mattpocock` steers the SDD and `speckit` observes it ([[honeyspec-0007-steer-and-observe-modes|0007]]). `custom` is for any other SDD, with the vault's own `_Hub/profile.json`. Each has: what "configured" means, extra frontmatter fields, hook rules, blocks and templates.
- **Tests** in `tests/`, run with `npm test`. Their sample SDD repo is in `tests/fixtures/sdd-repo/`, apart from this repo's own config.

## Known problems

Taken from the existing specs in `.scratch/`, whose names are in parentheses:

- When every ticket of a feature is closed after the work is committed, the done review proposes module notes only for the last commit's folders ([[code-docs - spec]]).
- Outside Claude Code, no full cycle has been tested by hand yet (`other-agents`).

## Notes not in the vault format yet

This repo's own older notes predate the vault. Its specs and tickets are in `.scratch/`, which Obsidian does not show. The ADRs in `docs/adr/` and `GLOSSARY.md` lack the vault's frontmatter and links, and the ADR names lack the `honeyspec-` prefix. See [[convert-existing-specs - brief]].
