// References to a file's old name: wikilinks in the project's notes and the Hub are updated, everything else is listed.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const { DAY, LOGIN, read, write, files, convert, makeProject, plan, apply } = require("./convert-helpers");
const { node, makeRepo, commitAll } = require("./vault-helpers");

const ADR = { "docs/adr/0001-use-cookies.md": "# Use cookies\n\n## Why\n\nSimple.\n" };
const NOTE = (body) => `---\nnote-type: note\nproject: api\ntags: [note, api]\ncreated: ${DAY}\n---\n# Note\n\nBack to [[api]]\n\n${body}`;
// The Hub in git, as the refusals need, with a note of its own.
function withHub(vault, body) {
  write(vault, { "_Hub/Map.md": NOTE(body) });
  commitAll(path.join(vault, "_Hub"), `${DAY}T12:00:00Z`);
}

test("wikilinks to an old name are updated in the project and the Hub, keeping text and section", () => {
  const { vault, repo } = makeProject({ ...LOGIN, ...ADR,
    "docs/plan.md": NOTE("See [[0001-use-cookies#Why|the reason]], [[docs/adr/0001-use-cookies.md]] and ![[01-form]].\n\n| a |\n|---|\n| [[0001-Use-Cookies\\|x]] |\n") });
  withHub(vault, "[[api/docs/adr/0001-use-cookies|Cookies]]\r\n");
  const p = plan(vault);
  assert.deepStrictEqual(p.updates, ["docs/plan.md", "../_Hub/Map.md", "docs/api.md"]);
  assert.match(convert(vault, "plan").stdout, /Notes that change too[^\n]*\(3\):\n {2}docs\/plan\.md\n/);
  apply(vault);
  assert.strictEqual(read(repo, "docs/plan.md"),
    NOTE("See [[api-0001-use-cookies#Why|the reason]], [[api-0001-use-cookies]] and ![[login-01-form]].\n\n| a |\n|---|\n| [[api-0001-use-cookies\\|x]] |\n"));
  assert.strictEqual(read(vault, "_Hub/Map.md"), NOTE("[[api-0001-use-cookies|Cookies]]\r\n"));
});

test("wikilinks inside the converted files are updated too, the blockers in the frontmatter included", () => {
  const { vault, repo } = makeProject({ ...LOGIN, ...ADR,
    ".scratch/login/issues/02-cookie.md": '---\nblocked-by: ["[[01-form]]"]\n---\n# 02: Cookie\n\n**Status:** ready-for-agent\n\nFollows [[0001-use-cookies]].\n' });
  assert.match(apply(vault), /Note check: no problems/);
  const ticket = read(repo, "docs/specs/login/issues/login-02-cookie.md");
  assert.match(ticket, /^blocked-by: \["\[\[login-01-form\]\]"\]$/m);
  assert.match(ticket, /Follows \[\[api-0001-use-cookies\]\]\./);
  assert.match(read(repo, "docs/specs/login/login - spec.md"), /\[\[login-02-cookie\|02-cookie\]\] · `ready-for-agent` · blocked by 01\n/);
});

test("the project note's own links to an old name are updated, and nothing is listed twice", () => {
  const { vault, repo } = makeProject(ADR);
  const note = path.join(repo, "docs/api.md");
  fs.appendFileSync(note, "\nSee [[0001-use-cookies]].\n");
  commitAll(repo, `${DAY}T13:00:00Z`);
  apply(vault);
  assert.strictEqual(fs.readFileSync(note, "utf8").match(/0001-use-cookies/g).length, 1);
  assert.match(fs.readFileSync(note, "utf8"), /See \[\[api-0001-use-cookies\]\]\./);
});

test("an old name that fits more than one file is left alone and listed", () => {
  const { vault, repo } = makeProject({ ...LOGIN, ".scratch/signup/spec.md": "# Signup\n", "docs/plan.md": NOTE("[[spec]] and [[login/spec|login]]\n") });
  assert.deepStrictEqual(plan(vault).ambiguousLinks,
    [{ file: "docs/plan.md", link: "[[spec]]", fits: [".scratch/login/spec.md", ".scratch/signup/spec.md"] }]);
  assert.match(convert(vault, "plan").stdout, /docs\/plan\.md: \[\[spec\]\] fits \.scratch\/login\/spec\.md, \.scratch\/signup\/spec\.md/);
  apply(vault);
  assert.strictEqual(read(repo, "docs/plan.md"), NOTE("[[spec]] and [[login - spec|login]]\n"));
});

test("text inside code is not changed", () => {
  const body = "`[[0001-use-cookies]]`\n\n```\n[[0001-use-cookies]]\n```\n";
  const { vault, repo } = makeProject({ ...ADR, "docs/plan.md": NOTE(body) });
  apply(vault);
  assert.strictEqual(read(repo, "docs/plan.md"), NOTE(body));
});

test("a note or Hub file that would be updated must be committed", () => {
  const { vault, repo } = makeProject({ ...ADR, "docs/plan.md": NOTE("[[0001-use-cookies]]\n") });
  write(vault, { "_Hub/Map.md": NOTE("[[0001-use-cookies]]\n") });
  const run = () => convert(vault, "apply", "--plan", plan(vault).id);
  assert.match(run().stderr, /Not in git[^:]*:\n {2}\.\.\/_Hub\/Map\.md\nNothing was changed/);
  commitAll(path.join(vault, "_Hub"), `${DAY}T12:00:00Z`);
  for (const f of ["api/docs/plan.md", "_Hub/Map.md"]) fs.appendFileSync(path.join(vault, f), "More.\n");
  const before = files(vault);
  assert.match(run().stderr, /Uncommitted changes[^:]*:\n {2}docs\/plan\.md\n {2}\.\.\/_Hub\/Map\.md\nNothing was changed/);
  assert.deepStrictEqual(files(vault), before);
  assert.ok(fs.existsSync(path.join(repo, "docs/adr/0001-use-cookies.md")));
});

