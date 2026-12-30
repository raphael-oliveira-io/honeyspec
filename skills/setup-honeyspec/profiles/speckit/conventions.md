## 6. SDD rules ({{SDD_NAME}})
**Its files stay as it writes them.** Nothing above applies to the files {{SDD_NAME}} writes in each repo's `{{SDD_FOLDER}}/` and `.specify/`: it finds them by name. Never rename, move or reformat them, and never add frontmatter or a `Back to` line to them.

**Index notes** connect them to the vault. The `update-index` skill writes them, never you by hand:
- One per feature, `{{SDD_FOLDER}}/<feature>/<project> - <feature>.md`, with links to the feature's files, its `status:` (`specifying`, `in-progress` or `done`) and its `progress:`, counted from the checkboxes in `tasks.md`.
- One per project, `{{SDD_FOLDER}}/<project> - specs.md`, with every feature. The project note links it.
- Their `note-type` is `index`. What is between `<!-- honeyspec:index-begin -->` and `<!-- honeyspec:index-end -->` is replaced on each run. Text outside those markers is kept.

To link a feature from another note, link its index: `[[<project> - <feature>]]`. To link one of its files, use its path: `[[<repo>/{{SDD_FOLDER}}/<feature>/plan|plan]]`, without `<repo>/` when the repo itself is the vault.

{{#SEVERAL_REPOS}}
Epics: a goal that spans two or more projects can have a note in the Hub, `_Hub/epics/<epic-slug> - epic.md`, written when the user asks for it from `_Hub/templates/Epic template.md` and listed under `## Epics` in [[{{SYSTEM}}]]. Its frontmatter is `note-type: epic`, `project: system` and `features: [<project> - <feature>, ...]`, with the name of the index of each feature that serves the goal: the feature alone is not enough, because two repos can have the same one. It goes back to [[{{SYSTEM}}]], links each index under `## Specs`, and embeds `![[Epic.base#Progress]]`, which shows them by project. An epic has no status.

{{/SEVERAL_REPOS}}
Your own notes in a feature's folder follow every rule above. `note-type` in the frontmatter is what tells them from {{SDD_NAME}}'s files.
