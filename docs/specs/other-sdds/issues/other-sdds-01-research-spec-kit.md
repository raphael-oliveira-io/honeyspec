---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-11-19
feature: other-sdds
status: done
blocked-by: []
---
# 01: Research GitHub Spec Kit as a profile

Back to [[other-sdds - spec]]

**What to build:** a findings note, `.scratch/other-sdds/spec-kit-findings.md`, from the current Spec Kit release (primary sources: its repo, templates and scripts), answering what a `speckit` profile would need and whether the core must change. See [[other-sdds - spec|the spec]].

- [x] Version checked and named; layout `specify init` creates for Claude Code (commands, `.specify/`, `specs/`)
- [x] Which paths and file names the scripts hard-code, and what breaks if a file is renamed or gains frontmatter
- [x] What every command reads on each run (constitution, templates, other) and so where a vault block could be appended
- [x] How `tasks.md` progress and task dependencies are recorded, and whether a hook rule can check them
- [x] What "SDD configured" means for Spec Kit (files `profile.json` `validation` would check)
- [x] Recommendation: profile only / profile plus core change (per-profile unique names, path wikilinks) / drop, with the ADR 0001 points it would amend
- [x] Verdict on the spec's proposed architecture: steer or observe mode for Spec Kit, and the index-note shape observe mode would need

## Answer

Legend: **[V]** verified in source (path at tag `v1.4.3`, base URL `https://github.com/github/spec-kit/blob/v1.4.3/`), **[I]** inference.

### 1. Version and layout

