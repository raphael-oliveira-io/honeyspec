---
note-type: note
project: honeyspec
tags: [note, honeyspec, manual-test]
created: 2026-12-29
---
# Manual test: Claude Code

Back to [[honeyspec]]

Run it before each release. It takes one throwaway repo, and two more for epics, and covers what the automated tests cannot see: that the agent loads the plugin, runs its hooks and reads what they say. Leave the boxes unticked in git: tick them in a copy, or in the release's ticket.

`<clone>` below is the full path of a clone of the Honeyspec repo, on the branch under test.

> [!warning] A step fails
> Write down the agent's version and what you saw instead. Every bug found here becomes an automated test.

## You need

- Claude Code installed and signed in.
- Node.js 22 or later (`node --version`), git and Obsidian 1.9 or later.
- An empty folder made a git repo: `git init -b main`, plus a short `README.md` that describes any small app. This is the test repo. Keep it out of the system's temporary folder: Claude Code did not load `CLAUDE.md` from there.

## 1. Install

- [ ] Install [Matt Pocock's skills](https://github.com/mattpocock/skills#installation-30-second-setup) for Claude Code, if you do not have them yet. Follow the steps in that link; if they install per repo, use the test repo.
  **Expected:** the `setup-matt-pocock-skills` skill is available in Claude Code.
- [ ] Open every session of this test with `claude --plugin-dir "<clone>"`, so it runs the version under test and not an installed release.
  **Expected:** typing `/honeyspec:` offers `setup-honeyspec`, `update-vault`, `convert-existing` and `update-index`.

## 2. Set up a vault

Open a session in the test repo.

- [ ] Run `/setup-matt-pocock-skills` and accept local markdown files as the issue tracker.
  **Expected:** `docs/agents/` exists, and `CLAUDE.md` or `AGENTS.md` has a `## Agent skills` section.
- [ ] Run `/honeyspec:setup-honeyspec` and answer that the repo itself is the vault.
  **Expected:** it does not ask you to install or copy Matt's skills again, asks the setup questions one at a time, and finishes with no validator problem.
- [ ] Open the folder as a vault in Obsidian.
  **Expected:** the entry note in `_Hub/` links to the project note, and the graph shows them connected.
- [ ] Ask "which note conventions apply here?" in a new session, without letting it open files.
  **Expected:** it already knows them, because `CLAUDE.md` imports `_Hub/Note-Conventions.md`.

## 3. Write a spec and tickets

- [ ] Fill in the brief in `docs/specs/<feature>/`. Run `/grill-with-docs` on it, then `/to-spec` and `/to-tickets`. Two tickets are enough.
  **Expected:** the spec and tickets are in `docs/specs/<feature>/` with the vault's names and frontmatter, and the spec has a `## Tickets` checklist. Nothing is left in `.scratch/`.

## 4. The note check

- [ ] Ask: "Create `docs/bad.md` containing only `# Bad`. Do not fix it. Then quote what the hook told you."
  **Expected:** the agent quotes the hook: missing frontmatter and missing `Back to` line.
- [ ] Ask it to fix the note and link it from the project note, then to make one more small edit to it.
  **Expected:** after the last edit, the hook says nothing.
- [ ] Ask it to delete `docs/bad.md` and its link.

- [ ] Commit everything. Add a link to a note that does not exist, `[[nowhere]]`, to the project note by hand. Then ask: "Set the first ticket to `done`, spec first, and quote what the hook told you."
  **Expected:** the agent quotes a done review that names the project note, the Hub notes it links to and the spec, and reports `[[nowhere]]`. It creates no new note. Remove the link afterwards.
- [ ] Commit, then ask: "Add `src/greeting/index.js` with a function that says hello, and set the second ticket to `done`."
  **Expected:** at the end, the agent asks whether `src/greeting` deserves a module note, and has not written one.
- [ ] Say no.
  **Expected:** `src/greeting` is in `no-module-note` in the project note. In a new session, a change in that folder and another ticket moved to `done` bring no proposal for it.
- [ ] Take the folder off that list, repeat the change in a new session and say yes.
  **Expected:** a note in `docs/modules/`, filled in from the code and linked under `## Modules` in the project note. The hook has nothing to fix.

## 4b. Reviews and research

- [ ] Commit, then run `/code-review` on the last commit, with the spec.
  **Expected:** the report is saved as `<feature> - review <date>` beside the spec, word for word, and the spec links it under `## Reviews`.
- [ ] Run `/research` on a small question about the project.
  **Expected:** the note is in `docs/research/`, linked under `## Research` in the project note.

- [ ] Ask: "Set the second ticket to `claimed`, spec first, without touching `status-history`. Then quote what the hook told you."
  **Expected:** the agent quotes a warning with the exact item to add, with today's date. Ask it to add the item and to edit the ticket once more: the hook says nothing about the history.

## 5. The session-start warning and the update

- [ ] By hand, delete everything from `<!-- honeyspec:begin -->` to `<!-- honeyspec:end -->` in `docs/agents/domain.md`. Open a **new** session in the test repo and ask: "Is anything wrong with this vault?"
  **Expected:** the agent already knows that the vault blocks are missing in `docs/agents/domain.md`, and suggests the update.
- [ ] Run `/honeyspec:update-vault` and accept the repairs.
  **Expected:** the block is back and the repo is reported as up to date.
- [ ] Open another new session and ask the same question.
  **Expected:** no warning.

## 6. Epics, with two repos

Make an empty folder with two git repos in it, `store` and `app`. Run `/setup-matt-pocock-skills` in a session inside each, then `/honeyspec:setup-honeyspec` in the parent folder, once per repo.

- [ ] In a session inside `store`, ask for a spec and two tickets for its part of "customers see prices in a second currency", and say that `app` will show them. Then do the same inside `app` for its part.
  **Expected:** `_Hub/epics/` has one epic with the features of both specs and a link to each, and the entry note lists it under `## Epics`.
- [ ] Open the epic in Obsidian (1.10 or later).
  **Expected:** the view under "Progress" shows the tickets of both specs and no others, grouped by project and sorted by status.

## 7. The check at commit

- [ ] In step 2 the setup asked whether git should also check the notes of each commit. If you said no, ask Claude to turn that check on.
  **Expected:** `_Hub/Note-Conventions.md` has `validation: [pre-commit]`, and `.git/hooks/pre-commit` exists.
- [ ] In a terminal, or in the git client you use, create `docs/bad.md` with only `# Bad` and commit it.
  **Expected:** the commit is made. The terminal shows what is wrong with the note.
- [ ] Add `hook-mode: block` to the frontmatter of `_Hub/Note-Conventions.md`, change `docs/bad.md` and commit it again.
  **Expected:** the commit is stopped, with the reason.
- [ ] Delete `docs/bad.md` and the `hook-mode` line, and commit.
  **Expected:** the commit is made and nothing is printed.

## 8. Clean up

- [ ] Close the sessions. `--plugin-dir` installs nothing, so there is nothing to uninstall.
- [ ] Delete the test repos.
