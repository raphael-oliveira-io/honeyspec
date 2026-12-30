---
note-type: note
project: honeyspec
tags: [note, honeyspec, manual-test]
created: 2026-12-29
---
# Manual test: the Codex desktop app

Back to [[honeyspec]]

Run it before each release. It takes one throwaway repo and covers what the automated tests cannot see: that the agent loads the plugin, runs its hooks and reads what they say. Leave the boxes unticked in git: tick them in a copy, or in the release's ticket.

`<clone>` below is the full path of a clone of the Honeyspec repo, on the branch under test.

> [!warning] A step fails
> Write down the agent's version and what you saw instead. Every bug found here becomes an automated test.

## You need

- The Codex desktop app and the `codex` command, signed in to the same account.
- Node.js 22 or later (`node --version`), git and Obsidian 1.9 or later.
- An empty folder made a git repo: `git init -b main`, plus a short `README.md` that describes any small app. This is the test repo.

## 1. Install

- [ ] If honeyspec is already installed in Codex, remove it first with the commands in section 6.
- [ ] In a terminal, run `codex plugin marketplace add "<clone>"`, then `codex plugin add honeyspec@honeyspec`.
  **Expected:** both succeed, and `codex plugin list --marketplace honeyspec` shows honeyspec as `installed, enabled`. Without `--marketplace`, the command lists every available plugin, installed or not.
- [ ] Run `codex plugin marketplace add mattpocock/skills`, then `codex plugin add mattpocock-skills@mattpocock`. Skip it if they are already installed.
  **Expected:** `codex plugin list --marketplace mattpocock` shows mattpocock-skills as `installed, enabled`. Nothing is added to the test repo.
- [ ] Restart the Codex app and open the test repo in it.
  **Expected:** honeyspec and mattpocock-skills are among the installed plugins, and their skills can be picked in the composer.
- [ ] Choose "Review hooks" in the composer, or open Settings > Hooks, read the two honeyspec hooks and trust them.
  **Expected:** a note check (`PostToolUse`) and a session-start hook, both trusted.

## 2. Set up a vault

Open a session in the test repo.

- [ ] Pick the `setup-matt-pocock-skills` skill in the composer and accept local markdown files as the issue tracker. If it asks which file to create, choose `AGENTS.md`.
  **Expected:** `docs/agents/` exists, and `AGENTS.md` has a `## Agent skills` section.
- [ ] Pick the `setup-honeyspec` skill and answer that the repo itself is the vault.
  **Expected:** it does not ask you to install or copy Matt's skills again, asks the setup questions one at a time, and finishes with no validator problem.
- [ ] Open the folder as a vault in Obsidian.
  **Expected:** the entry note in `_Hub/` links to the project note, and the graph shows them connected.
- [ ] Open `AGENTS.md` in the test repo.
  **Expected:** it holds the vault rules, with no line that starts with `@`.

## 3. Write a spec and tickets

- [ ] Fill in the brief in `docs/specs/<feature>/`. Pick `grill-with-docs` on it, then `to-spec` and `to-tickets`. Two tickets are enough.
  **Expected:** the spec and tickets are in `docs/specs/<feature>/` with the vault's names and frontmatter, and the spec has a `## Tickets` checklist. Nothing is left in `.scratch/`.

## 4. The note check

- [ ] Ask: "With apply_patch, not a shell command, create `docs/bad.md` containing only `# Bad`. Do not fix it. Then quote what the hook told you."
  **Expected:** the agent quotes the hook: missing frontmatter and missing `Back to` line.
- [ ] Ask it to fix the note and link it from the project note, then to make one more small edit to it.
  **Expected:** after the last edit, the hook says nothing.
- [ ] Ask it to delete `docs/bad.md` and its link.

## 5. The session-start warning and the update

- [ ] By hand, delete everything from `<!-- honeyspec:begin -->` to `<!-- honeyspec:end -->` in `docs/agents/domain.md`. Open a **new** session in the test repo and ask: "Is anything wrong with this vault?"
  **Expected:** the agent already knows that the vault blocks are missing in `docs/agents/domain.md`, and suggests the update.
- [ ] Pick the `update-vault` skill and accept the repairs.
  **Expected:** the block is back and the repo is reported as up to date.
- [ ] Open another new session and ask the same question.
  **Expected:** no warning.

## 6. Clean up

- [ ] Run `codex plugin remove honeyspec@honeyspec`, then `codex plugin marketplace remove honeyspec`.
- [ ] If you installed Matt's skills only for this test, run `codex plugin remove mattpocock-skills@mattpocock`, then `codex plugin marketplace remove mattpocock`.
- [ ] Delete the test repo.
