---
note-type: spec
project: honeyspec
tags: [spec, honeyspec]
created: 2026-11-16
feature: repo-drift
status: done
---
# Repo drift: warn when a repo is out of the vault format, and update every repo at once

Back to [[honeyspec]]

## Problem Statement

A repo only writes notes in the vault format after `/setup-sdd-vault` has run for it: that run appends the profile's blocks to the SDD's own config (`docs/agents/`) and registers the repo in the Hub. Three things break this silently:

- A repo added to the vault later has the SDD set up but not the vault format, so the SDD's skills write specs to the hidden `.scratch/` folder and the repo is missing from the Hub.
- Running the SDD's own setup again in a repo can rewrite its `docs/agents/` files and drop the blocks.
- After a plugin update, the blocks in every repo and the profile section of Note-Conventions still hold the old text.

Nothing tells the user or the agent. The hook ignores `.scratch/`, and sessions usually run inside a repo, where nobody looks at the Hub. The only fix is to run `/setup-sdd-vault` again for each repo, by hand, one at a time.

## Solution

The plugin notices when a repo is out of the vault format and says so, without ever blocking. When a session opens inside a repo, or the agent writes there, the agent is told what is wrong and to run `/sdd-vault:update-vault` from the vault folder. A session opened in the vault folder gets a one-line-per-repo summary of the repos that need attention.

A new skill, `update-vault`, run from the vault folder, finds every repo of the vault, shows a plan of what it would change in each one, asks once, and then:

- puts back missing blocks,
- replaces outdated blocks and the profile section of Note-Conventions with the installed profile's text,
- registers new repos (asking only for what it cannot work out),
- lists the SDD steps still missing in repos without the SDD, and leaves them alone.

## User Stories

1. As a user who adds a repo to an existing vault, I want to be told when I open a session in it that it is not in the vault format yet, so that its specs do not end up hidden in `.scratch/`.
2. As a user, I want the warning to name what to do and where (open a session in the vault folder, run `/sdd-vault:update-vault`), so that I do not have to remember the setup order.
3. As a user who reran the SDD's own setup in a repo, I want to be told that the vault blocks are gone, so that I can put them back before the next spec.
4. As a user who updated the plugin, I want to be told that a repo's blocks are outdated, so that every repo follows the current rules.
5. As a user who opens a session in the vault folder, I want a short summary of the repos that need attention, so that I see the state of the whole system at once.
6. As a user whose vault is fully up to date, I want no message at all, so that the warning stays meaningful.
7. As an agent writing in an out-of-format repo during a session that started before the problem, I want to be told once, so that I can tell the user without being flooded.
8. As an agent, I want the warning to never block my write, even with `hook-mode: block`, so that a configuration problem I cannot fix does not stop the work.
9. As a user with a repo that has no SDD config at all, I want a message that says to run the SDD's own setup first, so that I fix things in the right order.
10. As a user, I want to run one skill from the vault folder that brings every repo up to date, so that I do not have to rerun the setup repo by repo.
11. As a user, I want `update-vault` to show me, per repo, what it will do before it writes anything, so that I can stop it if something looks wrong.
12. As a user, I want to confirm the whole plan once, so that updating ten repos is not ten prompts.
13. As a user, I want `update-vault` to put back missing blocks without touching anything else in the SDD's files, so that the SDD keeps working as before.
14. As a user, I want `update-vault` to replace outdated blocks with the installed profile's text, so that a plugin update reaches every repo.
15. As a user, I want `update-vault` to refresh the profile section of Note-Conventions after a plugin update, without touching the rest of the note, so that my own edits to it stay.
16. As a user, I want `update-vault` to find repos that are in the vault but not in the Hub, so that new repos are registered without a separate setup run.
17. As a user registering a new repo through `update-vault`, I want to be asked only for the project slug, the first feature and whether to hide its code folders, so that I answer only what cannot be worked out.
18. As a user, I want repos without the SDD listed with their missing steps and otherwise left alone, so that `update-vault` never runs the SDD's skills for me.
19. As a user, I want repos that are already up to date reported as such and not rewritten, so that running `update-vault` twice changes nothing.
20. As a user of a single-repo vault, I want `update-vault` to work in the repo folder, since the repo is the vault.
21. As a user who calls `update-vault` from inside a repo of a vault with several repos, I want it to explain that it runs from the vault folder and stop, so that nothing is written above the session's folder.
22. As a user with a nested repo (for example `services/collector`) listed in the Hub, I want it checked and updated like the others.
23. As a user, I want repos that already chose to show or hide their code folders to keep that choice when `update-vault` runs.
24. As a user outside a vault, I want none of this to run or print anything.

## Implementation Decisions

