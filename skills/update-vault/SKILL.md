---
name: update-vault
description: Brings every repo of a honeyspec Obsidian vault back to the vault format in one pass. It puts back the vault blocks an SDD setup rewrote, updates outdated blocks and Note-Conventions after a plugin update, registers repos added to the vault later, refreshes the list of files hidden from search and the graph, updates the index notes of an SDD that keeps its own file format, installs the pre-commit hook where the vault chose it, and offers the views, graph colours, epic template, project-note sections and commit check an older vault is missing. Use when the honeyspec warning says a repo is out of the vault format, after updating the plugin, or when the user wants to update all repos of the vault.
---

# Update every repo of the vault

The setup skill (`setup-honeyspec`) sets up one repo at a time. This skill checks the whole vault and fixes what drifted. It never runs the SDD's own skills, and it never writes outside the folder this session runs in.

Scripts are in the `setup-honeyspec` skill's `scripts/` folder, next to this skill's folder (`../setup-honeyspec/scripts/` from here, in a plugin and in an `npx skills` install alike). Below it is `<scripts>`. Run them with `node`, from the session's folder.

## 0. Check Node

Run `node --version` first. If the command is not found or the major version is below 22, create and change nothing: tell the user the plugin's scripts and note-checking hook need Node.js 22 or later (https://nodejs.org), and to run `/honeyspec:update-vault` again in a new session after installing it. Then stop.

## 1. Check where the session runs

The vault is the folder this session runs in: it holds `.obsidian/` and `_Hub/Note-Conventions.md`.

- If this folder is not a vault but a folder above it is, the session runs inside one of the vault's repos. Create nothing. Tell the user to open a session in the vault folder (the one with `_Hub/`) and run `/honeyspec:update-vault` there, and stop.
- If no folder is a vault, there is nothing to update: point to `/honeyspec:setup-honeyspec`, and stop.

## 2. Read the vault status

```
node <scripts>/vault-status.js --vault . --json
```

Then list the views, graph colours, embeds, epic parts and project-note sections the vault is missing. This writes nothing:

```
node <scripts>/scaffold.js views --vault . --dry-run
```

