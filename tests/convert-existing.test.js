// Runs the conversion script as the skill does, from the vault folder, on projects with files from before the setup.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const { node, makeRepo, makeVault, commitAll } = require("./vault-helpers");

function write(dir, rel, text) {
  const file = path.join(dir, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return file;
}

// One of each existing file, as the SDD wrote them before the vault.
function addExisting(repo) {
  write(repo, ".scratch/login/spec.md", "# Login\n\nStatus: ready-for-agent\n");
  write(repo, ".scratch/login/map.md", "# Login map\n");
  write(repo, ".scratch/login/issues/01-form.md", "# 01: Form\n\n**Status:** done\n");
  write(repo, "docs/adr/0001-use-cookies.md", "---\nstatus: accepted\n---\n\n# Use cookies\n");
  write(repo, "GLOSSARY.md", "# App\n\n**Session**:\nA signed-in visit.\n");
}

const plan = (vault, folder, ...more) => node(vault, "convert-existing.js", "plan", "--vault", ".", "--folder", folder, ...more);

function planJson(vault, folder) {
  const r = plan(vault, folder, "--json");
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  return JSON.parse(r.stdout);
}

test("the plan gives each existing file's kind, current path and new path", () => {
  const vault = makeVault("api");
  addExisting(path.join(vault, "api"));
  commitAll(path.join(vault, "api"), "2026-01-10T12:00:00Z");
  const p = planJson(vault, "api");
  assert.deepStrictEqual(p.convert.map((f) => [f.type, f.from, f.to]), [
    ["spec", ".scratch/login/spec.md", "docs/specs/login/login - spec.md"],
    ["map", ".scratch/login/map.md", "docs/specs/login/login - map.md"],
    ["ticket", ".scratch/login/issues/01-form.md", "docs/specs/login/issues/login-01-form.md"],
    ["adr", "docs/adr/0001-use-cookies.md", "docs/adr/api-0001-use-cookies.md"],
    ["glossary", "GLOSSARY.md", "GLOSSARY.md"],
  ]);
  assert.deepStrictEqual(p.notConverted, []);
  assert.deepStrictEqual(p.refusals, []);
});

// Every file under dir with its content and last change, to show that nothing was touched.
function snapshot(dir) {
  return fs.readdirSync(dir, { recursive: true }).filter((f) => fs.statSync(path.join(dir, f)).isFile()).sort()
    .map((f) => [f, fs.readFileSync(path.join(dir, f), "base64"), fs.statSync(path.join(dir, f)).mtimeMs]);
}

function makeSingleRepoVault() {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-convert-"));
  makeRepo(repo);
  node(repo, "scaffold.js", "hub", "--vault", ".", "--sdd", "mattpocock", "--system", "Sys", "--glossary", "GLOSSARY");
  node(repo, "scaffold.js", "project", "--vault", ".", "--repo", "App", "--project", "app", "--feature", "f", "--folder", ".");
  return repo;
}

test("the plan writes nothing, in a vault of several repos and in a single-repo vault", () => {
  const several = makeVault("api", "web");
  const single = makeSingleRepoVault();
  for (const [vault, folder] of [[several, "api"], [single, "."]]) {
    addExisting(path.join(vault, folder));
    commitAll(path.join(vault, folder), "2026-01-10T12:00:00Z");
    const before = snapshot(vault);
    assert.strictEqual(planJson(vault, folder).convert.length, 5);
    assert.strictEqual(plan(vault, folder).status, 0);
    assert.deepStrictEqual(snapshot(vault), before);
  }
});

test("a single-repo vault names files with the project's slug and ignores the Hub", () => {
  const repo = makeSingleRepoVault();
  addExisting(repo);
  const p = planJson(repo, ".");
  assert.ok(p.convert.some((f) => f.to === "docs/adr/app-0001-use-cookies.md"));
  assert.ok(!p.convert.some((f) => f.from.startsWith("_Hub/")));
});

test("only the chosen project is planned", () => {
  const vault = makeVault("api", "web");
  addExisting(path.join(vault, "web"));
  assert.deepStrictEqual(planJson(vault, "api").convert, []);
});

test("without --json the plan is printed for a person", () => {
  const vault = makeVault("api");
  addExisting(path.join(vault, "api"));
  write(vault, "api/.scratch/todo.txt", "x");
  const out = plan(vault, "api").stdout;
  assert.match(out, /^api \(api\/\): 5 to convert/);
  assert.match(out, /ticket \(1\):\n {2}\.scratch\/login\/issues\/01-form\.md → docs\/specs\/login\/issues\/login-01-form\.md \(created \d{4}-\d\d-\d\d, status done\)/);
  assert.match(out, /GLOSSARY\.md → same name \(created \d{4}-\d\d-\d\d\)/);
  assert.match(out, /Cannot be applied yet:\nNot in git/);
  assert.match(out, /Not converted, left where they are \(1\):\n {2}\.scratch\/todo\.txt/);
});

test("`created` is the oldest of the first commit and the dates on disk", () => {
  const vault = makeVault("api");
  const repo = path.join(vault, "api");
  addExisting(repo);
  commitAll(repo, "2025-03-10T12:00:00Z");
  // Changed again later: the first commit still counts.
  fs.appendFileSync(path.join(repo, ".scratch/login/spec.md"), "\nMore.\n");
  commitAll(repo, "2025-06-20T12:00:00Z");
  const old = new Date("2024-11-05T12:00:00Z");
  fs.utimesSync(path.join(repo, ".scratch/login/issues/01-form.md"), old, old);
  const created = Object.fromEntries(planJson(vault, "api").convert.map((f) => [f.type, f.created]));
  assert.strictEqual(created.spec, "2025-03-10", "the commit is older than the disk");
  assert.strictEqual(created.ticket, "2024-11-05", "the disk is older than the commit");
});

test("a `created` the file already has is kept", () => {
  const vault = makeVault("api");
  write(vault, "api/docs/adr/0002-x.md", "---\nstatus: accepted\ncreated: 2020-02-03\n---\n# X\n");
  assert.strictEqual(planJson(vault, "api").convert[0].created, "2020-02-03");
});

test("files already in the format are neither converted nor reported", () => {
  const vault = makeVault("api");
  const fm = (type) => `---\nnote-type: ${type}\nproject: api\nstatus: accepted\ntags: [${type}, api]\ncreated: 2026-01-01\n---\n# X\n\nBack to [[api]]\n`;
  write(vault, "api/docs/adr/api-0001-x.md", fm("adr"));
  write(vault, "api/GLOSSARY.md", fm("glossary"));
  const p = planJson(vault, "api");
  assert.deepStrictEqual([p.convert, p.notConverted], [[], []]);
  assert.match(plan(vault, "api").stdout, /nothing to convert/);
});

test("a file with its new name but no frontmatter is listed, keeping its name", () => {
  const vault = makeVault("api");
  write(vault, "api/docs/adr/api-0001-x.md", "# X\n");
  const [f] = planJson(vault, "api").convert;
  assert.deepStrictEqual([f.type, f.from, f.to], ["adr", "docs/adr/api-0001-x.md", "docs/adr/api-0001-x.md"]);
});

test("files the older layout does not name are listed as not converted", () => {
  const vault = makeVault("api");
  const rels = [".scratch/login/issues/notes.md", ".scratch/login/sketch.png", ".scratch/todo.md", "docs/adr/README.md"];
  for (const rel of rels) write(vault, `api/${rel}`, "x");
  const p = planJson(vault, "api");
  assert.deepStrictEqual(p.convert, []);
  assert.deepStrictEqual(p.notConverted, rels);
});

function refused(vault, folder) {
  const r = plan(vault, folder);
  assert.deepStrictEqual([r.status, r.stdout], [1, ""]);
  const json = plan(vault, folder, "--json");
  assert.strictEqual(json.status, 1);
  const p = JSON.parse(json.stdout);
  assert.deepStrictEqual(p.convert, []);
  assert.strictEqual(p.refusals.join("\n") + "\n", r.stderr);
  return r.stderr;
}

test("a project that is not set up is refused with a pointer to the setup", () => {
  const vault = makeVault("api");
  makeRepo(path.join(vault, "web"));
  fs.mkdirSync(path.join(vault, "bare", ".git"), { recursive: true });
  assert.match(refused(vault, "web"), /web is not set up.*setup-honeyspec/);
  assert.match(refused(vault, "bare"), /does not have the SDD set up.*setup-honeyspec/s);
  assert.match(refused(vault, "nope"), /No project in nope\/.*api/);
});

test("a project out of the vault format is refused with a pointer to update-vault", () => {
  const vault = makeVault("api");
  const file = path.join(vault, "api", "docs", "agents", "domain.md");
  fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace("Obsidian vault", "vault"));
  assert.match(refused(vault, "api"), /outdated \(docs\/agents\/domain\.md\)\. Run \/honeyspec:update-vault/);
});

test("a folder that is not a vault is refused with a pointer to the setup", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-convert-"));
  assert.match(refused(dir, "."), /not a honeyspec vault.*setup-honeyspec/);
});

test("a vault outside the current folder is refused", () => {
  const vault = makeVault("api");
  const r = node(path.join(vault, "api"), "convert-existing.js", "plan", "--vault", vault, "--folder", "api");
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /outside the current folder/);
});