test("other projects and files that are not notes are listed with the new path, and stay as they are", () => {
  const { vault, repo } = makeProject({ ...LOGIN, ...ADR,
    "README.md": "[why](docs/adr/0001-use-cookies.md#why), https://github.com/o/api/blob/main/docs/adr/0001-use-cookies.md\n",
    "src/a.js": "// see ../docs/adr/0001-use-cookies.md:3 and .scratch/login/spec.md.\n// ../web/docs/adr/0001-use-cookies.md, spec, docs/adr/0009-x.md\n",
    "docs/plan.md": NOTE("[why](adr/0001-use-cookies.md)\n"),
    "logo.bin": Buffer.from("\0docs/adr/0001-use-cookies.md") });
  write(vault, {
    "web/notes/a.md": NOTE("[[0001-use-cookies]] and `docs/adr/0001-use-cookies.md`\n"),
    "web/src/b.js": "// ../../api/.scratch/login/issues/01-form.md\n",
  });
  commitAll(path.join(vault, "web"), `${DAY}T12:00:00Z`);
  const now = "docs/adr/api-0001-use-cookies.md";
  assert.deepStrictEqual(plan(vault).references, [
    { file: "README.md", old: "docs/adr/0001-use-cookies.md", new: now },
    { file: "README.md", old: "https://github.com/o/api/blob/main/docs/adr/0001-use-cookies.md", new: now },
    { file: "docs/plan.md", old: "adr/0001-use-cookies.md", new: now },
    { file: "src/a.js", old: "../docs/adr/0001-use-cookies.md", new: now },
    { file: "src/a.js", old: ".scratch/login/spec.md", new: "docs/specs/login/login - spec.md" },
    { file: "../web/notes/a.md", old: "[[0001-use-cookies]]", new: "[[api-0001-use-cookies]]" },
    { file: "../web/src/b.js", old: "../../api/.scratch/login/issues/01-form.md", new: "api/docs/specs/login/issues/login-01-form.md" },
  ]);
  assert.match(convert(vault, "plan").stdout, /not changed[^\n]*\(7\):\n {2}README\.md: docs\/adr\/0001-use-cookies\.md → docs\/adr\/api-0001-use-cookies\.md\n/);
  const outside = files(path.join(vault, "web")), own = files(repo);
  apply(vault);
  assert.deepStrictEqual(files(path.join(vault, "web")), outside);
  for (const f of ["README.md", "src/a.js", "docs/plan.md"]) assert.strictEqual(read(repo, f), own[f]);
});

test("when writing fails after a Hub note changed, the commands it prints take the Hub back too", () => {
  const { vault, repo } = makeProject({ ...ADR, "docs/plan.md": NOTE("[[0001-use-cookies]]\n") });
  withHub(vault, "[[0001-use-cookies]]\n");
  const before = files(vault);
  const p = plan(vault);
  // The Hub is written after the project's notes, so a read-only project note stops it once both are changed.
  assert.strictEqual(p.updates.at(-1), "docs/api.md");
  fs.chmodSync(path.join(repo, "docs/api.md"), 0o444);
  const r = convert(vault, "apply", "--plan", p.id);
  fs.chmodSync(path.join(repo, "docs/api.md"), 0o666);
  assert.strictEqual(r.status, 1);
  const commands = r.stderr.split("\n").filter((l) => /^ {2}git /.test(l));
  for (const c of commands) require("node:child_process").execSync(c.trim(), { cwd: repo, stdio: "pipe" });
  // Git may be set to write CRLF when it restores a file.
  const lf = (all) => Object.fromEntries(Object.entries(all).map(([f, text]) => [f, text.replace(/\r\n/g, "\n")]));
  assert.deepStrictEqual(lf(files(vault)), lf(before));
});

test("in a single-repo vault the Hub and the project share one git repo", () => {
  const repo = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "honeyspec-convert-"));
  makeRepo(repo);
  node(repo, "scaffold.js", "hub", "--vault", ".", "--sdd", "mattpocock", "--system", "Sys", "--glossary", "GLOSSARY");
  node(repo, "scaffold.js", "project", "--vault", ".", "--repo", "App", "--project", "app", "--feature", "f", "--folder", ".");
  write(repo, { ...ADR, "_Hub/Map.md": NOTE("[[0001-use-cookies]]\n"), "README.md": "docs/adr/0001-use-cookies.md\n" });
  commitAll(repo, `${DAY}T12:00:00Z`);
  const run = (...argv) => node(repo, "convert-existing.js", ...argv, "--vault", ".", "--folder", ".");
  const p = JSON.parse(run("plan", "--json").stdout);
  assert.deepStrictEqual([p.refusals, p.updates], [[], ["_Hub/Map.md", "docs/App.md"]]);
  assert.deepStrictEqual(p.references, [{ file: "README.md", old: "docs/adr/0001-use-cookies.md", new: "docs/adr/app-0001-use-cookies.md" }]);
  assert.strictEqual(run("apply", "--plan", p.id).status, 0);
  assert.strictEqual(read(repo, "_Hub/Map.md"), NOTE("[[app-0001-use-cookies]]\n"));
});
