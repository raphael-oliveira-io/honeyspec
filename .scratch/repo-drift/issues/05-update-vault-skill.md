# 05: update-vault skill

**What to build:** the `update-vault` skill. It runs only in the vault folder (from inside a repo of a vault with several repos it explains and stops). It reads the vault status, shows the plan per repo (put blocks back, update blocks, register, missing SDD steps, up to date), asks the new repos' project slug, first feature and code-folder choice, asks once to confirm, then applies through the scaffold. Repos without the SDD are listed and left alone; existing repos keep their code-folder choice. Includes the README line, the ADR 0001 item and a plugin version bump. See [the spec](../spec.md).

**Blocked by:** 01, 04

**Status:** done

- [x] A headless run on a throwaway vault with a drifted repo, a new repo and a repo without the SDD shows the plan, asks once and leaves every repo up to date except the one without the SDD
- [x] Running it again reports everything up to date and changes nothing
- [x] Called from inside a repo of a vault with several repos, it explains and writes nothing
- [x] Works in a single-repo vault
- [x] README and ADR 0001 mention it; plugin version bumped and validate passes
