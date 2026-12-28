---
note-type: adr
project: honeyspec
status: accepted
tags: [adr, honeyspec]
created: 2026-12-28
---
# Convert existing files by script, moving them, with git as the backup

Back to [[honeyspec]]

Until now the plugin left files written before the setup as they were, so a project's older specs, tickets and ADRs never reached the vault. The `convert-existing` skill brings them into the vault format. Because it rewrites files the user wrote, a script does it from a plan the user confirms, and the text of each file stays identical except for a closed list of changes.

## Decisions

- **A script converts; the agent only settles what is ambiguous**, such as a blocker written in prose. Its reading is marked as a guess in the plan.
- **The closed list of body changes:** status and blocker lines move to the frontmatter, links between converted files become wikilinks, wikilinks to an old name point to the new one, the `Back to` line is added, and the `## Tickets` checklist is created or brought in line with the tickets. The script checks every file against this list in memory before the first write.
- **Files are moved, and no copy stays behind.** The conversion refuses to start when a file to convert is not in git or has uncommitted changes.
- **Nothing converts by itself.** The setup and `update-vault` only suggest the command when they find existing files.
- **The profile describes the older layout**, as ADR 0001 requires: the script names no SDD.

## Considered and rejected

- **Letting the agent rewrite the files.** With dozens of files, a changed sentence would go unnoticed, and two runs would not give the same result.
- **Leaving the originals in `.scratch/`.** The SDD's skills and other agents could read the outdated copy. Git already keeps the original.
- **Converting inside `update-vault`.** That skill repairs configuration and is safe to run at any time; rewriting the user's files needs its own plan and confirmation.

## Consequences

- A project that ignores `.scratch/` in git must commit it before converting.
- The ADR numbering rule in the profile's `domain.md` block must count ADRs without the project prefix, or a new ADR can take the number of an older one.
