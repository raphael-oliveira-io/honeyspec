// Runs vault-status.js against vaults built by the scaffold, as the hooks and update-vault see them.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const { SCRIPTS, node, makeRepo, makeVault } = require("./vault-helpers");

// The vault's repos and their states, as the status command reports them from the vault folder.
function status(vault) {
  const r = node(vault, "vault-status.js", "--vault", ".", "--json");
  assert.strictEqual(r.status, 0, r.stderr);
  return Object.fromEntries(JSON.parse(r.stdout).map((s) => [s.folder, s]));
}

test("a vault just set up by the scaffold is up to date", () => {
  const vault = makeVault("api", "web");
  const s = status(vault);
  assert.deepStrictEqual(Object.keys(s).sort(), ["api", "web"]);
  assert.deepStrictEqual(s.api.states, ["up-to-date"]);
  assert.deepStrictEqual(s.web.states, ["up-to-date"]);
});

// Drops the honeyspec block from a file, as the SDD's own setup does when it rewrites the file.
function dropBlock(file) {
  fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace(/\n*<!-- honeyspec:begin -->[\s\S]*<!-- honeyspec:end -->\n?/, "\n"));
}

test("a repo whose SDD setup rewrote a config file is missing blocks, and names the file", () => {
  const vault = makeVault("api", "web");
  dropBlock(path.join(vault, "api", "docs", "agents", "domain.md"));
  const s = status(vault);
  assert.deepStrictEqual(s.api.states, ["missing-blocks"]);
  assert.deepStrictEqual(s.api.blocks, ["docs/agents/domain.md"]);
  assert.deepStrictEqual(s.web.states, ["up-to-date"]);
});

test("a block with text from an older profile is outdated", () => {
  const vault = makeVault("api");
  const file = path.join(vault, "api", "docs", "agents", "issue-tracker.md");
  fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace("Obsidian hides folders", "Obsidian used to hide folders"));
  const s = status(vault);
  assert.deepStrictEqual(s.api.states, ["outdated-blocks"]);
  assert.deepStrictEqual(s.api.blocks, ["docs/agents/issue-tracker.md"]);
});

test("a vault with the issue-tracker block from before the representation wording is outdated", () => {
  const vault = makeVault("api");
  const file = path.join(vault, "api", "docs", "agents", "issue-tracker.md");
  const text = fs.readFileSync(file, "utf8");
  const old = text.replace(/They change how the work is written[^\n]*/, "They change where files go and how they are named, never what a skill does.");
  assert.notStrictEqual(old, text);
  fs.writeFileSync(file, old);
  const { states, blocks } = status(vault).api;
  assert.deepStrictEqual([states, blocks], [["outdated-blocks"], ["docs/agents/issue-tracker.md"]]);
});

test("a vault with the ADR numbering rule of 0.2.2 is outdated, and update-vault's commands bring in today's", () => {
  const vault = makeVault("api");
  const domain = path.join(vault, "api", "docs", "agents", "domain.md");
  const conventions = path.join(vault, "_Hub", "Note-Conventions.md");
  const fresh = [domain, conventions].map((f) => fs.readFileSync(f, "utf8"));
  fs.writeFileSync(domain, fresh[0].replace(/To number, .* Frontmatter:/, "To number, find the highest NNNN with the same prefix. Frontmatter:"));
  fs.writeFileSync(conventions, fresh[1].replace(/(in `_Hub\/adr\/`\.) .*/, "$1 Numbering is sequential per prefix."));
  assert.deepStrictEqual(status(vault).api.states, ["outdated-blocks"]);
  assert.deepStrictEqual(status(vault).api.blocks, ["docs/agents/domain.md"]);

  node(vault, "scaffold.js", "conventions", "--vault", ".");
  node(vault, "scaffold.js", "project", "--vault", ".", "--repo", "api", "--project", "api", "--folder", "api");
  assert.deepStrictEqual(status(vault).api.states, ["up-to-date"]);
  for (const [i, f] of [domain, conventions].entries()) {
    const now = fs.readFileSync(f, "utf8");
    assert.strictEqual(now, fresh[i]);
    assert.doesNotMatch(now, /same prefix|per prefix/);
    assert.match(now, /with or without the prefix/);
  }
});