The status returns one entry per repo: `folder` (relative to the vault, `.` in a single-repo vault), `repo` (the project note's name), `project` (its slug, when the repo has a project note), `states`, `blocks`, `rules`, `indexes`, `steps` and `notices` (about hiding non-note files; a notice never changes the states).

## 3. Show the plan

One line per repo, from its states:

- `up-to-date`: nothing to do.
- `missing-blocks`: put the vault blocks back (name the files in `blocks`).
- `outdated-blocks`: update the vault blocks to the installed plugin's text (name the files).
- `vault-rules`: put the vault rules where every agent reads them (name the files in `rules`). In a vault of several repos this is an entry of its own, `The vault folder`, with folder `.` and no project: it is not a repo, so never set it up as one.
- `missing-validation`: install the pre-commit hook this vault chose. A new clone never has it.
- `outdated-validation`: renew the copy of the note check that the repo's pre-commit hook runs.
- `not-registered` with a `project`: register the repo in the Hub.
- `not-registered` without a `project` (a repo added to the vault later): set it up as a new project.
- `missing-index` or `stale-index` (only with an SDD in observe mode, such as Spec Kit): write the index notes again (name the files in `indexes`).
- `damaged-index`: only the user can repair an index note, so it is not one of the repairs. Run `node <scripts>/index-notes.js --repo <folder> --dry-run` and show what it says about the file.
- `no-sdd`: leave the repo alone and show its `steps`. They run in a session inside that repo; then run this skill again.

`_Hub` can have an entry of its own with one of the two validation states. It is not a project, so never set it up as one.

Then one line per notice, also for a repo that is `up-to-date`:

- `outdated-exclusions`: the list of files hidden from search and the graph is refreshed. Name the entries in `add` (new folders or root files that still show there) and in `remove` (hidden folders that now hold notes, shown again). This is one of the repairs.
- `older-hide`: the repo hides only its code folders, and only in the explorer. Hiding now also covers root files and `docs/agents/`, and takes everything hidden out of search and the graph. Widening it is the user's choice: give them the command, with the script's full path, and **do not run it**, nor count it as a repair:
  `node <scripts>/non-notes.js hide --vault . --folder <folder> [--keep "<folders and files to keep shown>"]`
  Say that the same command with `list` in place of `hide` shows what would be hidden, and that the folders the older rule keeps shown are named in the comment of the repo's block in `.obsidian/snippets/honeyspec.css`.

Add one line for the Hub: the profile section of Note-Conventions is refreshed if the installed plugin changed it.

A vault made when the plugin was called sdd-vault (up to 0.1.2) shows `outdated-blocks` in every repo. Say in the plan that the old name in the block markers, Note-Conventions and the CSS snippet becomes honeyspec; the Hub command below does it for the whole vault.

If every repo is up to date and none has `outdated-exclusions`, say so, still showing any `older-hide` line. There are no repairs to ask about: run the Hub command of step 4 (it changes nothing when the section is current), then go on to [the views, colours and sections](#views-colours-and-sections) and [the check at commit](#the-check-at-commit), apply what the user said yes to as in step 4, record the answer about the check at commit, check as in step 5, and finish with [step 6](#6-suggest-the-conversion).

For each new project, ask what cannot be worked out as multiple-choice cards, one card at a time, each with 2 to 4 suggestions worked out from the repo (as the setup skill does; the tool adds "Other" for a custom answer): the project note name (the repo folder's name is a good default; it must differ from the entry note's name), the project slug, the first feature (not with an SDD in observe mode, which creates its own), and a one-line description. Then ask whether Obsidian should hide its non-note files (code folders, root files and `docs/agents/`): run `node <scripts>/non-notes.js list --vault . --folder <folder>`, show the lists and ask one neutral question, letting the user name folders or files to keep shown, as the setup does. Repos already in the vault keep their choice: do not ask.

Then ask **once** to apply these repairs. A multiple-choice question needs two real options (apply, or stop).

### Views, colours and sections

The dry run of step 2 lists what the vault is missing, one line per addition: the views in `_Hub/`, the colours of the graph, the embeds in the entry note and the project notes, the project notes' `## Modules` and `## Research` sections and `no-module-note` field (where module notes and research are listed, and which folders the user does not want documented), and, with several repos, what epics need (a note in the Hub for a goal that spans projects): their template and the entry note's `## Epics` section. When it lists nothing, do not mention it.

Otherwise ask about them in **a question of their own**, apart from the repairs: show the list, then ask whether to add them (add, or leave as it is). Say that something on the list may be missing because the user deleted it, and that nothing the vault already has is changed. The two answers are independent: refusing these additions still applies the repairs, and refusing the repairs still allows the additions. If the user wants only some of the list, add those by hand, as the script would, instead of running it.

### The check at commit

Run `node <scripts>/validation.js choice --vault .` When it prints anything but `not asked`, do not mention it: the vault already has its answer.

When it prints `not asked`, ask in **a question of its own**, neutral and apart from the repairs: should git also check the notes of each commit? Say that it installs a pre-commit hook in each repo of the vault, that it covers notes written by hand or by an agent without a hook, and that it only warns unless Note-Conventions has `hook-mode: block`. Step 4 records either answer, so it is asked only once. Install nothing without a yes.

## 4. Apply

- Hub: `node <scripts>/scaffold.js conventions --vault .`
- The vault rules, when any entry has `vault-rules`: `node <scripts>/scaffold.js rules --vault .` It moves rules out of a file where they no longer belong, and keeps the rest of each file.
- Every repo with `missing-blocks`, `outdated-blocks` or `not-registered` and a `project`:
  `node <scripts>/scaffold.js project --vault . --repo <repo> --project <project> --folder <folder>` (no `--feature`: nothing new is created, blocks are rewritten in place and the repo is registered if it was not).
- Every new project:
  `node <scripts>/scaffold.js project --vault . --repo <name> --project <slug> --feature <feature> --description "<one line>" --folder <folder>`, then `node <scripts>/non-notes.js hide --vault . --folder <folder> [--keep "<folders and files>"]` if the user chose to hide its non-note files.
  In observe mode, leave `--feature` out: the command also writes the repo's index notes.
- Every repo with `missing-index` or `stale-index`: `node <scripts>/index-notes.js --repo <folder>`. If it prints "Renamed", update the links to the old names, and those names in the `features:` of any epic in `_Hub/epics/`.
- Every repo with `outdated-exclusions`, after the commands above, because they can create a root file:
  `node <scripts>/non-notes.js hide --vault . --folder <folder> --keep "<the notice's keep list, comma-separated>"` (leave `--keep` out when the list is empty). Always pass the whole list: `hide` replaces the repo's choice.
- The views, colours and sections, only if the user said yes to them, and after the rest: `node <scripts>/scaffold.js views --vault .` It also covers the projects this run set up.
- The answer about the check at commit, when it was asked: `node <scripts>/validation.js choice --vault . --set <pre-commit|none>`
- The pre-commit hook, after everything above, when the answer was yes, any entry has `missing-validation` or `outdated-validation`, or a new project was set up in a vault whose choice is `pre-commit`: `node <scripts>/validation.js install --vault .` It covers every repo and changes nothing where the hook is current. After a new answer, tell the user to commit Note-Conventions, which holds it. When it prints a line to add by hand, show the user the reason and the line, and change none of their hooks yourself. When it says that a repo was not installed, show the user the command it gives, to run in their own terminal: the repo keeps `missing-validation` or `outdated-validation` until then.
- If a scaffold command prints "Not written" with the graph's colours, the vault has its graph tab open in Obsidian, and the tab would write its old settings back. Everything else was written. Ask the user to close the graph tab, wait for the answer and run the same command again. If they say Obsidian is not running, add `--graph-closed`: Obsidian lists the tab until it is opened again. When nothing is printed, do not mention the graph tab.
- If the scaffold prints "To do by hand", do those edits.

## 5. Check and report

Run `vault-status.js --vault .` again and show what it prints: every repo the plan touched must now be `up-to-date`, and `The vault folder` and `_Hub` must be gone from the list (a `no-sdd` repo stays `no-sdd`, and a `damaged-index` stays until the user repairs it), with no `outdated-exclusions`. If a repair created a root file, the notice can appear only now: run `hide` for that repo as in step 4. An `older-hide` line stays until the user runs its command. Run the validator on every note the scaffold created (`node <scripts>/check-obsidian-note.js "<note.md>"`, one per call; no output means it passes). Then report per repo what changed, and for new projects the next step that the profile's `adaptation.md` gives (in the `setup-honeyspec` skill's `profiles/<sdd>/`), from a session inside that repo.

## 6. Suggest the conversion

```
node <scripts>/convert-existing.js plan --vault . --counts
```

It writes nothing, and prints one line per project with files that are not in the vault format, most often written before the setup. If it prints any, show how many of each kind each project has, and say that `/honeyspec:convert-existing`, run in this folder once the repo is committed, shows a plan to convert one project whenever they want. Do not ask whether to convert, and convert nothing. If it prints nothing, do not mention it.
