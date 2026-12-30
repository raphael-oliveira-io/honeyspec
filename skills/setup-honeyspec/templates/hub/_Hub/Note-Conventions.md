---
note-type: hub
project: system
sdd: {{SDD}}
created: {{DATE}}
tags: [hub, conventions]
---
# Note-Conventions

Back to [[{{SYSTEM}}]]

How **every markdown note** in {{SYSTEM}} is written, by a person or by an agent or skill: specs, tickets, briefs, ADRs, glossaries, project notes and Hub notes. It does not apply to `README.md`, `CLAUDE.md`, `AGENTS.md`, the files in `docs/agents/` or anything inside `.claude/` or `.agents/`.{{SDD_EXEMPT}}

These rules only change **how a file is written**, so Obsidian can link and show it. They never change what a skill does.

The vault is the folder that holds `_Hub/`. Obsidian resolves wikilinks by **file name** across the whole vault.

> [!note] Automatic validation
> The `honeyspec` plugin's hook checks every note written or edited inside a vault that has `.obsidian/` and `_Hub/Note-Conventions.md`, and tells the agent what to fix. It only warns; add `hook-mode: block` to this note's frontmatter to make problems blocking.
>
> With `validation: [pre-commit]` in the frontmatter, git also checks the notes of each commit, whoever wrote them. `validation: []` turns that off.

## 1. Required frontmatter
Every note starts with YAML:
```yaml
---
note-type: hub | project | brief | spec | ticket | map | adr | glossary | epic | module | research | review | note
project: system | <project slug>
tags: [<note-type>, <project>, ...]
created: YYYY-MM-DD
---
```
The SDD may require more fields per note type (section 6).

## 2. Links
- To another note in the vault: **always a wikilink**, `[[Note Name]]`, `[[Note Name|text]]` or `[[Note Name#Section]]`. Never a relative markdown link (`[x](../y.md)`) between notes.
- To code or config files: write the path in `code`, without a link.
- To external URLs: a normal markdown link.
- Right below the title, a navigation line to the parent note: `Back to [[Parent Note]]`. Project notes go back to [[{{SYSTEM}}]].

## 3. Unique names in the vault
A file name must be unique across the whole vault, because wikilinks resolve by name. The project note is named after the repo, as `<Repo>.md`. Section 6 gives the patterns for the files the SDD writes, and the only allowed exceptions.

## 4. Every note is linked from its parent
Every new note is linked from its parent note. A note that nothing links to is an error.

## 5. Formatting
- Callouts instead of plain quotes to highlight something: `> [!note]`, `> [!warning]`, `> [!question]` (open questions), `> [!decision]` (decisions made).
- Diagrams in ` ```mermaid ` blocks.
- `- [ ]` checklists for acceptance criteria and next steps.
- Tags only in the frontmatter.
- Domain terms follow [[System Glossary]] and the project glossary.
- Never write secrets (keys, passwords, connection strings with passwords).

<!-- honeyspec:profile:begin -->
{{SDD_CONVENTIONS}}
<!-- honeyspec:profile:end -->