test("a vault without the rule for reading blockers is outdated, and update-vault's command brings it in", () => {
  const vault = makeVault("api");
  const tracker = path.join(vault, "api", "docs", "agents", "issue-tracker.md");
  const fresh = fs.readFileSync(tracker, "utf8");
  assert.match(fresh, /every blocker is `done` or `resolved`, in this repo or another/);
  assert.match(fresh, /A blocker that is `wontfix`, or that you cannot find, still blocks/);
  assert.match(fresh, /anywhere in the vault, not only in this repo/);
  fs.writeFileSync(tracker, fresh.replace(/- \*\*Reading status and blockers:.*\r?\n/, ""));
  assert.deepStrictEqual(status(vault).api.states, ["outdated-blocks"]);
  assert.deepStrictEqual(status(vault).api.blocks, ["docs/agents/issue-tracker.md"]);
  node(vault, "scaffold.js", "project", "--vault", ".", "--repo", "api", "--project", "api", "--folder", "api");
  assert.strictEqual(fs.readFileSync(tracker, "utf8"), fresh);
  assert.deepStrictEqual(status(vault).api.states, ["up-to-date"]);
});

test("a new repo with the SDD set up but not the vault format is missing blocks and not registered", () => {
  const vault = makeVault("api");
  makeRepo(path.join(vault, "web"));
  const s = status(vault);
  assert.deepStrictEqual(s.web.states, ["missing-blocks", "not-registered"]);
  assert.deepStrictEqual(s.api.states, ["up-to-date"]);
});

test("a repo dropped from the entry note's Projects table is not registered", () => {
  const vault = makeVault("api");
  const entry = path.join(vault, "_Hub", "Sys.md");
  fs.writeFileSync(entry, fs.readFileSync(entry, "utf8").replace(/^\| \[\[api\]\].*\r?\n/m, ""));
  assert.deepStrictEqual(status(vault).api.states, ["not-registered"]);
});

test("a repo without the SDD's own setup reports the steps to run", () => {
  const vault = makeVault("api");
  fs.mkdirSync(path.join(vault, "bare", ".git"), { recursive: true });
  const s = status(vault);
  assert.deepStrictEqual(s.bare.states, ["no-sdd"]);
  assert.match(s.bare.steps.join("\n"), /setup-matt-pocock-skills/);
});

test("a nested repo listed in the Projects table is checked", () => {
  const vault = fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-status-"));
  node(vault, "scaffold.js", "hub", "--vault", ".", "--sdd", "mattpocock", "--system", "Sys", "--glossary", "GLOSSARY");
  makeRepo(path.join(vault, "services", "collector"));
  node(vault, "scaffold.js", "project", "--vault", ".", "--repo", "Collector", "--project", "col", "--feature", "f", "--folder", "services/collector");
  const s = status(vault);
  assert.deepStrictEqual(Object.keys(s), ["services/collector"]);
  assert.strictEqual(s["services/collector"].repo, "Collector");
  assert.deepStrictEqual(s["services/collector"].states, ["up-to-date"]);
});

test("a single-repo vault reports its one repo", () => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-status-"));
  makeRepo(repo);
  node(repo, "scaffold.js", "hub", "--vault", ".", "--sdd", "mattpocock", "--system", "Sys", "--glossary", "GLOSSARY");
  node(repo, "scaffold.js", "project", "--vault", ".", "--repo", "App", "--project", "app", "--feature", "f", "--folder", ".");
  const s = status(repo);
  assert.deepStrictEqual(Object.keys(s), ["."]);
  assert.deepStrictEqual(s["."].states, ["up-to-date"]);
});

test("a folder outside any vault reports nothing", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-status-"));
  makeRepo(path.join(dir, "api"));
  const r = node(dir, "vault-status.js", "--vault", ".");
  assert.strictEqual(r.status, 0);
  assert.strictEqual(r.stdout, "");
});

test("each repo carries its project slug, for the scaffold", () => {
  const vault = makeVault("api");
  assert.strictEqual(status(vault).api.project, "api");
});

