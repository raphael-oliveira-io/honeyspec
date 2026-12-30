---
status: accepted
note-type: adr
project: honeyspec
tags: [adr, honeyspec]
created: 2026-11-20
---

# Status history on tickets, and epics across projects

Back to [[honeyspec]]

The vault's note model had two gaps. A ticket shows when it was created but not when its status changed. A goal that spans projects already has one spec per repo (ADR 0001), but it has no name and no note, so nothing shows its progress as a whole. A third idea, tickets naming the user stories of the spec they serve, was also weighed.

These had to fit the steer and observe modes proposed in the `other-sdds` spec. That proposal is not decided, so no design targets observe mode. Instead, one rule applies: **prefer what the plugin can derive from what already exists** (git, file names, what the SDD writes). Anything that needs the agent to write something new works only where the plugin can instruct the agent, which is steer mode today, and is marked as such.

## Decisions

### Status history

- **Audit comes from git.** "When did this ticket close?" is answered by `git log` in any mode, with nothing to build.
- **Showing dates in Obsidian is steer-mode only.** Obsidian cannot read git, so the date has to sit in the note.
  - **Format:** tickets gain `status-history`, a frontmatter list of `"<status> <YYYY-MM-DD>"` items, for example `["ready-for-agent 2026-11-10", "done 2026-11-20"]`.
  - **Who writes it:** the agent appends an item whenever it changes `status`, by instruction in the profile's block.
  - **What the hook checks:** that the last item matches `status`, and only when the status differs from the ticket's version at git `HEAD`. This reuses the transition detection built for the done review (ADR 0002).
  - **Why a list:** a ticket changes status only a few times, so the list stays short. One key per status would spread keys and break with another SDD's status values, and Obsidian's property editor handles nested objects poorly.
- **Tickets only, from now on.** Specs rarely change status, and ADRs record supersession in their text. Existing tickets get no backfill: their history starts at their next status change, and old tickets edited without a status change draw no warning.
- **The hooks stay read-only.** ADR 0002 rejected a hook that records the date. The agent recording it is representation, like the progress checklist. This reverses the earlier choice to drop status dates altogether: the new reason is seeing them in Obsidian, which `git log` cannot do.

### Epics

- **An epic exists only when a goal spans two or more projects.** A single-repo vault has none. An epic is not a wayfinder map, which plans decisions inside one repo, and not a spec, which belongs to one repo.
- **The epic note lists its features.**
  - **Location and frontmatter:** it lives in the Hub with `note-type: epic` and `features: [<feature-slug>, …]`.
  - **Links:** its body links each spec, so specs from different repos meet in the graph through it. It has `Back to` its parent, the entry note.
  - **The entry note:** gains an `## Epics` list that the agent keeps, like the Projects table, because an embedded view is not a wikilink for the hook or the graph.
  - **Specs stay unchanged:** membership lives in one place on the Hub's side and works in both modes. In observe mode, the specs are linked by path.
- **Creation follows the cross-repo `blocked-by` rule.** In steer mode, when the agent creates a spec for a goal that spans projects, it creates the epic note from the Hub template if it is missing, and adds the spec's feature to it in the same change: other repos' sessions cannot know it otherwise. In observe mode, the user does this by hand.
- **Progress is a Bases view, not a table.** The epic note embeds a view of the tickets whose `feature` is in `this.features`, grouped by project and status. No agent needs an epic's progress to work, because cross-repo blocking already goes through `blocked-by`. As in ADR 0003, the view is written once and then belongs to the user. In observe mode, tickets have no frontmatter, so the view stays empty and the epic only lists its specs. (Amended by [[honeyspec-0010-observe-mode-details|0010]]: there the view shows the features' index notes.)
- **Core vs profile.**
  - **Core:** the `epic` note type and its template, a Hub concept like `hub` and `project`.
  - **Profile:** the epic's Bases view (it depends on `feature` and `status`), and the `status-history` field with its check, switched on by a profile rule like `done-review`.
  - **Profile's block:** the instructions to keep the history and the epic.

## Considered and rejected

- **A hook that writes the date.** It was already rejected in ADR 0002: the hooks stay read-only.
- **A Hub timeline generated from git.** It works in both modes but is stale between runs, which fails the most common question, about a recent change.
- **Specs pointing at their epic** (`epic:` in each spec). It is steer-only and spreads membership across repos.
- **An agent-kept progress table in the epic.** It means more upkeep for something only people read.
- **Tickets naming the user stories they serve.** Deciding which ticket serves which story is a new judgement in the SDD's cycle, which ADR 0002 keeps out of the plugin. Users who want it can add the instruction to their own `AGENTS.md` or propose it upstream. If a ticket's text already cites a story, a view or the hook may read it, but the plugin never asks for it.

## Consequences

- The Matt profile's `issue-tracker.md` block gains the history and epic instructions. Existing repos then show an outdated block until `update-vault` runs.
- The entry-note template gains `## Epics`, and the Hub gains an epic template.
- When the observe mode is decided, its ADR states which of these work there: git audit, the epic note and its spec links do; `status-history` and the epic view's numbers do not.
