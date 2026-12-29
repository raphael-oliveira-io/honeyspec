// Runs the scaffold as the skill does, in a vault that holds several repos and in a single-repo vault.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const SCRIPTS = path.join(__dirname, "..", "skills", "setup-honeyspec", "scripts");
const SDD_REPO = path.join(__dirname, "fixtures", "sdd-repo");

function run(script, ...argv) {
  // Like the skill, run from the vault folder (the session's folder).
  const cwd = argv[argv.indexOf("--vault") + 1];
  return spawnSync(process.execPath, [path.join(SCRIPTS, script), ...argv], { encoding: "utf8", cwd });
}

// A repo as Matt Pocock's setup leaves it: docs/agents/ and the "## Agent skills" block in AGENTS.md.
function makeRepo(dir, claudeMd) {
  fs.mkdirSync(path.join(dir, "docs", "agents"), { recursive: true });
  for (const f of fs.readdirSync(path.join(SDD_REPO, "docs", "agents")))
    fs.copyFileSync(path.join(SDD_REPO, "docs", "agents", f), path.join(dir, "docs", "agents", f));
  fs.copyFileSync(path.join(SDD_REPO, "AGENTS.md"), path.join(dir, "AGENTS.md"));
  if (claudeMd) fs.writeFileSync(path.join(dir, "CLAUDE.md"), claudeMd);
}

const read = (...p) => fs.readFileSync(path.join(...p), "utf8");
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-scaffold-"));
const hubArgs = (vault) => ["hub", "--vault", vault, "--sdd", "mattpocock", "--system", "Sys", "--glossary", "GLOSSARY"];

test("a vault of several repos gets its own CLAUDE.md and a _Hub .gitignore", () => {
  const vault = tmp();
  makeRepo(path.join(vault, "repo-a"));
  assert.strictEqual(run("scaffold.js", ...hubArgs(vault)).status, 0);
  assert.match(read(vault, "CLAUDE.md"), /@_Hub\/Note-Conventions\.md/);
  assert.ok(fs.existsSync(path.join(vault, "_Hub", ".gitignore")));
  const r = run("scaffold.js", "project", "--vault", vault, "--repo", "repo-a", "--project", "a", "--feature", "f");
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  assert.match(read(vault, "_Hub", "Sys.md"), /\| \[\[repo-a\]\] \|.*`repo-a\/`/);
});

test("a single-repo vault keeps _Hub as a plain folder and writes the vault rules into the repo", () => {
  const repo = tmp();
  fs.mkdirSync(path.join(repo, ".git"));
  fs.writeFileSync(path.join(repo, ".gitignore"), "node_modules/\n");
  makeRepo(repo, "# App\n\nOwn notes.\n");
  assert.strictEqual(run("scaffold.js", ...hubArgs(repo)).status, 0);
  const claude = read(repo, "CLAUDE.md");
  assert.match(claude, /^# App\n\nOwn notes\.\n/);
  assert.match(claude, /<!-- honeyspec:vault-begin -->[\s\S]*@_Hub\/Note-Conventions\.md[\s\S]*<!-- honeyspec:vault-end -->/);
  assert.ok(!fs.existsSync(path.join(repo, "_Hub", ".gitignore")));
  assert.strictEqual(read(repo, ".gitignore"), "node_modules/\n.obsidian/workspace*.json\n.trash/\n");

  const r = run("scaffold.js", "project", "--vault", repo, "--repo", "App", "--project", "app", "--feature", "f", "--folder", ".");
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  assert.match(read(repo, "_Hub", "Sys.md"), /\| \[\[App\]\] \|.*`\.\/`/);
  assert.ok(fs.existsSync(path.join(repo, "docs", "App.md")));
  assert.match(read(repo, "AGENTS.md"), /<!-- honeyspec:begin -->/);

  // Running both again changes nothing.
  const before = [read(repo, "CLAUDE.md"), read(repo, ".gitignore"), read(repo, "AGENTS.md"), read(repo, "_Hub", "Sys.md")];
  run("scaffold.js", ...hubArgs(repo));
  run("scaffold.js", "project", "--vault", repo, "--repo", "App", "--project", "app", "--feature", "f", "--folder", ".");
  assert.deepStrictEqual([read(repo, "CLAUDE.md"), read(repo, ".gitignore"), read(repo, "AGENTS.md"), read(repo, "_Hub", "Sys.md")], before);
});

test("a repo that has only AGENTS.md gets a CLAUDE.md that imports it, because the vault's CLAUDE.md would hide it", () => {
  const vault = tmp();
  makeRepo(path.join(vault, "api"));
  run("scaffold.js", ...hubArgs(vault));
  const setUp = () => run("scaffold.js", "project", "--vault", vault, "--repo", "api", "--project", "api", "--feature", "f");
  assert.strictEqual(setUp().status, 0);
  assert.strictEqual(read(vault, "api", "CLAUDE.md"), "@AGENTS.md\n");
  setUp();
  assert.strictEqual(read(vault, "api", "CLAUDE.md"), "@AGENTS.md\n", "running it again changes nothing");

  const repo = tmp();
  fs.mkdirSync(path.join(repo, ".git"));
  makeRepo(repo);
  run("scaffold.js", ...hubArgs(repo));
  assert.match(read(repo, "CLAUDE.md"), /^@AGENTS\.md\n\n<!-- honeyspec:vault-begin -->/);
});

test("a repo with its own CLAUDE.md does not get an import of AGENTS.md", () => {
  const vault = tmp();
  makeRepo(path.join(vault, "api"), "# Mine\n");
  run("scaffold.js", ...hubArgs(vault));
  run("scaffold.js", "project", "--vault", vault, "--repo", "api", "--project", "api", "--feature", "f");
  assert.strictEqual(read(vault, "api", "CLAUDE.md"), "# Mine\n");
});

test("a single-repo vault refuses a second repo and points to the split", () => {
  const repo = tmp();
  fs.mkdirSync(path.join(repo, ".git"));
  makeRepo(repo);
  run("scaffold.js", ...hubArgs(repo));
  const r = run("scaffold.js", "project", "--vault", repo, "--repo", "Other", "--project", "o", "--feature", "f");
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /single-repo vault[\s\S]*Growing to several repos/);
  assert.ok(!fs.existsSync(path.join(repo, "Other")));
});

