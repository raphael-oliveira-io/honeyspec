---
note-type: adr
project: honeyspec
status: accepted
tags: [adr, honeyspec]
created: 2026-12-30
---
# Observe mode: index names, exemptions and where the block goes (amends 0004, 0006 and 0007)

Back to [[honeyspec]]

[[honeyspec-0007-steer-and-observe-modes|0007]] was written before anything ran on a real Spec Kit project. A test with Spec Kit 1.5.1 on 2026-12-29 showed that its plan works and that some details do not. Raphael delegated these decisions, and a subagent answered the grill in his place. All the questions and answers are in [[observe-mode - spec#Grill decisions]].

## Decisions

- **A feature's index is named `<project> - <feature-folder>.md`,** always, with the project's slug. 0007 used `<feature-folder>.md`, "unique because the folder is". That is false across repos: Spec Kit numbers features per repo, so two repos can both have `001-add-item`.
- **The markers are `<!-- honeyspec:index-begin -->` and `<!-- honeyspec:index-end -->`.** The plugin was renamed after 0007, and no release wrote the old ones.
- **The SDD's own files are exempt from every note rule,** not only from unique names and frontmatter. Spec Kit's plan template has a relative markdown link and no `Back to` line, so the other rules would ask the agent to edit files the plugin promised not to touch.
  - Any markdown in the SDD's folder that has no `note-type` is the SDD's. That is the top folder of the features folder (`openspec/` for `openspec/changes`), because an SDD can keep other files beside its features. Under `docs/`, which has the project's notes too, it is the features folder itself. One that has it is a note, and is checked in full.
  - A user's note elsewhere that shares a name with one of them is still flagged, and the note is the one to rename.
- **An index links the feature's files relative to itself,** as `[[./spec|spec.md]]`. A path from the vault's root holds the repo's folder name, which is not the same for everyone who clones the repo, and changes when a vault is split. Obsidian resolves `./` from the note that holds the link. Files that are not markdown are named in `code`, without a link.
- **The vault block goes in `AGENTS.md`,** which is created when missing. An SDD in observe mode has no config file that says which one its user's agent reads (0006). `CLAUDE.md` imports `AGENTS.md` when there is no `CLAUDE.md` yet, and holds the block itself when it exists and does not import it. In a single-repo vault the vault rules follow the same placement.
- **"SDD configured" does not look at skills in observe mode.** Only the SDD's own files count. Observe mode never relies on the skills, and Spec Kit installs them in a different place, or as commands, for each of its agents. `.specify/init-options.json` already proves that `specify init` ran.
- **A small skill, `update-index`, runs the index script.** The block is committed and shared, so it cannot name a path on one machine. It names the skill, and the hook's warning prints the full command.
- **An epic lists a feature by its index's name,** `features: [<project> - <feature>, …]`, and links the index. 0004 lists feature slugs, which two Spec Kit repos can share, and expected the epic view to stay empty in observe mode. The indexes have what it needs, so each observe-mode profile has its own `Epic.base` over them, with status and, for Spec Kit, progress. The epic is still written when the user asks for it.

## Considered and rejected

- **Adding the project to the index's name only in a vault of several repos.** Every index would be renamed when a vault grows.
- **Keeping the short name and exempting indexes from unique names.** Plain wikilinks to them would be ambiguous.
- **Checking the skills in every folder an agent may use.** It is a list to maintain for a check that proves nothing here.

## Consequences

- Rewriting an index never depends on where the vault is or what the repo's folder is called.
- Spec Kit repos set up for agents that use commands, such as Gemini CLI, count as configured too.
- Two branches that each add a feature conflict in the project index. The way out is to run `update-index`.
