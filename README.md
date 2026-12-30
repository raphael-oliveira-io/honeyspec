<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo/honeyspec-logo-dark.png">
    <img src="assets/logo/honeyspec-logo-light.png" alt="Honeyspec" width="420">
  </picture>
</p>

<p align="center">
  <b>Your specs, tickets and decisions, linked in one Obsidian vault while Claude Code works.</b>
</p>

<p align="center">
  <a href="#install">Install</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#set-up-a-vault">Set up a vault</a> ·
  <a href="#convert-existing-files">Convert existing files</a> ·
  <a href="#the-hooks">The hooks</a>
</p>

![Installing Honeyspec, setting up a vault, grilling an idea and implementing a ticket while the Obsidian graph grows](https://raw.githubusercontent.com/raphael-oliveira-io/honeyspec-example/main/assets/demo.webp)

Honeyspec is a plugin for [Claude Code](https://claude.com/claude-code), and for [Codex, Antigravity CLI and GitHub Copilot](#other-agents), that turns a system of one or more repos into one **[Obsidian](https://obsidian.md) vault**, on top of the spec-driven development (SDD) skills you already use. Every brief, spec, ticket, glossary and decision from every repo becomes a linked note in a single graph, and a hook checks the notes as the agent writes them.

It supports [Matt Pocock's skills](https://github.com/mattpocock/skills), used in the examples below, and [GitHub Spec Kit](#github-spec-kit). For [another SDD](#another-sdd) it can link the files, untested.

> [!NOTE]
> Independent project, not affiliated with or endorsed by Obsidian. It only writes plain Markdown.

## Install

In your terminal, install Matt Pocock's skills (skip the first line if you already have them) and then this plugin:

```
claude plugin install mattpocock-skills@claude-plugins-official
claude plugin install honeyspec --marketplace raphael-oliveira-io/honeyspec
```

Already inside Claude Code? You can type `/plugin install raphael-oliveira-io/honeyspec` by hand instead. Do not paste that one: pasted, it fails with "Marketplace not found".

<details>
<summary>On an older Claude Code</summary>

The terminal command needs Claude Code 2.1.292 or later, and the one inside Claude Code needs 2.1.337. On an older version, run these inside Claude Code, one at a time:

```
/plugin marketplace add raphael-oliveira-io/honeyspec
/plugin install honeyspec@honeyspec
```

</details>

Then [set up a vault](#set-up-a-vault). You also need Node.js: see [Requirements](#requirements).

Install it for your user (the default), not only for the vault folder's project settings. Sessions usually run inside each repo, and Claude Code does not read a parent folder's `.claude/settings.json`, so a plugin enabled only there is off in those sessions: notes still follow the format (the repo's `docs/agents/` blocks and the vault's `CLAUDE.md` still load), but the hook does not check them and `/setup-honeyspec` is not available. Outside a vault the plugin does nothing.

### Other agents

Honeyspec is tested in Claude Code, Codex CLI and Antigravity CLI. The Codex desktop app has not been tested yet, and GitHub Copilot has its own package but has not been tested with a real account. The remaining agents that run `SKILL.md` skills, Gemini CLI included, are expected to work but are not tested, and in them notes are not checked automatically.

First install Matt Pocock's skills, from your terminal:

- **Codex:** as a plugin, once for all your repos:

  ```
  codex plugin marketplace add mattpocock/skills
  codex plugin add mattpocock-skills@mattpocock
  ```

- **Antigravity CLI:** `npx skills add mattpocock/skills -a antigravity-cli` in each repo.
- **GitHub Copilot:** as a plugin, once for all your repos:

  ```
  copilot plugin marketplace add mattpocock/skills
  copilot plugin install mattpocock-skills@mattpocock
  ```

- **Any other agent:** `npx skills add mattpocock/skills` in each repo, and choose your agent. If it is not in the list, it may be one of those that read `.agents/skills/`, which is always included.

With `npx skills`, take all the skills when it asks which ones. Then install Honeyspec:

| Agent | Status | Install | Automatic note check |
| --- | --- | --- | --- |
| [Codex](https://developers.openai.com/codex) | Tested in the CLI, not yet in the desktop app | `codex plugin marketplace add raphael-oliveira-io/honeyspec`<br>`codex plugin add honeyspec@honeyspec` | Yes, after you trust the plugin's hooks (see below) |
| [Antigravity CLI](https://antigravity.google) 1.5.22 or later | Tested | `agy plugin install https://github.com/raphael-oliveira-io/honeyspec` | Yes. It only warns, also with `hook-mode: block` |
| [GitHub Copilot](https://docs.github.com/copilot/concepts/agents/copilot-cli/about-cli-plugins) (CLI, and VS Code through the CLI's plugins) | Not tested with a real account yet | `copilot plugin marketplace add raphael-oliveira-io/honeyspec`<br>`copilot plugin install honeyspec@honeyspec` | Yes, in the CLI and in VS Code's Copilot harness, not in its deprecated Local one. It only warns, also with `hook-mode: block` |
| Any agent that reads `SKILL.md` (Gemini CLI, OpenCode, Cursor and others) | Expected to work | `npx skills add raphael-oliveira-io/honeyspec` | No: check a note by hand with `node <skills folder>/setup-honeyspec/scripts/check-obsidian-note.js <note.md>` |

Then run the `setup-honeyspec` skill as in [Set up a vault](#set-up-a-vault).

Outside Claude Code, the skills may ask their questions as plain text, with no buttons to pick from. The skill has not finished: it is waiting for you. Type your answer in the chat, and keep going until it says it is done. This applies to `setup-matt-pocock-skills` and to `setup-honeyspec`.

The check runs when the agent writes a note with its editing tool. A note written by a shell command is not checked.

- **Codex** skips a plugin's hooks until you trust them, and asks again when they change. In the desktop app, choose "Review hooks" in the composer or open Settings > Hooks. In the CLI, run `/hooks`.
- **Gemini CLI** reads `GEMINI.md` by default: point it at the files the skills use by setting `"context": { "fileName": ["AGENTS.md", "GEMINI.md"] }` in `.gemini/settings.json`.

### Coming from sdd-vault

This plugin was called sdd-vault up to version 0.1.2. Remove the old one, then install Honeyspec with the commands above:

```
/plugin uninstall sdd-vault@sdd-vault
/plugin marketplace remove sdd-vault
```

Then open Claude Code in each vault folder and run `/honeyspec:update-vault`. It renames the old markers and the CSS snippet; your notes stay as they are.

## How it works

You keep using the same skills, from inside each repo. What changes is where their notes go and how they connect. The example below is a small system with two repos: `prices` publishes supermarket prices and `shopping` compares them. The finished vault is in [honeyspec-example](https://github.com/raphael-oliveira-io/honeyspec-example), ready to open in Obsidian. Click an image to see it full size.

### 1. Set up the vault

`/setup-honeyspec` creates the Hub, the project note and a first brief, and tells the skills to write in the vault format. Open the folder in Obsidian and every repo is there, starting from one entry note.

![Terminal: setup-honeyspec lists the notes it created. Obsidian: the Market hub note, with both repos in the file explorer](assets/screenshots/setup.webp)

### 2. Turn an idea into a brief

`/grill-with-docs` asks about your idea until it is clear. Your answers are written into the brief, and new terms and decisions go to the glossary and the ADRs, which are linked notes too.

![Terminal: Claude asks numbered questions about the idea. Obsidian: the brief with the answers from the grilling](assets/screenshots/brief.webp)

### 3. Write the spec

`/to-spec` turns the brief into a spec. It lands in `docs/specs/<feature>/`, with properties Obsidian can read and links back to the project and the brief.

![Terminal: Claude writes price-list - spec.md. Obsidian: the same spec with its properties and links](assets/screenshots/spec.webp)

### 4. Split it into tickets

`/to-tickets` creates one note per ticket. `blocked-by` links each ticket to the ones it waits for, including tickets in another repo.

![Terminal: a table with three tickets and what blocks each one. Obsidian: the third ticket, linked to the ticket that blocks it](assets/screenshots/tickets.webp)

### 5. Implement, and watch the notes keep up

`/implement` builds one ticket. When it is done, its requirements are ticked, its status changes to `done` and the spec's checklist is updated to match. The hook tells the agent if the ticket and the spec disagree.

![Terminal: Claude reports that the ticket is done. Obsidian: the same ticket with every requirement ticked](assets/screenshots/implement.webp)

### 6. See the whole system in one graph

Both repos, their specs, their tickets and the decision they share, in Obsidian's own graph view.

![Obsidian graph with the notes of both repos linked to each other](assets/screenshots/graph.webp)

<sub>The plugin sets this look and these colors in a new vault: one color for the Hub and one per repo. You can change them in Obsidian's graph settings.</sub>

## What you get

```
<vault>/                       ← open this folder in Obsidian
├── CLAUDE.md, AGENTS.md       ← point the agent at the conventions
├── _Hub/                      ← entry note, architecture, system glossary, cross-project ADRs, epics, Note-Conventions
├── collector/                 ← one git repo per project, already set up with the SDD
│   ├── GLOSSARY.md, docs/adr/
│   └── docs/
│       ├── collector.md       ← project note
│       └── specs/<feature>/   ← brief, spec, issues/
└── app/
```

- **Specs and tickets are visible in Obsidian.** They move from the hidden `.scratch/` folder to `docs/specs/`, with names that are unique across the vault so wikilinks always resolve.
- **Notes link to each other.** Frontmatter, a `Back to [[parent]]` line and wikilinks connect each note to the rest of the system, including tickets that wait on tickets in another repo.
- **Progress shows in one place.** Each spec keeps a checklist of its tickets and their status, and each ticket keeps the date of its status changes in `status-history`.
- **Goals across repos have a note.** With several repos, a goal that spans two or more of them gets an epic in `_Hub/epics/`: it links the spec each repo has for it and shows their tickets by project and status. The agent writes it with the first spec.
- **Views of the work.** The Hub has [Bases](https://obsidian.md/help/bases) views for tickets, specs and ADRs, and one for epics with several repos. The entry note shows the open tickets and every spec and decision; each project note shows its own. They update as notes change, and once written they are yours to edit.
- **Knowledge about the code stays with the work.** `/code-review` reports are saved beside the spec they reviewed, research goes to a known place, and a spec or ticket links the pull request that closes it. Notes that explain a part of the code are only written when you agree: see [Module notes](#module-notes).
- **A readable graph.** A new vault's graph opens with arrows, larger nodes and no lone notes. With several repos, the Hub and each repo have their own color; with a single repo, each type of note has one. If the vault already has graph settings, the setup keeps them and only adds the missing colors after yours.
- **The skills are left alone.** The plugin never edits, copies or wraps them. It only adds marked blocks to the configuration files the skills already read (`docs/agents/`, and whichever of `CLAUDE.md` or `AGENTS.md` holds the SDD's block), so they write in the vault format by themselves. A repo that has only an `AGENTS.md` also gets a short `CLAUDE.md` that imports it, because Claude Code skips `AGENTS.md` when there is a `CLAUDE.md` in that folder or above it.

## Requirements

- Claude Code (or one of the [other agents](#other-agents)) and [Node.js](https://nodejs.org) 22 or later, on the PATH (`node --version` prints it). The plugin's scripts and its note-checking hook run on Node and need no `npm install`. Without Node the hook does nothing, and `/setup-honeyspec` and `/update-vault` check for it first and stop with instructions.
- [GitHub Spec Kit](#github-spec-kit), or [Matt Pocock's skills](https://github.com/mattpocock/skills), installed as the `mattpocock-skills` plugin (or as files in each repo's `.claude/skills/`) and set up in each repo with `/setup-matt-pocock-skills`.
- [Obsidian](https://obsidian.md) 1.9 or later, to look at the result. The views need Bases, which arrived in 1.9, and their grouping needs 1.10. Before 1.9 the views do not show and the rest works as usual.

## Set up a vault

Set up each repo with the SDD first, then run the vault setup from the vault folder:

**One repo** (the repo itself is the vault):

1. In the repo, run `/setup-matt-pocock-skills` and answer its questions to the end. If the folder is not a git repo yet, run `git init -b main` in it first.
2. In the same folder, run `/setup-honeyspec`.

**Several repos** (a parent folder holds them and is the vault):

1. Inside the parent folder, create the repo folder and run `git init -b main` in it.
2. Open Claude Code **inside the repo** and run `/setup-matt-pocock-skills`.
3. Open Claude Code **in the parent folder** and run `/setup-honeyspec`.

Repeat steps 1–3 for each new repo, in that order. The SDD's config always lives in the repo, never in the parent folder. A repo added later is not set up by itself: until `/setup-honeyspec` runs for it, the SDD's skills write their specs to the hidden `.scratch/` folder and the repo is missing from the Hub. Running the SDD's own setup again in a repo can rewrite its `docs/agents/` files; run `/setup-honeyspec` again afterwards to put the blocks back.

You do not have to remember any of this: when a session opens in a repo that is out of the vault format (or the agent writes there), the plugin says so. To fix every repo at once, after adding repos or updating the plugin, open Claude Code in the vault folder and run `/honeyspec:update-vault`. It shows a plan per repo, asks once, puts back or updates the blocks, refreshes Note-Conventions and registers new repos. If the vault was set up before the views, the graph colors, the epics or the project note's `Modules` and `Research` sections existed, it lists the missing ones and asks about them apart, so you can refuse them and still get the repairs. It never runs the SDD's own setup.

`/setup-honeyspec` works in three steps and stops when one does not pass:

1. **Select the SDD.** On the first run you pick a profile; later runs read it from the vault.
2. **Check the SDD is configured in this repo.** If something is missing, it prints the exact steps and stops. It never runs the SDD's skills for you.
3. **Apply the Obsidian adaptation.** The first run creates the Hub. Every run adds the project note and a first brief, registers the repo in the Hub, and appends the marked blocks.

With a single repo, the repo itself becomes the vault: `_Hub/` is a folder inside it and nothing moves. When a second repo comes along, the skill walks you through moving both under a parent folder.

The setup asks whether Obsidian should hide each repo's non-note files: everything that is not a note, such as code folders (`src/`, `tests/`…), root files (`README.md`, `package.json`…) and the SDD's config in `docs/agents/`. It shows you exactly what would be hidden and lets you keep some of it shown. Notes always stay shown, including a `GLOSSARY.md` in the repo's root. Hidden files leave Obsidian's file explorer, search and graph, through a CSS snippet and Obsidian's excluded files. The files themselves are not touched. Ask Claude to show or hide them again any time. A code folder you add later leaves the explorer by itself, but still shows in search and the graph. A root file you add later shows in all three. `/honeyspec:update-vault` finds both and hides them.

When it finishes, the setup says how many specs, tickets and other files the repo already had outside the vault format. It leaves them as they are: see [Convert existing files](#convert-existing-files).

Run it once per repo. Running it again gives the same result, and it never overwrites a note that already exists.

Then follow your usual cycle from inside the repo: `/grill-with-docs` on the brief, `/to-spec`, `/to-tickets`, `/implement`.

## GitHub Spec Kit

Spec Kit finds its files by name, so Honeyspec never renames, moves or edits them. It writes **index notes** beside them instead:

```
specs/
├── api - specs.md                 ← every feature of the project, with its status and progress
└── 001-add-item/
    ├── api - 001-add-item.md      ← links to the files below, and progress per phase
    ├── spec.md, plan.md, tasks.md ← Spec Kit's own, untouched
    └── checklists/, contracts/…
```

1. In each repo, run `specify init --here --integration <your agent>`, for example `--integration claude`.
2. Run `/setup-honeyspec` in the vault folder, as in [Set up a vault](#set-up-a-vault), and choose GitHub Spec Kit.
3. Work with `/speckit-specify`, `/speckit-plan`, `/speckit-tasks` and `/speckit-implement` inside the repo, as always. After each one the agent runs `/honeyspec:update-index`, because a block in the repo's `AGENTS.md` tells it to. You can also run it yourself. If an index falls behind, the hooks say so and `/honeyspec:update-vault` fixes it.

A feature is `specifying` until `tasks.md` has tasks, then `in-progress`, and `done` when all of them are ticked. You can write your own notes in an index, outside its two markers: they are kept.

- With several repos, ask the agent for an epic when a goal spans two or more of them. It is a note in `_Hub/epics/` that lists the features by the name of their index, and shows the status and progress of each.
- One vault has one SDD: a vault uses Matt Pocock's skills or Spec Kit, not both.
- Only folders directly inside `specs/` get an index.
- When two branches each add a feature, the project's index can conflict. Run `/honeyspec:update-index` to solve it.
- Tested with Spec Kit 1.5.1. Spec Kit set up for any agent counts, but the full cycle has not been run by hand in each one.

## Another SDD

In the setup, choose "Another SDD" and say which folder holds one folder per feature, which files are the specs and which one has the tasks. Honeyspec links that SDD's files with index notes, as it does for Spec Kit, and never changes them.

- It is untested with your SDD, and shows only whether a feature has a task file, with no progress numbers.
- The SDD needs one folder per feature, in a folder Obsidian can show. One that keeps its files in a folder starting with a dot, such as `.kiro/`, cannot be used.
- A feature that the SDD archives in a deeper folder leaves the index, and its index note is deleted unless you changed it.
- Your answers are saved in `_Hub/profile.json`. Edit them there and run `/honeyspec:update-vault`. If you change the folder, it also deletes the index notes left in the old one, except those you changed, which it lists.

## Convert existing files

Specs, tickets, maps, ADRs and a glossary written before the setup are not in the vault format, so Obsidian does not show or link them well. To bring in one project's, open Claude Code in the vault folder and run:

```
/honeyspec:convert-existing
```

It shows a plan with every file, its new name, date and status, asks once, and then converts them. Nothing converts by itself: the setup and `/honeyspec:update-vault` only tell you when they find such files.

- **What changes:** each file moves to its place in the vault with its new name, frontmatter, `Back to` line and wikilinks. A spec's ticket checklist is created or corrected, the project note lists what was converted, and links to an old name in the project's notes and the Hub are updated. A script does the rewriting, so the rest of your text stays as it is.
- **What stays:** files in the old folders that it does not recognize, and any it could not convert without changing your text, stay where they are, and the plan lists them. Other projects, your README and your code are never changed: the plan lists the old paths they mention, with the new ones.
- **Git is the backup.** No copy of the originals is kept, so it refuses to start while a file it would change is not in git or has uncommitted changes. If `.scratch/` is in your `.gitignore`, commit those files first.
- **You commit.** The result is left uncommitted for you to review.

Running it again is safe: it skips what is done and picks up only what is new or incomplete.

## The hooks

When Claude writes or edits a note in the vault with its Write or Edit tool, the hook checks it: frontmatter, the `Back to` line, wikilinks instead of relative links, unique file names, that some note links to it, that a ticket's status matches the spec's checklist, that a changed status was added to the ticket's history, and that no `Status:` or `Blocked by:` line in the text repeats the frontmatter. It tells the agent what to fix and does not block. Add `hook-mode: block` to the frontmatter of `_Hub/Note-Conventions.md` to make problems blocking.

When a ticket's status changes to `done`, the same hook also asks the agent, once per session, to check whether the project note, the Hub notes it links to and the spec still describe the system. It also lists problems across the repo's notes: links that point nowhere, missing blockers and checklists that disagree with their tickets. This review never blocks, also with `hook-mode: block`.

A second hook runs when a session starts and tells the agent which repos are out of the vault format. Both hooks are Node scripts that run on your machine, read the vault's files and send nothing over the network.

### Check notes at commit

The hooks above run inside the agent. For notes you edit by hand, or write with an agent that has no hook, the setup offers a git **pre-commit hook** that runs the same check on the notes of each commit. It asks once per vault and installs nothing without your yes. In a vault set up before this option, `/honeyspec:update-vault` asks.

- **It only warns.** The commit goes on, unless Note-Conventions has `hook-mode: block`: then a note with an error stops it. `git commit --no-verify` skips the check once. If Node is missing or the check itself fails, the commit goes on.
- **It checks what you staged,** not what is on disk, and says nothing when the notes pass.
- **Your own hook stays.** In an existing `pre-commit`, it only adds a marked block. With husky, `core.hooksPath` or a hook that is not a shell script, it changes nothing and shows you what to add.
- **The choice belongs to the vault.** It is `validation: [pre-commit]` in `_Hub/Note-Conventions.md`, for everyone who uses the vault. Git does not copy hooks to a new clone, so the plugin tells you when a repo is missing it, and `/honeyspec:update-vault` installs it there and renews it after a plugin update.
- **To turn it off,** set `validation: []`: the installed hooks then do nothing, and the agent's own hooks keep working. To remove one, delete the block between `# honeyspec:begin` and `# honeyspec:end` in `.git/hooks/pre-commit`, and the `.git/honeyspec/` folder.

### Where they act

They only act in folders that have both `.obsidian/` and `_Hub/Note-Conventions.md`. Everywhere else they do nothing.

Notes that were in the vault before the setup stay as they are until you [convert them](#convert-existing-files). The hook checks them only when they are next written; folders you want left out can go in Obsidian's excluded files (`.obsidian/app.json`).

### Module notes

A module note explains one part of the code: what it does, its main pieces and how it connects to the rest. It lives in the repo's `docs/modules/` and names the folders it covers in `code`.

When a ticket is done, the hook tells the agent which of the folders it touched have no module note, and the agent asks you which ones deserve one. Nothing is written without a yes. A folder you decline goes in `no-module-note` in the project note and is not proposed again, until you take it off that list. `tests/**` declines everything under `tests`. Once a module note exists, the agent is asked to check it whenever a ticket touches its folders.

When a whole feature is committed before its tickets are closed, the hook sees only the last commit and proposes only its folders.

## Profiles

Everything specific to one SDD lives in `skills/setup-honeyspec/profiles/<id>/`: what "configured" means, the extra frontmatter fields, the hook rules, the blocks to append and the project templates. The plugin ships two: `mattpocock`, tested with `mattpocock-skills` 1.3.1 and 1.3.2, and `speckit`, tested with Spec Kit 1.5.1. `custom` has the texts for [another SDD](#another-sdd), whose profile is in the vault. The plugin does not follow later changes to the skills automatically.

## Development

```
npm test                          # hook and script tests
claude plugin validate .
claude --plugin-dir .             # try the plugin without installing it
```

The terms used in this repo are in [GLOSSARY.md](GLOSSARY.md).

## License

MIT. See [LICENSE](LICENSE) and [CREDITS.md](CREDITS.md).
