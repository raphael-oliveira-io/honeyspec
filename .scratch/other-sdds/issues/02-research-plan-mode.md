# 02: Research archiving plan-mode plans into the vault

**What to build:** a findings note, `.scratch/other-sdds/plan-mode-findings.md`, on how Claude Code plan mode stores its plan today and whether the plugin can bring plans into the vault as notes (frontmatter, `Back to`, linked from the project note). See [the spec](../spec.md).

**Blocked by:** None (can start immediately)

**Status:** needs-triage

- [ ] Where the plan file is written, under which name, and whether a setting moves it (checked in Claude Code docs, version named)
- [ ] Whether the plan is written through the Write tool (so the note hook sees it) or by the harness
- [ ] Which hook event fits (`PostToolUse` on `ExitPlanMode` or other) and what it receives
- [ ] Proposed note shape and location (for example `docs/plans/`), and how it links to a spec or ticket
- [ ] Recommendation: build in this plugin / separate plugin / drop
