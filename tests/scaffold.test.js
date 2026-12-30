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

// What CLAUDE.md gets when the vault rules are in AGENTS.md and it imports neither file yet.
const IMPORTS = "<!-- honeyspec:vault-begin -->\n@AGENTS.md\n@_Hub/Note-Conventions.md\n<!-- honeyspec:vault-end -->\n";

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
  assert.strictEqual(read(repo, "CLAUDE.md"), "# App\n\nOwn notes.\n\n" + IMPORTS);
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

test("a project folder that is not a git repo is refused, instead of becoming a vault of several repos", () => {
  const repo = tmp();
  makeRepo(repo);
  const files = () => fs.readdirSync(repo, { recursive: true }).sort();
  const before = files();
  const hub = run("scaffold.js", ...hubArgs(repo));
  assert.strictEqual(hub.status, 1);
  assert.match(hub.stderr, /git init -b main/);
  assert.deepStrictEqual(files(), before);

  // In a subfolder of another repo, git init would nest a repo, so the advice is to go to that repo's root.
  const outer = tmp();
  fs.mkdirSync(path.join(outer, ".git"));
  makeRepo(path.join(outer, "app"));
  const nested = run("scaffold.js", ...hubArgs(path.join(outer, "app")));
  assert.strictEqual(nested.status, 1);
  assert.match(nested.stderr, /subfolder of the git repo/);
  assert.doesNotMatch(nested.stderr, /git init/);

  // A Hub made before the SDD's config was there does not let the project through either.
  const vault = tmp();
  assert.strictEqual(run("scaffold.js", ...hubArgs(vault)).status, 0);
  for (const folder of [".", "./"]) {
    const r = run("scaffold.js", "project", "--vault", vault, "--repo", "App", "--project", "app", "--feature", "f", "--folder", folder);
    assert.strictEqual(r.status, 1);
    assert.match(r.stderr, /git init -b main/);
  }
  assert.ok(!fs.existsSync(path.join(vault, "docs")));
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
  assert.strictEqual(read(repo, "CLAUDE.md"), IMPORTS);
});

