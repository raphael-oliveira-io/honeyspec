# Matt Pocock profile: adaptation (step 3)

What `/setup-honeyspec` does to a repo that already runs Matt Pocock's skills. Read this before step 3. The scaffold does the file work; this note says what it writes and what is left to the agent.

## What the scaffold writes

- **Bases views** in `_Hub/`, `Tickets.base`, `Specs.base` and `ADRs.base`, from `views/`. A vault of several repos also gets `Epic.base`, which the epic template embeds to show an epic's tickets by project. The entry note embeds the vault-wide views (from `views.md`) and the project note embeds "This project". A `.base` file that exists is never changed: once written, it is the user's.
- **Graph colours** in `.obsidian/graph.json`. With several repos, `_Hub` and each project have a group. In a single-repo vault there is one group per note type, and `graph-colors` in `profile.json` has the colours of `spec`, `ticket`, `brief` and `map`. A vault with no `graph.json` also gets the graph's look. Groups and settings that exist are never changed.
- **Project note** `docs/<Repo>.md` and the first brief `docs/specs/<feature>/<feature> - brief.md`, from `templates/project/`.
- **An "Obsidian format" block** at the end of `docs/agents/issue-tracker.md` and `docs/agents/domain.md` (from `append/docs/agents/`), and a short "Obsidian vault" block at the end of the `CLAUDE.md` or `AGENTS.md` that holds `## Agent skills` (from `config-block.md`). The blocks sit between `<!-- honeyspec:begin -->` and `<!-- honeyspec:end -->` and are replaced in place on later runs. `triage-labels.md` gets no block: the label strings need no change.
- **The vault rules** at the vault's root, between `<!-- honeyspec:vault-begin -->` and `<!-- honeyspec:vault-end -->`: in `CLAUDE.md` and `AGENTS.md` with several repos, and in the file that holds `## Agent skills` in a single-repo vault. When that file is `AGENTS.md`, `CLAUDE.md` gets the imports it lacks of `AGENTS.md` and Note-Conventions.
- **A `CLAUDE.md` that imports `AGENTS.md`** (`@AGENTS.md`), in each repo of a vault of several repos that has an `AGENTS.md` and no `CLAUDE.md`. Claude Code skips `AGENTS.md` when a `CLAUDE.md` sits in that folder or above it, and the vault adds one.
- **Section 6 of `_Hub/Note-Conventions.md`** from `conventions.md`, and the workflow of the entry note from `workflow.md` (first run in a vault only).

The blocks move specs and issues from `.scratch/` to `docs/specs/`, give the spec, map, brief and issue files names that are unique in the vault, move the `Status:` and `Blocked by:` lines into frontmatter, add a `status-history` to tickets with the date of each status change, and rename ADRs to `<project>-NNNN-<slug>.md`. They also give what the skills already produce a place in the vault: research notes, `/code-review` reports and the link of a pull request. They change how the work is written and kept true in the vault: where files go, their names, frontmatter, links, progress lists and the existing notes that describe what was built. They never add work to a skill's cycle (code, tests, new documentation) and never change what a skill decides. The one deliberate difference: since `mattpocock-skills` 1.3.2 the ADR format deletes a replaced ADR, while the vault keeps it as `status: superseded` so wikilinks to it do not break. Lines the skills write that Obsidian does not need, such as wayfinder's `Type:`, stay where the skill puts them.

## Glossary file name

The skills name the project glossary `GLOSSARY.md` (current versions) or `CONTEXT.md` (older versions). Step 2 reads which one from the repo's `docs/agents/domain.md` and prints it; pass it to the hub scaffold as `--glossary`.

## Next step to give the user

Fill in the brief, then run, **from inside the repo**:

`/grill-with-docs read docs/specs/<feature>/<feature> - brief.md and grill me on it`

Matt's skills only show up as commands in a session opened inside the repo, and only run when the user calls them.

## Features that cross projects

Each repo gets its own spec and issues under its own feature slug. An issue that waits on another repo's issue lists it by wikilink in `blocked-by`. The goal gets an epic note in `_Hub/epics/`, which the agent writes with the first spec that serves it.
