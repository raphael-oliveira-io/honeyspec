---
status: accepted
note-type: adr
project: honeyspec
tags: [adr, honeyspec]
created: 2026-11-20
---

# Representation, not format: what the plugin may change (amends 0001)

Back to [[honeyspec]]

ADR 0001 said the plugin changes only **how files are written**, never **how any SDD skill behaves**. In practice it already did more: the profile's block makes the agent update the spec's `## Tickets` checklist whenever a ticket's status changes, and the read-side spec teaches it to resolve `blocked-by` wikilinks across repos. Neither is a file format, and both change what the agent does. New ideas (asking the agent to document code when a ticket is done, recording status dates, running checks) needed a line that the old wording could not draw.

> Clarified by [[honeyspec-0005-code-documentation-in-the-vault|0005]]: the plugin may *propose* new documentation (a module note), but it is written only when the user says yes.

The plugin may change the **representation** of the SDD's work: how it is written and kept true in the vault (file names, frontmatter, links, progress lists, the existing notes that describe what was built). It never adds work to the SDD's cycle (code, tests, new documentation) and never changes what the SDD decides.

## Decisions

- **Three criteria, one decisive.** A change must keep the SDD able to read back what it wrote (compatibility) and leave a normal repo if the plugin is removed (reversibility). What decides whether it belongs in the plugin at all is scope: the plugin is the vault layer, not an engineering process.
- **Hooks stay read-only.** They check and tell the agent; they never write files. A PostToolUse hook that edits the file the agent just wrote leaves the agent's copy stale (its next Edit fails) and gives the field two authors.
- **Done review.** When a ticket moves to done, the note hook reminds the agent once per ticket per session to check whether existing notes still describe the code: the project note, the Hub notes it links to, and the feature's spec, listed by name. The agent only edits notes that already exist; creating new documentation is out of scope, and "nothing to change" is a normal outcome. The transition is detected against the file in git `HEAD`, so it works for Write and Edit alike. Not for `wontfix`. It never blocks, even with `hook-mode: block`.
- **Vault sweep on done.** The same reminder reports what the per-write check skips for cost: broken wikilinks, `blocked-by` pointing at missing files, and the feature's checklists against its tickets. Scope is the ticket's repo plus the cross-repo `blocked-by` links to and from it; problems in other repos surface when someone writes there.
- **The trigger is a profile rule** (`done-review`, with the status value that means done, `done` for Matt); the core implements the reminder and the sweep. This follows 0001: profiles switch checks on and carry no code.

## Considered and rejected

- **A hook that records the date of each status change.** It would make hooks write files, and `git log` already holds that history.
- **Instructions in `AGENTS.md` to run checks.** Code checks (tests, lint) are the project's choice, not the vault's. Vault checks are covered by the hooks and the done sweep, so the plugin adds no process instructions to `AGENTS.md`.
- **Documentation in code (comments, docstrings, README) on done.** That is engineering process, outside scope.

## Consequences

- The `issue-tracker.md` block's "never what a skill does" wording must be rewritten in terms of representation.
- The `done-review` rule, the reminder and the sweep need building.
