# 05: Setup in observe mode

**What to build:** setting up a repo with the `speckit` profile works end to end.
- The scaffold appends nothing to any Spec Kit file.
- The vault block tells the agent to run the index script for the repo after any SDD command.
- The project note links the project index.
- The setup runs the index script once, so existing features have indexes from the start.
- Matt's setup is unchanged.

See [the spec](../spec.md).

**Blocked by:** 03, 04

**Status:** ready-for-agent

- [ ] After setup, no Spec Kit file differs from before
- [ ] The vault block carries the index instruction
- [ ] Existing features and the project have indexes, linked from the project note
- [ ] Matt's scaffold tests pass unchanged
