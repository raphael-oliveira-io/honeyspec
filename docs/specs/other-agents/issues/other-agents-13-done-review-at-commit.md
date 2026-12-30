---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-12-30
feature: other-agents
status: ready-for-agent
blocked-by: ["[[other-agents-05-pre-commit]]", "[[done-review-01-done-reminder]]"]
---
# 13: The done review at commit

Back to [[other-agents - spec]]

**What to build:** the pre-commit hook gives the done review for each staged ticket that the commit moves to done. Tickets 05 and done-review 01 were built apart, so neither connects them.

- It compares the ticket's staged version with `HEAD`, not the file on disk.
- There is no session at commit, so the review comes once per commit.
- It never stops a commit, also with `hook-mode: block`.
- It goes through the check functions in `check-obsidian-note.js`, and `validation.js` hands it the staged notes.

See [[other-agents - spec|the spec]], user story 21.

- [ ] A real `git commit` that moves a ticket to done prints the review
- [ ] A commit that touches a ticket already done at `HEAD` prints no review
- [ ] With `hook-mode: block`, the review does not stop the commit
