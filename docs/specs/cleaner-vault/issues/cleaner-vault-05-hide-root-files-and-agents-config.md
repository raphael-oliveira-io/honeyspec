---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-20
feature: cleaner-vault
status: done
blocked-by: ["[[cleaner-vault-04-rename-to-non-notes]]"]
---
# 05: Hide root files and the SDD's config from the explorer

Back to [[cleaner-vault - spec]]

**What to build:** the hide choice covers all non-note files.
- **What counts as a note:** a markdown file with `note-type` in its frontmatter, or one with a glossary name from the profile, outside the folders the note hook skips. The script and the hook share this definition.
- `list` and `hide` include `docs/agents/` and the root files that are not notes, along with code folders. Root notes such as `GLOSSARY.md` stay shown.
- A folder with only loose markdown is now hidden. A folder that holds a note stays shown.
- `--keep` accepts file names as well as folders.
- `list` prints the folders and files that would be hidden and those that stay shown.
- The setup skill's description, step 3, its section on hiding and its single-repo split steps are rewritten in terms of non-note files, following ADR 0003. The split steps also say to delete the note-type colour groups to get colours by project.
- The README and `update-vault`'s question for new projects describe hiding in the same terms.

See [[cleaner-vault - spec|the spec]].

- [x] `list` shows root files and `docs/agents/` among what would be hidden
- [x] After `hide`, the snippet hides those files and `docs/agents/` in the explorer
- [x] `GLOSSARY.md` stays shown, even before it has frontmatter
- [x] A folder with only loose markdown is hidden, and one with a `CONTEXT.md` or a note stays shown
- [x] `--keep README.md` keeps that file shown
- [x] A single-repo vault still keeps `_Hub/` and `docs/` shown
- [x] The setup skill asks one neutral question about non-note files
- [x] The README describes hiding in terms of non-note files

## Implementation notes

- The definition of a note is in `skills/setup-honeyspec/scripts/notes.js`, which the note hook also uses. The glossary names are every name the profile gives a glossary, maps included (`GLOSSARY`, `GLOSSARY-MAP`, `CONTEXT`, `CONTEXT-MAP`).
- `--keep` also takes `docs/agents`, and ignores case.
- A root file added after `hide` shows in the explorer until `hide` runs again, because the rule names each file. New folders are hidden at once.
- Checked in Obsidian 1.16.2 with throwaway vaults: only the planned files and folders leave the explorer, in both layouts.
