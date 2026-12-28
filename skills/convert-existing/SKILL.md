---
name: convert-existing
description: Converts a project's existing specs and tickets, written before the honeyspec setup or left outside the vault format, into the format of its Obsidian vault (names, folders, frontmatter, wikilinks). It shows a plan, asks once, and leaves the result uncommitted. Use when the user wants earlier specs and tickets to appear in the vault, or asks to convert or bring in existing files.
---

# Convert a project's existing files

Converts one project of the vault per run. A script does all the reading, moving and rewriting. Never edit, move or rename the files yourself, and never run the SDD's own skills. Nothing is written outside the folder this session runs in.

Scripts are in the `setup-honeyspec` skill's `scripts/` folder, next to this skill's folder: `<plugin>/skills/setup-honeyspec/scripts/`. Below it is `<scripts>`. Run them with `node`, from the session's folder.

## 0. Check Node

Run `node --version` first. If the command is not found or the major version is below 22, change nothing: tell the user the plugin's scripts need Node.js 22 or later (https://nodejs.org), and to run `/honeyspec:convert-existing` again in a new session after installing it. Then stop.

## 1. Pick the project

The vault is the folder this session runs in: it holds `.obsidian/` and `_Hub/Note-Conventions.md`.

- If this folder is not a vault but a folder above it is, tell the user to open a session in the vault folder (the one with `_Hub/`) and run `/honeyspec:convert-existing` there, and stop.
- If no folder is a vault, point to `/honeyspec:setup-honeyspec`, and stop.

Run `node <scripts>/vault-status.js --vault . --json` to list the projects. Each entry's `folder` is the `<folder>` below (`.` in a single-repo vault). With several projects and none named by the user, ask which one as a multiple-choice card.

## 2. Make the plan

```
node <scripts>/convert-existing.js plan --vault . --folder <folder> --json
```

It writes nothing. If it exits 1, show what `refusals` says and stop: the project needs the setup or `/honeyspec:update-vault` first. If no item of `convert` has `ready: true`, say there is nothing to convert, name any item with `ready: false` (this version does not convert that kind yet), and stop.

If `refusals` is not empty, the plan is good but cannot be applied yet. Show each refusal with every file it names, say what the user can do about it, and stop. Do not commit, stash or rename anything for them.

## 3. Show the plan and ask once

Run the same command without `--json` and show the user what it prints, whole: each file's current and new path, date and status are there for them to check. Then point out in a few lines what deserves a look first:

- files with `statusFrom: "default"`: no status was written anywhere, so they get `needs-triage`;
- `disagreements`: a ticket and its spec's checklist gave different statuses. The ticket's is used, and the checklist is corrected;
- `openBlockers`: blockers that are not plain numbers. The line stays in the text;
- `deadLinks`: links that will point nowhere after the move, for the user to fix afterwards;
- `skipped`, `notConverted` and the kinds not converted yet: these files stay where they are.

Then ask **once** to apply the whole plan. A multiple-choice question needs two real options (apply, or stop). On stop, nothing has changed.

## 4. Apply

```
node <scripts>/convert-existing.js apply --vault . --folder <folder> --plan <id>
```

`<id>` is the `id` of the plan the user confirmed.

- If it says the project changed since the plan, go back to step 2 and ask again. Never apply a plan the user has not seen.
- If it says writing failed halfway, show its whole output, with the commands that undo it, and stop. Run them only if the user asks.

## 5. Report

The script runs the note check on every converted note. Show what it says; do not fix the notes yourself. Every converted note should pass.

Tell the user how many files were converted, what is left to do by hand (blockers, dead links), and that **nothing is committed**: they review the diff and commit it. Do not commit.
