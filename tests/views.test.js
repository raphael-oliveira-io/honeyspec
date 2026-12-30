// Runs the scaffold's views mode on vaults set up before the views and graph colours existed.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { node, makeVault, makeRepo } = require("./vault-helpers");

const read = (...p) => fs.readFileSync(path.join(...p), "utf8");
const lf = (text) => text.replace(/\r\n/g, "\n");
const views = (vault, ...more) => {
  const r = node(vault, "scaffold.js", "views", "--vault", ".", ...more);
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  return r.stdout;
};
const dropViews = (file) => fs.writeFileSync(file, read(file).replace(/## Views[ \t]*\r?\n[\s\S]*?(?=^## |(?![\s\S]))/m, ""));
const BASES = ["Tickets.base", "Specs.base", "ADRs.base"];
const ENTRY = ["_Hub", "Sys.md"];
const note = (repo) => [repo, "docs", `${repo}.md`];
const embeds = (text) => [...text.matchAll(/!\[\[([^\]]+)\]\]/g)].map((m) => m[1]);
const PROJECT_EMBEDS = ["Tickets.base#This project", "Specs.base#This project", "ADRs.base#This project"];

// Turns a fresh vault into what 0.2.13 would have written: no .base file, no graph settings and no embeds.
function makeOldVault(...repos) {
  const vault = makeVault(...repos);
  for (const b of BASES) fs.unlinkSync(path.join(vault, "_Hub", b));
  fs.unlinkSync(path.join(vault, ".obsidian", "graph.json"));
  for (const n of [ENTRY, ...repos.map(note)]) dropViews(path.join(vault, ...n));
  return vault;
}

// Every file of the vault with its text.
function snapshot(dir, rel = "", out = {}) {
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    const r = path.join(rel, e.name);
    if (e.isDirectory()) snapshot(dir, r, out);
    else out[r] = read(dir, r);
  }
  return out;
}

