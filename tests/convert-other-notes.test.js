// ADRs, maps and the glossary: names, frontmatter, links between them and their lines in the project note.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const { DAY, read, write, files, convert, makeProject, plan, apply } = require("./convert-helpers");
const { node, makeRepo, commitAll } = require("./vault-helpers");

const lf = (text) => text.replace(/\r\n/g, "\n");
const FILES = {
  "docs/adr/0001-use-cookies.md": "---\nstatus: superseded by ADR-0002\ndeciders: Ana\n---\n\n# Use cookies\n\nSee ADR 0002 and [0002](0002-use-tokens.md).\n",
  "docs/adr/0002-use-tokens.md": "# Use tokens\n\nReplaces [the first](./0001-use-cookies.md). Terms: [glossary](../../GLOSSARY.md). [Readme](../../README.md)\n",
  ".scratch/login/spec.md": "# Login\n\nFollows [ADR 2](../../docs/adr/0002-use-tokens.md) and [the map](map.md).\n",
  ".scratch/login/map.md": "## Destination\n\nA login.\n\n## Decisions so far\n\n- [Form](issues/01-form.md): a plain one\n",
  ".scratch/login/issues/01-form.md": "# 01: Form\n\n**Status:** done\n",
  "GLOSSARY.md": "# App\n\nWhat the words mean.\n\n**Session**:\nA signed-in visit.\n",
  "README.md": "# api\n",
};