test("in a vault of several repos, a repo with its own CLAUDE.md does not get an import of AGENTS.md", () => {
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
  assert.match(r.stderr, /single-repo vault[\s\S]*growing-to-several-repos\.md/);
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

const GRAPH = [".obsidian", "graph.json"];
const graph = (vault) => JSON.parse(read(vault, ...GRAPH));
const groups = (vault) => graph(vault).colorGroups.map((g) => [g.query, "#" + g.color.rgb.toString(16).toUpperCase().padStart(6, "0")]);
const addProject = (vault, repo) => {
  makeRepo(path.join(vault, repo));
  const r = run("scaffold.js", "project", "--vault", vault, "--repo", repo, "--project", repo, "--feature", `f-${repo}`);
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
};
const writeGraph = (vault, settings) => {
  fs.mkdirSync(path.join(vault, ".obsidian"), { recursive: true });
  fs.writeFileSync(path.join(vault, ...GRAPH), JSON.stringify(settings));
};

test("a new vault's graph has the example vault's look, with orphans off and no search filter", () => {
  const vault = tmp();
  run("scaffold.js", ...hubArgs(vault));
  const { colorGroups, ...look } = graph(vault);
  assert.deepStrictEqual(look, {
    search: "", showTags: false, showAttachments: false, hideUnresolved: true, showOrphans: false, showArrow: true,
    textFadeMultiplier: -1.5, nodeSizeMultiplier: 1.3, lineSizeMultiplier: 1.2,
    centerStrength: 0.518713248970312, repelStrength: 14, linkStrength: 1, linkDistance: 160,
  });
});

test("with several repos, _Hub and each project have a colour, and a later project takes one not in use", () => {
  const vault = tmp();
  run("scaffold.js", ...hubArgs(vault));
  addProject(vault, "prices");
  addProject(vault, "shopping");
  const first = [['path:"_Hub/"', "#A78BFA"], ['path:"prices/"', "#3B9EFF"], ['path:"shopping/"', "#FF9A3C"]];
  assert.deepStrictEqual(groups(vault), first);

  addProject(vault, "app");
  const all = groups(vault);
  assert.deepStrictEqual(all.slice(0, 3), first);
  assert.strictEqual(all[3][0], 'path:"app/"');
  assert.strictEqual(new Set(all.map(([, color]) => color)).size, 4);
});

test("the palette starts over once every colour is in use", () => {
  const vault = tmp();
  run("scaffold.js", ...hubArgs(vault));
  const names = Array.from({ length: 10 }, (_, i) => `repo-${i}`);
  for (const n of names) addProject(vault, n);
  const colors = groups(vault).slice(1).map(([, color]) => color);
  assert.strictEqual(new Set(colors.slice(0, 8)).size, 8);
  assert.deepStrictEqual(colors.slice(8), colors.slice(0, 2));
});

test("a single-repo vault has one colour per core and profile note type", () => {
  const repo = tmp();
  fs.mkdirSync(path.join(repo, ".git"));
  makeRepo(repo);
  run("scaffold.js", ...hubArgs(repo));
  run("scaffold.js", "project", "--vault", repo, "--repo", "App", "--project", "app", "--feature", "f", "--folder", ".");
  const all = groups(repo);
  assert.deepStrictEqual(all.map(([query]) => query),
    ["hub", "project", "adr", "glossary", "spec", "ticket", "brief", "map"].map((t) => `["note-type":${t}]`));
  assert.strictEqual(new Set(all.map(([, color]) => color)).size, 8);
});

test("a vault with its own graph.json keeps every setting and gains only the missing groups, after its own", () => {
  const vault = tmp();
  const mine = [
    { query: "tag:#mine", color: { a: 1, rgb: 1 } },
    { query: "path:prices", color: { a: 1, rgb: 3907327 } }, // the example vault's own spelling
    { query: "path:_Hub", color: { a: 1, rgb: 2 } },
  ];
  writeGraph(vault, { search: "x", showOrphans: true, showArrow: false, scale: 2, colorGroups: mine });
  run("scaffold.js", ...hubArgs(vault));
  addProject(vault, "prices");
  addProject(vault, "shopping");
  const { colorGroups, ...rest } = graph(vault);
  assert.deepStrictEqual(rest, { search: "x", showOrphans: true, showArrow: false, scale: 2 });
  assert.deepStrictEqual(colorGroups.slice(0, 3), mine);
  assert.deepStrictEqual(groups(vault).slice(3), [['path:"shopping/"', "#FF9A3C"]], "the first colour is in use");
});

test("a note-type group of the user's counts as present in a single-repo vault, however it is quoted", () => {
  const repo = tmp();
  fs.mkdirSync(path.join(repo, ".git"));
  writeGraph(repo, { colorGroups: [{ query: '[note-type:"spec"]', color: { a: 1, rgb: 5 } }] });
  run("scaffold.js", ...hubArgs(repo));
  assert.strictEqual(groups(repo).filter(([query]) => query.includes("spec")).length, 1);
  assert.strictEqual(groups(repo).length, 8);
});

test("running the scaffold again adds no group twice and keeps a colour the user changed", () => {
  const vault = tmp();
  run("scaffold.js", ...hubArgs(vault));
  addProject(vault, "prices");
  const settings = graph(vault);
  settings.colorGroups[1].color.rgb = 123;
  writeGraph(vault, settings);
  const before = read(vault, ...GRAPH);
  run("scaffold.js", ...hubArgs(vault));
  addProject(vault, "prices");
  assert.strictEqual(read(vault, ...GRAPH), before);
});

test("putting a repo's blocks back does not bring back a colour the user deleted", () => {
  const vault = tmp();
  run("scaffold.js", ...hubArgs(vault));
  addProject(vault, "prices");
  writeGraph(vault, { ...graph(vault), colorGroups: [] });
  run("scaffold.js", "project", "--vault", vault, "--repo", "prices", "--project", "prices");
  assert.deepStrictEqual(groups(vault), []);
});

test("a graph.json that cannot be read is left alone and reported", () => {
  const vault = tmp();
  fs.mkdirSync(path.join(vault, ".obsidian"));
  fs.writeFileSync(path.join(vault, ...GRAPH), "{ not json");
  const r = run("scaffold.js", ...hubArgs(vault));
  assert.strictEqual(r.status, 0);
  assert.match(r.stdout, /graph\.json is not valid JSON/);
  assert.strictEqual(read(vault, ...GRAPH), "{ not json");
});

test("--ignore keeps the settings of an app.json with a BOM, and leaves one it cannot read alone", () => {
  const vault = tmp();
  const app = path.join(vault, ".obsidian", "app.json");
  fs.mkdirSync(path.dirname(app));
  fs.writeFileSync(app, "\uFEFF" + JSON.stringify({ vimMode: true, userIgnoreFilters: ["old/"] }));
  assert.strictEqual(run("scaffold.js", ...hubArgs(vault), "--ignore", "dist/").status, 0);
  assert.deepStrictEqual(JSON.parse(read(app)), { vimMode: true, userIgnoreFilters: ["old/", "dist/"] });
  for (const broken of ['{"vimMode":true,', "[]"]) {
    fs.writeFileSync(app, broken);
    const r = run("scaffold.js", ...hubArgs(vault), "--ignore", "dist/,out/");
    assert.strictEqual(r.status, 0, r.stderr);
    assert.match(r.stdout, /To do by hand[\s\S]*app\.json is not valid JSON[\s\S]*dist\/, out\//);
    assert.strictEqual(read(app), broken);
  }
});

test("a copy of only the skill folders, as npx skills installs them, scaffolds a vault", () => {
  const skills = path.join(tmp(), ".agents", "skills");
  for (const s of ["setup-honeyspec", "update-vault", "convert-existing"])
    fs.cpSync(path.join(__dirname, "..", "skills", s), path.join(skills, s), { recursive: true });
  const scripts = path.join(skills, "setup-honeyspec", "scripts");
  const vault = tmp();
  makeRepo(path.join(vault, "api"));
  const go = (...argv) => spawnSync(process.execPath, [path.join(scripts, "scaffold.js"), ...argv], { encoding: "utf8", cwd: vault });
  const hub = go(...hubArgs("."));
  assert.strictEqual(hub.status, 0, hub.stdout + hub.stderr);
  const project = go("project", "--vault", ".", "--repo", "api", "--project", "api", "--feature", "first");
  assert.strictEqual(project.status, 0, project.stdout + project.stderr);
  assert.ok(fs.existsSync(path.join(vault, "_Hub", "Note-Conventions.md")));
  // update-vault reaches the same scripts through the sibling folder.
  assert.ok(fs.existsSync(path.join(skills, "update-vault", "..", "setup-honeyspec", "scripts", "vault-status.js")));
});

test("the blocks in CRLF files keep CRLF, and an up-to-date one leaves the file untouched", () => {
  const vault = tmp();
  makeRepo(path.join(vault, "repo-a"));
  run("scaffold.js", ...hubArgs(vault));
  const update = () => { const r = run("scaffold.js", "project", "--vault", vault, "--repo", "repo-a", "--project", "a", "--feature", "f"); assert.strictEqual(r.status, 0, r.stderr + r.stdout); };
  update();
  const files = ["AGENTS.md", "docs/agents/domain.md", "docs/agents/issue-tracker.md"].map((f) => path.join(vault, "repo-a", f));
  const crlf = files.map((f) => read(f).replace(/\r?\n/g, "\r\n"));
  files.forEach((f, i) => fs.writeFileSync(f, crlf[i]));
  update();
  assert.deepStrictEqual(files.map((f) => read(f)), crlf);
  // An outdated block and a missing one come back with the file's line endings.
  const block = /<!-- honeyspec:begin -->[\s\S]*<!-- honeyspec:end -->/;
  fs.writeFileSync(files[0], crlf[0].replace(block, "<!-- honeyspec:begin -->\r\nOld.\r\n<!-- honeyspec:end -->"));
  fs.writeFileSync(files[1], crlf[1].replace(block, ""));
  update();
  assert.strictEqual(read(files[0]), crlf[0]);
  assert.match(read(files[1]), block);
  for (const f of files) assert.doesNotMatch(read(f), /[^\r]\n/);
});

test("the conventions give a glossary link that resolves in a single-repo vault and in one of several repos", () => {
  const link = (vault, repo, form, wrong) => {
    run("scaffold.js", ...hubArgs(vault));
    assert.strictEqual(run("scaffold.js", "project", "--vault", vault, "--folder", repo, "--repo", "Api", "--project", "api", "--feature", "f").status, 0);
    assert.ok(read(vault, "_Hub", "Note-Conventions.md").includes(`\`${form.replace("Api/", "<Repo>/").replace("Api glossary", "<Repo> glossary")}\``));
    const glossary = path.join(vault, repo, "GLOSSARY.md");
    fs.writeFileSync(glossary, "---\nnote-type: glossary\nproject: api\ntags: [glossary, api]\ncreated: 2026-01-01\n---\n# Glossary\n\nBack to [[Api]]\n");
    const project = path.join(vault, repo, "docs", "Api.md");
    const before = read(project);
    const said = (text) => {
      fs.writeFileSync(project, before + text);
      const r = run("check-obsidian-note.js", glossary, "--vault", vault);
      return r.stdout + r.stderr;
    };
    // The examples in Note-Conventions, or any link in code, do not count as a link to the glossary.
    for (const text of ["", `\n${wrong}\n`, `\n\`${form}\`\n`, `\n\`\`\`\n${form}\n\`\`\`\n`]) assert.match(said(text), /No note links to \[\[GLOSSARY\]\]/, text);
    assert.strictEqual(said(`\n${form}\n`), "");
  };
  const single = tmp();
  makeRepo(single);
  fs.mkdirSync(path.join(single, ".git"));
  link(single, ".", "[[GLOSSARY|Api glossary]]", "[[Api/GLOSSARY|Api glossary]]");
  const several = tmp();
  makeRepo(path.join(several, "Api"));
  link(several, "Api", "[[Api/GLOSSARY|Api glossary]]", "[[Wrong/GLOSSARY|Api glossary]]");
});
