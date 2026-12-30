---
name: update-index
description: Updates the index notes of a honeyspec Obsidian vault whose SDD keeps its own file format (GitHub Spec Kit, or another SDD set up as a custom profile). Use after every command of that SDD, such as /speckit-specify, /speckit-plan, /speckit-tasks or /speckit-implement, when a honeyspec warning says an index is out of date, or to solve a merge conflict in an index note. Not for vaults with Matt Pocock's skills, which have no index notes.
---

# Update the index notes

Index notes link the SDD's files into the vault and show each feature's status and progress. A script writes them. Never write one by hand.

Run it from the repo, or from the vault folder to update every repo:

```
node <skill>/../setup-honeyspec/scripts/index-notes.js --repo .
```

`<skill>` is this skill's folder: the script is in the `setup-honeyspec` skill next to it, in a plugin and in an `npx skills` install alike. It needs Node.js 22 or later.

- It writes only index notes, and keeps the text outside their markers. It never changes the SDD's own files.
- **Renamed:** a feature's folder has a new name, so its index has one too. Update the links to the old name that it prints, and that name in the `features:` of any epic in `_Hub/epics/`.
- **Deleted:** the feature's folder was archived or lost its files, and its index held nothing of the user's. Look for links to it, and tell the user about them.
- **To do by hand:** it left a note alone. Tell the user what it says.

Say what changed in one line, or nothing when every index was up to date.