test("a project note named like the entry note is refused", () => {
  const repo = tmp();
  fs.mkdirSync(path.join(repo, ".git"));
  makeRepo(repo);
  run("scaffold.js", ...hubArgs(repo));
  const r = run("scaffold.js", "project", "--vault", repo, "--repo", "sys", "--project", "s", "--feature", "f", "--folder", ".");
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /like the Hub's entry note/);
});

test("a vault above the current folder is refused, so nothing is written outside the session's folder", () => {
  const parent = tmp();
  const repo = path.join(parent, "repo-a");
  makeRepo(repo);
  const r = spawnSync(process.execPath, [path.join(SCRIPTS, "scaffold.js"), ...hubArgs(parent)], { encoding: "utf8", cwd: repo });
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /outside the current folder/);
  assert.deepStrictEqual(fs.readdirSync(parent), ["repo-a"]);
});

test("the conventions mode rewrites only the profile section of Note-Conventions", () => {
  const vault = tmp();
  run("scaffold.js", ...hubArgs(vault));
  const file = path.join(vault, "_Hub", "Note-Conventions.md");
  const fresh = read(file);
  // An older plugin wrote other words in the profile section, and the user added a note of their own.
  const old = fresh.replace(/(<!-- honeyspec:profile:begin -->\n)[\s\S]*?(\n<!-- honeyspec:profile:end -->)/, "$1Old profile rules.$2") +
    "\n## My own rule\n\nKeep this.\n";
  fs.writeFileSync(file, old);

  const r = run("scaffold.js", "conventions", "--vault", vault);
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  const now = read(file);
  assert.doesNotMatch(now, /Old profile rules/);
  assert.strictEqual(now, fresh + "\n## My own rule\n\nKeep this.\n");

  // Running it again changes nothing.
  run("scaffold.js", "conventions", "--vault", vault);
  assert.strictEqual(read(file), now);
});

test("the conventions mode keeps the glossary name the vault was set up with", () => {
  const vault = tmp();
  run("scaffold.js", "hub", "--vault", vault, "--sdd", "mattpocock", "--system", "Sys", "--glossary", "CONTEXT");
  const file = path.join(vault, "_Hub", "Note-Conventions.md");
  const fresh = read(file);
  fs.writeFileSync(file, fresh.replace(/(<!-- honeyspec:profile:begin -->\n)[\s\S]*?(\n<!-- honeyspec:profile:end -->)/, "$1CONTEXT.md, old words.$2"));
  run("scaffold.js", "conventions", "--vault", vault);
  assert.strictEqual(read(file), fresh);
});

test("the project mode replaces an old block in place and leaves the rest of the file as it was", () => {
  const vault = tmp();
  makeRepo(path.join(vault, "repo-a"));
  run("scaffold.js", ...hubArgs(vault));
  const project = ["project", "--vault", vault, "--repo", "repo-a", "--project", "a", "--feature", "f"];
  run("scaffold.js", ...project);
  const file = path.join(vault, "repo-a", "docs", "agents", "domain.md");
  const fresh = read(file);
  fs.writeFileSync(file, fresh.replace(/(<!-- honeyspec:begin -->\n)[\s\S]*?(\n<!-- honeyspec:end -->)/, "$1Old block.$2"));
  run("scaffold.js", ...project);
  assert.strictEqual(read(file), fresh);
});

