---
note-type: note
project: honeyspec
tags: [note, honeyspec, manual-test]
created: 2026-12-30
---
# Manual test: Spec Kit

Back to [[honeyspec]]

Run it before each release, in one agent. It takes one throwaway repo, and two more for the epic, and checks that a real Spec Kit cycle works with the vault on top, and that the index notes follow it. Leave the boxes unticked in git: tick them in a copy, or in the release's ticket.

`<clone>` below is the full path of a clone of the Honeyspec repo, on the branch under test. The steps are for Claude Code.

> [!warning] A step fails
> Write down the agent's and Spec Kit's versions and what you saw instead. Every bug found here becomes an automated test.

## You need

- Claude Code installed and signed in, Node.js 22 or later, git and Obsidian 1.10 or later.
- Spec Kit's `specify` command: see [its install steps](https://github.com/github/spec-kit#-get-started).
- An empty folder made a git repo: `git init -b main`. This is the test repo. Keep it out of the system's temporary folder.

## 1. Set up

- [ ] In the test repo, run `specify init --here --integration claude`, then commit everything.
  **Expected:** there are `.specify/` and `.claude/skills/speckit-*` folders.
- [ ] Open a session there with `claude --plugin-dir "<clone>"`, run `/honeyspec:setup-honeyspec`, choose GitHub Spec Kit and answer that the repo itself is the vault.
  **Expected:** it asks one question at a time, never asks for a first feature, and ends by suggesting `/speckit-specify`.
- [ ] Run `git status --short .specify .claude`.
  **Expected:** nothing. The setup changed no file of Spec Kit's.
- [ ] Open the folder as a vault in Obsidian.
  **Expected:** the project note links `<project> - specs`, which says "No features yet".

## 2. One feature, from spec to code

Open a **new** session with `claude --plugin-dir "<clone>"` and build something very small, such as a script that adds two numbers.

- [ ] Run `/speckit-specify` with the idea.
  **Expected:** when it finishes, the agent runs `update-index` without being asked. The feature's index is in its folder with status `specifying`, and `spec.md` has no frontmatter.
- [ ] Run `/speckit-plan`, then `/speckit-tasks`.
  **Expected:** both find their files. The index links the new ones and shows `in-progress` and `0/N`.
- [ ] Run `/speckit-implement`.
  **Expected:** at most one or two index warnings during the run, not one per task. At the end the index shows `done` and `N/N`.
- [ ] Look at the entry note, the project note and the graph in Obsidian.
  **Expected:** both notes show the feature with its progress, and the graph connects the project, its index and the feature's files.

## 3. An index that falls behind

- [ ] By hand, untick one task in `tasks.md`. Open a new session and ask: "Is anything wrong with this vault?"
  **Expected:** the agent already knows that the index notes are out of date, and offers to update them.
- [ ] Write a line of your own at the end of the feature's index, then run `/honeyspec:update-vault` and accept.
  **Expected:** the index is current, your line is still there, and the repo is reported as up to date.

## 4. An epic across two repos

In an empty folder outside the test repo, create the git repos `api` and `web`, run `specify init --here --integration claude` in each, and set both up from the parent folder with `/honeyspec:setup-honeyspec`. Then run `/speckit-specify` once in each, for two sides of the same goal.

- [ ] In a session in the parent folder, ask for an epic that joins the two features.
  **Expected:** there is a note in `_Hub/epics/`, listed under `## Epics` in the entry note, and its `features:` has the names of the two index notes, such as `api - 001-pay`.
- [ ] Open the epic in Obsidian.
  **Expected:** the table under `## Progress` shows both features, by project, with their status.
- [ ] Rename one of the feature folders and run `/honeyspec:update-index`.
  **Expected:** the agent updates the links and the epic's `features:`, and the table still shows both.

## 5. Clean up

- [ ] Delete the test repos.
