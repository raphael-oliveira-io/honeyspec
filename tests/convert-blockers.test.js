// Blockers that are not plain numbers: open items in the plan, answers passed back, and what stays in the text.
const test = require("node:test");
const assert = require("node:assert");

const { read, write, convert, makeProject, plan, apply } = require("./convert-helpers");

const LINE = "**Blocked by:** 01; signup 02 (the form, 01)";
const FILES = {
  ".scratch/login/spec.md": "# Login\n",
  ".scratch/login/issues/01-form.md": "# 01: Form\n\n**Blocked by:** None\n\n**Status:** done\n",
  ".scratch/login/issues/02-cookie.md": `# 02: Cookie\n\n${LINE}\n\n**Status:** ready-for-agent\n`,
  ".scratch/login/issues/03-logout.md": "# 03: Logout\n\n**Blocked by:** signup 02\n\n**Status:** ready-for-agent\n",
  ".scratch/login/issues/04-help.md": "# 04: Help\n\n**Status:** ready-for-agent\n",
  ".scratch/signup/spec.md": "# Signup\n",
  ".scratch/signup/issues/02-form.md": "# 02: Form\n\n**Status:** ready-for-agent\n",
};
const COOKIE = "login-02-cookie.2", LOGOUT = "login-03-logout.1";
const note = (repo, name, feature = "login") => read(repo, `docs/specs/${feature}/issues/${name}.md`);

test("the plan lists each open item with its ticket and its text", () => {
  const { vault } = makeProject(FILES);
  assert.deepStrictEqual(plan(vault).openBlockers, [
    { id: COOKIE, file: ".scratch/login/issues/02-cookie.md", text: "signup 02 (the form, 01)", line: LINE },
    { id: LOGOUT, file: ".scratch/login/issues/03-logout.md", text: "signup 02", line: "**Blocked by:** signup 02" },
  ]);
  assert.match(convert(vault, "plan").stdout, /login-02-cookie\.2: signup 02 \(the form, 01\)/);
});

test("an answer links the named ticket, is marked as a guess, and leaves the explanation in the text", () => {
  const { vault, repo } = makeProject(FILES);
  const answers = `${COOKIE}=signup-02;${LOGOUT}=signup-02-form`;
  const p = plan(vault, answers);
  assert.deepStrictEqual(p.openBlockers, []);
  assert.deepStrictEqual(p.guesses, [
    { id: COOKIE, file: ".scratch/login/issues/02-cookie.md", text: "signup 02 (the form, 01)", blockers: ["signup-02-form"] },
    { id: LOGOUT, file: ".scratch/login/issues/03-logout.md", text: "signup 02", blockers: ["signup-02-form"] },
  ]);
  assert.match(convert(vault, "plan", "--answers", answers).stdout, /guess[^\n]*\(2\):\n {2}\.scratch\/login\/issues\/02-cookie\.md: signup 02 \(the form, 01\) → signup-02-form/);
  assert.match(apply(vault, answers), /Note check: no problems/);
  assert.match(note(repo, "login-02-cookie"), /^blocked-by: \["\[\[login-01-form\]\]", "\[\[signup-02-form\]\]"\]$/m);
  assert.ok(note(repo, "login-02-cookie").includes(`\n${LINE}\n`), "the explanation stays");
  assert.match(note(repo, "login-03-logout"), /^blocked-by: \["\[\[signup-02-form\]\]"\]$/m);
  assert.doesNotMatch(note(repo, "login-03-logout"), /Blocked by/, "nothing is left to explain");
  const spec = read(repo, "docs/specs/login/login - spec.md");
  assert.match(spec, /→ \*\*next: 04\*\*/, "02 and 03 wait for a ticket of the other feature");
  assert.match(spec, /\[\[login-02-cookie\]\] · `ready-for-agent` · blocked by 01, \[\[signup-02-form\]\]\n/);
});

test("an item with no answer keeps its line, and only what is certain is linked", () => {
  const { vault, repo } = makeProject(FILES);
  const out = apply(vault, `${LOGOUT}=signup-02`);
  assert.match(out, /Blockers not understood.*\(1\):\n {2}login-02-cookie\.2/);
  assert.match(note(repo, "login-02-cookie"), /^blocked-by: \["\[\[login-01-form\]\]"\]$/m);
  assert.ok(note(repo, "login-02-cookie").includes(`\n${LINE}\n`));
});

test("an answer can name several tickets, or say that the text names none", () => {
  const { vault, repo } = makeProject(FILES);
  apply(vault, `${COOKIE}=none; ${LOGOUT}=signup-02, login-01`);
  assert.match(note(repo, "login-02-cookie"), /^blocked-by: \["\[\[login-01-form\]\]"\]$/m);
  assert.ok(note(repo, "login-02-cookie").includes(LINE));
  assert.match(note(repo, "login-03-logout"), /^blocked-by: \["\[\[signup-02-form\]\]", "\[\[login-01-form\]\]"\]$/m);
});

test("a blocker section is an open item too, and its text stays", () => {
  const { vault, repo } = makeProject({ ...FILES, ".scratch/login/issues/04-help.md": "# 04: Help\n\n## Blocked by\n\n- the form\n" });
  apply(vault, "login-04-help.1=login-01");
  assert.match(note(repo, "login-04-help"), /^blocked-by: \["\[\[login-01-form\]\]"\]$/m);
  assert.match(note(repo, "login-04-help"), /\n## Blocked by\n\n- the form\n/);
});

test("answers that do not fit are refused, all of them at once", () => {
  const { vault } = makeProject(FILES);
  const r = convert(vault, "plan", "--json", "--answers", `${COOKIE}=signup-09;nope.1=signup-02;${LOGOUT}=login-03;gibberish`);
  assert.strictEqual(r.status, 1);
  const text = JSON.parse(r.stdout).refusals.join("\n");
  assert.match(text, /login-02-cookie\.2: there is no ticket signup-09/);
  assert.match(text, /nope\.1: there is no open item/);
  assert.match(text, /login-03-logout\.1: a ticket cannot block itself/);
  assert.match(text, /gibberish: not written as <item>=<ticket>/);
});

test("the plan with answers and the one without are different plans", () => {
  const { vault } = makeProject(FILES);
  const r = convert(vault, "apply", "--plan", plan(vault, `${LOGOUT}=signup-02`).id);
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /Nothing was changed/);
});

test("blockers already in the frontmatter are kept, also when their note does not exist here", () => {
  const { vault, repo } = makeProject({ ...FILES, ".scratch/login/issues/04-help.md": '---\nblocked-by: ["[[elsewhere-01-x]]"]\n---\n# 04: Help\n\n**Status:** ready-for-agent\n' });
  apply(vault);
  assert.match(note(repo, "login-04-help"), /^blocked-by: \["\[\[elsewhere-01-x\]\]"\]$/m);
  assert.match(read(repo, "docs/specs/login/login - spec.md"), /\[\[login-04-help\]\] · `ready-for-agent` · blocked by \[\[elsewhere-01-x\]\]\n/);
});

test("an answer can name a ticket of another project of the vault, by its note's name", () => {
  const { vault, repo } = makeProject(FILES);
  write(vault, { "web/docs/specs/page/issues/page-01-top.md": "---\nnote-type: ticket\nstatus: done\n---\n# 01\n" });
  apply(vault, `${LOGOUT}=page-01-top`);
  assert.match(note(repo, "login-03-logout"), /^blocked-by: \["\[\[page-01-top\]\]"\]$/m);
});