test("ADRs, maps and the glossary are converted, with their links and a line in the project note", () => {
  const { vault, repo } = makeProject(FILES);
  assert.match(apply(vault), /Note check \(1\):\n {2}docs\/adr\/api-0002-use-tokens\.md: Relative markdown links[^\n]*README\.md\.\n?$/);
  assert.strictEqual(read(repo, "docs/adr/api-0001-use-cookies.md"),
    `---\nstatus: superseded by ADR-0002\ndeciders: Ana\nnote-type: adr\nproject: api\ntags: [adr, api]\ncreated: ${DAY}\n---\n\n` +
    "# Use cookies\n\nBack to [[api]]\n\nSee ADR 0002 and [[api-0002-use-tokens|0002]].\n");
  assert.strictEqual(read(repo, "docs/adr/api-0002-use-tokens.md"),
    `---\nnote-type: adr\nproject: api\ntags: [adr, api]\ncreated: ${DAY}\nstatus: accepted\n---\n# Use tokens\n\nBack to [[api]]\n\n` +
    "Replaces [[api-0001-use-cookies|the first]]. Terms: [[api/GLOSSARY|glossary]]. [Readme](../../README.md)\n");
  assert.strictEqual(read(repo, "docs/specs/login/login - map.md"),
    `---\nnote-type: map\nproject: api\ntags: [map, api]\ncreated: ${DAY}\nfeature: login\nstatus: needs-triage\n---\nBack to [[api]]\n\n` +
    "## Destination\n\nA login.\n\n## Decisions so far\n\n- [[login-01-form|Form]]: a plain one\n");
  assert.match(read(repo, "docs/specs/login/login - spec.md"), /Follows \[\[api-0002-use-tokens\|ADR 2\]\] and \[\[login - map\|the map\]\]\./);
  assert.strictEqual(read(repo, "GLOSSARY.md"),
    `---\nnote-type: glossary\nproject: api\ntags: [glossary, api]\ncreated: ${DAY}\n---\n# App\n\nBack to [[api]] · [[System Glossary]]\n\n` +
    "What the words mean.\n\n**Session**:\nA signed-in visit.\n");
  const project = lf(read(repo, "docs/api.md"));
  assert.match(project, /\| login \| needs-triage \| \[\[login - spec\]\] \|\n\| login \| map \| \[\[login - map\]\] \|\n/);
  assert.match(project, /## Decisions\n\n- \[\[api-0001-use-cookies\]\]\n- \[\[api-0002-use-tokens\]\]\n/);
  assert.match(project, /- System glossary: \[\[System Glossary\]\]\n- \[\[api\/GLOSSARY\|api glossary\]\]\n/);
  assert.ok(!fs.existsSync(path.join(repo, "docs/adr/0001-use-cookies.md")));
});

test("the plan shows an ADR that is given a status, and does not call a link that still works dead", () => {
  const { vault } = makeProject(FILES);
  assert.match(convert(vault, "plan").stdout, /0002-use-tokens\.md → .*status accepted, none was written/);
  assert.deepStrictEqual(plan(vault).deadLinks, []);
});

test("a status section of an ADR is read, and stays", () => {
  const { vault, repo } = makeProject({ "docs/adr/0001-x.md": "# X\n\n## Status\n\nDeprecated, see the wiki\n\n## Context\n\nY.\n" });
  apply(vault);
  const text = read(repo, "docs/adr/api-0001-x.md");
  assert.match(text, /^status: deprecated$/m);
  assert.match(text, /## Status\n\nDeprecated, see the wiki\n/);
});

test("links to notes already in the format become wikilinks, and what the project note has is not repeated", () => {
  const adr = `---\nnote-type: adr\nproject: api\nstatus: accepted\ntags: [adr, api]\ncreated: ${DAY}\n---\n# Old\n\nBack to [[api]]\n`;
  const { vault, repo } = makeProject({ "docs/adr/api-0003-old.md": adr, "docs/adr/0004-new.md": "# New\n\nAfter [the old](api-0003-old.md).\n", "GLOSSARY.md": FILES["GLOSSARY.md"] });
  fs.appendFileSync(path.join(repo, "docs/api.md"), "\nSee [[api-0004-new|new]], [[api-0003-old]] and [[api/GLOSSARY|words]].\n");
  commitAll(repo, `${DAY}T13:00:00Z`);
  const before = read(repo, "docs/api.md");
  assert.match(apply(vault), /Note check: no problems/);
  assert.match(read(repo, "docs/adr/api-0004-new.md"), /After \[\[api-0003-old\|the old\]\]\./);
  assert.strictEqual(read(repo, "docs/api.md"), before);
});

test("in a single-repo vault the glossary is linked by its plain name, under either name the profile allows", () => {
  const repo = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "honeyspec-convert-"));
  makeRepo(repo);
  const domain = path.join(repo, "docs/agents/domain.md");
  fs.writeFileSync(domain, fs.readFileSync(domain, "utf8").replace(/GLOSSARY/g, "CONTEXT"));
  node(repo, "scaffold.js", "hub", "--vault", ".", "--sdd", "mattpocock", "--system", "Sys", "--glossary", "CONTEXT");
  node(repo, "scaffold.js", "project", "--vault", ".", "--repo", "App", "--project", "app", "--feature", "f", "--folder", ".");
  write(repo, { "CONTEXT.md": "# App\n" });
  commitAll(repo, `${DAY}T12:00:00Z`);
  const run = (...argv) => node(repo, "convert-existing.js", ...argv, "--vault", ".", "--folder", ".");
  const out = run("apply", "--plan", JSON.parse(run("plan", "--json").stdout).id);
  assert.match(out.stdout, /Note check: no problems/, out.stderr);
  assert.match(read(repo, "CONTEXT.md"), /Back to \[\[App\]\] · \[\[System Glossary\]\]/);
  assert.match(read(repo, "docs/App.md"), /- \[\[CONTEXT\|App glossary\]\]/);
});

test("ADRs and the glossary are held to the same refusals", () => {
  const { vault, repo } = makeProject({ ...FILES, "docs/adr/api-0001-use-cookies.md": "# Taken\n" });
  fs.appendFileSync(path.join(repo, "GLOSSARY.md"), "More.\n");
  const before = files(repo);
  const r = convert(vault, "apply", "--plan", plan(vault).id);
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /Uncommitted changes[^:]*:\n {2}GLOSSARY\.md\n[\s\S]*0001-use-cookies\.md → .* already has this name/);
  assert.deepStrictEqual(files(repo), before);
});

test("a status written as a list item, as in MADR, is read, and the list stays", () => {
  const { vault, repo } = makeProject({ "docs/adr/0001-x.md": "# X\n\n* Status: proposed\n* Date: 2024-01-02\n\nY.\n", "docs/adr/0002-y.md": "# Y\n\n- **Status:** Superseded by 0001\n" });
  apply(vault);
  assert.match(read(repo, "docs/adr/api-0001-x.md"), /^status: proposed\n[\s\S]*\n\* Status: proposed\n\* Date: 2024-01-02\n/m);
  assert.match(read(repo, "docs/adr/api-0002-y.md"), /^status: superseded$/m);
});
