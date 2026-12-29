// Running the conversion again: finished files are skipped, and only what is new or incomplete is handled.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const { DAY, LOGIN, read, write, files, convert, makeProject, plan, apply } = require("./convert-helpers");
const { commitAll } = require("./vault-helpers");

const ALL = { ...LOGIN, "docs/adr/0001-x.md": "# X\n", "GLOSSARY.md": "# App\n", ".scratch/login/map.md": "# Map\n" };
const SPEC = "docs/specs/login/login - spec.md";
const LOGOUT = "# 03: Logout\n\n**Blocked by:** 02\n\n**Status:** ready-for-agent\n";
// A project converted and committed, and then given more files, committed too.
function converted(first, then = {}) {
  const made = makeProject(first);
  apply(made.vault);
  write(made.repo, then);
  commitAll(made.repo, `${DAY}T13:00:00Z`);
  return made;
}
const froms = (p) => p.convert.map((f) => f.from);

test("a second run has nothing to convert and changes nothing", () => {
  const { vault, repo } = makeProject(ALL);
  apply(vault);
  const before = files(repo);
  assert.match(convert(vault, "plan").stdout, /^api \(api\/\): nothing to convert\n$/);
  const p = plan(vault);
  assert.deepStrictEqual([p.convert, p.updates, p.references, p.refusals], [[], [], [], []]);
  assert.strictEqual(apply(vault), "Nothing to convert.\n");
  assert.deepStrictEqual(files(repo), before);
});

test("a new spec in the older folder is converted alone", () => {
  const { vault, repo } = converted(ALL, { ".scratch/signup/spec.md": "# Signup\n\nAfter [login](../../docs/specs/login/login%20-%20spec.md).\n" });
  const before = files(repo);
  assert.deepStrictEqual(froms(plan(vault)), [".scratch/signup/spec.md"]);
  assert.match(apply(vault), /^Converted 1 files[\s\S]*Note check: no problems/);
  const after = files(repo);
  assert.match(after["docs/specs/signup/signup - spec.md"], /After \[\[login - spec\|login\]\]\./);
  const changed = Object.keys({ ...before, ...after }).filter((f) => before[f] !== after[f]).sort();
  assert.deepStrictEqual(changed, [".scratch/signup/spec.md", "docs/api.md", "docs/specs/signup/signup - spec.md"]);
});

test("a new ticket of a converted feature joins its spec's checklist", () => {
  const { vault, repo } = converted(LOGIN, { ".scratch/login/issues/03-logout.md": LOGOUT });
  const before = read(repo, SPEC);
  const p = plan(vault);
  assert.deepStrictEqual([froms(p), p.updates], [[".scratch/login/issues/03-logout.md"], [SPEC]]);
  assert.match(apply(vault), /Note check: no problems/);
  assert.match(read(repo, "docs/specs/login/issues/login-03-logout.md"), /^blocked-by: \["\[\[login-02-cookie\]\]"\]$/m);
  assert.strictEqual(read(repo, SPEC), before + "- [ ] [[login-03-logout]] · `ready-for-agent` · blocked by 02\n");
});

test("a new ticket with no status takes the one the converted spec's checklist gives", () => {
  const { vault, repo } = converted(LOGIN, { ".scratch/login/issues/03-logout.md": "# 03: Logout\n" });
  fs.appendFileSync(path.join(repo, SPEC), "- [ ] 03-logout · `needs-info`\n");
  commitAll(repo, `${DAY}T14:00:00Z`);
  assert.strictEqual(plan(vault).convert[0].status, "needs-info");
  apply(vault);
  assert.match(read(repo, SPEC), /- \[ \] \[\[login-03-logout\|03-logout\]\] · `needs-info`\n$/);
});

test("the converted spec must be committed, and one whose checklist would lose text is left for the user", () => {
  const { vault, repo } = converted(LOGIN, { ".scratch/login/issues/03-logout.md": LOGOUT });
  fs.appendFileSync(path.join(repo, SPEC), "\nMore.\n");
  assert.match(plan(vault).refusals.join(), /Uncommitted changes[^:]*:\n {2}docs\/specs\/login\/login - spec\.md$/);
  fs.writeFileSync(path.join(repo, SPEC), Buffer.concat([fs.readFileSync(path.join(repo, SPEC)), Buffer.from([0xff, 0x0a])]));
  commitAll(repo, `${DAY}T14:00:00Z`);
  const p = plan(vault);
  assert.deepStrictEqual(p.updates, []);
  assert.match(p.manual.join(), /\[\[login-03-logout\]\][^,]*docs\/specs\/login\/login - spec\.md/);
});