- **Version read:** tag `v1.4.3` (commit `980b3d0`, released 2026-11-19 per `CHANGELOG.md`). `main` at `61d3abb` is 4 commits ahead, only FileHelper internals and tests. [V]
- Much of what the spec assumed from memory is outdated. Today, for Claude Code, `specify init --integration claude` installs commands as **skills**, `.claude/skills/speckit-<name>/SKILL.md`. They are invoked as `/speckit-specify`, `/speckit-plan`, `/speckit-tasks`, `/speckit-implement` (also clarify, analyze, checklist, converge, constitution), not `/speckit.specify`. [V `src/specify_cli/integrations/claude/__init__.py`, `src/specify_cli/integrations/base.py`]
- `.specify/` holds: `scripts/<bash|powershell|python>/`, `templates/` (spec, plan, tasks, checklist, constitution), `memory/constitution.md` (seeded from the template), `init-options.json` (`ai`, `integration`, `script`, `feature_numbering`, `speckit_version`…), `integration.json`, `integrations/*.manifest.json`, and later `feature.json`, `presets/` and `extensions/`. [V `src/specify_cli/shared_infra.py`, `command_init.py` l.212-260 and 885-894, `integration_state.py`]
- `specs/` is not created by `init`. `/speckit-specify` creates `specs/<NNN|YYYYMMDD-HHMMSS>-<short-name>/spec.md`. The directory can be overridden per run with `SPECIFY_FEATURE_DIRECTORY`. [V `templates/commands/specify.md` step 3]
- The `git` (branches) and `agent-context` (CLAUDE.md updates) extensions are **opt-in** since 0.10.x, so a default init does not touch `CLAUDE.md`. [V `CHANGELOG.md`: "make git extension opt-in" #2873, "make agent-context extension a full opt-in" #3097]

### 2. Hard-coded paths, renames and frontmatter

- `get_feature_paths` takes the feature dir from `SPECIFY_FEATURE_DIRECTORY` or `.specify/feature.json`, then appends fixed names: `spec.md`, `plan.md`, `tasks.md`, `research.md`, `data-model.md`, `quickstart.md`, `contracts/`. [V `scripts/bash/common.sh` l.186-238; same in `.ps1`/`.py`]
- `create-new-feature.sh` hard-codes `$REPO_ROOT/specs`, the `%03d` prefix scan and `spec.md`. [V `scripts/bash/create-new-feature.sh` l.113-142, 280, 424-425]
- The commands hard-code `checklists/requirements.md` and `FEATURE_DIR/checklists/`. [V `templates/commands/specify.md`, `implement.md` step 2]
- **The scripts only locate files; they never parse them.** They use `-f`/`-d` existence tests, `setup-plan.sh` copies the template only when `plan.md` is missing, and the only content check is whether plan.md is empty. No script greps spec, plan or tasks content. [V `check-prerequisites.sh` l.107-149, `setup-plan.sh`, `setup-tasks.sh`]
- **What a rename breaks:** `/speckit-plan`, `/speckit-tasks` and `/speckit-implement` stop with "plan.md not found" or "spec.md not found". A renamed `research.md` or `data-model.md` silently drops out of `AVAILABLE_DOCS`. Renaming the folder is fine only if `feature.json` points to it. [V same files]
- **What frontmatter does:** nothing in code reads the first lines. The core `tasks-template.md` itself starts with a YAML block (`description: …`), so Spec Kit already produces markdown with leading frontmatter. [V `templates/tasks-template.md` l.1-4] The commands treat files as prose ("preserving section order and headings"), so an extra leading block should be harmless. [I] The only fragile spot is `/speckit-constitution`, which **overwrites** `constitution.md` and puts a Sync Impact Report comment at the top. [V `templates/commands/constitution.md` l.112, 127]

### 3. What each command reads, and where a block could go

| Command | Reads each run [V `templates/commands/*.md`] |
|---|---|
| specify | `.specify/extensions.yml` (hooks), `init-options.json`, composed `spec-template`, constitution (if exists); writes `spec.md`, `checklists/requirements.md`, `feature.json` |
| clarify | `spec.md`, constitution |
| plan | `extensions.yml`, `spec.md`, constitution, plan template (copied to `plan.md`); writes research/data-model/contracts/quickstart |
| tasks | `extensions.yml`, constitution, `plan.md`, `spec.md`, optional docs, composed `tasks-template` |
| implement | `extensions.yml`, `checklists/*`, `tasks.md`, `plan.md`, optional docs, constitution |
| analyze / converge | spec, plan, tasks, constitution (analyze is strictly read-only) |

Places where a vault block could go:

1. **Templates via a preset (Spec Kit's own mechanism).** Presets can `prepend`, `append` or `wrap` the spec, plan and tasks templates, and `wrap` commands. The resolver composes them on every run. [V `presets/scaffold/preset.yml` l.35-75, `scripts/bash/common.sh` l.513-640] Install with `specify preset add --dev <path>`. [V `docs/presets/cli.md`] `.specify/templates/overrides/` also exists, but it always *replaces*. [V `common.sh` l.642] Editing `.specify/templates/*.md` directly is undone by Spec Kit's shared-infra refresh, which records file hashes and only preserves files it sees as customized. [V `shared_infra.py` l.783-830]
2. **`constitution.md`.** It is read by almost every command, but it is the wrong place. `analyze` and `converge` treat it as non-negotiable and rank violations CRITICAL, so a format rule there would turn into a governance finding, and `/speckit-constitution` overwrites the file anyway. [V `analyze.md` l.60, `constitution.md` l.127]
3. **`CLAUDE.md` / `AGENTS.md`.** No Spec Kit command reads it, but the agent always loads it. The opt-in agent-context extension only edits between `<!-- SPECKIT START -->` and `<!-- SPECKIT END -->`, so an sdd-vault block outside those markers survives. [V `extensions/agent-context/agent-context-config.yml`, `agent-context-defaults.json` (`claude: CLAUDE.md`)] This is where sdd-vault already puts its vault rules (ADR 0006).

### 4. Progress and dependencies in tasks.md

- **Format:** `- [ ] T012 [P] [US1] Description with file path`. `[P]` marks a task that can run in parallel, and `[USn]` names the user story. Tasks are grouped under `## Phase N: …`: Setup, Foundational, one phase per user story by priority, then Polish. [V `templates/commands/tasks.md` l.152-180, `templates/tasks-template.md`]
- **Progress:** `/speckit-implement` marks done tasks `[X]`, and checklists count `[ ]`, `[x]` and `[X]`. [V `implement.md` l.62-63, 169, 219]
- **Dependencies are prose:** phase order, "Setup first", `[P]` meaning no dependency, and inline text such as "(depends on T012, T013)". [V `tasks-template.md` l.94, `implement.md` l.145-151] There is no field or wikilink for them.
- **Hook rule:** a read-only rule can check the task line format, count done/total per phase, and warn when a later phase has `[X]` while an earlier one is open. It cannot check real dependencies beyond the "depends on Tnnn" text. [I] One limit: ADR 0002 keeps hooks read-only, so the hook can only flag a stale index; regenerating it must be a script or the agent.

### 5. "SDD configured" for Spec Kit

A `validation` block would check file existence only, as in ADR 0001:

- `.specify/init-options.json` (with `integration` set: `claude`, or any agent per ADR 0006)
- `.specify/memory/constitution.md`
- `.specify/templates/{spec,plan,tasks}-template.md`
- `.specify/scripts/` (any variant)
- skills `speckit-specify`, `speckit-plan`, `speckit-tasks`, `speckit-implement` in `.claude/skills/` (or the agent's own skills dir)

Missing step: "run `specify init --here --integration claude`". `specs/` is optional, since it does not exist before the first feature. [I, built on V items in §1]

### 6. Recommendation: profile plus core change

A `speckit` profile alone cannot pass today's core: the names `spec.md`, `plan.md`, `tasks.md`, `research.md` and `requirements.md` repeat in every feature and are fixed in code (§2). Dropping it is not justified either: files sit in visible markdown under `specs/`, frontmatter is tolerated, and progress is machine-readable. Recommend **profile plus core change**. ADR 0001 points to amend:

- **Core vs profile:** "unique file names" moves to the profile, and observe-mode profiles declare `unique-names: false`. The duplicate-name check is skipped for paths the profile's globs claim.
- **Wikilinks only:** in observe mode, links are path wikilinks (`[[specs/001-x/spec]]`), which Obsidian resolves unambiguously.
- **Base frontmatter on every note:** required only in steer mode. In observe mode the index note carries `note-type`/`project`/`feature`.
- **"No 'other' option in step 1":** falls, if the custom observe profile from the spec is built.
- **`append/` = the SDD's config files:** add "or the SDD's own customization mechanism" (a Spec Kit preset), and say whether running `specify preset add` counts as editing the SDD. It does not touch skills unless it wraps commands, and wrapping regenerates `SKILL.md`, which ADR 0001 forbids, so templates only. [I]
- **`## Tickets` progress check:** in observe mode it reads `tasks.md` checkboxes instead of ticket `status`.

### 7. Verdict: observe mode

**Observe.** Names and paths are code-fixed, so the steer mode's core promise (unique names, frontmatter written by the SDD) cannot be met by appending text. The hidden mechanics of the SDD also sit in places sdd-vault should not own: the constitution, overwritten templates, and command wraps that rewrite skills. Content is tolerant, though. A later, optional "light steer" (a template-prepend preset adding frontmatter) is possible, but it is not needed once index notes carry the metadata. The spec's assumption "reads through scripts" is half right: scripts *locate* by fixed path, and the agent reads content as prompt.

Index notes are generated by the plugin and owned by it, never inside the SDD's files.

**Per feature:** `specs/001-user-auth/001-user-auth.md`. The name is unique because the folder name is unique, and the note sits in the folder so it travels with it. Example:

```markdown
---
note-type: feature-index
project: rates-app
feature: 001-user-auth
sdd: speckit
status: in-progress        # derived: no tasks.md → specified; tasks open → in-progress; all [X] → done
progress: 14/22
---
# 001-user-auth

Back to [[rates-app]]

- Spec: [[specs/001-user-auth/spec|spec]]
- Plan: [[specs/001-user-auth/plan|plan]] · [[specs/001-user-auth/research|research]] · [[specs/001-user-auth/data-model|data model]] · [[specs/001-user-auth/quickstart|quickstart]]
- Contracts: [[specs/001-user-auth/contracts/auth-api|auth-api]]
- Checklists: [[specs/001-user-auth/checklists/requirements|requirements]] (12/12)

## Tasks
- [x] Phase 1: Setup (3/3)
- [x] Phase 2: Foundational (6/6)
- [ ] Phase 3: US1 Sign in (P1) (5/8)
- [ ] Phase 4: US2 Reset password (P2) (0/5)
```

**Per project:** `specs/specs.md` (or a section in the project note) lists every feature index with status and progress, and links back to the project note. This keeps "every note linked from its parent" true without touching Spec Kit's files, since each spec, plan and tasks file is linked from its feature index. [I, the whole design]

`vault-status` in observe mode reports **stale indexes**: a feature folder without an index, or a progress or link list that differs from the files on disk.
