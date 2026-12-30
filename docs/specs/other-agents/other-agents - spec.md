---
note-type: spec
project: honeyspec
tags: [spec, honeyspec]
created: 2026-11-20
feature: other-agents
status: ready-for-agent
---
# Agents beyond Claude Code

Back to [[honeyspec]]

## Problem Statement

This describes version 0.2.x, before this feature.

Matt Pocock's skills run in many agents (Codex, Antigravity CLI, Cursor, Copilot), but Honeyspec worked fully only in Claude Code.

- Someone who installed the skills with `npx skills` into `.agents/skills/` gets stuck at the setup's SDD check, which asks them to copy the skills into `.claude/skills/`.
- Installing Honeyspec itself with `npx skills` does not work. The setup skill looks for its profiles outside its own folder, so it finds none.
- The vault rules sit in a `CLAUDE.md` that loads Note-Conventions through an `@` import, which other agents do not follow. In a vault of several repos, that file is in the parent folder, above the repo's git root, which Codex never reads.
- Notes written in another agent are never checked. The note hook is a Claude Code PostToolUse hook, and nothing else validates them.

## Solution

Following [[honeyspec-0006-agents-beyond-claude-code]], as amended by [[honeyspec-0009-each-agent-package-carries-its-hooks]]:

- **Setup and update from any agent.** The setup skill carries its profiles, so the skills work when installed with `npx skills`. `update-vault` finds the setup scripts in the sibling folder.
- **SDD detection.** The SDD counts as configured when Matt's skills are where the running agent reads them: in the repo, or, outside Claude Code, installed for the user. The copy step appears only for Claude Code users whose skills sit only in `.agents/skills/`.
- **Rules where the agent reads them.**
  - The vault rules go in whichever of `CLAUDE.md` or `AGENTS.md` holds the SDD's "Agent skills" block, as a plain instruction to read Note-Conventions. Claude Code also gets them through `@` imports in `CLAUDE.md`.
  - A vault of several repos gets a root `AGENTS.md` beside its `CLAUDE.md`.
- **Hooks in each agent's package.** Claude Code, Codex and Antigravity CLI each install a package from this repo that brings the note check and the session-start warning.
- **Pre-commit for everything else.** The setup offers an opt-in git pre-commit hook that runs the note checks on staged notes. The choice is recorded in Note-Conventions. A missing or old hook is reported as drift, and `update-vault` reinstalls it.
- **Testing.** Claude Code, Codex (in the desktop app) and Antigravity CLI are each tested by hand with a checklist of their own.

### Releases

- **0.3.0:** everything except the pre-commit hook. It waits for the manual tests in the Codex app and Antigravity CLI.
- **The next version:** the pre-commit hook and its choice in the setup (tickets 05 and 07).

## User Stories

