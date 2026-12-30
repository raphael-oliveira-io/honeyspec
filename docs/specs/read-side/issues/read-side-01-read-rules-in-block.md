---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-19
feature: read-side
status: done
blocked-by: []
---
# 01: Read rules in the issue-tracker block

Back to [[read-side - spec]]

**What to build:** the "Obsidian format" block in `profiles/mattpocock/append/docs/agents/issue-tracker.md` also covers reading: which place holds the status and the blockers, how to find a blocker in another repo, and when a ticket is unblocked. Existing repos get it through `/honeyspec:update-vault` (outdated blocks). See [[read-side - spec|the spec]].

- [x] The block says that frontier, claim and resolve use the frontmatter only and add no `Status:` line
- [x] The block says how to find a blocker in another repo, and that `done` and `resolved` free a ticket
- [x] The block says that a `wontfix` or missing blocker still blocks, and that the user is told
- [x] A vault with the older block is reported as outdated, and the update brings the new text in
- [x] Agents asked for the next ticket, in a throwaway vault of two repos, skip a blocker that is open, `wontfix` or missing, and take the ticket whose blocker is `done`

## Agent test

On 2026-12-30, eight agent runs, each on its own fresh vault: "claim the next ticket". Ticket 04, whose blocker in the other repo is `done`, is the right one.

| Model | Older block | New block |
|---|---|---|
| Sonnet | right, 2 of 2 | right, 2 of 2 |
| Haiku | wrong, 0 of 2: took the other repo's blockers as impossible to check and claimed 05 | right, 2 of 2 |

No run wrote a `Status:` line in the body. The agents were subagents told to read `docs/agents/issue-tracker.md`, not a session running Matt's skills, so that is still to be tried by hand. The two models had slightly different prompts.
