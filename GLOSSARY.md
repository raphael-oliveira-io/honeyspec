---
note-type: glossary
project: honeyspec
tags: [glossary, honeyspec]
created: 2026-11-20
---
# Honeyspec

Back to [[honeyspec]] · [[System Glossary]]

A plugin for coding agents that lays an Obsidian vault over a system of one or more repos developed with an SDD, so specs, tickets and decisions from every repo are readable and linked in one graph without changing how the SDD's skills work.

## Language

### Structure

**Vault**:
The folder opened as a single Obsidian vault for one system: the parent folder holding every repo, or, when the system has one repo, that repo itself (a single-repo vault).
_Avoid_: workspace, monorepo

**Hub**:
The `_Hub/` folder inside the vault (its own repo when the vault holds several repos) that holds the system-wide notes: entry note, architecture, shared glossary, cross-project ADRs and the Note Conventions.
_Avoid_: root repo, docs repo

**Project**:
One repo of the system inside the vault, with its own SDD setup and its own project note.
_Avoid_: module, service, app

**Module**:
A part of a project's code, one or more folders, that the user chose to document with a note of its own.
_Avoid_: component, package, folder

**Note**:
A markdown file written in the vault format, or a project's glossary. Other markdown, such as a README, is a non-note file.
_Avoid_: document, page, markdown file

**Non-note files**:
Everything in a project that is not a note: code, configuration, root files such as the README, and the SDD's own config. The user chooses per project whether to hide them from Obsidian's explorer, search and graph.
_Avoid_: code folders (too narrow), clutter

**Epic**:
A goal of the system that spans projects. It gathers the spec each project writes for it and shows their combined progress.
_Avoid_: map (planning decisions, one repo), initiative, cross-repo spec

**Work notes**:
Notes that track a piece of work and close when it is done, or record it at a moment: spec, brief, map, ticket, epic, review.
_Avoid_: tasks, issues (as a note category)

**Knowledge notes**:
Notes that describe the system and stay true after the work closes: ADR, glossary, research, module. What concerns one project lives in its repo; what spans projects lives in the Hub.
_Avoid_: knowledge base, wiki, docs (too broad)

**Note Conventions**:
The note in the Hub that states how every note in the vault must be written, and whose presence opts the vault into validation.
_Avoid_: Padrao-Obsidian, style guide, standard

**Validation**:
The check of a note against the Note Conventions. The agents' packages run it when a note is written. The pre-commit hook, which a vault opts into with the `validation` field, runs it when notes are committed.
_Avoid_: linting, tests

**Existing files**:
The specs, tickets, maps, ADRs and project glossary of a project that are not in the vault format, most often because they were written before the setup.
_Avoid_: legacy notes, old notes, unadopted notes

### Rules

**Core**:
The writing rules that hold for every SDD because Obsidian needs them: base frontmatter, wikilinks, back-link line, unique names, linked from the parent.
_Avoid_: base rules, defaults

**Representation**:
What the plugin is allowed to change: how the SDD's work is written and kept true in the vault (file names, frontmatter, links, progress lists, notes that describe what was built). It never adds work to the SDD's cycle (code, tests, new documentation) or changes what the SDD decides.
_Avoid_: format (too narrow), behaviour

**Profile**:
The description of one SDD for the plugin: what "configured" means for it, which files it writes and which extra rules apply to them.
_Avoid_: preset, adapter, plugin

**Steer mode**:
How the plugin adapts an SDD that reads its own markdown config: it appends blocks to that config, and the SDD's skills then write their files in the vault format.
_Avoid_: conduzir, adapt mode

**Observe mode**:
How the plugin adapts an SDD it cannot steer: it never touches the SDD's files, accepts their names and paths, links them by path, and generates index notes that connect them to the graph.
_Avoid_: observar, read-only mode, passive mode

**Index note**:
A note the plugin generates in observe mode to bring an SDD's own files into the graph: one per feature, beside that feature's files, and one per project. It links the SDD's files and carries the frontmatter (status, progress) those files lack.
_Avoid_: feature-index, summary note, wrapper

**SDD configured**:
A project where the chosen SDD's skills and their configuration are already in place, so the Obsidian adaptation can be applied on top.
_Avoid_: installed, ready

**Convert**:
To bring a project's existing files into the vault format without changing what they say.
_Avoid_: migrate (the rename from sdd-vault), adopt, import