- **One new module, vault status.** Given a vault, it lists the vault's repos and the state of each one. It is the only new piece of logic: the session-start warning, the write-hook warning and `update-vault` all read it. It also runs from the command line, for the skill and for tests.
- **Which repos belong to the vault:** the folders directly under the vault that are git repos, except `_Hub`, plus the folders listed in the entry note's Projects table (this covers nested repos). In a single-repo vault, the repo is the vault folder.
- **Repo states,** one per repo:
  - **up to date**: the SDD is configured, every block the profile appends is present with the expected text, and the repo is registered in the Hub;
  - **missing blocks**: the SDD is configured but some block of the profile is absent;
  - **outdated blocks**: every block is present but at least one differs from the installed profile's text;
  - **not registered**: the SDD is configured but the entry note does not link the repo's project note;
  - **no SDD**: the SDD's own setup has not run (the existing SDD check fails), with the steps it prints.
  A repo can be both not registered and missing blocks (a brand-new repo); the module reports both.
- **Expected block text** is rendered the way the scaffold renders it, with the repo's own values (project slug and repo note name from the project note, the path to the Hub from the repo's folder). Blocks belong to the plugin; anything the user writes outside the markers is never compared.
- **Session-start warning:** a new SessionStart hook. Inside a repo of a vault, it reports that repo's state when it is not up to date. In the vault folder itself, it reports one line per repo that is not up to date. Up to date, or outside a vault: no output. It always exits 0.
- **Write-hook warning:** the existing note hook also checks the state of the repo that holds the written file and reports it once per repo per session (keyed by the session id the hook receives). It is added as context, never as an error, whatever `hook-mode` says.
- **What every warning says:** the problem in one line and the action: in a vault with several repos, open a session in the vault folder and run `/sdd-vault:update-vault`; in a single-repo vault, run it here. For "no SDD", the SDD's missing steps instead.
- **`update-vault` skill,** separate from `setup-sdd-vault`. It runs only in the vault folder; from inside a repo of a vault with several repos it explains this and stops. Flow: read the vault status, show the plan per repo (put blocks back, update blocks, register, missing SDD steps, up to date), ask for the new repos' project slug, first feature and code-folder choice, ask once to confirm, then apply.
- **Applying reuses the scaffold.** The project mode already rewrites blocks in place and registers the repo without overwriting notes, so putting back or updating blocks and registering a repo are a run of the project mode. The scaffold gains one way to refresh the profile section of Note-Conventions (the text between the profile markers) from the installed profile, leaving the rest of the note alone.
- **Code-folder choice:** asked only for repos being registered; repos already in the vault keep their rule in the snippet as it is.
- **Documentation:** a new item in ADR 0001 (drift detection, warnings never block, `update-vault` runs only from the vault folder), and a line in the README about `update-vault`.

## Testing Decisions

- Tests check behaviour from the outside, through the command line and the files on disk, never internal functions. They build throwaway vaults in the temp folder and run the scripts from the vault folder, as the skill does.
- **Vault status:** every state on a throwaway vault: up to date, a block removed, a block with old text, a repo missing from the Projects table, a repo without `docs/agents/`, a nested repo from the Projects table, a single-repo vault, and a folder outside any vault. Prior art: the code-folders tests.
- **Hooks:** run as Claude Code runs them, with JSON on stdin, and check the context they print and the exit code: session start inside a drifted repo, in the vault folder with two drifted repos, in an up-to-date vault (no output); the write hook warning once per repo per session; `hook-mode: block` still exiting 0 for drift. Prior art: the note hook tests.
- **Scaffold:** refreshing the profile section of Note-Conventions changes only the text between the markers; running the project mode on a repo with an old block replaces it and changes nothing else. Prior art: the scaffold tests.
- **The skill itself** (plan, one confirmation, questions for new repos) is checked with a headless run on a throwaway vault that has a drifted repo, a new repo and a repo without the SDD.

## Out of Scope

- Running the SDD's own setup for the user, in any repo.
- Splitting a single-repo vault into several repos: the steps stay in the setup skill.
- Changing a repo's code-folder choice during an update.
- Moving specs already written to `.scratch/` into `docs/specs/`.
- Detecting edits the user made inside the plugin's blocks as anything other than outdated text.

## Further Notes

- The checks only read files, but the session-start hook runs at every session: it must stay fast, with no scan below each repo's top-level config files.
- The author's first vault, older than the plugin, keeps its own format and is not an sdd-vault vault (no `_Hub/Note-Conventions.md` with `sdd:`), so none of this runs there.

## Tickets

**Status:** 01–05 done

- [x] [[repo-drift-01-vault-status]] · `done`
- [x] [[repo-drift-02-warn-at-session-start]] · `done` · blocked by 01
- [x] [[repo-drift-03-warn-on-write]] · `done` · blocked by 01
- [x] [[repo-drift-04-refresh-note-conventions-profile-section]] · `done`
- [x] [[repo-drift-05-update-vault-skill]] · `done` · blocked by 01, 04
