---
note-type: hub
project: system
created: 2026-12-28
tags: [hub, architecture]
---
# Architecture

Back to [[Honeyspec Hub]]

```mermaid
flowchart LR
    A[Project A] --> B[(Storage)]
    B --> C[Project B]
```

## Integration

> [!question] Open
> How do the projects talk to each other (shared database, API, queue)? Where does each one run?

## Projects

- [[honeyspec]]: Plugin for coding agents (Claude Code first) that lays an Obsidian vault over a system of one or more repos developed with an SDD, with notes validated by a hook.
