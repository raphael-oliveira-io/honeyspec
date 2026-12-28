// Applies the conversion as the skill does: plan first, then apply that plan. What counts is what is on disk afterwards.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const { DAY, LOGIN, COOKIE, read, makeProject, plan, apply } = require("./convert-helpers");
const { commitAll } = require("./vault-helpers");

test("specs and tickets are moved into the vault format", () => {
  const { vault, repo } = makeProject(LOGIN);
  const out = apply(vault);
  assert.strictEqual(read(repo, "docs/specs/login/login - spec.md"),
    `---\nnote-type: spec\nproject: api\ntags: [spec, api]\ncreated: ${DAY}\nfeature: login\nstatus: ready-for-agent\n---\n` +
    "# Login\n\nBack to [[api]]\n\n## Problem\n\nNo login.\n\n## Tickets\n\n**Status:** 01 done → **next: 02**\n\n" +
    "- [x] [[login-01-form|01-form]] · `done`\n- [ ] [[login-02-cookie|02-cookie]] · `ready-for-agent` · blocked by 01\n");
  assert.strictEqual(read(repo, "docs/specs/login/issues/login-01-form.md"),
    `---\nnote-type: ticket\nproject: api\ntags: [ticket, api]\ncreated: ${DAY}\nfeature: login\nstatus: done\nblocked-by: []\n---\n` +
    "# 01: Form\n\nBack to [[login - spec]]\n\n**What to build:** the form. See [[login - spec|the spec]].\n\n- [x] It shows\n");
  assert.strictEqual(read(repo, "docs/specs/login/issues/login-02-cookie.md"),
    `---\nnote-type: ticket\nproject: api\ntags: [ticket, api]\ncreated: ${DAY}\nfeature: login\nstatus: ready-for-agent\nblocked-by: ["[[login-01-form]]"]\n---\n` +
    "# 02: Cookie\n\nBack to [[login - spec]]\n\n**What to build:** the cookie.\n\n- [ ] It is set\n");
  assert.ok(!fs.existsSync(path.join(repo, ".scratch")), "nothing is left at the old place");
  assert.match(read(repo, "docs/api.md").replace(/\r\n/g, "\n"), /\| f \|.*\n\| login \| ready-for-agent \| \[\[login - spec\]\] \|\n\n## Decisions/);
  assert.match(out, /Note check: no problems/);
});

const ticket = (repo, name = "login-01-form") => read(repo, `docs/specs/login/issues/${name}.md`);

test("links to files that are not converted are kept and reported", () => {
  const { vault, repo } = makeProject({ ...LOGIN, "README.md": "# api\n", ".scratch/login/issues/01-form.md": "# 01: Form\n\nSee [readme](../../../README.md) and [gone](gone.md).\n" });
  assert.deepStrictEqual(plan(vault).deadLinks, [{ file: ".scratch/login/issues/01-form.md", link: "[readme](../../../README.md)" }]);
  assert.match(apply(vault), /point nowhere after the move \(1\)/);
  assert.match(ticket(repo), /See \[readme\]\(\.\.\/\.\.\/\.\.\/README\.md\) and \[gone\]\(gone\.md\)\./);
});

test("a blocker that is not a plain number keeps its line and is reported", () => {
  const line = "**Blocked by:** 01; signup 02 (the form, 01)";
  const { vault, repo } = makeProject({ ...LOGIN, ".scratch/login/issues/02-cookie.md": `# 02: Cookie\n\n${line}\n\n**Status:** done\n` });
  assert.deepStrictEqual(plan(vault).openBlockers.map((o) => [o.file, o.line]), [[".scratch/login/issues/02-cookie.md", line]]);
  assert.match(apply(vault), /Blockers not understood.*\(1\)/);
  const now = ticket(repo, "login-02-cookie");
  assert.match(now, /^blocked-by: \["\[\[login-01-form\]\]"\]$/m);
  assert.ok(now.endsWith(`\n${line}\n\n`), JSON.stringify(now));
});

test("a number with no ticket, and a blocker section, are not taken as no blocker", () => {
  const { vault, repo } = makeProject({ ...LOGIN, ".scratch/login/issues/01-form.md": "# 01: Form\n\n## Blocked by\n\n- 02\n",
    ".scratch/login/issues/02-cookie.md": "# 02: Cookie\n\nBlocked by: 01, 09\n" });
  assert.deepStrictEqual(plan(vault).openBlockers.map((o) => o.line), ["## Blocked by", "Blocked by: 01, 09"]);
  apply(vault);
  assert.match(ticket(repo, "login-02-cookie"), /blocked-by: \["\[\[login-01-form\]\]"\]/);
});

test("a file whose text would change in another way stays, and links to it stay too", () => {
  const { vault, repo } = makeProject({ ...LOGIN, ".scratch/login/issues/02-cookie.md": COOKIE + '\n[the form](01-form.md "A title")\n' });
  const p = plan(vault);
  assert.deepStrictEqual(p.skipped.map((s) => s.from), [".scratch/login/issues/02-cookie.md"]);
  assert.match(p.skipped[0].reason, /cannot be written as a wikilink/);
  apply(vault);
  assert.ok(fs.existsSync(path.join(repo, ".scratch/login/issues/02-cookie.md")));
  assert.ok(!fs.existsSync(path.join(repo, "docs/specs/login/issues/login-02-cookie.md")));
  assert.match(read(repo, "docs/specs/login/login - spec.md"), /\[02-cookie\]\(issues\/02-cookie\.md\)/);
});

test("a file that is not UTF-8 is skipped", () => {
  const { vault, repo } = makeProject(LOGIN);
  fs.writeFileSync(path.join(repo, ".scratch/login/issues/01-form.md"), Buffer.from("# Caf\xe9\n", "latin1"));
  commitAll(repo, `${DAY}T13:00:00Z`);
  assert.match(plan(vault).skipped[0].reason, /not UTF-8/);
});

test("a spec already in the project note is not listed again, and a note without the section is left alone", () => {
  const { vault, repo } = makeProject(LOGIN);
  fs.appendFileSync(path.join(repo, "docs/api.md"), "\nSee [[login - spec]].\n");
  commitAll(repo, `${DAY}T13:00:00Z`);
  const before = read(repo, "docs/api.md");
  apply(vault);
  assert.strictEqual(read(repo, "docs/api.md"), before);

  const other = makeProject(LOGIN);
  const note = path.join(other.repo, "docs/api.md");
  fs.writeFileSync(note, fs.readFileSync(note, "utf8").replace("## Specs", "## Features"));
  commitAll(other.repo, `${DAY}T13:00:00Z`);
  assert.match(apply(other.vault), /To do by hand \(1\):\n {2}Link \[\[login - spec\]\] from docs\/api\.md/);
});

test("a ticket whose feature has no spec goes back to the project note", () => {
  const { vault, repo } = makeProject({ ".scratch/login/issues/02-cookie.md": COOKIE.replace("01", "None") });
  apply(vault);
  assert.match(ticket(repo, "login-02-cookie"), /\n\nBack to \[\[api\]\]\n\n/);
});
