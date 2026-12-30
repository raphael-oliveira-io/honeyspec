# Spec Kit profile: adaptation (step 3)

What `/setup-honeyspec` does to a repo that already runs GitHub Spec Kit. Read this before step 3. The scaffold does the file work; this note says what it writes and what is left to the agent.

Spec Kit's scripts find its files by name, so this profile is in **observe mode**: the setup never renames, moves or edits a file of Spec Kit's. It writes notes beside them.

## What the scaffold writes

- **Index notes** in `specs/`: one per feature, `<project> - <feature>.md`, and one per project, `<project> - specs.md`. They link Spec Kit's files and show each feature's status and progress. They are written at once for the features that exist.
- **A block in `AGENTS.md`**, between `<!-- honeyspec:begin -->` and `<!-- honeyspec:end -->`, that tells the agent to run the `update-index` skill after each Spec Kit command. `AGENTS.md` is created when the repo has none, and so is a `CLAUDE.md` that imports it. A `CLAUDE.md` that exists and does not import `AGENTS.md` gets the same block.
- **The vault rules** at the vault's root, between `<!-- honeyspec:vault-begin -->` and `<!-- honeyspec:vault-end -->`, in `AGENTS.md` and `CLAUDE.md`. They say that Spec Kit's files stay as Spec Kit writes them.
- **Project note** `docs/<Repo>.md`, which links the project's index.
- **One Bases view** in `_Hub/`, `Specs.base`, over the index notes. A vault of several repos also gets `Epic.base`, which the epic template embeds to show the features of a goal that spans projects. A `.base` file that exists is never changed.
- **Graph colours** in `.obsidian/graph.json`, as in every vault. In a single-repo vault the index notes have their own colour.
- **Section 6 of `_Hub/Note-Conventions.md`** from `conventions.md`, and the workflow of the entry note from `workflow.md` (first run in a vault only).

There is no first feature to ask about and no brief: Spec Kit creates and numbers its own features. Do not pass `--feature`.

## Glossary

Spec Kit keeps no glossary, so step 2 prints none. Leave `--glossary` out.

## Next step to give the user

In a session opened **inside the repo**, start the first feature: `/speckit-specify <what you want to build>`. If the repo has features already, open `<project> - specs` in Obsidian to see them.

## What is not covered

- Only folders directly inside `specs/` get an index. A feature put elsewhere with `SPECIFY_FEATURE_DIRECTORY` does not.
- In a session opened inside a repo, the plugin must be installed for the user, as for any vault of several repos.
