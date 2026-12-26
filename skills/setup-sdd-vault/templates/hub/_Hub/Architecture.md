---
note-type: hub
project: system
created: {{DATE}}
tags: [hub, architecture]
---
# Architecture

Back to [[{{SYSTEM}}]]

```mermaid
flowchart LR
    A[Project A] --> B[(Storage)]
    B --> C[Project B]
```

## Integration

> [!question] Open
> How do the projects talk to each other (shared database, API, queue)? Where does each one run?

## Projects
