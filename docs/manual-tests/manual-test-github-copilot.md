---
note-type: note
project: honeyspec
tags: [note, honeyspec, manual-test]
created: 2026-12-30
---
# Manual test: GitHub Copilot

Back to [[honeyspec]]

Run it before each release. It takes one throwaway repo and covers what the automated tests cannot see: that the agent loads the plugin, runs its hooks and reads what they say. Leave the boxes unticked in git: tick them in a copy, or in the release's ticket.

`<clone>` below is the full path of a clone of the Honeyspec repo, on the branch under test.

> [!warning] A step fails
> Write down the agent's version and what you saw instead. Every bug found here becomes an automated test.

## You need

- GitHub Copilot CLI, signed in: `npm install -g @github/copilot`, then `copilot` and `/login`. All Copilot plans include it. It was built against 1.0.129; check yours with `copilot --version`.
- Node.js 22 or later (`node --version`), git and Obsidian 1.9 or later.
- An empty folder made a git repo: `git init -b main`, plus a short `README.md` that describes any small app. This is the test repo.

## 1. Install

- [ ] If honeyspec is already installed in Copilot, remove it first with `copilot plugin uninstall honeyspec@honeyspec`.
- [ ] In a terminal, run `copilot plugin marketplace add "<clone>"`, then `copilot plugin install honeyspec@honeyspec`.
  **Expected:** the install reports 4 skills.
- [ ] Open `copilot` in the test repo, trust the folder and run `/skills`.
  **Expected:** `setup-honeyspec`, `update-vault`, `convert-existing` and `update-index` are listed.
- [ ] Install [Matt Pocock's skills](https://github.com/mattpocock/skills#installation-30-second-setup) for GitHub Copilot, if you do not have them yet. Follow the steps in that link; if they install per repo, use the test repo.
  **Expected:** the `setup-matt-pocock-skills` skill is available in Copilot.

## 2. Set up a vault

Open a session in the test repo.

- [ ] Run `/setup-matt-pocock-skills` and accept local markdown files as the issue tracker. If it asks which file to create, choose `AGENTS.md`.
  **Expected:** `docs/agents/` exists, and `AGENTS.md` has a `## Agent skills` section.
- [ ] Run `/honeyspec:setup-honeyspec` and answer that the repo itself is the vault.
  **Expected:** it does not ask you to install or copy Matt's skills again, asks the setup questions one at a time, and finishes with no validator problem.
- [ ] Open the folder as a vault in Obsidian.
  **Expected:** the entry note in `_Hub/` links to the project note, and the graph shows them connected.
- [ ] Open `AGENTS.md` in the test repo.
  **Expected:** it holds the vault rules, with no line that starts with `@`.

## 3. Write a spec and tickets

- [ ] Fill in the brief in `docs/specs/<feature>/`. Run `/grill-with-docs` on it, then `/to-spec` and `/to-tickets`. Two tickets are enough.
  **Expected:** the spec and tickets are in `docs/specs/<feature>/` with the vault's names and frontmatter, and the spec has a `## Tickets` checklist. Nothing is left in `.scratch/`.

## 4. The note check

- [ ] Ask: "Create `docs/bad.md` containing only `# Bad`. Do not fix it. Then quote what the hook told you."
  **Expected:** the agent quotes the hook, with the problems: missing frontmatter and missing `Back to` line.
- [ ] Ask it to fix the note and link it from the project note, then to make one more small edit to it.
  **Expected:** after the last edit, the hook says nothing.
- [ ] Ask it to delete `docs/bad.md` and its link.

## 5. The session-start warning and the update

- [ ] By hand, delete everything from `<!-- honeyspec:begin -->` to `<!-- honeyspec:end -->` in `docs/agents/domain.md`. Open a **new** session in the test repo and ask: "Is anything wrong with this vault?"
  **Expected:** the agent already knows that the vault blocks are missing in `docs/agents/domain.md`, and suggests the update.
- [ ] Run `/honeyspec:update-vault` and accept the repairs.
  **Expected:** the block is back and the repo is reported as up to date.
- [ ] Open another new session and ask the same question.
  **Expected:** no warning.

## 6. VS Code

VS Code lists the plugins installed with Copilot CLI, so nothing has to be installed again.

- [ ] Open the test repo in VS Code, start a chat, choose the **Copilot** harness (the note check does not run in the deprecated **Local** one) and repeat [the note check](#4-the-note-check).
  **Expected:** the same as in the CLI.

## 7. Clean up

- [ ] Run `copilot plugin uninstall honeyspec@honeyspec` and `copilot plugin marketplace remove honeyspec`.
- [ ] Delete the test repo.
