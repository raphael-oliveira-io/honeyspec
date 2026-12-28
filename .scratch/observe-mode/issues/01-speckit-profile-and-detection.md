# 01: speckit profile and Spec Kit detection

**What to build:** a vault can name Spec Kit as its SDD.
- **Mode field:** profiles gain a `mode` field. A missing mode means steer, and Matt's profile states `mode: steer`.
- **The `speckit` profile:** `mode: observe`, feature folders `specs/*/`, the files that belong to a feature, and the "SDD configured" files. Those are `.specify/init-options.json`, `.specify/memory/constitution.md`, the spec, plan and tasks templates, `.specify/scripts/`, and the `speckit-specify`, `speckit-plan`, `speckit-tasks` and `speckit-implement` skills.
- **Detection:** vault status reports a repo with those files as configured, and lists what is missing otherwise.

See [the spec](../spec.md).

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] A hand-built Spec Kit fixture counts as configured in vault status
- [ ] A fixture missing the constitution reports that step
- [ ] Matt's profile behaves exactly as before
