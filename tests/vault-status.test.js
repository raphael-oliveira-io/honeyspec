// Runs vault-status.js against vaults built by the scaffold, as the hooks and update-vault see them.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const { node, makeRepo, makeVault } = require("./vault-helpers");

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
