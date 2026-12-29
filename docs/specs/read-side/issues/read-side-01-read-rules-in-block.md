---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-19
feature: read-side
status: needs-triage
blocked-by: []
---
# 01: Read rules in the issue-tracker block

Back to [[read-side - spec]]

**What to build:** the "Obsidian format" block in `profiles/mattpocock/append/docs/agents/issue-tracker.md` also covers reading: frontier, claim and resolve read and write `status` / `blocked-by` in frontmatter only (never a body line), and a wikilink in `blocked-by` is resolved by finding the file of that name anywhere in the vault and reading its `status:`. Repos pick it up through `/sdd-vault:update-vault` (outdated blocks). See [[read-side - spec|the spec]].

- [ ] The block states that claim/resolve set the frontmatter `status:` and add no `Status:` line
- [ ] The block says how to resolve a cross-repo wikilink in `blocked-by` and when such a ticket counts as unblocked
- [ ] Scaffold and vault-status tests pass with the new block text (existing repos show as outdated-blocks)
- [ ] Headless check: `/implement-spec` on a throwaway vault with a cross-repo blocker leaves the blocked ticket alone until the other repo's ticket is done
