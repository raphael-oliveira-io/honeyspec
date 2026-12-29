---
name: convert-existing
description: Converts a project's existing specs, tickets, maps, ADRs and glossary, written before the honeyspec setup or left outside the vault format, into the format of its Obsidian vault (names, folders, frontmatter, wikilinks). It shows a plan, asks once, and leaves the result uncommitted. Use when the user wants earlier specs, tickets or ADRs to appear in the vault, or asks to convert or bring in existing files.
---

# Convert a project's existing files

Converts one project of the vault per run. A script does all the reading, moving and rewriting. Never edit, move or rename the files yourself, and never run the SDD's own skills. Nothing is written outside the folder this session runs in.

Scripts are in the `setup-honeyspec` skill's `scripts/` folder, next to this skill's folder (`../setup-honeyspec/scripts/` from here, in a plugin and in an `npx skills` install alike). Below it is `<scripts>`. Run them with `node`, from the session's folder.

## 0. Check Node

Run `node --version` first. If the command is not found or the major version is below 22, change nothing: tell the user the plugin's scripts need Node.js 22 or later (https://nodejs.org), and to run `/honeyspec:convert-existing` again in a new session after installing it. Then stop.

## 1. Pick the project

The vault is the folder this session runs in: it holds `.obsidian/` and `_Hub/Note-Conventions.md`.

- If this folder is not a vault but a folder above it is, tell the user to open a session in the vault folder (the one with `_Hub/`) and run `/honeyspec:convert-existing` there, and stop.
- If no folder is a vault, point to `/honeyspec:setup-honeyspec`, and stop.

Run `node <scripts>/vault-status.js --vault . --json` to list the projects. Each entry's `folder` is the `<folder>` below (`.` in a single-repo vault). Skip an entry called `The vault folder`: it is no project. With several projects and none named by the user, ask which one as a multiple-choice card.

## 2. Make the plan

```
node <scripts>/convert-existing.js plan --vault . --folder <folder> --json
```

It writes nothing. If it exits 1, show what `refusals` says and stop: the project needs the setup or `/honeyspec:update-vault` first. If `convert` is empty, say there is nothing to convert, show what `skipped` and `notConverted` list, with the reasons, and stop. Running this again is safe: notes already in the format are skipped, a new file is converted alone, and a note that lacks only part of the format gains only that.

If `refusals` is not empty, the plan is good but cannot be applied yet. Show each refusal with every file it names, say what the user can do about it, and stop. Do not commit, stash or rename anything for them.

## 3. Read the blockers the script could not

`openBlockers` lists blockers that are not plain numbers, each with an `id`, its ticket (`file`), its `text` and the whole `line`. For each one, work out which ticket it means: read that ticket, and look for the feature and number the text names among the plan's `convert` items. In a blocker section, the text is only the heading: read what is below it in the file. Then run the plan again with your answers:

```
node <scripts>/convert-existing.js plan --vault . --folder <folder> --json --answers "<id>=<ticket>; <id>=<ticket>, <ticket>"
```

- Name a ticket by its new note name, or as `<feature>-<number>` (for example `login-01`). `none` says the text names no ticket.
- Leave out any item you are not sure of. Its line stays in the text, and the report says so. Do not ask the user about each one.
- If an answer is refused, correct it or leave it out, and run the plan again.

Skip this step when there are no open items.

## 4. Show the plan and ask once

Run the last plan command again without `--json`, with the same answers, and show the user what it prints, whole: each file's current and new path, date and status are there for them to check. Then point out in a few lines what deserves a look first:

- files with `statusFrom: "default"`: no status was written anywhere, so they get the default one the plan shows;
- `disagreements`: a ticket and its spec's checklist gave different statuses. The ticket's is used, and the checklist is corrected;
- `guesses`: **your** readings of blockers. Show every one, with its original text and the ticket you chose, and say that they are guesses and that confirming the plan accepts them;
- `openBlockers`: blockers you left without an answer. The line stays in the text;
- `deadLinks`: links that will point nowhere after the move, for the user to fix afterwards;
- `updates`: other notes of the project and the Hub that change too, because they link to an old name or list the converted files, such as the checklist of a spec that a new ticket joins;
- `ambiguousLinks`: wikilinks whose old name fits more than one file. They are left alone, for the user to fix;
- `references`: old names in other projects, the README, code and other files, each with the new one. The script never changes these files, and neither do you unless the user asks;
- `skipped` and `notConverted`: these files stay where they are.

Then ask **once** to apply the whole plan. A multiple-choice question needs two real options (apply, or stop). If the user corrects a guess, run the plan again with the new answer and show it again. On stop, nothing has changed.

## 5. Apply

```
node <scripts>/convert-existing.js apply --vault . --folder <folder> --plan <id> --answers "<the same answers>"
```

`<id>` is the `id` of the plan the user confirmed. Pass the answers exactly as in that plan, and leave `--answers` out when there were none.

- If it says the project changed since the plan, go back to step 2 and ask again. Never apply a plan the user has not seen.
- If it refuses for another reason, such as a file edited after the plan, nothing was changed. Show each refusal with every file it names, say what the user can do about it, and stop, as in step 2.
- If it says writing failed halfway, show its whole output, with the commands that undo it, and stop. Run them only if the user asks.

## 6. Report

The script runs the note check on every converted note. Show what it says; do not fix the notes yourself. Every converted note should pass, except for relative links to files that are not notes of the vault, such as a README, which stay as they were.

Tell the user how many files were converted, what is left to do by hand (blockers left in the text, dead links, links that fit more than one file, old names in files that were not changed), and that **nothing is committed**: they review the diff and commit it. Do not commit.
