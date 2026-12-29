---
note-type: hub
project: system
created: 2026-12-28
tags: [hub, moc]
---
# Honeyspec Hub

<Describe the system in 1–2 sentences.>

> [!note] Entry point
> This is the vault's entry note. Each project keeps its notes inside its own repo and links back here.

## Projects

| Project | Role | State | Note |
|---|---|---|---|
| [[honeyspec]] | Plugin for coding agents (Claude Code first) that lays an Obsidian vault over a system of one or more repos developed with an SDD, with notes validated by a hook. | set up | `./` |

## System notes

- [[Architecture]]: how the projects connect and how data flows
- [[System Glossary]]: shared terms and where each project's glossary lives
- [[Local Setup]]: how to run everything locally
- [[Note-Conventions]]: how every note, human or agent, is written
- Decisions that cross projects live in `_Hub/adr/`

## Workflow (SDD)

Every project follows the same cycle with Matt Pocock's skills:

1. `/grill-with-docs` on a brief: an interview that writes the project glossary and ADRs.
2. `/to-spec` writes `docs/specs/<feature>/<feature> - spec.md`.
3. `/to-tickets` writes `docs/specs/<feature>/issues/<feature>-NN-<slug>.md`, with the dependencies between tickets.
4. `/implement` implements the tickets.

## Views

Open tickets:

![[Tickets.base#Open]]

Specs:

![[Specs.base#All]]

Decisions:

![[ADRs.base#All]]
