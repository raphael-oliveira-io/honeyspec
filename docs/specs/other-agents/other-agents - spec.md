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

Matt Pocock's skills run in many agents (Codex, Cursor, Gemini CLI, Copilot), but sdd-vault works fully only in Claude Code.

- Someone who installed the skills with `npx skills` into `.agents/skills/` gets stuck at the setup's SDD check, which asks them to copy the skills into `.claude/skills/`.
- Installing sdd-vault itself with `npx skills` does not work. The setup skill looks for its profiles outside its own folder, so it finds none.
- The vault rules sit in a `CLAUDE.md` that loads Note-Conventions through an `@` import, which other agents do not follow. In a vault of several repos, that file is in the parent folder, above the repo's git root, which Codex never reads.
- Notes written in another agent are never checked. The note hook is a Claude Code PostToolUse hook, and nothing else validates them.

## Solution

Following ADR 0006:

- **Setup and update from any agent.** The setup skill carries its profiles, so both skills work when installed with `npx skills`. `update-vault` still finds the setup scripts in the sibling folder.
- **SDD detection.** The SDD counts as configured when Matt's skills are in any agent's skill folder that the profile lists. The copy step appears only for Claude Code users whose skills sit only in `.agents/skills/`.
- **Rules where the agent reads them.**
  - The vault rules go in whichever of `CLAUDE.md` or `AGENTS.md` holds the SDD's "Agent skills" block, as a plain instruction to read Note-Conventions. The `@` import stays only in `CLAUDE.md`.
  - A vault of several repos gets a root `AGENTS.md` beside its `CLAUDE.md`.
  - When the setup sees `.gemini/`, it says to point Gemini CLI's `context.fileName` at `AGENTS.md`.
- **Validation for any agent.** The setup offers an opt-in git pre-commit hook that runs the note checks on staged notes, and, for Gemini CLI, an `AfterTool` hook adapter. The choice is recorded in Note-Conventions. A trigger missing from a repo is reported as drift, and `update-vault` reinstalls it.
- **Testing.** Gemini CLI is tested end to end on the example vault, and Codex too if the plan allows. The README says which agents are tested and which are expected.

## User Stories

1. As a Codex or Gemini CLI user who installed Matt's skills with `npx skills`, I want the setup to accept them where they are, so that I am not told to copy them into a Claude folder.
2. As a Claude Code user whose skills are only in `.agents/skills/`, I want to be told to copy them into `.claude/skills/`, so that Claude Code can see them.
3. As a user of another agent, I want to install sdd-vault with `npx skills`, so that I get the setup and update skills the same way I got Matt's.
4. As a user who installed with `npx skills`, I want the setup to find its profiles and templates, so that it runs as it does from the plugin.
5. As a user who installed with `npx skills`, I want `update-vault` to find the setup scripts in the sibling folder, so that updates work too.
6. As a Claude Code user, I want the plugin to keep working as before, hooks included, so that nothing regresses.
7. As a user whose SDD block is in `AGENTS.md`, I want the vault rules written there, so that my agent reads them.
8. As a user whose SDD block is in `CLAUDE.md`, I want the vault rules written there, with the `@` import kept, so that Claude Code keeps loading Note-Conventions automatically.
9. As a user of an agent that does not follow `@` imports, I want a plain instruction to read Note-Conventions, so that my agent follows the conventions anyway.
10. As a user running setup or `update-vault` at the root of a vault of several repos, I want a root `AGENTS.md` with the vault rules, so that agents opened there know the vault.
11. As a Codex user working inside one repo, I want that repo's own files to carry everything I need, so that nothing depends on a file above the git root.
12. As a Gemini CLI user, I want the setup to tell me to point `context.fileName` at `AGENTS.md` when it sees `.gemini/`, so that Gemini reads the same instructions.
13. As a Gemini CLI user, I want the plugin never to write a `GEMINI.md`, so that my context settings stay mine.
14. As a user of any agent, I want the setup to offer a pre-commit hook that checks my notes, so that broken notes are caught before they are committed.
15. As a user, I want the pre-commit hook to warn and not block by default, so that a false alarm never stops a commit.
16. As a user with `hook-mode: block`, I want the pre-commit hook to block commits with note errors, so that the strict mode works outside Claude Code too.
17. As a user, I want the pre-commit hook to give the done review and the `status-history` check for tickets whose status changed in the commit, so that those checks work outside Claude Code.
18. As a user with my own pre-commit hook, I want the setup to add its call in a marked block without overwriting mine, so that my hook keeps working.
19. As a user with husky or `core.hooksPath`, I want the setup to show me the line to add and change nothing, so that it does not fight my hook manager.
20. As a Gemini CLI user, I want the setup to offer a hook that checks notes as Gemini writes them, so that I get the same feedback Claude Code users get.
21. As a Gemini CLI user with my own settings, I want the setup to add its hook beside what is there, so that my configuration is kept.
22. As a user, I want the setup to ask before installing any trigger, so that nothing is added to my git or agent configuration without my yes.
23. As a user who clones a repo again, I want the vault status to say that the validation I chose is missing there, so that I notice.
24. As a user, I want `update-vault` to reinstall the triggers I chose, so that one command fixes every repo.
25. As a user, I want the README to say which agents are tested and which are only expected, so that I know what to rely on.
26. As a maintainer, I want a manual checklist for Gemini CLI on the example vault, so that each release is checked on a second agent.

