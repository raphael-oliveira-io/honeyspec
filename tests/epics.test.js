// Epics: what the scaffold writes for them, and what the note hook says about an epic note.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { SCRIPTS, node, makeVault, makeRepo } = require("./vault-helpers");

const DAY = "2026-12-30";
const TEMPLATE = path.join("_Hub", "templates", "Epic template.md");
const read = (...p) => fs.readFileSync(path.join(...p), "utf8").replace(/\r\n/g, "\n");
const edit = (file, change) => fs.writeFileSync(file, change(fs.readFileSync(file, "utf8")));
const entry = (vault) => path.join(vault, "_Hub", "Sys.md");
const section = (text, heading) => text.split(`## ${heading}\n`)[1]?.split(/^## /m)[0].trim();

function run(cwd, ...argv) {
  const r = node(cwd, "scaffold.js", ...argv);
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  return r.stdout;
}

function makeSingleRepoVault() {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-epics-"));
  makeRepo(repo);
  run(repo, "hub", "--vault", ".", "--sdd", "mattpocock", "--system", "Sys", "--glossary", "GLOSSARY");
  run(repo, "project", "--vault", ".", "--repo", "App", "--project", "app", "--feature", "f", "--folder", ".");
  return repo;
}

// What the hook says after a write: its exit code and text.
function afterWrite(file) {
  const r = spawnSync(process.execPath, [path.join(SCRIPTS, "check-obsidian-note.js")], { encoding: "utf8", input: JSON.stringify({ tool_input: { file_path: file } }) });
  return { status: r.status, text: r.stderr || (r.stdout ? JSON.parse(r.stdout).hookSpecificOutput.additionalContext : "") };
}

// Writes the epic pay-abroad, with the given features line, and links it from the entry note unless linked is false.
function epic(vault, features, linked = true) {
  const file = path.join(vault, "_Hub", "epics", "pay-abroad - epic.md");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `---\nnote-type: epic\nproject: system\ntags: [epic, system]\ncreated: ${DAY}\n${features}---\n# Pay abroad\n\nBack to [[Sys]]\n\n## Specs\n\n- [[api-pay - spec]]\n`);
  if (linked) edit(entry(vault), (t) => t.replace("## Views", "- [[pay-abroad - epic|Pay abroad]]: pay in any currency\n\n## Views"));
  return file;
}

