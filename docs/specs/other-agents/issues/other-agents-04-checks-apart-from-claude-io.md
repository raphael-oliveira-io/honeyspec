---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: other-agents
status: ready-for-agent
blocked-by: []
---
# 04: Note checks apart from Claude's hook I/O

Back to [[other-agents - spec]]

**What to build:** a prefactor. The note hook calls check functions that take a file and return problems and context, with no knowledge of Claude's hook input or output. Claude's hook becomes a thin layer that reads its input, calls them, and writes its output. This covers the drift warning and, once they exist, the done review and the `status-history` check. Nothing the user sees changes.

See [[other-agents - spec|the spec]].

- [ ] All existing hook tests pass unchanged
- [ ] The check functions can be called without Claude's hook input
