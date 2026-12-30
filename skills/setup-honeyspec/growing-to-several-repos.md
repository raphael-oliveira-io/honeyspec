# Growing to several repos

A single-repo vault holds no other repo, and the scaffold refuses one. To add a second repo, the user splits the vault first. Moving a folder fails while a session runs inside it, so give the user these steps rather than doing them from a session opened in the repo:

1. Create a parent folder for the system and move the repo into it.
2. Move `_Hub/` and `.obsidian/` from the repo to the parent folder.
3. In the repo, delete the block between `<!-- honeyspec:vault-begin -->` and `<!-- honeyspec:vault-end -->` in `CLAUDE.md` (or `.claude/CLAUDE.md`) and in `AGENTS.md`, wherever there is one. If that removes `@AGENTS.md` from `CLAUDE.md`, write that line back. Then remove `_Hub/` from git (`git rm -r --cached _Hub`) and commit.
4. Run `git init -b main` in the moved `_Hub/` and commit its notes.
5. In a session opened in the parent folder, run `/setup-honeyspec` for the new repo. In step 3 of the skill, run the hub scaffold once more with the same `--system`, even though `_Hub/` exists: it creates the vault's own `CLAUDE.md`, `AGENTS.md` and `_Hub/.gitignore` and leaves the Hub notes alone. The hub scaffold also adds the template and the view for epics. Then, in the entry note's Projects table, change the first repo's folder from `./` to its folder name. Under its `## Epics`, replace the line saying that a vault with one repo has none with `Goals that span two or more projects. Each epic links the specs that serve it.` If the first repo had its non-note files hidden, find its `--keep` list in the `honeyspec:record` line of `.obsidian/snippets/honeyspec.css` (without that line, ask the user what to keep shown), run `non-notes.js show --vault . --folder .` and then `non-notes.js hide --vault . --folder <repo folder> [--keep "<the same list>"]` in the parent folder: the old rule and excluded files were written for a single-repo vault.
6. The graph still has the single-repo vault's colours, one per note type, and they win over the new colours by project. To get colours by project, delete the `note-type` groups in Obsidian's graph settings (Groups), close the graph tab, then run `node <skill>/scripts/scaffold.js views --vault .`, which adds the colour of the first repo if it is missing, and the entry note's `## Epics` when it has none.
7. Run `/honeyspec:update-vault` in the parent folder. The first repo's blocks still have the text of a single-repo vault, without the instructions for epics.

Wikilinks use only file names, so no note needs to change.
