---
status: accepted
note-type: adr
project: honeyspec
tags: [adr, honeyspec]
created: 2026-11-20
---

# Agents beyond Claude Code (amends 0001)

Back to [[honeyspec]]

> [!note] Amended
> [[honeyspec-0009-each-agent-package-carries-its-hooks]] changes the tested agents, where the hooks come from and what `validation` holds.

Matt Pocock's skills run in many agents (Codex, Cursor, Gemini CLI, Copilot) through `npx skills`. Most of sdd-vault was already portable: the blocks it appends to `docs/agents/` are what make the SDD's skills write in the vault format, in any agent that runs them, and its scripts are plain Node. Five things tied it to Claude Code:

- the plugin packaging;
- the PostToolUse and SessionStart hooks;
- the `@_Hub/Note-Conventions.md` import in `CLAUDE.md`;
- the SDD check, which required `.claude/skills/`;
- `profiles/` living outside the setup skill's folder, where `npx skills` does not copy it.

## Decisions

### What "works with another agent" guarantees

- **Three levels are guaranteed:**
  - **Writing:** notes come out in the vault format.
  - **Validation:** notes are checked.
  - **Setup and update:** `setup-sdd-vault` and `update-vault` run from that agent.
- **The session-start drift warning is not guaranteed.** It waits for a simple hook point in each agent.

### Which agents

- **Claude Code** stays fully supported through the plugin.
- **Gemini CLI is tested end to end** on the example vault. Codex is tested too, if the author's plan gives access to it.
- **Expected, not promised:** the other agents that read `AGENTS.md` and run `SKILL.md`, the same bar as `npx skills`. The README says exactly this.

### Where the vault rules live

- **The vault rules go in the file that holds the SDD's "Agent skills" block,** `CLAUDE.md` or `AGENTS.md`. It is the file the user's agent already reads. This amends 0001, which wrote them to `CLAUDE.md` only. *Amended by [[honeyspec-0010-observe-mode-details|0010]]: in observe mode they go in `AGENTS.md`.*
- **A plain instruction, not only an import.** The pointer to `_Hub/Note-Conventions.md` is a plain-language instruction that any agent follows. The `@` import stays as an extra only where the file is `CLAUDE.md`.
- **The vault root gets `AGENTS.md` too.** In a vault of several repos, the setup writes `AGENTS.md` beside `CLAUDE.md`, as a managed block with the same content, because the setup and `update-vault` run there. Codex reads `AGENTS.md` only from the git root down, so a session inside a repo depends on the repo's own file and its `docs/agents/` blocks, never on the parent folder.
- **No `GEMINI.md`.** Gemini CLI reads `GEMINI.md` unless `context.fileName` points elsewhere. The plugin does not write a `GEMINI.md`. When the repo has a `.gemini/` folder, the README and the setup say to set `context.fileName` to `AGENTS.md`. Someone already running the SDD in Gemini has solved this for the SDD's own config.

### When the SDD counts as configured

- **Any agent's skill folder counts** (amends 0001). The profile lists the skill folders it accepts: `.claude/skills/`, `.agents/skills/` and the per-agent folders `npx skills` uses. The enabled Claude plugin also counts.
- **The copy step is Claude-only.** "Copy to `.claude/skills/`" is shown only to someone in Claude Code whose skills are only in `.agents/skills/`.

### Validation outside Claude Code

- **The core is the existing by-hand check.** Each agent needs only a trigger for it.
- **A git pre-commit hook is the portable base**, for any agent and for hand edits.
  - It warns by default and blocks only with `hook-mode: block`.
  - It compares the staged files with `HEAD`, so it also gives the done review and the `status-history` check at commit time.
  - The setup asks before installing it.
  - It goes in the repo's `.git/hooks/pre-commit`. When one already exists, the setup adds a call inside a marked block and never overwrites it. When the repo uses husky or `core.hooksPath`, the setup changes nothing and shows the line to add.
- **One hook adapter, for Gemini CLI.**
  - **Offer:** the setup offers it when the repo has `.gemini/` or the user says they use Gemini CLI.
  - **Install:** on a yes, it adds an `AfterTool` hook (`write_file|replace`) to the repo's `.gemini/settings.json`, beside whatever is there.
  - **Behaviour:** the adapter lives in the setup skill's scripts. It only translates Gemini's hook input and output, and runs the same checks as the Claude hook.
- **The choice is recorded and checked for drift.** It is stored as `validation: [pre-commit, gemini-hook]` in the Note-Conventions frontmatter. `vault-status` reports a repo where a chosen trigger is missing, for example after a fresh clone, and `update-vault` reinstalls it.

### Packaging

- **The Claude plugin stays as it is**, hooks included.
- **For `npx skills`, the setup skill is self-contained.** `profiles/` moves into the `setup-sdd-vault` skill folder beside `templates/`, and the plugin points at the same place.
- **`update-vault` finds the scripts in the sibling `setup-sdd-vault` folder.** `npx skills` installs both skills side by side, so that holds in both layouts. Only the wording that names `<plugin>/` changes.

## Considered and rejected

- **Hook adapters for every agent.** Each one tracks a hook API that changes, and Codex's hooks are still experimental. Adapters come one agent at a time, when that agent is tested.
- **Only an instruction asking the agent to run the check.** It depends on the agent remembering.
- **Writing `GEMINI.md`.** The agent's context settings are the user's choice.
- **Relying on a vault-root `AGENTS.md` for sessions inside a repo.** Codex does not read above the git root.

## Consequences

- The setup gains two questions: install the pre-commit hook, and, when Gemini CLI is detected, the Gemini adapter. The Note-Conventions frontmatter gains `validation`.
- `vault-status` gains a drift kind: a chosen validation trigger missing in a repo.
- The SDD check, the scaffold (rules placement, vault-root `AGENTS.md`), `profile.js` paths and the README change.
- Testing on Gemini CLI is manual, on the example vault; its checklist joins the manual test checklist.