test("the conventions mode leaves an up-to-date note with CRLF line endings untouched", () => {
  const vault = tmp();
  run("scaffold.js", ...hubArgs(vault));
  const file = path.join(vault, "_Hub", "Note-Conventions.md");
  const crlf = read(file).replace(/\r?\n/g, "\r\n");
  fs.writeFileSync(file, crlf);
  run("scaffold.js", "conventions", "--vault", vault);
  assert.strictEqual(read(file), crlf);
});

test("the project mode without --feature puts blocks back without creating a brief", () => {
  const vault = tmp();
  makeRepo(path.join(vault, "repo-a"));
  run("scaffold.js", ...hubArgs(vault));
  run("scaffold.js", "project", "--vault", vault, "--repo", "repo-a", "--project", "a", "--feature", "f");
  const file = path.join(vault, "repo-a", "docs", "agents", "domain.md");
  const fresh = read(file);
  fs.writeFileSync(file, fresh.replace(/\n*<!-- honeyspec:begin -->[\s\S]*<!-- honeyspec:end -->\n?/, "\n"));
  const r = run("scaffold.js", "project", "--vault", vault, "--repo", "repo-a", "--project", "a");
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  assert.strictEqual(read(file), fresh);
  assert.deepStrictEqual(fs.readdirSync(path.join(vault, "repo-a", "docs", "specs")), ["f"]);
});

test("the project mode without --feature refuses a new repo, whose project note names the first feature", () => {
  const vault = tmp();
  makeRepo(path.join(vault, "repo-a"));
  run("scaffold.js", ...hubArgs(vault));
  const r = run("scaffold.js", "project", "--vault", vault, "--repo", "repo-a", "--project", "a");
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /--feature is required/);
  assert.ok(!fs.existsSync(path.join(vault, "repo-a", "docs", "repo-a.md")));
});

// The embeds of Bases views in a note, as "File#View".
const embeds = (...p) => [...read(...p).matchAll(/!\[\[([^\]]+)\.base#([^\]]+)\]\]/g)].map((m) => `${m[1]}#${m[2]}`);

test("a new vault has the three Bases views in the Hub", () => {
  const vault = tmp();
  assert.strictEqual(run("scaffold.js", ...hubArgs(vault)).status, 0);
  const views = (file) => [...read(vault, "_Hub", file).matchAll(/^    name: (.+)$/gm)].map((m) => m[1]);
  assert.deepStrictEqual(views("Tickets.base"), ["Open", "This project"]);
  assert.deepStrictEqual(views("Specs.base"), ["All", "This project"]);
  assert.deepStrictEqual(views("ADRs.base"), ["All", "This project"]);
  const open = read(vault, "_Hub", "Tickets.base").split("name: This project")[0];
  for (const s of ["done", "resolved", "wontfix"]) assert.ok(open.includes(`status != "${s}"`), s);
});

test("the entry note embeds the vault-wide views and a new project note embeds its own", () => {
  const vault = tmp();
  makeRepo(path.join(vault, "repo-a"));
  run("scaffold.js", ...hubArgs(vault));
  run("scaffold.js", "project", "--vault", vault, "--repo", "repo-a", "--project", "a", "--feature", "f");
  assert.deepStrictEqual(embeds(vault, "_Hub", "Sys.md"), ["Tickets#Open", "Specs#All", "ADRs#All"]);
  assert.deepStrictEqual(embeds(vault, "repo-a", "docs", "repo-a.md"), ["Tickets#This project", "Specs#This project", "ADRs#This project"]);
  assert.doesNotMatch(read(vault, "_Hub", "Sys.md"), /\{\{/);
});

test("a second hub run leaves an edited view untouched and puts back a missing one", () => {
  const vault = tmp();
  run("scaffold.js", ...hubArgs(vault));
  const tickets = path.join(vault, "_Hub", "Tickets.base");
  const specs = path.join(vault, "_Hub", "Specs.base");
  const fresh = read(specs);
  fs.writeFileSync(tickets, "views: []\n");
  fs.rmSync(specs);
  assert.strictEqual(run("scaffold.js", ...hubArgs(vault)).status, 0);
  assert.strictEqual(read(tickets), "views: []\n");
  assert.strictEqual(read(specs), fresh);
});

test("the note hook reports nothing for the views, nor for the notes that embed them", () => {
  const vault = tmp();
  makeRepo(path.join(vault, "repo-a"));
  run("scaffold.js", ...hubArgs(vault));
  run("scaffold.js", "project", "--vault", vault, "--repo", "repo-a", "--project", "a", "--feature", "f");
  const files = ["Tickets.base", "Specs.base", "ADRs.base", "Sys.md"].map((f) => path.join(vault, "_Hub", f));
  for (const file of [...files, path.join(vault, "repo-a", "docs", "repo-a.md")]) {
    const r = spawnSync(process.execPath, [path.join(SCRIPTS, "check-obsidian-note.js"), file], { encoding: "utf8", cwd: vault });
    assert.deepStrictEqual([r.status, r.stdout], [0, ""], file);
  }
});
