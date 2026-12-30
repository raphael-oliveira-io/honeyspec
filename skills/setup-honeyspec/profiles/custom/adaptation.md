# Custom profile: adaptation (step 3)

What `/setup-honeyspec` does to a repo whose SDD has no profile of its own. Read this before step 3. The profile is in **observe mode**: the setup never renames, moves or edits a file of the SDD's.

The vault's own profile is `_Hub/profile.json`. The hub scaffold writes it once, from the user's answers, and nothing in Honeyspec changes it afterwards. The user can edit it: `features.folder` is the folder with one folder per feature, `features.files` the names that make a folder a feature, and `features.tasks` the task file. After an edit, run the `update-index` skill.

## What the scaffold writes

- **Index notes** in the features folder: one per feature, `<project> - <feature>.md`, and one per project, `<project> - specs.md`. They link the SDD's files. The status is only `has tasks` or `no tasks`: Honeyspec does not know how this SDD writes its tasks, so there are no progress numbers.
- **A block in `AGENTS.md`** that tells the agent to run the `update-index` skill after each command of the SDD. `AGENTS.md` is created when the repo has none, and so is a `CLAUDE.md` that imports it. A `CLAUDE.md` that exists and does not import `AGENTS.md` gets the same block.
- **The vault rules** at the vault's root, in `AGENTS.md` and `CLAUDE.md`. They say that the SDD's files stay as it writes them.
- **Project note** `docs/<Repo>.md`, **one Bases view** `_Hub/Specs.base` (and `_Hub/Epic.base` with several repos, for goals that span them), the graph colours, and section 6 of `_Hub/Note-Conventions.md`.

Do not pass `--feature` or `--glossary`.

## Next step to give the user

Go on with the SDD as always, in a session opened **inside the repo**. `<project> - specs` in Obsidian lists the features there are. Remind the user that Honeyspec was not tested with this SDD, and that a problem with it can be reported at https://github.com/raphael-oliveira-io/honeyspec/issues.
