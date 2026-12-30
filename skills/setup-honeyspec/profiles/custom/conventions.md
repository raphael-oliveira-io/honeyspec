## 6. SDD rules ({{SDD_NAME}})
**Its files stay as it writes them.** Nothing above applies to the files {{SDD_NAME}} writes in each repo, in `{{SDD_ROOT}}/`. Never rename, move or reformat them, and never add frontmatter or a `Back to` line to them.

**Index notes** connect them to the vault. The `update-index` skill writes them, never you by hand:
- One per feature, `{{SDD_FOLDER}}/<feature>/<project> - <feature>.md`, with links to the feature's files. Its `status:` says only whether the feature has a task file: `has tasks` or `no tasks`.
- One per project, `{{SDD_FOLDER}}/<project> - specs.md`, with every feature. The project note links it.
- Their `note-type` is `index`. What is between `<!-- honeyspec:index-begin -->` and `<!-- honeyspec:index-end -->` is replaced on each run. Text outside those markers is kept.

To link a feature from another note, link its index: `[[<project> - <feature>]]`.

Your own notes in a feature's folder follow every rule above. `note-type` in the frontmatter is what tells them from {{SDD_NAME}}'s files.

This vault's description of {{SDD_NAME}} is `_Hub/profile.json`. Honeyspec was not tested with {{SDD_NAME}}.