test("a vault of several repos has the epic template and an Epics section", () => {
  const vault = makeVault("api", "web");
  const template = read(vault, TEMPLATE);
  assert.match(template, /^---\nnote-type: epic\nproject: system\n/);
  assert.match(template, /\nfeatures: \[/);
  assert.match(template, /\nBack to \[\[Sys\]\]\n/);
  assert.doesNotMatch(template, /\{\{/);
  assert.match(section(read(entry(vault)), "Epics"), /^Goals that span two or more projects\./);
  assert.match(section(read(entry(vault)), "Projects"), /\[\[api\]\][\s\S]*\[\[web\]\]/);
  assert.strictEqual(afterWrite(path.join(vault, TEMPLATE)).text, "", "the template is not checked as a note");
});

test("a single-repo vault says why it has no epics, and gets no template", () => {
  const repo = makeSingleRepoVault();
  assert.match(section(read(entry(repo)), "Epics"), /two or more projects, so a vault with one repo has none/);
  assert.ok(!fs.existsSync(path.join(repo, "_Hub", "templates")));
});

test("a complete epic linked from the entry note passes in silence", () => {
  const vault = makeVault("api", "web");
  for (const features of ["features: [api-pay, web-pay]\n", "features:\n  - api-pay\n  - web-pay\n"])
    assert.deepStrictEqual(afterWrite(epic(vault, features)), { status: 0, text: "" });
  assert.strictEqual(afterWrite(entry(vault)).text, "");
});

test("an epic without features is reported, and blocks only with hook-mode: block", () => {
  const vault = makeVault("api", "web");
  const file = epic(vault, "");
  assert.match(afterWrite(file).text, /Frontmatter is missing: features \(note-type: epic\)/);
  assert.strictEqual(afterWrite(file).status, 0);
  edit(path.join(vault, "_Hub", "Note-Conventions.md"), (t) => t.replace(/^sdd:/m, "hook-mode: block\nsdd:"));
  assert.strictEqual(afterWrite(file).status, 2);
  const empty = afterWrite(epic(vault, "features: []\n"));
  assert.strictEqual(empty.status, 0);
  assert.match(empty.text, /\(warning\) 'features' is empty/);
  assert.match(afterWrite(epic(vault, "features:\n")).text, /'features' is empty/);
});

test("an epic that the entry note does not link gets the incoming-link warning", () => {
  const vault = makeVault("api", "web");
  assert.match(afterWrite(epic(vault, "features: [api-pay]\n", false)).text, /\(warning\) No note links to \[\[pay-abroad - epic\]\]/);
});

test("a vault of several repos has the epic view, and the epic template embeds it", () => {
  const vault = makeVault("api", "web");
  const base = read(vault, "_Hub", "Epic.base");
  assert.match(base, /note\["note-type"\] == "ticket"/);
  assert.match(base, /list\(this\.features\)\.contains\(feature\)/);
  assert.match(base, /groupBy:\n +property: note\.project\n/);
  assert.match(base, /sort:\n +- property: note\.status\n/);
  const [, view] = read(vault, TEMPLATE).match(/\n## Progress\n\n!\[\[Epic\.base#(.+)\]\]\n$/);
  assert.match(base, new RegExp(`name: ${view}\n`));
});

test("a single-repo vault gets no epic view, from the setup or later", () => {
  const repo = makeSingleRepoVault();
  assert.match(run(repo, "views", "--vault", "."), /No view, colour, embed, section or epic template is missing/);
  assert.ok(!fs.existsSync(path.join(repo, "_Hub", "Epic.base")));
  assert.ok(fs.existsSync(path.join(repo, "_Hub", "Tickets.base")));
});

test("an edited epic view or template stays as it is", () => {
  const vault = makeVault("api", "web");
  const mine = [path.join(vault, "_Hub", "Epic.base"), path.join(vault, TEMPLATE)];
  for (const f of mine) fs.writeFileSync(f, "mine\n");
  run(vault, "hub", "--vault", ".", "--system", "Sys");
  run(vault, "views", "--vault", ".");
  for (const f of mine) assert.strictEqual(fs.readFileSync(f, "utf8"), "mine\n");
});

const block = (dir) => read(dir, "docs", "agents", "issue-tracker.md");
const conventions = (vault) => read(vault, "_Hub", "Note-Conventions.md");

test("with several repos, the block and Note-Conventions say how to keep epics", () => {
  const vault = makeVault("api", "web");
  const text = block(path.join(vault, "api"));
  assert.match(text, /\n- \*\*Epics:\*\* [^\n]*`\.\.\/_Hub\/epics\/<epic-slug> - epic\.md`/);
  assert.match(text, /under `## Epics` in `\.\.\/_Hub\/Sys\.md`/);
  assert.match(text, /`\.\.\/_Hub\/templates\/Epic template\.md`/);
  assert.match(conventions(vault), /\n\nEpics: [^\n]*`note-type: epic`[^\n]*\n\nParents for/);
  for (const t of [text, conventions(vault)]) assert.doesNotMatch(t, /\{\{|\}\}/);
});

test("a single-repo vault's block and conventions have no epic instructions, and it is up to date", () => {
  const repo = makeSingleRepoVault();
  assert.doesNotMatch(block(repo), /epic|\{\{/i);
  assert.doesNotMatch(section(conventions(repo), "6. SDD rules (Matt Pocock)"), /epic|\{\{/i);
  assert.match(conventions(repo), /in `blocked-by`\.\n\nParents for/);
  assert.match(node(repo, "vault-status.js", "--vault", ".").stdout, /up-to-date/);
});

test("a block without the epic instructions is outdated, and the project command brings them in", () => {
  const vault = makeVault("api", "web");
  const file = path.join(vault, "api", "docs", "agents", "issue-tracker.md");
  const fresh = fs.readFileSync(file, "utf8");
  edit(file, (t) => t.replace(/- \*\*Epics:\*\*[\s\S]*?(?=- \*\*Links\*\*)/, ""));
  const states = () => Object.fromEntries(JSON.parse(node(vault, "vault-status.js", "--vault", ".", "--json").stdout).map((s) => [s.folder, s.states]));
  assert.deepStrictEqual(states(), { api: ["outdated-blocks"], web: ["up-to-date"] });
  run(vault, "project", "--vault", ".", "--repo", "api", "--project", "api", "--folder", "api");
  assert.strictEqual(fs.readFileSync(file, "utf8"), fresh);
});

// Turns a fresh vault into one from before epics existed.
function makeOldVault() {
  const vault = makeVault("api", "web");
  fs.rmSync(path.join(vault, "_Hub", "templates"), { recursive: true });
  fs.unlinkSync(path.join(vault, "_Hub", "Epic.base"));
  edit(entry(vault), (t) => t.replace(/## Epics\r?\n[\s\S]*?(?=## Views)/, ""));
  return vault;
}
const PARTS = ["_Hub/Epic.base (view)", "_Hub/templates/Epic template.md (epic template)", '_Hub/Sys.md: section "## Epics"'];

test("an older vault is offered the epic template, view and section, and gets them once", () => {
  const vault = makeOldVault(), fresh = makeVault("api", "web");
  const before = read(entry(vault));
  const dry = run(vault, "views", "--vault", ".", "--dry-run");
  assert.strictEqual(dry, `Would add (3):\n  ${PARTS.join("\n  ")}\n`);
  assert.ok(!fs.existsSync(path.join(vault, TEMPLATE)));
  assert.strictEqual(run(vault, "views", "--vault", "."), dry.replace("Would add", "Added"));
  for (const f of [TEMPLATE, path.join("_Hub", "Epic.base")]) assert.strictEqual(read(vault, f), read(fresh, f), f);
  const after = read(entry(vault));
  assert.strictEqual(after, `${before.trimEnd()}\n\n## Epics\n\n${section(read(entry(fresh)), "Epics")}\n`);
  assert.match(run(vault, "views", "--vault", "."), /No view, colour, embed, section or epic template is missing/);
  assert.strictEqual(read(entry(vault)), after);
});

test("what an older vault already has of epics stays, with its line endings", () => {
  const vault = makeOldVault();
  fs.mkdirSync(path.join(vault, "_Hub", "templates"));
  fs.writeFileSync(path.join(vault, TEMPLATE), "mine\n");
  const own = read(entry(vault)).replace("## Views", "```\n## Epics\n```\n\n## Views").replace(/\n/g, "\r\n");
  fs.writeFileSync(entry(vault), own);
  run(vault, "views", "--vault", ".");
  assert.strictEqual(fs.readFileSync(path.join(vault, TEMPLATE), "utf8"), "mine\n");
  const text = fs.readFileSync(entry(vault), "utf8");
  assert.ok(text.startsWith(own.trimEnd() + "\r\n\r\n## Epics\r\n"), "an Epics heading in a code block is not the note's own");
  assert.doesNotMatch(text, /[^\r]\n/);
});

test("an Epics heading of the user's own counts, whatever its level or case", () => {
  for (const heading of ["## epics", "# Epics", "### EPICS"]) {
    const vault = makeOldVault();
    edit(entry(vault), (t) => t.replace("## Views", `${heading}\n\nMine.\n\n## Views`));
    assert.doesNotMatch(run(vault, "views", "--vault", ".", "--dry-run"), /section "## Epics"/, heading);
  }
});

test("an older single-repo vault is offered nothing for epics", () => {
  const repo = makeSingleRepoVault();
  edit(entry(repo), (t) => t.replace(/## Epics\r?\n[\s\S]*?(?=## Views)/, ""));
  assert.match(run(repo, "views", "--vault", ".", "--dry-run"), /No view, colour, embed, section or epic template is missing/);
});
