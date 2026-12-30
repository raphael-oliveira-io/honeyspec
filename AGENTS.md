## Branches

- `main` holds only tested releases. Never commit or merge into it unless the user asks for a release.
- Create feature branches from an up-to-date `develop` and merge them back into `develop`.
- Specs, tickets and ADRs are merged into `develop` before implementation starts.
- An urgent fix starts from `main` and is merged into both `main` and `develop`.
- For each feature: branch from `develop`, open a pull request into `develop`, and wait for all GitHub checks to pass.
- Then merge it locally with `--no-ff` and push. Never use GitHub's merge button.
- After merging, list what the user needs to test by hand on `develop`.
- Turn every bug found by hand into an automated test.

## Agent skills

### Issue tracker

Issues and specs live as local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.

<!-- honeyspec:begin -->
### Obsidian vault

This repo is part of the Honeyspec Hub Obsidian vault (`_Hub/Honeyspec Hub.md`). Specs and issues live in `docs/specs/`, not `.scratch/`, and every note follows `_Hub/Note-Conventions.md`: read it before you create or edit a note. Research goes in `docs/research/`, as `docs/agents/domain.md` says. When you run `/code-review`, finish by saving its report as a note beside the spec it reviewed: read "Reviews" in `docs/agents/issue-tracker.md`, also when you already have the spec. The "Obsidian format" sections in `docs/agents/` override the paths above.
<!-- honeyspec:end -->

<!-- honeyspec:vault-begin -->
## Obsidian vault

This repo is also an Obsidian vault: `_Hub/` holds the system view, starting at `_Hub/Honeyspec Hub.md`.

Read `_Hub/Note-Conventions.md` before you create or edit a markdown note here, and follow it. This includes notes written by the SDD's skills. The conventions only change how a file is written: frontmatter, links and file names. When a skill's template conflicts with them, keep the skill's sections and content and apply the conventions on top. Never change what a skill does.
<!-- honeyspec:vault-end -->
