---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: done-review
status: ready-for-agent
blocked-by: []
---
# 01: Done reminder with candidate notes

Back to [[done-review - spec]]

**What to build:** when the agent's write moves a ticket to done, the note hook adds a done review to its context. The review names the notes that may now be wrong (the project note, the Hub notes the project note links to, the feature's spec). It asks the agent to update only existing notes that no longer match the code, and says that "nothing to change" is normal. The transition is detected against the ticket's version at git `HEAD`. A new file, a repo with no commits or a folder that is not a git repo all count as a transition. The review comes once per ticket per session and is never an error. The Matt profile switches it on with a `done-review` rule that names `done`. The entry note, Note-Conventions and ADRs are never named (see the spec's grill decisions). The tests use real git repos, made by the vault helper's `commitAll`. See [[done-review - spec|the spec]].

- [ ] A write that moves a ticket to `done` against `HEAD` adds the review, naming the candidate notes that exist
- [ ] No review when the ticket was already `done` at `HEAD`, or when it becomes `wontfix`
- [ ] A new ticket file written as `done` gets the review
- [ ] A second write to the same ticket in the same session does not repeat it; a new session does
- [ ] With `hook-mode: block`, the review never blocks; with a format error it rides along marked as not blocking
- [ ] A profile without `done-review` produces no review
- [ ] Running the hook by hand produces no review
