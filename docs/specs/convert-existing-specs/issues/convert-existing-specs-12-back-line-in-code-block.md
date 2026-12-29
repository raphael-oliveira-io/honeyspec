---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-12-29
feature: convert-existing-specs
status: ready-for-agent
blocked-by: []
---
# 12: Bug: a `Back to` line inside a code block counts as the note's own

Back to [[convert-existing-specs - spec]]

**What happens:** A note whose only `Back to [[...]]` line is inside a fenced code block, such as a markdown example, is treated as if it had its navigation line. The conversion does not add the line, the note check reports nothing, and a second run says there is nothing to convert. Present in 0.2.12.

**What should happen:** Only a `Back to` line outside code blocks counts. The conversion adds the missing line, and the note check reports a note without it.

**Found in:** the review of the conversion of this repo ([[convert-existing-specs-11-convert-this-repo]], [pull request 2](https://github.com/raphael-oliveira-io/honeyspec/pull/2)). The `other-sdds` ticket 01 has a markdown example with `Back to [[rates-app]]`, and it was converted without its own line. The other 61 files are right, and no text was lost.

**How to reproduce:** convert a ticket with this body, or run the note check on it.

````markdown
# 01: Example

**What to build:** something.

```markdown
Back to [[Example]]
```
````

**Cause:** `hasBackLine` in `skills/setup-honeyspec/scripts/check-obsidian-note.js` searches the whole text, fenced code included. The note check, the "already in the format" test in `convert-existing.js`, and the conversion and its self-check in `convert-text.js` all use it, so none of them sees the problem.

- [ ] The note check reports a note whose only `Back to` line is inside a fenced code block
- [ ] The conversion adds the line to such a file and leaves the code block as it was
- [ ] A file already converted without the line gains only that line on a second run
- [ ] A note with its own `Back to` line and another one in a code block is unchanged and gets no report
- [ ] Each case has a test that fails before the fix
- [ ] The plugin version is bumped
