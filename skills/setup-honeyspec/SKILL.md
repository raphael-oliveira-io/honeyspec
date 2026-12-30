---
name: setup-honeyspec
description: Sets up a system of one or more repos as an Obsidian vault on top of an SDD (Matt Pocock's skills, GitHub Spec Kit, or another SDD whose files it only links), so every spec, ticket, glossary and ADR is linked in one graph and checked by a hook. Use when the user wants to start a vault in this format, add a repo to an existing one, show or hide a repo's non-note files (code folders, root files such as the README, the SDD's config) in the vault, turn the check of notes at commit on or off, or asks how the structure works.
---

# Set up an Obsidian vault on top of an SDD

A **system** made of one or more **projects** (repos), where:

- The folder holding every repo is an **Obsidian vault**. With a single repo, the repo itself is the vault (see [One repo](#one-repo)). Notes from all projects link to each other with wikilinks and show up in one graph.
- **`_Hub/`** (its own repo, or a plain folder of the repo in a single-repo vault) holds the system view: the entry note, the architecture, the shared glossary (`System Glossary.md`), cross-project ADRs and **`Note-Conventions.md`**, the writing rules for every note.
- Each **project** is a repo already set up with the SDD. This setup only changes **how the SDD's files are written** (folder, file names, frontmatter, links) so Obsidian can show them. It never changes what a skill does, and never edits or copies the SDD's skills.
- An SDD that finds its files by name, such as Spec Kit, cannot write in the vault format. Its profile is in **observe mode** (`"mode": "observe"`): the setup leaves the SDD's files alone and writes **index notes** beside them, which link them and show their progress. The `update-index` skill keeps them current.
- The plugin's **hook** checks every note written inside the vault and tells the agent what to fix.
- Everything specific to one SDD lives in its **profile**, `profiles/<id>/` in this skill's folder: `profile.json` (what "configured" means, extra fields, rules) and `adaptation.md` (what step 3 writes and the next step).

With the Matt Pocock profile, a vault looks like this:

```
<vault>/                       ← open as a vault in Obsidian
├── .obsidian/                 ← ignored folders (bin, obj, data…), graph look and colours
├── CLAUDE.md, AGENTS.md       ← the vault rules: read _Hub/Note-Conventions.md (CLAUDE.md also imports it)
├── _Hub/                      ← git repo: entry note, Architecture, System Glossary, Local Setup, adr/, epics/, Note-Conventions
└── <Repo>/                    ← one git repo per project, set up with the SDD
    ├── CLAUDE.md or AGENTS.md ← the SDD's "Agent skills" block + a short vault block
    ├── GLOSSARY.md, docs/adr/ ← written by the grilling
    └── docs/
        ├── <Repo>.md          ← project note
        ├── agents/            ← the SDD's config, plus an "Obsidian format" block
        └── specs/<feature>/   ← brief, spec, map, issues/
```

### One repo

A system with one repo does not need a parent folder: the repo is the vault. `_Hub/` is a plain folder committed with the repo (never a nested git repo), the vault rules go as a marked block into whichever of the repo's `CLAUDE.md` or `AGENTS.md` holds the SDD's "Agent skills" block (when that is `AGENTS.md`, `CLAUDE.md` imports it and Note-Conventions, for Claude Code), and Obsidian's per-user files are added to the repo's `.gitignore`. The scaffold sees this on its own: a vault folder that is a git repo is a single-repo vault.

```
<Repo>/                        ← the repo, opened as a vault in Obsidian
├── .obsidian/
├── CLAUDE.md, AGENTS.md       ← the repo's own, plus the vault rules or the imports
├── _Hub/                      ← plain folder: entry note, Architecture, System Glossary, Local Setup, Note-Conventions
└── docs/<Repo>.md, docs/specs/…
```

With an SDD in observe mode the block and the rules always go in `AGENTS.md`, and `CLAUDE.md` imports it.

The entry note is named after the system and the project note after the repo, so they need different names (for example system `Shop`, repo `ShopOrders`). When the system grows a second repo, split it first: [Growing to several repos](#growing-to-several-repos).

Scripts are in this skill's `scripts/` folder; run them with `node`. Node.js 22 or later must be on the PATH.

## Check Node first

Before anything else, before the layout question and before any script, run `node --version`.

- It prints `v22.x.x` or higher: go on, and say nothing about it.
- The command is not found, or the major version is below 22: **stop**. Create and change nothing. Tell the user that the plugin's scripts and its note-checking hook need Node.js 22 or later, give the version you found (or that none was found), point them to https://nodejs.org to install it, and ask them to run `/setup-honeyspec` again in a new session, so the PATH is read again. Without Node the hook that validates notes does not run either.

## Where the session runs

The vault is always the folder this session runs in. Never create, move or change anything above it or beside it.

- **One repo:** the session runs in the repo, and the repo is the vault. If the folder is not a git repo yet, say so and offer `git init -b main` there: the scripts know a one-repo vault by its `.git`, and `scaffold.js` refuses the folder without it. In a subfolder of another git repo, do not offer it: the session belongs in that repo's root.
- **Several repos:** the session runs in the parent folder that holds the repos (or will hold them). Confirm with the user that this folder is the system's folder. If the session runs inside a project repo (the folder is a git repo) and the user wants several repos, create nothing: tell them to open a session in the folder that holds the repos and run the setup there, or to pick the one-repo layout.
- Pass `--vault .` to the scripts. They refuse a vault outside the current folder.

**Ask the layout first, on its own** (on the first run, right after step 1 picks the SDD): one multiple-choice question, before any name or description. Never decide the layout for the user from what the folder looks like; say what you see as context for the question. First look at the folder:

1. Run `check-sdd.js --sdd <profile id> --repo . --agent <claude|other>` on the session folder (not for `custom`), and list its subfolders that are git repos (`<folder>/.git` exists). Here the check is only something to tell the user: exit 1 does not stop the setup, and its steps are not for this folder when it holds several repos.
2. Ask: is this folder the parent folder that holds the system's repos (several repos), or is it the repo itself, which then is the vault (one repo)? Add what you saw, for example "this folder is not a git repo and holds one repo, `api`".
3. Then follow the answer:
   - **Several repos**, and the session folder is a git repo or holds the SDD's config itself: create nothing; this folder is a project, so the session must run in the folder above. Give the order below.
   - **Several repos**, and no subfolder is a repo set up with the SDD yet: give the order below and stop.
   - **One repo**, and the session folder holds other repos: create nothing; tell the user to open the session inside the repo that will be the vault.
   - **One repo**, and the session folder is not a git repo yet: offer `git init -b main` here before going on.
   - Otherwise go on to the names.

The order for several repos, for each repo: create the repo folder inside the vault folder and run `git init -b main` in it; open a session **inside the repo** and run the SDD's own setup there (step 2 prints it); then open a session **in the vault folder** and run `/setup-honeyspec`. For one repo: run the SDD's own setup in the repo, then `/setup-honeyspec` in the same folder.

## The three steps

Run once per repo. Confirm the names with the user before creating anything: the layout (one repo, where the repo is the vault, or several repos under a parent folder; on the first run only; see [Where the session runs](#where-the-session-runs)), the system name (first run only), the repo folder, the project slug and the first feature. Ask the layout as a neutral question and mark neither option as recommended: only the user knows whether more repos are coming, and both layouts are equally supported. A multiple-choice question needs at least two real options: ask every setup question, names and descriptions included, as a multiple-choice card, **one card at a time**, waiting for the answer before the next (later suggestions depend on earlier answers). Each card offers 2 to 4 real suggestions worked out from the folder and the answers so far: for a name, the folder's name and variants of it (PascalCase, kebab-case, a shorter form); for a slug, kebab-case forms of the name; for the first feature, names drawn from the repo's README or code, plus a generic one such as `first-feature`; for a description, one or two drafted from the README or the code, plus "Fill in later" (leaves a placeholder for the user to edit). The tool adds "Other" for typing a custom answer, so do not add it yourself. When you have a tool that shows such cards, never ask these questions in plain text. Without one (many agents other than Claude Code), ask the same questions as text, still one at a time: number the options, say that any other answer is fine too, and end with a line saying that the setup is not finished and waits for the user to type the number or the answer in the chat. Never offer a single option: if only one suggestion fits, add a variant of it. Only move to the next step when the current one passes.

### 1. Select the SDD

- If `<vault>/_Hub/Note-Conventions.md` exists, read `sdd:` from its frontmatter: the vault already has an SDD. Use it and skip the question. One SDD per vault.
- Otherwise list the profiles with `node <skill>/scripts/profile.js` (one `<id>  <name>` per line). Ask the user which SDD they use, in a card with one option per profile and none marked as recommended. Say what you see in the folder as context, for example "this repo has a `.specify/` folder, which Spec Kit creates", but never pick for the user. The last line, `custom`, is "Another SDD (untested; Honeyspec only links its files)".

**Another SDD** (`custom`), on the first run in a vault only. Say first that Honeyspec was not tested with it, that it will never change that SDD's files, and that it will link them without progress numbers. Then ask, one card at a time, with suggestions from the files you see in the repo:

1. The SDD's name.
2. The folder that holds **one folder per feature**, relative to the repo, for example `openspec/changes`. If the SDD keeps all features in one file, or its files are in a folder whose name starts with a dot, such as `.kiro/`, stop: Honeyspec cannot support it, because Obsidian never shows those folders.
3. Which files in a feature's folder are its specs.
4. Which file holds its tasks, or none.

The repo needs at least one feature already, so that the answers come from real files. Without one, ask the user to create it with their SDD and to run the setup again. Skip step 2 this time: the hub command of step 3 checks the answers and writes nothing when they do not fit. It gets them as `--sdd custom --sdd-name "<name>" --features <folder> --spec-files "<a.md,b.md>" [--task-file <file>] --folder <repo path relative to the vault, or .>`. For later repos in the same vault, step 2 works as for any SDD.

### 2. Check that the SDD is configured in this repo

```
node <skill>/scripts/check-sdd.js --sdd <profile id> --repo <repo dir> --agent <claude|other>
```

Pass `--agent claude` when you are Claude Code and `--agent other` in any other agent (Codex, Antigravity CLI, GitHub Copilot, Gemini CLI, OpenCode and so on): Claude Code reads skills only from `.claude/skills/`, other agents also from `.agents/skills/` and their own folders. Use the same `--agent` wherever this skill runs `check-sdd.js`.

- Exit 2: the skills are not where this agent reads them in the repo, so they may come from a plugin or, outside Claude Code, be installed for the user. Do what the output says: look for the skills and run the check again with `--skills-loaded yes` or `--skills-loaded no`. In Claude Code they count only with the plugin's prefix. In any other agent, the skills the output names count with or without a prefix, also when the session does not list them but their folders are in the agent's user-level or plugin skills: many agents hide the skills that only the user can call.
- Exit 1: show the user everything it prints, in the language you are speaking with them, and **stop**. Keep the commands and names as printed, and keep the difference it makes between skills that are not installed and skills that are installed but whose own setup has not been finished. Do not run any of them: the SDD's skills only run when the user calls them, in a session opened inside the repo. The user does the steps and runs `/setup-honeyspec` again.
- Exit 0: note the `glossary:` value it prints (a file name without `.md`, such as `GLOSSARY`). An SDD without a glossary prints none: then leave `--glossary` out in step 3. If it also says something about git, tell the user and do what it says before going on. Never run `git init` in a subfolder of another git repo.

### 3. Apply the Obsidian adaptation

First read the profile's `adaptation.md` (in this skill's `profiles/<profile id>/`): it says what the scaffold writes for this SDD and which next step to give the user.

**In observe mode** (the profile's `profile.json` says `"mode": "observe"`), do not ask for a first feature and leave `--feature` out: the SDD creates its own. The project scaffold also writes the index notes of the features that exist. Never edit a file of the SDD's, whatever a check says.

1. First run in this vault only (no `_Hub/` yet):
   `node <skill>/scripts/scaffold.js hub --vault . --sdd <profile id> --system <Name> --description "<1–2 sentences>" --glossary <value from step 2> --ignore "<data and build folders, comma-separated>"`
   then, when the vault holds several repos, `git init -b main` in `<vault>/_Hub`. In a single-repo vault `_Hub/` stays a folder of the repo: never run `git init` there. The template already ignores `bin/`, `obj/` and `node_modules/`; ask the user which other folders hold data or build output (for example `data/`, `dist/`).
2. Every run:
   `node <skill>/scripts/scaffold.js project --vault . --repo <RepoName> --project <slug> --feature <feature-slug> --description "<1–2 sentences>"`
   - In a single-repo vault, pass `--folder .`: the repo is the vault. The scaffold refuses any other repo there, and a `--repo` named like the entry note.
   - With an SDD in observe mode it also refuses a new project note named like another file of the vault, such as a `contracts/api.md` in the repo `api`. Tell the user, and pass the name it suggests, with `--folder`.
   - If the repo is not directly under the vault (for example `<vault>/services/collector`), add `--folder <path relative to the vault>`. `--repo` stays the name of the project note.
   - It reads the SDD from the vault, creates the profile's project files, registers the project in the entry note's Projects table and in Architecture, and writes the profile's marked blocks at the end of files the SDD's own setup wrote. Nothing else in those files changes. Running it again leaves the same result.
   - If this command or the hub one prints "Not written" with the graph's colours, the vault has its graph tab open in Obsidian, and the tab would write its old settings back. Ask the user to close the graph tab, wait for the answer and run the same command again: it only adds what is missing. If they say Obsidian is not running, add `--graph-closed`.
   - If it prints "Tell the user" (a repo with a `.gemini/` folder), pass that on. Never change Gemini CLI's settings yourself.
   - Notes that already existed are never overwritten. If it prints "To do by hand" (for example the vault's own entry note has no `## Projects` section), do those edits, keeping the note's own structure.
3. Ask whether Obsidian should hide this repo's **non-note files**: everything that is not a note, which means its code folders, its root files (`README.md`, `CLAUDE.md`, `package.json`…) and the SDD's config in `docs/agents/`. First run `node <skill>/scripts/non-notes.js list --vault . --folder <repo path relative to the vault, or . in a single-repo vault>` and show the user its lists: what would be hidden and what stays shown (`docs/`, `_Hub/` in a single-repo vault, folders that hold notes, and notes in the repo's root such as `GLOSSARY.md`). Ask it as one neutral question for the whole list, with no option marked as recommended, and let the user name folders or files from the hidden list to keep shown. Then:
   - hide: `node <skill>/scripts/non-notes.js hide --vault . --folder <path> [--keep "<folders and files to keep shown>"]`
   - show: do nothing.
   Say that hidden files leave Obsidian's explorer, search and graph, that nothing on disk moves, that code folders added later are hidden from the explorer too (a new root file is not, until `hide` runs again), and that it can be changed any time (see [Non-note files](#non-note-files)). In a single-repo vault, also say that `.obsidian/` is committed with the repo, so the team gets this choice, the views and the colours too.
4. The check at commit. Run `node <skill>/scripts/validation.js choice --vault .`, and act on what it prints:
   - `not asked`: ask one neutral question, with no option marked as recommended: should git also check the notes of each commit? Say that it installs a pre-commit hook in each repo of the vault, that it covers notes written by hand or by an agent without a hook, and that it only warns unless Note-Conventions has `hook-mode: block`. Record the answer with `node <skill>/scripts/validation.js choice --vault . --set <pre-commit|none>`. **Install nothing without a yes.** On a yes, go on to the install below.
   - `pre-commit`: the vault already said yes, so do not ask. Install it, and tell the user this repo has it too.
   - `none`: the vault already said no. Do nothing.
   The install is `node <skill>/scripts/validation.js install --vault .`, for every repo of the vault at once. When it prints a line to add by hand, show the user the reason and the line, and change none of their hooks yourself.
5. If the repo already had code, write `docs/<Repo> - current state.md` with the same frontmatter as the project note but `note-type: note` and `tags: [note, <slug>]`, and `Back to [[<Repo>]]` below the title: what the code does today and its known problems. Link it from the project note.
6. Run the validator on every note created or changed, in the Hub and in the repo: `node <skill>/scripts/check-obsidian-note.js "<note.md>"`, one note per call. No output means the note passes; otherwise fix what it reports.
7. Look for files the repo had before the setup: `node <skill>/scripts/convert-existing.js plan --vault . --counts --folder <repo path relative to the vault, or . in a single-repo vault>`. It writes nothing. If it prints a line, tell the user in one sentence how many existing files of each kind are not in the vault format, and that `/honeyspec:convert-existing`, run in this folder once the repo is committed, shows a plan to convert them whenever they want. Do not ask whether to convert, and convert nothing. If it prints nothing, do not mention it. If it exits 1, show the reason it gives.
8. Tell the user the next step that `adaptation.md` gives.

## Non-note files

A **note** is a markdown file with `note-type` in its frontmatter, or a project glossary (`GLOSSARY.md`). Everything else in a repo is a non-note file, including other markdown such as a README. Hiding never hides a note: a folder that holds one stays shown.

The user can change the choice any time, for any repo in the vault, without running the setup again. Run `non-notes.js list` first and show what it prints, then:

- **Hide** the non-note files, or change which stay shown: `node <skill>/scripts/non-notes.js hide --vault . --folder <path> [--keep "<folders and files>"]`. `--keep` takes names from the hidden list, such as `scripts,README.md,docs/agents`. Running it again replaces the repo's choice, so pass every name to keep, not only the new ones.
- **Show** everything again: `node <skill>/scripts/non-notes.js show --vault . --folder <path>`.

Hiding works in two places, and the script keeps both:

- **Explorer:** `.obsidian/snippets/honeyspec.css` has one block per repo, and the script switches the snippet on in `.obsidian/appearance.json` while any repo hides its files. A new code folder is hidden at once. The user can switch the whole snippet off in Settings → Appearance → CSS snippets.
- **Search and graph:** each hidden folder and file is an entry of Obsidian's excluded files (`.obsidian/app.json`). It is a plain list, so a folder or root file added later needs `hide` to run again, with the same `--keep`. A new root file stays in the explorer too until then. `/honeyspec:update-vault` finds such files and does it.

The repo's block in `honeyspec.css` records its `--keep` list and the entries `hide` added. `list` prints the keep list. `show` removes only those entries, so the data and build folders excluded with `--ignore` stay excluded. Obsidian picks the change up on its own; if not, the user can reload it. If Obsidian is open while the script runs, it may write its own settings back over the change: then run the command again.

In a vault of several repos, the `CLAUDE.md` and `AGENTS.md` at the vault's root belong to no repo, so they stay shown.

## The check at commit

`validation: [pre-commit]` in the frontmatter of Note-Conventions turns it on for the whole vault, and `validation: []` turns it off. The user can change it any time, without running the setup again:

- **On:** `node <skill>/scripts/validation.js choice --vault . --set pre-commit`, then `node <skill>/scripts/validation.js install --vault .`
- **Off:** `node <skill>/scripts/validation.js choice --vault . --set none`. The installed hooks read the choice and do nothing: tell the user that their files stay in place.

The choice is a change to Note-Conventions, so tell the user to commit it.

The hook runs a copy of the check kept in the repo's git directory (`.git/honeyspec/`), so git never commits it and a new clone does not have it. `/honeyspec:update-vault` installs it where it is missing and renews it after a plugin update.

## Growing to several repos

A single-repo vault holds no other repo, and the scaffold refuses one. To add a second repo, the user splits the vault first. Moving a folder fails while a session runs inside it, so give the user these steps rather than doing them from a session opened in the repo:

1. Create a parent folder for the system and move the repo into it.
2. Move `_Hub/` and `.obsidian/` from the repo to the parent folder.
3. In the repo, delete the block between `<!-- honeyspec:vault-begin -->` and `<!-- honeyspec:vault-end -->` in `CLAUDE.md` (or `.claude/CLAUDE.md`) and in `AGENTS.md`, wherever there is one. If that removes `@AGENTS.md` from `CLAUDE.md`, write that line back. Then remove `_Hub/` from git (`git rm -r --cached _Hub`) and commit.
4. Run `git init -b main` in the moved `_Hub/` and commit its notes.
5. In a session opened in the parent folder, run `/setup-honeyspec` for the new repo. In step 3, run the hub scaffold once more with the same `--system`, even though `_Hub/` exists: it creates the vault's own `CLAUDE.md`, `AGENTS.md` and `_Hub/.gitignore` and leaves the Hub notes alone. The hub scaffold also adds the template and the view for epics. Then, in the entry note's Projects table, change the first repo's folder from `./` to its folder name. Under its `## Epics`, replace the line saying that a vault with one repo has none with `Goals that span two or more projects. Each epic links the specs that serve it.` If the first repo had its non-note files hidden, find its `--keep` list in the `honeyspec:record` line of `.obsidian/snippets/honeyspec.css` (without that line, ask the user what to keep shown), run `non-notes.js show --vault . --folder .` and then `non-notes.js hide --vault . --folder <repo folder> [--keep "<the same list>"]` in the parent folder: the old rule and excluded files were written for a single-repo vault.
6. The graph still has the single-repo vault's colours, one per note type, and they win over the new colours by project. To get colours by project, delete the `note-type` groups in Obsidian's graph settings (Groups), close the graph tab, then run `node <skill>/scripts/scaffold.js views --vault .`, which adds the colour of the first repo if it is missing, and the entry note's `## Epics` when it has none.
7. Run `/honeyspec:update-vault` in the parent folder. The first repo's blocks still have the text of a single-repo vault, without the instructions for epics.

Wikilinks use only file names, so no note needs to change.
