---
note-type: project
project: honeyspec
created: 2026-12-28
tags: [project, honeyspec]
no-module-note: []
---
# honeyspec

Back to [[Honeyspec Hub]] · [[Architecture]]

Plugin for coding agents (Claude Code first) that lays an Obsidian vault over a system of one or more repos developed with an SDD, with notes validated by a hook.

## Specs
| Feature | Stage | Note |
|---|---|---|
| convert-existing-specs | done | [[convert-existing-specs - spec]] · [[convert-existing-specs - brief]] |
| closing-work | ready-for-agent | [[closing-work - spec]] |
| cleaner-vault | done | [[cleaner-vault - spec]] |
| code-docs | done | [[code-docs - spec]] |
| done-review | done | [[done-review - spec]] |
| observe-mode | done | [[observe-mode - spec]] |
| other-agents | ready-for-agent | [[other-agents - spec]] |
| other-sdds | needs-triage | [[other-sdds - spec]] |
| read-side | needs-triage | [[read-side - spec]] |
| repo-drift | done | [[repo-drift - spec]] |
| status-history-and-epics | done | [[status-history-and-epics - spec]] |

## Decisions
- [[honeyspec-0008-convert-existing-files-by-script]]
- [[honeyspec-0001-profile-format-and-english]]
- [[honeyspec-0002-representation-not-format]]
- [[honeyspec-0003-cleaner-vault-views-and-non-note-files]]
- [[honeyspec-0004-status-history-and-epics]]
- [[honeyspec-0005-code-documentation-in-the-vault]]
- [[honeyspec-0006-agents-beyond-claude-code]]
- [[honeyspec-0007-steer-and-observe-modes]]
- [[honeyspec-0009-each-agent-package-carries-its-hooks]]
- [[honeyspec-0010-observe-mode-details]]

## Domain
- What the code does today: [[honeyspec - current state]]
- Manual tests before a release: [[manual-test-claude-code]], [[manual-test-codex-app]], [[manual-test-antigravity-cli]], [[manual-test-github-copilot]] and [[manual-test-spec-kit]]
- Project glossary: [[GLOSSARY|honeyspec glossary]]
- Project decisions: `docs/adr/`
- System glossary: [[System Glossary]]

## Modules

## Research

## Views

Tickets:

![[Tickets.base#This project]]

Specs:

![[Specs.base#This project]]

Decisions:

![[ADRs.base#This project]]
