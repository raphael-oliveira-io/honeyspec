// The notes about the code: modules, research, reviews and PR links, in vaults built by the scaffold.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { SCRIPTS, node, makeVault, commitAll } = require("./vault-helpers");

test("a new project note has a place for modules and research, and passes the note check", () => {
  const vault = makeVault("api");
  const file = path.join(vault, "api", "docs", "api.md");
  const text = fs.readFileSync(file, "utf8");
  assert.match(text, /^no-module-note: \[\]$/m);
  assert.deepStrictEqual(text.match(/^## .*$/gm), ["## Specs", "## Decisions", "## Domain", "## Modules", "## Research", "## Views"]);
  assert.strictEqual(node(vault, "check-obsidian-note.js", file).stdout, "");
});

test("the module template has the agreed shape, and Note-Conventions names the type", () => {
  const template = fs.readFileSync(path.join(SCRIPTS, "..", "templates", "module.md"), "utf8");
  assert.match(template, /^note-type: module$[\s\S]*^code: \[/m);
  assert.match(template, /^Back to \[\[/m);
  assert.deepStrictEqual(template.match(/^## .*$/gm), ["## What it does", "## Main pieces", "## How it connects"]);
  const conventions = fs.readFileSync(path.join(makeVault("api"), "_Hub", "Note-Conventions.md"), "utf8");
  assert.match(conventions, /^note-type: .*\| module \| research \| review \|/m);
  assert.match(conventions.split("profile:begin")[1], /docs\/modules\/<project> - <module>\.md/);
});

// ---- The module proposal in the done review ----

let sessions = 0;
const newSession = () => `code-docs-${process.pid}-${Date.now()}-${++sessions}`;
const DAY = "2026-12-30";
// The templates have CRLF line endings when git checks them out that way on Windows.
const lf = (text) => text.replace(/\r\n/g, "\n");

function write(vault, rel, text) {
  const file = path.join(vault, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return file;
}

const props = (type, extra = "") => `---\nnote-type: ${type}\nproject: api\ntags: [${type}, api]\ncreated: ${DAY}\n${extra}---\n`;

// Moves the ticket pay-<nn> of api to done, and returns what the hook tells the agent about it.
function done(vault, session = newSession(), nn = "01") {
  const file = write(vault, `api/docs/specs/pay/issues/pay-${nn}.md`, `${props("ticket", "feature: pay\nstatus: done\nblocked-by: []\n")}# ${nn}\n\nBack to [[pay - spec]]\n`);
  const r = spawnSync(process.execPath, [path.join(SCRIPTS, "check-obsidian-note.js")],
    { input: JSON.stringify({ session_id: session, tool_input: { file_path: file } }), encoding: "utf8" });
  assert.strictEqual(r.status, 0, r.stderr);
  return JSON.parse(r.stdout || '{"hookSpecificOutput":{"additionalContext":""}}').hookSpecificOutput.additionalContext;
}

// The folders the hook proposes, in order.
const proposed = (context) => [...(context.split("Module notes: ")[1] || "").split("\nLeave out")[0].matchAll(/^- (?:`(.+)`|(and .*))$/gm)].map((m) => m[1] || m[2]);
const COMMIT = "2026-12-01T00:00:00Z";
const commit = (vault) => commitAll(path.join(vault, "api"), COMMIT);

// A vault whose repo api has code in src/core and an open ticket, all committed.
function codeVault() {
  const vault = makeVault("api");
  write(vault, "api/src/core/a.js", "1\n");
  write(vault, "api/docs/specs/pay/pay - spec.md", `${props("spec", "feature: pay\nstatus: ready-for-agent\n")}# pay\n\nBack to [[api]]\n\n## Tickets\n\n- [x] [[pay-01]] · \`done\`\n- [x] [[pay-02]] · \`done\`\n`);
  commit(vault);
  return vault;
}

const setProject = (vault, change) => { const f = path.join(vault, "api/docs/api.md"); fs.writeFileSync(f, change(lf(fs.readFileSync(f, "utf8")))); };
const moduleNote = (vault, name, code) => {
  write(vault, `api/docs/modules/api - ${name}.md`, `${props("module", `code: ${code}\n`)}# api - ${name}\n\nBack to [[api]]\n`);
  setProject(vault, (t) => t.replace("## Modules\n", `## Modules\n\n- [[api - ${name}]]\n`));
};

test("a done ticket lists the touched folders no module note covers, new files included, and says how to propose", () => {
  const vault = codeVault();
  write(vault, "api/src/core/a.js", "2\n");
  write(vault, "api/src/new/deep/é b.js", "");
  const context = done(vault);
  assert.deepStrictEqual(proposed(context), ["src/core", "src/new/deep"]);
  assert.match(context, /propose to the user[\s\S]*Never write a module note without a yes/);
  assert.match(context, /add the folder to `no-module-note` in the frontmatter of \[\[api\]\]/);
  assert.match(context, /docs\/modules\/api - <module>\.md/);
  assert.ok(fs.existsSync(context.match(/from the template (.+?module\.md)/)[1]));
});

test("a covered folder, one under a covering parent and a declined one are not listed", () => {
  const vault = codeVault();
  moduleNote(vault, "core", '["./src/Core/"]');
  moduleNote(vault, "web", "[web]");
  setProject(vault, (t) => t.replace("no-module-note: []", "no-module-note: [lib, tests/**]"));
  commit(vault);
  for (const f of ["src/core/a.js", "web/x/y.js", "lib/a.js", "lib/sub/a.js", "tests/a.js", "tests/unit/a.js", "web-v2/a.js"]) write(vault, `api/${f}`, "x\n");
  assert.deepStrictEqual(proposed(done(vault)), ["lib/sub", "web-v2"]);
});

test("the review names the module notes that cover the touched code, also when the folder is gone, and no others", () => {
  const vault = codeVault();
  moduleNote(vault, "core", "[src/core]");
  moduleNote(vault, "web", "[web]");
  commit(vault);
  fs.rmSync(path.join(vault, "api/src/core"), { recursive: true });
  const context = done(vault);
  assert.match(context, /^- \[\[api - core\]\]$/m);
  assert.doesNotMatch(context, /api - web/);
  assert.deepStrictEqual(proposed(context), []);
});

test("with no code pending, the last commit's folders are used", () => {
  const vault = codeVault();
  write(vault, "api/src/late/a.js", "");
  commit(vault);
  write(vault, "api/package.json", "{}");
  assert.deepStrictEqual(proposed(done(vault)), ["src/late"]);
});

test("after a merge, the folders of both sides are listed", () => {
  const vault = codeVault();
  const git = (...argv) => { const r = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...argv], { cwd: path.join(vault, "api"), encoding: "utf8" }); assert.strictEqual(r.status, 0, r.stderr); };
  git("checkout", "-qb", "ticket");
  write(vault, "api/src/two/a.js", "");
  commit(vault);
  git("checkout", "-q", "-");
  write(vault, "api/src/one/a.js", "");
  commit(vault);
  git("merge", "-q", "--no-edit", "ticket");
  assert.deepStrictEqual(proposed(done(vault)).sort(), ["src/one", "src/two"]);
});

test("docs, dot folders, build output, notes and the repo's root are never listed", () => {
  const vault = codeVault();
  write(vault, "api/.gitignore", "dist/\n");
  for (const f of ["docs/x/a.js", "pkg/docs/a.js", ".github/workflows/a.yml", "node_modules/m/a.js", "dist/a.js", "index.js"]) write(vault, `api/${f}`, "");
  write(vault, "api/ideas/one.md", `${props("note")}# one\n\nBack to [[api]]\n`);
  write(vault, "api/src/core/a.js", "2\n");
  assert.deepStrictEqual(proposed(done(vault)), ["src/core"]);
});

test("a repo that hides its non-note files in Obsidian still gets the proposal", () => {
  const vault = codeVault();
  assert.strictEqual(node(vault, "non-notes.js", "hide", "--vault", ".", "--folder", "api").status, 0);
  assert.match(fs.readFileSync(path.join(vault, ".obsidian/app.json"), "utf8"), /api\/src/);
  write(vault, "api/src/core/a.js", "2\n");
  assert.deepStrictEqual(proposed(done(vault)), ["src/core"]);
});

test("a folder is proposed once per session, and at most 20 at a time", () => {
  const vault = codeVault();
  const names = Array.from({ length: 23 }, (_, i) => `src/m${i + 10}`);
  for (const n of names) write(vault, `api/${n}/a.js`, "");
  const session = newSession();
  assert.deepStrictEqual(proposed(done(vault, session)), [...names.slice(0, 20), "and 3 more"]);
  assert.deepStrictEqual(proposed(done(vault, session, "02")), names.slice(20));
  assert.strictEqual(proposed(done(vault)).length, 21);
});

test("in a project that is a folder of a larger git repo, folders are relative to the project", () => {
  const vault = codeVault();
  const outer = fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-outer-"));
  fs.rmSync(path.join(vault, "api/.git"), { recursive: true });
  fs.renameSync(vault, path.join(outer, "vault"));
  commitAll(outer, COMMIT);
  write(outer, "other/a.js", "");
  write(outer, "vault/api/src/core/a.js", "2\n");
  assert.deepStrictEqual(proposed(done(path.join(outer, "vault"))), ["src/core"]);
});

test("no proposal without a project note, or without commits", () => {
  const vault = codeVault();
  write(vault, "api/src/core/a.js", "2\n");
  fs.rmSync(path.join(vault, "api/.git"), { recursive: true });
  spawnSync("git", ["init", "-q"], { cwd: path.join(vault, "api") });
  assert.deepStrictEqual(proposed(done(vault)), []);
  commit(vault);
  write(vault, "api/src/core/a.js", "3\n");
  fs.rmSync(path.join(vault, "api/docs/api.md"));
  assert.deepStrictEqual(proposed(done(vault)), []);
});

// ---- Research, reviews and PR links ----

const check = (vault, rel) => node(vault, "check-obsidian-note.js", path.join(vault, rel)).stdout;
const block = (vault, name) => fs.readFileSync(path.join(vault, "api", name), "utf8").split("honeyspec:begin")[1];
// The states of api, and the files that are out of date, after a block loses the line that matches.
function statusWithout(vault, name, line) {
  const file = path.join(vault, "api", name), text = lf(fs.readFileSync(file, "utf8"));
  assert.match(text, line);
  fs.writeFileSync(file, text.replace(line, ""));
  const { states, blocks } = JSON.parse(node(vault, "vault-status.js", "--vault", ".", "--json").stdout)[0];
  return [states, blocks];
}

test("the domain block says where research goes, the config block points to it, and an older block is outdated", () => {
  const vault = makeVault("api");
  const domain = block(vault, "docs/agents/domain.md");
  assert.match(domain, /`docs\/research\/api - research <topic>\.md`, with `Back to \[\[api\]\]`.*under `## Research` in `docs\/api\.md`/);
  assert.match(domain, /`\.\.\/_Hub\/research\/system - research <topic>\.md`.*`Back to \[\[Sys\]\]`/);
  assert.match(domain, /The brief or spec that prompted the research links the note/);
  assert.match(block(vault, "AGENTS.md"), /Research goes in `docs\/research\/`/);
  assert.deepStrictEqual(statusWithout(vault, "docs/agents/domain.md", /^- \*\*Research notes:[\s\S]*?(?=<!--)/m), [["outdated-blocks"], ["docs/agents/domain.md"]]);
});

test("research notes that follow the rules pass the note check, in the project and in the Hub", () => {
  const vault = makeVault("api");
  const rel = "api/docs/research/api - research queues.md", hub = "_Hub/research/system - research auth.md";
  write(vault, rel, `${props("research")}# api - research queues\n\nBack to [[api]]\n`);
  write(vault, hub, `${props("research").replace("project: api", "project: system")}# system - research auth\n\nBack to [[Sys]]\n`);
  assert.match(check(vault, rel), /No note links to/);
  setProject(vault, (t) => t.replace("## Research\n", "## Research\n\n- [[api - research queues]]\n"));
  fs.appendFileSync(path.join(vault, "_Hub/Sys.md"), "\n## Research\n\n- [[system - research auth]]\n");
  assert.deepStrictEqual([check(vault, rel), check(vault, hub)], ["", ""]);
});

test("the issue-tracker block says how to save reviews and record pull requests, and an older block is outdated", () => {
  const vault = makeVault("api");
  const text = block(vault, "docs/agents/issue-tracker.md");
  assert.match(text, /\*\*Reviews:\*\* when `\/code-review` found a spec/);
  assert.match(text, /With no such spec, save nothing/);
  assert.match(text, /`note-type: review`, `project: api`/);
  assert.match(text, /add `pr: <url>` to the frontmatter/);
  assert.deepStrictEqual(statusWithout(vault, "docs/agents/issue-tracker.md", /^- \*\*Pull requests:.*\n/m), [["outdated-blocks"], ["docs/agents/issue-tracker.md"]]);
});

test("a review note without its feature is reported, and a complete one passes", () => {
  const vault = codeVault();
  const rel = "api/docs/specs/pay/pay - review 2026-12-30.md";
  const review = (extra) => write(vault, rel, `${props("review", extra)}# pay - review 2026-12-30\n\nBack to [[pay - spec]]\n\nReviewed: [[pay-01]].\n\n## Standards\n\nNone.\n\n## Spec\n\nNone.\n`);
  fs.appendFileSync(path.join(vault, "api/docs/specs/pay/pay - spec.md"), "\n## Reviews\n\n- [[pay - review 2026-12-30]]: 01\n");
  review("");
  assert.match(check(vault, rel), /Frontmatter is missing: feature \(note-type: review\)/);
  review("feature: pay\n");
  assert.strictEqual(check(vault, rel), "");
});

test("a pr field on a spec passes the note check", () => {
  const vault = codeVault();
  const rel = "api/docs/specs/pay/pay - spec.md", file = path.join(vault, rel);
  setProject(vault, (t) => `${t}\n[[pay - spec]]\n`);
  fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace("feature: pay\n", "feature: pay\npr: https://github.com/o/r/pull/1\n"));
  assert.strictEqual(check(vault, rel), "");
});

// ---- Vaults set up before module and research notes ----

const views = (vault, ...more) => node(vault, "scaffold.js", "views", "--vault", ".", ...more).stdout;
const projectFile = (vault) => path.join(vault, "api/docs/api.md");
const headings = (text) => text.match(/^## [^\r\n]*/gm);

// Takes out of the project note what an older version did not write, and returns the text left.
function olderProject(vault, change = (t) => t) {
  setProject(vault, (t) => change(t.replace(/\r\n/g, "\n").replace("no-module-note: []\n", "").replace("## Modules\n\n## Research\n\n", "")));
  return fs.readFileSync(projectFile(vault), "utf8");
}

test("an older project note gains the sections and the field once, and the plan lists them without writing", () => {
  const vault = makeVault("api"), file = projectFile(vault), fresh = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  const old = olderProject(vault);
  const plan = views(vault, "--dry-run");
  for (const line of ['api/docs/api.md: section "## Modules"', 'api/docs/api.md: section "## Research"', "api/docs/api.md: field no-module-note"]) assert.ok(plan.includes(line), plan);
  assert.strictEqual(fs.readFileSync(file, "utf8"), old);
  assert.match(views(vault), /Added \(3\)/);
  assert.strictEqual(fs.readFileSync(file, "utf8"), fresh);
  assert.match(views(vault), /No view, colour, embed, section or epic template is missing/);
  assert.strictEqual(fs.readFileSync(file, "utf8"), fresh);
  assert.strictEqual(check(vault, "api/docs/api.md"), "");
});

test("what the user already has stays: a section with text, a filled field, CRLF line endings and a heading in code", () => {
  const vault = makeVault("api"), file = projectFile(vault);
  olderProject(vault, (t) => t.replace("---\n# api", "no-module-note:\n  - src/x\n---\n# api").replace("## Views", "## Modules\n\nMine.\n\n```md\n## Research\n```\n\n## Views").replace(/\n/g, "\r\n"));
  views(vault);
  const text = fs.readFileSync(file, "utf8");
  assert.strictEqual(text.match(/no-module-note/g).length, 1);
  assert.match(text, /## Modules\r\n\r\nMine\.\r\n\r\n```md\r\n## Research\r\n```\r\n\r\n## Research\r\n\r\n## Views\r\n/);
  assert.doesNotMatch(text, /[^\r]\n/);
});

test("a note that lacks the views too gets everything in the order of a new one", () => {
  const vault = makeVault("api");
  olderProject(vault, (t) => t.slice(0, t.indexOf("## Views")));
  views(vault);
  assert.deepStrictEqual(headings(fs.readFileSync(projectFile(vault), "utf8")), ["## Specs", "## Decisions", "## Domain", "## Modules", "## Research", "## Views"]);
});

// ---- Found by the review of this feature ----

test("folder lists are read in every form YAML allows, with comments and names in brackets", () => {
  const forms = ["  - app/[id] # legacy\n  - \"app/[slug]\" # x\n", " [\n  \"app/[id]\", # legacy\n  \"app/[slug]\"\n]\n", " [\"app/[id]\", \"/app/[slug]/\"] # both\n"];
  for (const form of forms) {
    const vault = codeVault();
    setProject(vault, (t) => t.replace(/no-module-note: \[\]\r?\n/, `no-module-note:${form.startsWith("  -") ? "\n" : ""}${form}`));
    for (const f of ["app/[id]/a.js", "app/[slug]/a.js", "app/a.js"]) write(vault, `api/${f}`, "");
    assert.deepStrictEqual(proposed(done(vault)), ["app"], form);
  }
  const vault = codeVault();
  moduleNote(vault, "core", "[\n  src/core,\n]");
  assert.strictEqual(check(vault, "api/docs/modules/api - core.md"), "");
});

test("a note that cannot be read does not silence the done review", { skip: process.platform === "win32" }, () => {
  const vault = codeVault();
  fs.symlinkSync("nowhere.md", path.join(vault, "api/docs/old.md"));
  write(vault, "api/src/core/a.js", "2\n");
  assert.deepStrictEqual(proposed(done(vault)), ["src/core"]);
});

test("a git repo inside the project and the end of a shallow clone propose nothing", () => {
  const vault = codeVault(), api = path.join(vault, "api");
  write(vault, "api/src/late/a.js", "");
  commit(vault);
  write(vault, "api/sandbox/a.js", "");
  commitAll(path.join(api, "sandbox"), COMMIT);
  assert.deepStrictEqual(proposed(done(vault)), ["src/late"]);
  fs.renameSync(api, path.join(vault, "full"));
  const r = spawnSync("git", ["clone", "-q", "--depth", "1", `file://${path.join(vault, "full").split(path.sep).join("/").replace(/^(?!\/)/, "/")}`, "api"], { cwd: vault, encoding: "utf8" });
  assert.strictEqual(r.status, 0, r.stderr);
  fs.renameSync(path.join(vault, "full"), fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-full-")) + "/full");
  const context = done(vault);
  assert.match(context, /Done review/);
  assert.deepStrictEqual(proposed(context), []);
});

test("\"and N more\" counts only folders not proposed yet in the session", () => {
  const vault = codeVault(), session = newSession();
  const add = (from, to) => { for (let i = from; i < to; i++) write(vault, `api/src/m${i}/a.js`, ""); };
  add(10, 30);
  assert.strictEqual(proposed(done(vault, session)).length, 20);
  add(30, 32);
  assert.deepStrictEqual(proposed(done(vault, session, "02")), ["src/m30", "src/m31"]);
});

test("a Views heading in a comment is not where the sections go", () => {
  const vault = makeVault("api");
  olderProject(vault, (t) => t.replace("## Specs", "<!--\n## Views\n-->\n\n## Specs"));
  views(vault);
  assert.deepStrictEqual(headings(fs.readFileSync(projectFile(vault), "utf8")).slice(-3), ["## Modules", "## Research", "## Views"]);
});

test("folders that a merge brought in do not hide the ticket's own, nor use up their proposal", () => {
  for (const ticketFirst of [true, false]) {
    const vault = codeVault(), session = newSession();
    const git = (...argv) => { const r = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...argv], { cwd: path.join(vault, "api"), encoding: "utf8" }); assert.strictEqual(r.status, 0, r.stderr); };
    git("checkout", "-qb", "ticket");
    write(vault, "api/src/mine/a.js", "");
    commit(vault);
    git("checkout", "-q", "-");
    for (let i = 10; i < 36; i++) write(vault, `api/other/m${i}/a.js`, "");
    commit(vault);
    if (ticketFirst) git("checkout", "-q", "ticket");
    git("merge", "-q", "--no-edit", ticketFirst ? "-" : "ticket");
    const first = proposed(done(vault, session));
    assert.ok(first.includes("src/mine"), first.join());
    assert.strictEqual(first.length, 21);
    assert.ok(!proposed(done(vault, session, "02")).includes("src/mine"), "the same merge does not propose it again");
    write(vault, "api/other/m10/a.js", "2\n");
    fs.rmSync(path.join(vault, "api/docs/specs/pay/issues/pay-03.md"), { force: true });
    assert.deepStrictEqual(proposed(done(vault, session, "03")), ["other/m10"]);
  }
});

test("a git submodule does not propose its parent folder", () => {
  const vault = codeVault(), api = path.join(vault, "api");
  write(vault, "api/vendor/lib/a.js", "");
  commitAll(path.join(api, "vendor/lib"), COMMIT);
  const r = spawnSync("git", ["-c", "advice.addEmbeddedRepo=false", "add", "vendor/lib"], { cwd: api, encoding: "utf8" });
  assert.strictEqual(r.status, 0, r.stderr);
  write(vault, "api/src/core/a.js", "2\n");
  assert.deepStrictEqual(proposed(done(vault)), ["src/core"]);
});

test("a project note that lacks only the field gains it, and a section in other letter case counts", () => {
  const vault = makeVault("api"), file = projectFile(vault);
  setProject(vault, (t) => t.replace("no-module-note: []\n", "").replace("## Modules", "## modules"));
  assert.match(views(vault), /Added \(1\):\n  api\/docs\/api\.md: field no-module-note/);
  const text = lf(fs.readFileSync(file, "utf8"));
  assert.match(text, /^no-module-note: \[\]\n---$/m);
  assert.doesNotMatch(text, /## Modules/);
});