test("files in the new folder with the older name are renamed", () => {
  const { vault, repo } = makeProject({
    "docs/specs/login/spec.md": "# Login\n", "docs/specs/login/issues/01-form.md": "# 01: Form\n\nOf [it](../spec.md).\n\n**Status:** done\n", "docs/specs/login/sketch.md": "x\n",
  });
  assert.deepStrictEqual(plan(vault).notConverted, []);
  apply(vault);
  assert.match(read(repo, "docs/specs/login/issues/login-01-form.md"), /Back to \[\[login - spec\]\]\n\nOf \[\[login - spec\|it\]\]\./);
  assert.match(read(repo, SPEC), /- \[x\] \[\[login-01-form\]\] · `done`\n/);
  assert.ok(!fs.existsSync(path.join(repo, "docs/specs/login/spec.md")));
});

test("a file with its new name gains only the fields or the back line it lacks", () => {
  const ticket = `---\nnote-type: ticket\nstatus: done\nowner: Ana\nproject: api\ntags: [mine]\ncreated: 2024-01-01\nfeature: login\n---\n# 01: Form\n\nBack to [[login - spec]]\n\nText.\n`;
  const spec = `---\nnote-type: spec\nproject: api\ntags: [spec, api]\ncreated: 2024-01-01\nfeature: login\nstatus: done\n---\n# Login\n\nText.\n\n## Tickets\n\n**Status:** 01 done → **next: 02**\n\n- [x] [[login-01-form]] · \`done\`\n- [ ] [[login-02-cookie]] · \`ready-for-agent\` · blocked by 01\n`;
  const { vault, repo } = makeProject({ [SPEC]: spec, "docs/specs/login/issues/login-01-form.md": ticket,
    "docs/specs/login/issues/login-02-cookie.md": "# 02: Cookie\n\n**Blocked by:** 01\n\n**Status:** ready-for-agent\n" });
  assert.match(convert(vault, "plan").stdout, /login-01-form\.md → same name/);
  assert.match(apply(vault), /^Converted 3 files\.[\s\S]*Note check: no problems/);
  assert.strictEqual(read(repo, "docs/specs/login/issues/login-01-form.md"), ticket.replace("feature: login\n", "feature: login\nblocked-by: []\n"));
  assert.strictEqual(read(repo, SPEC), spec.replace("# Login\n", "# Login\n\nBack to [[api]]\n"));
  assert.match(read(repo, "docs/specs/login/issues/login-02-cookie.md"), /^blocked-by: \["\[\[login-01-form\]\]"\]$/m);
});

test("a converted file whose only back line is in a code block gains its own, and one that has both is finished", () => {
  const { vault, repo } = converted(LOGIN);
  const file = "docs/specs/login/issues/login-01-form.md";
  const whole = read(repo, file) + "\n```markdown\nBack to [[Note]]\n```\n";
  write(repo, { [file]: whole });
  commitAll(repo, `${DAY}T14:00:00Z`);
  assert.deepStrictEqual(plan(vault).convert, []);
  write(repo, { [file]: whole.replace("Back to [[login - spec]]\n\n", "") });
  commitAll(repo, `${DAY}T15:00:00Z`);
  assert.deepStrictEqual(froms(plan(vault)), [file]);
  apply(vault);
  assert.strictEqual(read(repo, file), whole);
});

test("a blocker left unresolved is not a file to convert, and the ticket is still not the next one", () => {
  const { vault, repo } = converted({ ".scratch/login/spec.md": "# Login\n", ".scratch/login/issues/01-a.md": "# 01\n\n**Blocked by:** the wiki\n\n**Status:** ready-for-agent\n",
    ".scratch/login/issues/02-b.md": "# 02\n\n**Status:** ready-for-agent\n" });
  assert.deepStrictEqual([plan(vault).convert, plan(vault).openBlockers], [[], []]);
  assert.match(read(repo, SPEC), /next: 02/);
  write(repo, { ".scratch/login/issues/03-c.md": "# 03\n\n**Status:** ready-for-agent\n" });
  commitAll(repo, `${DAY}T14:00:00Z`);
  apply(vault);
  assert.match(read(repo, SPEC), /next: 02/);
});
