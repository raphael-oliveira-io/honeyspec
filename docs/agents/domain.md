# Domain Docs

How the engineering skills should consume this repo's domain documentation when exploring the codebase.

## Before exploring, read these

- **`GLOSSARY.md`** at the repo root, or
- **`GLOSSARY-MAP.md`** at the repo root if it exists: it points at one `GLOSSARY.md` per context. Read each one relevant to the topic.
- **`docs/adr/`**: read ADRs that touch the area you're about to work in. In multi-context repos, also check `src/<context>/docs/adr/` for context-scoped decisions.

If any of these files don't exist, **proceed silently**. Don't flag their absence; don't suggest creating them upfront. The `/domain-modeling` skill (reached via `/grill-with-docs` and `/improve-codebase-architecture`) creates them lazily when terms or decisions actually get resolved.

## File structure

Single-context repo (most repos):

```
/
├── GLOSSARY.md
├── docs/adr/
│   ├── 0001-event-sourced-orders.md
│   └── 0002-postgres-for-write-model.md
└── src/
```

Multi-context repo (presence of `GLOSSARY-MAP.md` at the root):

```
/
├── GLOSSARY-MAP.md
├── docs/adr/                          ← system-wide decisions
└── src/
    ├── ordering/
    │   ├── GLOSSARY.md
    │   └── docs/adr/                  ← context-specific decisions
    └── billing/
        ├── GLOSSARY.md
        └── docs/adr/
```

## Use the glossary's vocabulary

When your output names a domain concept (in an issue title, a refactor proposal, a hypothesis, a test name), use the term as defined in `GLOSSARY.md`. Don't drift to synonyms the glossary explicitly avoids.

If the concept you need isn't in the glossary yet, that's a signal: either you're inventing language the project doesn't use (reconsider) or there's a real gap (note it for `/domain-modeling`).

## Flag ADR conflicts

If your output contradicts an existing ADR, surface it explicitly rather than silently overriding:

> _Contradicts ADR-0007 (event-sourced orders), but worth reopening because…_

<!-- honeyspec:begin -->
## System context (Honeyspec Hub)

This repo is one project of the Honeyspec Hub system. Before exploring, also read:

- `_Hub/System Glossary.md`: terms shared by all projects. Terms in `GLOSSARY.md` must not contradict it.
- The contract notes in `_Hub/` (for example a shared database or API).
- `_Hub/adr/`: decisions that cross projects.

A decision that affects more than one project becomes an ADR in `_Hub/adr/`. A local decision becomes an ADR in this repo's `docs/adr/`.

## Obsidian format (overrides the file names in the glossary and ADR formats)

This repo lives in an Obsidian vault. Follow `_Hub/Note-Conventions.md`. The skills' sections and content stay the same; only the file name and frontmatter change:

- **ADRs:** name them `honeyspec-NNNN-<slug>.md` in `docs/adr/` (`system-NNNN-<slug>.md` in `_Hub/adr/`). To number, add one to the highest NNNN in the folder the ADR goes in, counting every ADR there, with or without the prefix. Frontmatter:
  ```yaml
  ---
  note-type: adr
  project: honeyspec
  status: proposed | accepted | deprecated | superseded
  tags: [adr, honeyspec]
  created: YYYY-MM-DD
  ---
  ```
  Right below the title: `Back to [[honeyspec]]`. Every new ADR goes into the "Decisions" list of `docs/honeyspec.md`.
  When a new ADR replaces an old one, do not delete the old one (the ADR format says to): set its `status: superseded` and add `superseded-by: "[[<new ADR>]]"`, so the links to it keep working.
- **`GLOSSARY.md`:** keeps its name and structure, with frontmatter `note-type: glossary`, `project: honeyspec`, `tags: [glossary, honeyspec]`, `created: YYYY-MM-DD`. Right below the title: `Back to [[honeyspec]] · [[System Glossary]]`.
- **Research notes:** what `/research` writes goes in the vault, with the skill's own content and sources. The agent that does the research needs this rule, so pass it on.
  - Research about this project: `docs/research/honeyspec - research <topic>.md`, with `Back to [[honeyspec]]` right below the title and a line under `## Research` in `docs/honeyspec.md`.
  - Research that serves several projects: `_Hub/research/system - research <topic>.md`, with `project: system`, `Back to [[Honeyspec Hub]]` and a line under `## Research` in `_Hub/Honeyspec Hub.md`.
  - Frontmatter: `note-type: research`, `project: honeyspec`, `tags: [research, honeyspec]`, `created: YYYY-MM-DD`. Add the `## Research` section to the parent note if it is missing.
  - The brief or spec that prompted the research links the note. A spec written later links the research it used.
<!-- honeyspec:end -->