## Implementation Decisions

- **Profile location.** The profiles move inside the setup skill's folder, beside its templates. The profile loader and the plugin both use that location, so the skill folder is self-contained.
- **Sibling scripts.** `update-vault` describes its scripts as the sibling setup skill's scripts, which holds both in the plugin and in an `npx skills` install. No code change beyond its wording.
- **SDD check.** The profile's skill check lists the folders it accepts: `.claude/skills/`, `.agents/skills/`, and the per-agent skill folders `npx skills` uses. Finding all the required skills in any of them counts, and so does the enabled Claude plugin. The copy step is offered only when the skills are found nowhere Claude Code reads but are in `.agents/skills/`, and the step says it is for Claude Code.
- **Rules placement.**
  - **Which file:** the scaffold puts the vault rules in the file that holds the SDD's config block, `CLAUDE.md` or `AGENTS.md`. In a single-repo vault that is the repo's own file. In a vault of several repos, the root gets both `CLAUDE.md` and `AGENTS.md`, each with the same managed block.
  - **The instruction:** the block says, in plain words, to read `_Hub/Note-Conventions.md` before writing notes. Only in `CLAUDE.md` does it add the `@` import.
  - **Drift:** `vault-status` treats the root `AGENTS.md` block like the existing managed blocks, so a missing or outdated one is drift.
- **Gemini context.** When a repo has `.gemini/`, the setup tells the user to set `context.fileName` to `AGENTS.md`, and the README says the same. Nothing is written to Gemini's context settings.
- **Validation script.** One new script with three commands:
  - **`install`:**
    - writes the chosen triggers for a repo;
    - for the pre-commit hook, creates the hook, or adds a marked block to an existing one;
    - when husky or `core.hooksPath` is in use, writes nothing and prints the line to add;
    - for Gemini CLI, adds an `AfterTool` hook matching `write_file|replace` to the repo's Gemini settings, merged with what is there.
  - **`pre-commit`:**
    - runs the note checks on the staged notes, using the same rules as the note hook;
    - adds the done review and the `status-history` check for tickets whose status differs from `HEAD`;
    - prints problems and exits 0, or 1 when `hook-mode: block` and there is an error.
  - **`gemini-hook`:** reads Gemini's hook input, runs the same checks as the Claude note hook (done review included), and writes Gemini's hook output: context for the agent, never blocking, as with Claude.
