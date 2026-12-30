---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: observe-mode
status: ready-for-agent
blocked-by: ["[[observe-mode-03-index-script-feature-index]]", "[[observe-mode-04-project-index]]"]
---
# 05: Setup in observe mode

Back to [[observe-mode - spec]]

**What to build:** setting up a repo with the `speckit` profile works end to end.
- The scaffold appends nothing to any Spec Kit file.
- The vault block tells the agent to run the new `update-index` skill after any SDD command. It goes in `AGENTS.md` ([[honeyspec-0010-observe-mode-details|0010]]).
- The vault rules and Note-Conventions say that the SDD's own files stay as the SDD writes them.
- There is no first feature or brief to ask about, and `convert-existing --counts` says nothing.
- The project note links the project index.
- The setup runs the index script once, so existing features have indexes from the start.
- Matt's setup is unchanged.

See [[observe-mode - spec|the spec]].

- [ ] After setup, no Spec Kit file differs from before
- [ ] The vault block carries the index instruction
- [ ] Existing features and the project have indexes, linked from the project note
- [ ] Matt's scaffold tests pass unchanged
- [ ] The setup's last steps, `convert-existing` included, do not fail
