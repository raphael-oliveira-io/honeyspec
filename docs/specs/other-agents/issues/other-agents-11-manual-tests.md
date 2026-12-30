---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-12-29
feature: other-agents
status: ready-for-human
blocked-by: ["[[other-agents-08-readme-and-manual-checklists]]"]
---
# 11: Manual tests before 0.3.0

Back to [[other-agents - spec]]

**What to do:** follow the checklists from ticket 08 in each agent. 0.3.0 is not released until they pass. Every bug found becomes an automated test.

See [[other-agents - spec|the spec]].

- [ ] Codex desktop app
- [ ] Antigravity CLI
- [ ] Claude Code

## Results so far (2026-12-29)

An agent followed the checklists in headless sessions on throwaway repos, with 0.3.0 from `develop`.

- **Claude Code 2.1.358 and Antigravity CLI 1.6.5:** every step passed, except looking at the graph in Obsidian, which needs a person.
- **Claude Code, beyond the checklist:** a vault of two repos, `convert-existing` on an old spec and ticket, `hook-mode: block`, and the repair of a missing root `AGENTS.md` passed too.
- **Codex CLI 0.158.0:** the setup, spec and tickets passed, with Matt's skills installed only for the user. It knows the vault rules from `AGENTS.md`, and `update-vault` put a deleted block back. With the two hooks trusted, the real model received the complaint about a bad note, the hook went quiet once the note was fixed and linked, and the session-start warning appeared after a block was deleted. Without trust, the model received nothing. Trust was set through Codex's configuration interface, so the `/hooks` screen was not seen. Still to do: the desktop app itself.

Found and fixed:
- The conventions gave a glossary link that does not resolve when the repo itself is the vault. Codex followed it to the letter.
- `update-vault` rewrote up-to-date blocks in files with CRLF line endings, and left the endings mixed.
- The Antigravity checklist had the wrong command names: they are `/honeyspec:setup-honeyspec` and `/honeyspec:update-vault`.

Found by hand in Antigravity (2026-12-30) and fixed:
- With Matt's skills installed but their setup not finished, the check said the SDD "is not configured", which reads as "not installed". It now says which of the two is missing.
- The questions came as plain text, and the skill looked finished. The setup skill now ends each one by saying it waits for a typed answer, and the README and the checklists say so too.
- In a folder that is not a git repo, the scaffold wrote a one-repo vault as a vault of several repos, without a warning. It now refuses, and the check says to run `git init -b main`.

Known limit: Codex sometimes writes a file with a shell command, and the hook does not see it. It used `apply_patch` for the spec, the tickets and the glossary.
