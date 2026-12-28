---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-12-28
feature: convert-existing-specs
status: done
blocked-by: ["[[convert-existing-specs-04-convert-specs-and-tickets]]"]
---
# 06: Resolve ambiguous blockers

Back to [[convert-existing-specs - spec]]

**What to build:** A blocker that is not a plain number, such as one naming another feature with an explanation, appears in the plan as an open item. The agent proposes an answer for each one and passes the answers back to the script. The plan the user confirms marks them as guesses. Explanations stay in the body, and an item with no answer keeps its original line.

- [x] The plan lists each open item with its ticket and its original text
- [x] Given an answer, `blocked-by` links the named ticket, also in another feature, and the plan marks it as a guess
- [x] An answer that names a ticket that does not exist is refused
- [x] In a line that mixes plain numbers and an open item, the numbers are resolved without an answer
- [x] An explanation beside a resolved blocker stays in the body
- [x] With no answer, the original line stays, `blocked-by` holds only what is certain, and the report says so
- [x] The skill tells the agent to propose the answers and to show the guesses before asking for confirmation