1. As a user of another agent who installed Matt's skills with `npx skills`, I want the setup to accept them where they are, so that I am not told to copy them into a Claude folder.
2. As a user of another agent who installed Matt's skills for my user, I want the setup to accept them, so that I am not told to install them again.
3. As a Claude Code user whose skills are only in `.agents/skills/`, I want to be told to copy them into `.claude/skills/`, so that Claude Code can see them.
4. As a user of another agent, I want to install Honeyspec with `npx skills`, so that I get its skills the same way I got Matt's.
5. As a user who installed with `npx skills`, I want the setup and `update-vault` to find their scripts, profiles and templates, so that they run as they do from the plugin.
6. As a Claude Code user, I want the plugin to keep working as before, hooks included, so that nothing regresses.
7. As a Codex user, I want to install Honeyspec as a plugin with its hooks, so that my notes are checked as Codex writes them.
8. As a Codex app user, I want to be told where to review and trust the plugin's hooks, so that they are not silently skipped.
9. As an Antigravity CLI user, I want to install Honeyspec from GitHub with hooks that fire, so that I get the same feedback Claude Code users get.
10. As a user whose SDD block is in `AGENTS.md`, I want the vault rules written there, so that my agent reads them.
11. As a Claude Code user whose SDD block is in `AGENTS.md`, I want `CLAUDE.md` to import both that file and Note-Conventions, so that the conventions keep loading automatically.
12. As a user whose SDD block is in `CLAUDE.md`, I want the vault rules written there, with the `@` import kept, so that nothing changes for me.
13. As a user of an agent that does not follow `@` imports, I want a plain instruction to read Note-Conventions, so that my agent follows the conventions anyway.
14. As a user with an existing vault, I want `update-vault` to put the rules where my agent reads them, so that I do not have to set the vault up again.
15. As a user running setup or `update-vault` at the root of a vault of several repos, I want a root `AGENTS.md` with the vault rules, so that agents opened there know the vault.
16. As a user working inside one repo, I want that repo's own files to carry everything I need, so that nothing depends on a file above the git root.
17. As a Gemini CLI user, I want to be told to point `context.fileName` at `AGENTS.md`, and never to have a `GEMINI.md` written, so that my context settings stay mine.
18. As a user of any agent, I want the setup to offer a pre-commit hook that checks my notes, and to install nothing without my yes, so that broken notes are caught before they are committed.
19. As a user, I want the pre-commit hook to warn and not block by default, so that a false alarm never stops a commit.
20. As a user with `hook-mode: block`, I want the pre-commit hook to block commits with note errors, so that the strict mode works in every agent.
21. As a user, I want the pre-commit hook to give the done review and the `status-history` check for tickets whose status changed in the commit, so that those checks work without an agent hook.
22. As a user with my own pre-commit hook, I want the setup to add its call in a marked block without overwriting mine, so that my hook keeps working.
23. As a user with husky or `core.hooksPath`, I want the setup to show me the line to add and change nothing, so that it does not fight my hook manager.
24. As a user, I want the pre-commit hook to keep working after the plugin updates, so that a commit never fails because a folder moved.
25. As a user who clones a repo again, I want the vault status to say that the validation I chose is missing there, and `update-vault` to reinstall it, so that one command fixes every repo.
26. As a user, I want the README to say which agents are tested and which are only expected, so that I know what to rely on.
27. As a maintainer, I want a manual checklist in English for each tested agent, so that each release is checked the same way in all of them.

## Implementation Decisions

- **Profile location.** The profiles live inside the setup skill's folder, beside its templates, so the skill folder is self-contained.
- **Sibling scripts.** `update-vault` describes its scripts as the sibling setup skill's scripts, which holds both in a plugin and in an `npx skills` install.
- **SDD check.**
  - The setup says which kind of agent runs it: Claude Code or another.
  - Claude Code counts skills in `.claude/skills/` or the enabled plugin. Other agents count any folder the profile lists.
  - When the skills are not in the repo, the agent looks at the skills available in its session, and outside Claude Code also in its user-level skill folders, because some agents do not list the skills that only the user can call. In Claude Code they must carry the plugin's prefix. In another agent, the required skills count with or without a prefix.
  - The copy step is offered only in Claude Code, when the skills are in `.agents/skills/` and nowhere Claude Code reads.
- **Rules placement.**
  - **Which file:** in a single-repo vault, the scaffold puts the vault rules in the file that holds the SDD's config block, `CLAUDE.md` or `AGENTS.md`. In a vault of several repos, each repo's block already goes in that file, and the vault's root gets both `CLAUDE.md` and `AGENTS.md`.
  - **The instruction:** the rules say, in plain words, to read `_Hub/Note-Conventions.md` before writing notes. `AGENTS.md` never gets an `@` import.
  - **Claude Code beside `AGENTS.md`:** `CLAUDE.md` holds two imports, `@AGENTS.md` and `@_Hub/Note-Conventions.md`. It is created when missing. An existing one keeps its content and gains only the import it lacks, in a marked block. A repo that keeps the file at `.claude/CLAUDE.md` gets them there, with paths relative to it.
  - **Drift:** `vault-status` reports the vault rules when they are missing, outdated or in the wrong file, in a single-repo vault and at the root of a vault of several repos. `update-vault` fixes them, and removes the old block from `CLAUDE.md` when it moves the rules to `AGENTS.md`.
