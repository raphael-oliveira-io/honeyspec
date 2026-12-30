// Hand-built Spec Kit repos: what `specify init` and the /speckit-* commands leave, without installing Spec Kit.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { node } = require("./vault-helpers");

const CONFIG = [".specify/init-options.json", ".specify/memory/constitution.md", ".specify/templates/spec-template.md",
  ".specify/templates/plan-template.md", ".specify/templates/tasks-template.md", ".specify/scripts/bash/common.sh"];

const read = (...p) => fs.readFileSync(path.join(...p), "utf8");

function write(dir, files) {
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
}

const TASKS = `---
description: "Task list template for feature implementation"
---

# Tasks: Add item

- \`- [ ] T000\` is the format, and so is this:

\`\`\`text
- [ ] T999 not a task
\`\`\`

## Phase 1: Setup (Shared Infrastructure)

- [X] T001 Create project structure
- [x] T002 [P] Configure linting

## Phase 2: User Story 1 - Add | list (Priority: P1)

### Tests for User Story 1

- [X] T003 [P] [US1] Contract test
- [ ] T004 [US1] Service in src/service.py (depends on T003)

## Dependencies & Execution Order

- Setup first
`;

// The files of one feature, as Spec Kit's templates write them: no frontmatter, no Back to line, a relative link.
const feature = (name, extra = {}) => ({
  [`specs/${name}/spec.md`]: "# Feature Specification: Add item\n",
  [`specs/${name}/plan.md`]: `# Implementation Plan: Add item\n\n**Branch**: \`${name}\` | **Spec**: [spec.md](./spec.md)\n`,
  [`specs/${name}/tasks.md`]: TASKS,
  [`specs/${name}/checklists/requirements.md`]: "# Requirements\n\n- [x] Feature: [spec.md](../spec.md)\n",
  [`specs/${name}/contracts/api.yaml`]: "openapi: 3.1.0\n",
  ...extra,
});

function makeSpecKitRepo(dir, files = {}) {
  fs.mkdirSync(path.join(dir, ".git"), { recursive: true });
  write(dir, { ...Object.fromEntries(CONFIG.map((f) => [f, `# ${f}\n`])), ...files });
}

// A vault for Spec Kit written by hand, holding only what the scripts read.
function handVault(repos, sdd = "speckit") {
  const vault = fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-observe-"));
  const note = (type, project, tags, body) => `---\nnote-type: ${type}\nproject: ${project}\ntags: [${tags}]\ncreated: 2026-12-30\n---\n${body}`;
  write(vault, {
    ".obsidian/app.json": "{}",
    "_Hub/Note-Conventions.md": note("hub", "system", "hub", "# Note-Conventions\n\nBack to [[Sys]]\n").replace("project:", `sdd: ${sdd}\nproject:`),
    "_Hub/Sys.md": note("hub", "system", "hub, moc", `# Sys\n\n- [[Note-Conventions]]\n${Object.keys(repos).map((r) => `- [[${r}]]\n`).join("")}`),
  });
  for (const [r, files] of Object.entries(repos)) {
    makeSpecKitRepo(path.join(vault, r), { [`docs/${r}.md`]: note("project", r, "project", `# ${r}\n\nBack to [[Sys]]\n\n- [[${r} - specs]]\n`), ...files });
  }
  return vault;
}

const status = (vault) => Object.fromEntries(JSON.parse(node(vault, "vault-status.js", "--vault", ".", "--json").stdout).map((s) => [s.folder, s]));

module.exports = { CONFIG, TASKS, read, write, feature, makeSpecKitRepo, handVault, status };

// A vault set up by the scaffold, as the setup skill runs it. With one repo named ".", the repo is the vault.
function observeVault(repos, before = () => {}) {
  const vault = fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-observe-"));
  for (const [r, files] of Object.entries(repos)) makeSpecKitRepo(path.join(vault, r), files);
  before(vault);
  const run = (...argv) => {
    const s = node(vault, "scaffold.js", ...argv);
    if (s.status !== 0) throw new Error(s.stdout + s.stderr);
    return s.stdout;
  };
  const out = [run("hub", "--vault", ".", "--sdd", "speckit", "--system", "Sys")];
  for (const r of Object.keys(repos)) out.push(run("project", "--vault", ".", "--repo", r === "." ? "App" : r, "--project", r === "." ? "app" : r, "--folder", r));
  return { vault, out: out.join("\n") };
}
module.exports.observeVault = observeVault;