test("an older vault gets the views, the colours and the embeds, though every repo is up to date", () => {
  const vault = makeOldVault("api", "web");
  const states = JSON.parse(node(vault, "vault-status.js", "--vault", ".", "--json").stdout).map((s) => s.states);
  assert.deepStrictEqual(states, [["up-to-date"], ["up-to-date"]]);
  views(vault);
  for (const b of BASES) assert.ok(fs.existsSync(path.join(vault, "_Hub", b)), b);
  assert.deepStrictEqual(JSON.parse(read(vault, ".obsidian", "graph.json")).colorGroups.map((g) => g.query),
    ['path:"_Hub/"', 'path:"api/"', 'path:"web/"']);
  const entry = lf(read(vault, ...ENTRY));
  assert.deepStrictEqual(embeds(entry), ["Tickets.base#Open", "Specs.base#All", "ADRs.base#All"]);
  assert.match(entry, /\n\n## Views\n\nOpen tickets:\n\n!\[\[Tickets\.base#Open\]\]\n/);
  for (const r of ["api", "web"]) assert.deepStrictEqual(embeds(read(vault, ...note(r))), PROJECT_EMBEDS);
  for (const f of [ENTRY, note("api")]) assert.strictEqual(node(vault, "check-obsidian-note.js", path.join(vault, ...f)).stdout, "");
});

test("a second run adds nothing", () => {
  const vault = makeOldVault("api");
  views(vault);
  const before = snapshot(vault);
  assert.match(views(vault), /No view, colour, embed, section or epic template is missing/);
  assert.deepStrictEqual(snapshot(vault), before);
});

test("a vault set up from scratch is missing nothing", () => {
  assert.match(views(makeVault("api"), "--dry-run"), /No view, colour, embed, section or epic template is missing/);
});

test("--dry-run lists every addition, the same as the run adds, and writes nothing", () => {
  const vault = makeOldVault("api");
  const before = snapshot(vault);
  const dry = views(vault, "--dry-run");
  assert.deepStrictEqual(snapshot(vault), before);
  for (const b of BASES) assert.ok(dry.includes(`_Hub/${b} (view)`), b);
  assert.match(dry, /graph\.json \(graph look/);
  assert.match(dry, /colour #A78BFA for path:"_Hub\/"/);
  assert.match(dry, /colour #3B9EFF for path:"api\/"/);
  assert.match(dry, /_Hub\/Sys\.md: embed !\[\[Tickets\.base#Open\]\]/);
  for (const e of PROJECT_EMBEDS) assert.ok(dry.includes(`api/docs/api.md: embed ![[${e}]]`), e);
  assert.strictEqual(views(vault), dry.replace("Would add", "Added"));
});

test("a view the note already embeds is not embedded twice, and the missing ones join its Views section", () => {
  const vault = makeOldVault("api");
  const file = path.join(vault, ...note("api"));
  fs.appendFileSync(file, "\n## Views\n\nMine:\n\n![[_Hub/Tickets.base#My own|x]]\n\n## After\n\nText.\n");
  views(vault);
  const text = lf(read(file));
  assert.deepStrictEqual(embeds(text), ["_Hub/Tickets.base#My own|x", "Specs.base#This project", "ADRs.base#This project"]);
  assert.strictEqual(text.match(/^## Views/gm).length, 1);
  assert.match(text, /!\[\[ADRs\.base#This project\]\]\n\n## After\n\nText\.\n$/);
});

test("an embed or heading in a code block does not count as the note's own", () => {
  const vault = makeOldVault("api");
  const file = path.join(vault, ...note("api"));
  fs.writeFileSync(file, lf(read(file)) + "\nWrite `![[Specs.base#All]]` here.\n\n```markdown\n## Views\n![[Tickets.base#Open]]\n```\n");
  const before = read(file);
  views(vault);
  assert.ok(read(file).startsWith(before.trimEnd() + "\n\n## Views\n\nTickets:\n\n![[Tickets.base#This project]]"));
  assert.ok(read(file).includes("![[Specs.base#This project]]"));
});

test("an edited view, a note's own text and its line endings stay as they were", () => {
  const vault = makeOldVault("api");
  fs.writeFileSync(path.join(vault, "_Hub", "Tickets.base"), "views: []\n");
  const file = path.join(vault, ...note("api"));
  const crlf = read(file).trimEnd().replace(/\r?\n/g, "\r\n");
  fs.writeFileSync(file, crlf);
  views(vault);
  assert.strictEqual(read(vault, "_Hub", "Tickets.base"), "views: []\n");
  assert.ok(read(file).startsWith(crlf + "\r\n\r\n## Views\r\n"));
  assert.doesNotMatch(read(file), /[^\r]\n/);
});

test("a note with mixed line endings keeps every byte it had", () => {
  const vault = makeOldVault("api");
  const file = path.join(vault, ...note("api"));
  const mixed = lf(read(file)).trimEnd() + "\n\nOne.\r\nTwo.\nThree.";
  fs.writeFileSync(file, mixed);
  views(vault);
  assert.ok(read(file).startsWith(mixed));
});

test("an existing graph.json keeps its orphans setting and gains only the missing groups", () => {
  const vault = makeOldVault("prices");
  const mine = { query: "path:prices", color: { a: 1, rgb: 7 } };
  fs.writeFileSync(path.join(vault, ".obsidian", "graph.json"), JSON.stringify({ showOrphans: true, colorGroups: [mine] }));
  assert.doesNotMatch(views(vault, "--dry-run"), /graph look/);
  views(vault);
  const graph = JSON.parse(read(vault, ".obsidian", "graph.json"));
  assert.deepStrictEqual(Object.keys(graph), ["showOrphans", "colorGroups"]);
  assert.strictEqual(graph.showOrphans, true);
  assert.deepStrictEqual(graph.colorGroups[0], mine);
  assert.deepStrictEqual(graph.colorGroups.slice(1).map((g) => g.query), ['path:"_Hub/"']);
});

test("a repo that is not set up yet gets no colour and no embeds", () => {
  const vault = makeOldVault("api");
  makeRepo(path.join(vault, "web"));
  assert.doesNotMatch(views(vault, "--dry-run"), /web/);
});

test("a folder that is not a vault is refused, and only the views mode takes --dry-run", () => {
  const vault = makeVault("api");
  assert.strictEqual(node(path.join(vault, "api"), "scaffold.js", "views", "--vault", ".", "--sdd", "mattpocock").status, 1);
  const before = snapshot(vault);
  const r = node(vault, "scaffold.js", "conventions", "--vault", ".", "--dry-run");
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /Only the views mode/);
  assert.deepStrictEqual(snapshot(vault), before);
});

// The tabs as Obsidian saves them, with the given view types open.
const openTabs = (vault, ...types) => fs.writeFileSync(path.join(vault, ".obsidian", "workspace.json"), JSON.stringify({
  main: { id: "a", type: "split", children: [{ id: "b", type: "tabs", children: types.map((type) => ({ id: type, type: "leaf", state: { type, state: {} } })) }] },
  lastOpenFiles: ["graph"],
}));
const graphFile = (vault) => path.join(vault, ".obsidian", "graph.json");

test("with the graph tab open the views and embeds are added and the graph waits, until the tab is closed", () => {
  const vault = makeOldVault("api");
  openTabs(vault, "markdown", "graph");
  const dry = views(vault, "--dry-run");
  assert.match(dry, /colour #A78BFA/);
  assert.match(dry, /Close the graph tab before running this without --dry-run/);
  const out = views(vault);
  assert.match(out, /Not written \(3\):\n  \.obsidian\/graph\.json \(graph look/);
  assert.match(out, /Close the graph tab/);
  assert.doesNotMatch(out.split("Not written")[0], /graph\.json/);
  assert.ok(!fs.existsSync(graphFile(vault)));
  assert.ok(fs.existsSync(path.join(vault, "_Hub", "Tickets.base")));
  assert.deepStrictEqual(embeds(read(vault, ...note("api"))), PROJECT_EMBEDS);
  assert.doesNotMatch(views(vault), /No view, colour, embed, section or epic template is missing|Added/, "the colours are still missing");

  openTabs(vault, "markdown", "localgraph");
  const closed = views(vault);
  assert.match(closed, /Added \(3\)/);
  assert.doesNotMatch(closed, /graph tab/);
  assert.ok(fs.existsSync(graphFile(vault)));
});

test("--graph-closed writes the graph though a tab is listed, and nothing is said when no colour is missing", () => {
  const vault = makeOldVault("api");
  openTabs(vault, "graph");
  assert.match(views(vault, "--graph-closed"), /Added \(\d+\)[\s\S]*graph look/);
  assert.ok(fs.existsSync(graphFile(vault)));
  assert.strictEqual(views(vault), "No view, colour, embed, section or epic template is missing.\n");
});

test("the setup of a new project holds its colour while the graph tab is open, and the same command adds it later", () => {
  const vault = makeVault("api");
  makeRepo(path.join(vault, "web"));
  openTabs(vault, "graph");
  const before = read(graphFile(vault));
  const setUp = () => node(vault, "scaffold.js", "project", "--vault", ".", "--repo", "web", "--project", "web", "--feature", "g");
  const held = setUp();
  assert.strictEqual(held.status, 0, held.stdout + held.stderr);
  assert.match(held.stdout, /Not written \(1\):[\s\S]*path:"web\/"[\s\S]*Close the graph tab/);
  assert.strictEqual(read(graphFile(vault)), before);
  openTabs(vault, "markdown");
  assert.doesNotMatch(setUp().stdout, /Not written/);
  assert.match(read(graphFile(vault)), /path:\\"web\/\\"/);
});