- **Gemini context.** When a repo has `.gemini/`, the setup tells the user to set Gemini CLI's `context.fileName` to `AGENTS.md`, and the README says the same. Nothing is written to Gemini's settings. Antigravity CLI reads `AGENTS.md` by itself.
- **Shared checks.** The check functions take a file and return problems and context. Every hook and the pre-commit command call them, and only input and output differ.
- **Codex package.** `.codex-plugin/plugin.json` points at the shared skills and at `hooks/codex-hooks.json`. The hook reads every note from an `apply_patch`, and skips deleted ones.
- **Antigravity package.** `.antigravity-plugin/plugin.json` and a `hooks.json` at the repo's root, which is the only place Antigravity reads a plugin's hooks from.
  - **Commands** use paths relative to the plugin's root, because Antigravity runs them from there.
  - **`PostToolUse`:** the written file is in `toolCall.args`. The only documented way to answer is `overwriteResult`, which replaces the tool's result, so the hook returns the original result followed by the problems. With nothing to say it returns `{}`. This needs `agy` 1.5.22 or later.
  - **`SessionStart`:** the warning goes back through `injectSteps`.
  - **Blocking:** Antigravity ignores a hook that fails, so `hook-mode: block` only warns there.
- **Gemini CLI package.** Removed: the build script, its test, its `package.json` command and the release workflow.
- **Validation script** (next version). One new script with two commands:
  - **`install`:**
    - copies the scripts and profiles it needs into the repo's git directory, so a plugin update cannot break the hook;
    - creates the pre-commit hook, or adds a marked block to an existing one, right after its first line;
    - when husky or `core.hooksPath` is in use, does not change the hooks and prints the line to add. The same goes for a hook that is a link, is not a shell script, is not executable (Linux and macOS) or has damaged markers.
  - **`pre-commit`:**
    - runs the note checks on the staged notes, using the same rules as the note hook;
    - adds the done review and the `status-history` check for tickets whose status differs from `HEAD`;
    - prints problems and lets the commit go on, or stops it when `hook-mode: block` and there is an error.
