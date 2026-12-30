---
note-type: adr
project: honeyspec
status: accepted
tags: [adr, honeyspec]
created: 2026-12-29
---
# Each agent's package carries its own hooks, and Antigravity CLI replaces Gemini CLI (amends 0006)

Back to [[honeyspec]]

[[honeyspec-0006-agents-beyond-claude-code]] planned one hook adapter, for Gemini CLI, installed by the setup into each repo's `.gemini/settings.json`. Two things changed. Codex and Antigravity can install a plugin that brings its own hooks, so nothing has to be written into each repo. And Gemini CLI stopped serving personal Google accounts on 2026-06-18, with Antigravity CLI (`agy`) as Google's replacement, so the author can no longer test it.

## Decisions

- **Hooks come with the package.** Claude Code, Codex and Antigravity each get a manifest and a hooks file in this repo, and all of them run the same check functions. The setup writes no agent hooks into a repo.
- **The session-start warning comes with them.** 0006 left it out until each agent had a simple hook point. All three have one.
- **Tested agents:** Claude Code, Codex (in the desktop app) and Antigravity CLI. A release waits for the manual test of each.
- **Gemini CLI has no package.** The extension built for it is removed before any release. It joins the agents that install with `npx skills`, which are expected to work and have no automatic note check.
- **`hook-mode: block` applies where the agent allows it.** Claude Code and Codex get the problems as a blocking error. Antigravity ignores a failing hook, so there the check only warns.
- **The pre-commit hook stays, as the portable base** for the other agents and for edits by hand. It is the only trigger the setup offers, so `validation` holds `[pre-commit]` or nothing.
- **The pre-commit hook runs a copy of the scripts kept in the repo's git directory.** An old copy is drift, and `update-vault` renews it.

## Considered and rejected

- **Letting Antigravity convert the Claude plugin or the Gemini extension.** `agy plugin install` accepts both and reports the hooks as installed, but copies them in the other agent's format, which is not the one Antigravity documents.
- **Keeping the Gemini extension as untested.** It needs its own build script, release workflow and test, for an agent the author cannot run.
- **Pointing the pre-commit hook at the plugin's folder.** That folder can change with each plugin update, and the hook would then stop working.

## Consequences

- One repo carries several manifests, and their versions must match.
- An agent whose hook format differs needs a translation of input and output, never its own checks.
- The per-repo Gemini question and the `gemini-hook` value of `validation` from 0006 are dropped.