- **Recording the choice.** Note-Conventions gains `validation: [pre-commit, gemini-hook]`, listing the chosen triggers, or empty. The setup asks once per vault for the pre-commit hook, and per repo for Gemini CLI when it detects `.gemini/` or the user says they use it. Then it runs `install` for each repo.
- **Drift.** `vault-status` reports a repo where a chosen trigger is missing as a new drift kind. `update-vault` fixes it by running `install`.
- **Shared checks.** The pre-commit and Gemini commands call the same check functions as the Claude note hook. Only input and output differ.
- **README.** It lists Claude Code as fully supported, Gemini CLI as tested (and Codex if tested), and the other agents as expected. It gives the minimum Gemini CLI setting for `AGENTS.md`.

## Testing Decisions

- Tests check external behaviour: what each script writes and prints, and how it exits, on throwaway vaults and repos.
- **Scaffold** (prior art: the scaffold tests):
  - **Rules placement:** a repo whose SDD block is in `AGENTS.md` gets the vault rules there, with no `@` import. A repo with the block in `CLAUDE.md` gets them there, with the import.
  - **Root files:** a vault of several repos gets both root files with the same block.
  - **Profiles:** existing tests keep passing with the profiles inside the skill folder.
- **Vault status** (prior art: the vault-status tests):
  - **SDD detection:** skills only in `.agents/skills/` count as configured.
  - **Copy step:** it appears only in the Claude-only case.
  - **Root `AGENTS.md`:** a missing one is drift.
  - **Validation triggers:** a chosen pre-commit or Gemini hook missing from a repo is drift, and a repo matching the choice is up to date.
- **Validation script as a process** (new; follows the hook tests and the real-git helper from done-review ticket 01):
  - **`install`:**
    - creates a pre-commit hook;
    - adds a marked block to an existing one without losing its content;
    - writes nothing under `core.hooksPath` and prints the line;
    - merges the Gemini hook into existing Gemini settings;
    - running it twice changes nothing.
  - **`pre-commit`,** through a real `git commit` in a temp repo:
    - a staged note with a format error warns and the commit succeeds;
    - with `hook-mode: block`, the commit fails;
    - a staged ticket moved to done gets the done review.
  - **`gemini-hook`:** Gemini-shaped input for a note write returns Gemini-shaped output with the same problems the Claude hook reports.
- **Manual:** Gemini CLI end to end on the example vault (setup, a spec and tickets through Matt's skills, the hook firing, `update-vault`) joins the manual test checklist.

## Out of Scope

- Hook adapters for Codex, Cursor, Copilot or other agents.
- A session-start drift warning outside Claude Code.
- Writing `GEMINI.md` or any agent's context settings.
- Relying on a file above a repo's git root for sessions inside the repo.
- Packaging for marketplaces other than the Claude plugin and `npx skills`.

## Further Notes

- Decided in ADR 0006, which amends ADR 0001's definition of "SDD configured" and its rules placement.
- The done review (done-review spec) and the `status-history` check (status-history-and-epics spec) must run through the shared check functions, so the pre-commit and Gemini commands get them without extra work. If those specs land later, their tickets should add the checks there, not in the Claude hook alone.

## Tickets

**Status:** none done → **next: 01**

- [ ] [[other-agents-01-self-contained-setup-skill|01-self-contained-setup-skill]] · `ready-for-agent`
- [ ] [[other-agents-02-sdd-detection-any-agent|02-sdd-detection-any-agent]] · `ready-for-agent`
- [ ] [[other-agents-03-rules-in-the-sdd-file|03-rules-in-the-sdd-file]] · `ready-for-agent`
- [ ] [[other-agents-04-checks-apart-from-claude-io|04-checks-apart-from-claude-io]] · `ready-for-agent`
- [ ] [[other-agents-05-pre-commit|05-pre-commit]] · `ready-for-agent` · blocked by 04
- [ ] [[other-agents-06-gemini-hook-adapter|06-gemini-hook-adapter]] · `ready-for-agent` · blocked by 04, 05
- [ ] [[other-agents-07-validation-choice-and-drift|07-validation-choice-and-drift]] · `ready-for-agent` · blocked by 05, 06
- [ ] [[other-agents-08-readme-and-gemini-checklist|08-readme-and-gemini-checklist]] · `ready-for-agent` · blocked by 01, 02, 03, 07