- **Pre-commit details** (grilled on 2026-12-30, see [Further Notes](#further-notes)).
  - **Staged version.** The note, the spec's checklist and the repo's other notes are read as the commit will hold them, so a fix that was not staged does not hide a problem. Files git does not track do not count. Settings (`validation`, `hook-mode`, `sdd`) and other repos' notes are read from disk.
  - **A permanent line.** The hook holds one line, which calls `<git common dir>/honeyspec/pre-commit` and does nothing when that file is absent. People commit it in shared husky hooks, where no update reaches it, so neither the line nor the path may change. Everything else goes in the called file.
  - **A broken tool never stops a commit.** Without Node, or when the check crashes, one message is printed and the commit goes on, also with `hook-mode: block`. The script uses an exit code of its own for "stop", because Node exits 1 on a crash.
  - **The copy** holds only the scripts the check loads and each `profile.json`, with a `package.json` that keeps them running in a repo of ES modules.
  - **Merges.** When a conflicted merge is committed, notes that are the same as in the other branch are not checked.
  - **Where it installs.** Every project of the vault, and `_Hub` when it is a repo of its own. Never in a folder that is not a repo of its own, or whose git directory is outside the vault.
- **Recording the choice** (next version). Note-Conventions gains `validation: [pre-commit]`, or an empty list. A script writes it.
  - **Asked once per vault,** while the field is absent: by the setup, and by `update-vault` in a vault set up before the question existed. A repo added to a vault that said yes gets the hook without a new question.
  - **Off** means an empty list or no field. Installed hooks read the field and do nothing, so there is no uninstall command.
- **Validation drift** (next version). `vault-status` reports a repo where the chosen hook is missing or its copy of the scripts is old (`missing-validation`, `outdated-validation`). `update-vault` fixes it by running `install`.
  - **Old means different content,** unless the copy comes from a newer version, so two agents with different plugin versions do not undo each other. The version is in the setup skill's `package.json`, because `npx skills` copies no plugin manifest.
  - **When the line is added by hand,** only the copy is checked. Nobody can tell for sure whether the line is there, and a warning that cannot be cleared would show in every session.
  - **Converting existing files** does not depend on it.
- **README.** It lists Claude Code, the Codex app and Antigravity CLI as tested, GitHub Copilot as packaged but not yet tested with a real account, and the other agents, Gemini CLI included, as expected through `npx skills` with no automatic check.

## Testing Decisions

- Tests check external behaviour: what each script writes and prints, and how it exits, on throwaway vaults and repos.
- **Scaffold** (prior art: the scaffold tests):
  - **Rules placement:** a repo whose SDD block is in `AGENTS.md` gets the vault rules there with no `@` import, and a `CLAUDE.md` with the two imports. A repo with the block in `CLAUDE.md` gets the rules there, with the import.
  - **Root files:** a vault of several repos gets both root files with the same rules, and the import only in `CLAUDE.md`.
  - **Self-contained:** a copy of only the skill folders scaffolds a vault.
- **SDD check** (prior art: the check-sdd tests): skills in `.agents/skills/` count for another agent, user-level skills count for another agent with no prefix, and the copy step appears only for Claude Code.
- **Vault status** (prior art: the vault-status tests): vault rules that are missing, outdated or in the wrong file are drift, and so is a missing root `AGENTS.md`.
- **Hooks as a process** (prior art: the note hook tests): input shaped like each agent's returns output shaped like that agent's, with the same problems the Claude hook reports.
- **Manifests:** every agent's manifest has the same name and version, and every hook command runs a script that exists.
- **Validation script as a process** (next version; uses the real-git helper from done-review ticket 01):
  - **`install`:**
    - creates a pre-commit hook;
    - adds a marked block to an existing one without losing its content;
    - under `core.hooksPath`, leaves the hooks alone and prints the line;
    - running it twice changes nothing;
    - the hook still works after the folder it was installed from is gone.
  - **`pre-commit`,** through a real `git commit` in a temp repo:
    - a staged note with a format error warns and the commit succeeds;
    - with `hook-mode: block`, the commit fails;
    - a staged ticket moved to done gets the done review.
- **Manual:** one checklist in English per tested agent, with the setup, a spec and tickets through Matt's skills, the hook firing on a bad note, and `update-vault`. Automated tests cannot show that an agent fires the hook.

## Out of Scope

- Hooks for agents other than Claude Code, Codex, Antigravity CLI and GitHub Copilot ([[other-agents-12-copilot-package|ticket 12]]).
- The note check in VS Code's deprecated Local harness.
- A Gemini CLI extension.
- Writing `GEMINI.md` or any agent's context settings.
- Relying on a file above a repo's git root for sessions inside the repo.
- Submitting the plugin to Codex's or Antigravity's public directory.

## Further Notes

- Decided in ADR 0006, which amends ADR 0001's definition of "SDD configured" and its rules placement, and in ADR 0009, which amends 0006.
- Reviewed on 2026-12-29 against the code already on the `other-agents` branch (0.3.0). Most of it had been built before the review.
- Tickets 05 and 07 were grilled on 2026-12-30. Raphael was away and asked for it, so a subagent answered in their place. The questions, answers and reasons are in the tickets.
- Checked on 2026-12-29 with `agy` 1.4.12: `agy plugin install` accepts the Claude plugin and reports its hooks as installed, but copies them in Claude's format. A scratch copy with the Antigravity package described above passed `agy plugin validate` and installed. Later that day, with `agy` 1.6.5, the package's two hooks reached the agent in a real session.
- The done review (done-review spec) and the `status-history` check (status-history-and-epics spec) must run through the shared check functions, so every agent's hook and the pre-commit command get them without extra work. If those specs land later, their tickets should add the checks there, not in the Claude hook alone.

## Tickets

**Status:** 01–10 done → **next: 11**

- [x] [[other-agents-01-self-contained-setup-skill|01-self-contained-setup-skill]] · `done`
- [x] [[other-agents-02-sdd-detection-any-agent|02-sdd-detection-any-agent]] · `done`
- [x] [[other-agents-03-rules-in-the-sdd-file|03-rules-in-the-sdd-file]] · `done`
- [x] [[other-agents-04-checks-apart-from-claude-io|04-checks-apart-from-claude-io]] · `done`
- [x] [[other-agents-05-pre-commit|05-pre-commit]] · `done`
- [x] [[other-agents-06-antigravity-package|06-antigravity-package]] · `done`
- [x] [[other-agents-07-validation-choice-and-drift|07-validation-choice-and-drift]] · `done`
- [x] [[other-agents-08-readme-and-manual-checklists|08-readme-and-manual-checklists]] · `done`
- [x] [[other-agents-09-codex-package|09-codex-package]] · `done`
- [x] [[other-agents-10-remove-gemini-extension|10-remove-gemini-extension]] · `done`
- [ ] [[other-agents-11-manual-tests|11-manual-tests]] · `ready-for-human`
- [ ] [[other-agents-12-copilot-package|12-copilot-package]] · `ready-for-human` · waits for a test with a real account
- [ ] [[other-agents-13-done-review-at-commit|13-done-review-at-commit]] · `ready-for-agent` · blocked by 05 and done-review 01
