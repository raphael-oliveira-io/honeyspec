---
status: accepted
note-type: adr
project: honeyspec
tags: [adr, honeyspec]
created: 2026-11-20
---

# Steer and observe modes, and a custom profile (amends 0001)

Back to [[honeyspec]]

ADR 0001 adapts an SDD by appending blocks to its own markdown config, so that its skills write files in the vault format. That works for Matt Pocock's skills because they read their config as prompt. The research on GitHub Spec Kit (other-sdds ticket 01, Spec Kit v1.4.3) showed an SDD this cannot work for:

- Its scripts locate the feature folder and add fixed names to it (`spec.md`, `plan.md`, `tasks.md`, ...). Renaming a file breaks `/speckit-plan`, `/speckit-tasks` and `/speckit-implement`.
- Every feature repeats the same file names, so the core's "unique file names" rule can never hold.
- Its content is tolerant: scripts only locate files, they never parse them. But the places a block could be appended are poor fits: the constitution is overwritten and treated as governance, and command wraps rewrite skills.

ADR 0001 also refused an "other" option in setup, because core rules would flag almost every file an unknown SDD writes. This ADR adds a second way to adapt an SDD and moves the rules that assumed steering out of the core.

## Decisions

### Two modes, chosen by the profile

- **Steer mode** is ADR 0001's way, unchanged: the plugin appends blocks to the SDD's config, and the SDD writes in the vault format. Matt's profile uses it.
- **Observe mode** is new. The plugin never touches the SDD's files. It accepts their names and paths, links them by path (such as `[[specs/001-x/spec]]`), and generates index notes that connect them to the graph.
- **The mode belongs to the profile, not the vault.** For an SDD that reads markdown config, observe would be worse in every way, and a vault has one SDD (ADR 0001).
- **Spec Kit uses observe mode, purely.** A hybrid, which would install a Spec Kit preset that prepends frontmatter to its templates, was rejected. It installs an extension into the SDD, which is what observe mode exists to avoid, and it only covers new specs. Index notes carry the metadata instead.

### Core rules split

- **Unique file names and required frontmatter apply to notes the plugin or the user writes.** In steer mode that includes the SDD's files, because the plugin steers them. In observe mode the SDD's own files are exempt and are linked by path. *Amended by [[honeyspec-0010-observe-mode-details|0010]]: they are exempt from every note rule, and their links are relative to the index.*
- **These still apply to every note:** wikilinks only, `Back to`, and every note linked from its parent. In observe mode, the index notes satisfy "linked from its parent" for the SDD's files.

### Index notes

- **One per feature.** It sits beside the feature's files as `<feature-folder>/<feature-folder>.md`, unique because the folder is. Spec Kit lists only known file names, so it ignores the file (an inference from the scripts). *Amended by [[honeyspec-0010-observe-mode-details|0010]]: the name is `<project> - <feature-folder>.md`, because two repos can have the same feature folder.*
  - **Frontmatter:** `note-type: index`, `project`, `feature`, a derived `status`, and `progress` (such as `7/12`).
  - **Status:** derived by the profile. For Spec Kit, "specifying" with no `tasks.md`, "in-progress" with open tasks, and "done" when every task is `[X]`.
  - **Body:** links to every file of the feature by path, and progress per phase.
- **One per project,** named `<project> - specs`, not `specs.md`, which every repo would repeat. The project note links it.
- **Generated content sits between `<!-- sdd-vault:index-begin -->` and `<!-- sdd-vault:index-end -->`.** Regeneration rewrites only that region, and what the user writes outside it is kept. *Amended by [[honeyspec-0010-observe-mode-details|0010]]: the markers say `honeyspec`.*
- **Who regenerates them.** Hooks stay read-only (ADR 0002).
  - An `index` script is run by the agent after any SDD command, by instruction in the vault block in `CLAUDE.md`/`AGENTS.md` (ADR 0006). That block belongs to the plugin, not the SDD.
  - `vault-status` compares each index with what it would derive and reports a stale or missing index as drift. `update-vault` regenerates.
  - The note hook and the pre-commit hook only warn about a stale index.

### Custom profile

- **For an SDD with no official profile, the setup generates a custom one, in observe mode only.** It inspects the repo, asks where specs and task files live, and writes the globs to the vault's own `profile.json`. It is marked `custom`, and the setup says it is untested.
- **Steer mode needs an official profile**, because only that knows how the SDD reads its config.
- **No progress numbers.** A custom profile cannot read the task format, so its index notes list files by path and give only the status they can derive (task file present or not).
- **Setup's "other" option returns** (amends 0001). Observe mode removes the reason it was refused: no core rule now flags the SDD's own files.

### What observe mode gives back to earlier ADRs

- **The epic view (ADR 0004)** reads index notes, which carry `feature` and `progress`, so an epic shows numbers in observe mode too.
- **Still steer-only:** `status-history` (ADR 0004), and the review notes and PR links (ADR 0005).

## Considered and rejected

- **Steering Spec Kit through its constitution.** It is overwritten by `/speckit-constitution`, and `analyze` ranks its rules as CRITICAL.
- **Steering through command wraps.** They rewrite the SDD's skills, which ADR 0001 forbids.
- **Renaming Spec Kit's files to unique names.** Its scripts would stop finding them.
- **A per-vault choice of mode.**
- **Index notes regenerated by a hook.** Hooks stay read-only.
- **A per-project index named `specs.md`.** It would repeat across repos.

## Consequences

- `vault-status` learns observe mode: there are no blocks to check, only indexes, plus the vault block in `CLAUDE.md`/`AGENTS.md`.
- A `speckit` profile is built. Its "SDD configured" check looks for `.specify/init-options.json`, `.specify/memory/constitution.md`, the spec, plan and tasks templates, `.specify/scripts/` and the `speckit-*` skills. *Amended by [[honeyspec-0010-observe-mode-details|0010]]: it does not look at the skills.*
- The plan-mode research (other-sdds ticket 02) is still open and does not depend on this.
