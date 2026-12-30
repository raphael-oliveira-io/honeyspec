## 6. SDD rules (Matt Pocock)
Files written by Matt Pocock's skills (`mattpocock/skills`). The skills' configuration in each repo's `docs/agents/` says where each file goes.

Extra frontmatter fields:
- spec, brief, map, ticket: `feature: <slug>` and `status:` (the triage strings in the repo's `docs/agents/triage-labels.md`, or the state the skill writes)
- ticket: `blocked-by: ["[[<ticket name>]]"]`, or `[]` when nothing blocks it, and `status-history: ["<status> <YYYY-MM-DD>"]`, with one item added at the end whenever `status:` changes
- adr: `status: proposed | accepted | deprecated | superseded`, and `superseded-by: "[[...]]"` when it applies

File names:
- **Spec, brief, map**: `docs/specs/<feature>/<feature> - spec.md`, `<feature> - brief.md`, `<feature> - map.md`
- **Ticket**: `docs/specs/<feature>/issues/<feature>-NN-<slug>.md`
- **ADR**: `<project>-NNNN-<slug>.md` in the repo's `docs/adr/`. System ADRs are `system-NNNN-<slug>.md` in `_Hub/adr/`. Each folder has its own numbering: a new ADR takes the number after the highest one there, counting ADRs with or without the prefix.
- **Exception:** the project glossary keeps the name the skills require, `{{GLOSSARY}}.md` (and `{{GLOSSARY}}-MAP.md` in multi-context repos). In a vault of several repos, link it by path: `[[<Repo>/{{GLOSSARY}}|<Repo> glossary]]`. When the repo itself is the vault, link it by name: `[[{{GLOSSARY}}|<Repo> glossary]]`.

Features that cross projects: each repo has its own spec and issues, with its own feature slug (for example `store-currency-pair` in one repo and `show-currency-pair` in the other), because spec names must be unique in the vault. An issue that waits on another repo's issue lists it by wikilink in `blocked-by`.

{{#SEVERAL_REPOS}}
Epics: a goal that spans two or more projects has a note in the Hub, `_Hub/epics/<epic-slug> - epic.md`, listed under `## Epics` in [[{{SYSTEM}}]]. Its frontmatter is `note-type: epic`, `project: system` and `features: [<feature-slug>, ...]`, with the feature of each spec that serves the goal. It goes back to [[{{SYSTEM}}]], links each spec under `## Specs`, and embeds `![[Epic.base#Progress]]` when the vault has that view. An epic has no status.

{{/SEVERAL_REPOS}}
Parents for the `Back to` line: specs and briefs go back to the project note, tickets to the spec, ADRs to the project note (system ADRs to [[{{SYSTEM}}]]).

Ticket progress: every spec has a `## Tickets` section with a status line and one checklist item per ticket, in order:

```markdown
## Tickets

**Status:** 01–02 done → **next: 03**

- [x] [[<feature>-01-<slug>]] · `done`
- [ ] [[<feature>-02-<slug>]] · `ready-for-agent` · blocked by 01
```

Whenever a ticket's `status:` changes, update this checklist and the status line in the same change.