// Notices about hiding non-note files.
const write = (dir, file, text = "x\n") => {
  fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  fs.writeFileSync(path.join(dir, file), text);
};
const NOTE = "---\nnote-type: note\n---\n# N\n";
const hide = (vault, ...more) => assert.strictEqual(node(vault, "non-notes.js", "hide", "--vault", ".", "--folder", "api", ...more).status, 0);
const excluded = (vault) => JSON.parse(fs.readFileSync(path.join(vault, ".obsidian", "app.json"), "utf8")).userIgnoreFilters;
function hidingVault(...more) {
  const vault = makeVault("api", "web");
  for (const f of ["src/a.js", "tools/a.js", "README.md"]) write(path.join(vault, "api"), f);
  hide(vault, ...more);
  return vault;
}
// With a notice the repo stays up to date, both hooks are silent and convert-existing still plans.
function assertQuiet(vault) {
  assert.deepStrictEqual(status(vault).api.states, ["up-to-date"]);
  const hook = (script, input) => spawnSync(process.execPath, [path.join(SCRIPTS, script)], { encoding: "utf8", cwd: vault, input: JSON.stringify(input) });
  for (const cwd of [vault, path.join(vault, "api")]) assert.strictEqual(hook("session-start.js", { cwd }).stdout, "");
  const file = path.join(vault, "api", "docs", "api.md");
  assert.strictEqual(hook("check-obsidian-note.js", { tool_input: { file_path: file }, session_id: vault }).stdout, "");
  const plan = node(vault, "convert-existing.js", "plan", "--vault", ".", "--folder", "api");
  assert.strictEqual(plan.status, 0, plan.stdout + plan.stderr);
}

test("a repo that has just hidden its files, or hides nothing, has no notice", () => {
  const s = status(hidingVault());
  assert.deepStrictEqual([s.api.notices, s.web.notices], [[], []]);
});

test("a new top-level folder or root file gives the outdated-exclusions notice, and the refresh keeps the keep list", () => {
  const vault = hidingVault("--keep", "tools,README.md");
  write(path.join(vault, "api"), "lib/a.js");
  write(path.join(vault, "api"), "Makefile");
  assert.deepStrictEqual(status(vault).api.notices,
    [{ notice: "outdated-exclusions", add: ["api/lib/", "api/Makefile"], remove: [], keep: ["tools", "README.md"] }]);
  assert.match(node(vault, "vault-status.js", "--vault", ".").stdout, /api \(api\/\): up-to-date\n  outdated-exclusions: to exclude: api\/lib\/, api\/Makefile\n/);
  assertQuiet(vault);

  hide(vault, "--keep", status(vault).api.notices[0].keep.join(","));
  assert.deepStrictEqual(status(vault).api.notices, []);
  assert.ok(excluded(vault).includes("api/lib/"));
  assert.ok(!excluded(vault).some((f) => /tools|README/.test(f)));
});

test("a hidden folder that gains a note gives the notice, and the refresh shows it again", () => {
  const vault = hidingVault();
  write(path.join(vault, "api"), "src/deep/plan.md", NOTE);
  const [notice] = status(vault).api.notices;
  assert.deepStrictEqual([notice.add, notice.remove], [[], ["api/src/"]]);
  assertQuiet(vault);
  hide(vault);
  assert.deepStrictEqual(status(vault).api.notices, []);
  assert.ok(!excluded(vault).includes("api/src/"));
  assert.match(fs.readFileSync(path.join(vault, ".obsidian", "snippets", "honeyspec.css"), "utf8"), /:not\(\[data-path="api\/src"\]\)/);
});

test("a repo that does not hide reports nothing new, and a hidden folder deleted from the disk is no notice", () => {
  const vault = hidingVault();
  write(path.join(vault, "web"), "lib/a.js");
  fs.rmSync(path.join(vault, "api", "tools"), { recursive: true });
  const s = status(vault);
  assert.deepStrictEqual([s.api.notices, s.web.notices], [[], []]);
});

test("a new folder the user already excluded gives no notice", () => {
  const vault = hidingVault();
  const file = path.join(vault, ".obsidian", "app.json");
  const app = JSON.parse(fs.readFileSync(file, "utf8"));
  app.userIgnoreFilters.push("api/dist/");
  fs.writeFileSync(file, JSON.stringify(app));
  write(path.join(vault, "api"), "dist/a.js");
  assert.deepStrictEqual(status(vault).api.notices, []);
});

test("a repo on the older hide gets its own notice and stays up to date", () => {
  const vault = hidingVault();
  const css = path.join(vault, ".obsidian", "snippets", "honeyspec.css");
  fs.writeFileSync(css, fs.readFileSync(css, "utf8").replace(/.*honeyspec:record.*\n/, ""));
  assert.deepStrictEqual(status(vault).api.notices, [{ notice: "older-hide" }]);
  assert.match(node(vault, "vault-status.js", "--vault", ".").stdout, /older-hide: it hides only folders/);
  assertQuiet(vault);
});
