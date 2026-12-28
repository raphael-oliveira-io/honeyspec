// Text written in ways the older files are allowed to be written, which the conversion must read or leave alone.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const { DAY, read, makeProject, plan, apply } = require("./convert-helpers");
const { commitAll } = require("./vault-helpers");

const T = (status, more = "") => `# T\n${status ? `\n**Status:** ${status}\n` : ""}${more}`;
const ticket = (repo, name) => read(repo, `docs/specs/a/issues/a-${name}.md`);
// The converted project of one feature, "a", with this checklist and these tickets.
function feature(checklist, tickets, spec = "# A\n") {
  const made = makeProject({ ".scratch/a/spec.md": checklist === null ? spec : `${spec}\n## Tickets\n\n${checklist}`,
    ...Object.fromEntries(Object.entries(tickets).map(([k, v]) => [`.scratch/a/issues/${k}.md`, v])) });
  const p = plan(made.vault);
  const out = apply(made.vault);
  return { ...made, p, out, spec: read(made.repo, "docs/specs/a/a - spec.md") };
}
const section = (text) => text.slice(text.indexOf("## Tickets"));

test("a code span of a checklist line that is not a status stays", () => {
  const { repo, spec } = feature("- [ ] 01-x: `src/form.js` holds it\n- [ ] 02-y · `Ana` reviews\n", { "01-x": T("done"), "02-y": T("") });
  assert.match(spec, /- \[x\] \[\[a-01-x\|01-x\]\] · `done`: `src\/form\.js` holds it\n/);
  assert.match(spec, /- \[ \] \[\[a-02-y\|02-y\]\] · `needs-triage` · `Ana` reviews\n/);
  assert.match(ticket(repo, "02-y"), /^status: needs-triage$/m);
});

test("a status of its own that a ticket has is recognised in the checklist", () => {
  const { spec } = feature("- [ ] 01-x · `in-review`\n", { "01-x": T("in-review") });
  assert.match(spec, /- \[ \] \[\[a-01-x\|01-x\]\] · `in-review`\n/);
});

test("a finished ticket stays finished, whatever its capitals and its word for it", () => {
  const { repo, spec, p, out } = feature("- [x] 01-x · `Done`\n- [x] 02-y · `resolved`\n- [ ] 03-z\n", { "01-x": T("Done"), "02-y": T("resolved"), "03-z": T("ready-for-agent") });
  assert.match(spec, /\*\*Status:\*\* 01–02 done → \*\*next: 03\*\*\n[\s\S]*- \[x\] \[\[a-01-x\|01-x\]\] · `done`\n- \[x\] \[\[a-02-y\|02-y\]\] · `resolved`\n/);
  assert.match(ticket(repo, "01-x"), /^status: done$/m);
  assert.deepStrictEqual(p.disagreements, []);
  assert.match(out, /Note check: no problems/);
});

test("numbered lists and numbers with a period are checklist items too", () => {
  const { repo, spec } = feature("1. [x] [01-x](issues/01-x.md)\n2. [x] 02. The second\n", { "01-x": T(""), "02-y": T("") });
  assert.match(ticket(repo, "01-x") + ticket(repo, "02-y"), /status: done[\s\S]*status: done/);
  assert.strictEqual(section(spec).match(/a-0\d-/g).length, 2, "no ticket is listed twice");
  assert.match(spec, /1\. \[x\] \[\[a-01-x\|01-x\]\] · `done`\n2\. \[x\] \[\[a-02-y\|02\]\][^\n]*The second\n/);
});

test("a list item that only speaks of a ticket is not its checklist line", () => {
  const { spec } = feature("- [x] 01-x\n- [ ] 02-y\n\n- 02 and 03 can run in parallel\n", { "01-x": T("done"), "02-y": T("ready-for-agent") });
  assert.match(spec, /\n- 02 and 03 can run in parallel\n/);
});

test("each line of the checklist section keeps its own line ending", () => {
  const { spec } = feature("Prose.\r\n- [ ] 01-x\r\nMore.\n", { "01-x": T("done") });
  assert.match(spec, /Prose\.\r\n- \[x\] \[\[a-01-x\|01-x\]\] · `done`\r\nMore\.\n/);
});

test("a status line whose next is not bold is replaced whole", () => {
  const { spec } = feature("**Status:** none done → next: 01\n\n- [ ] 01-x\n- [ ] 02-y\n", { "01-x": T("done"), "02-y": T("ready-for-agent") });
  assert.match(spec, /\n\*\*Status:\*\* 01 done → \*\*next: 02\*\*\n\n/);
});

test("the checklist of a spec that cannot be converted still gives its tickets their status", () => {
  const { vault, repo } = makeProject({ ".scratch/a/spec.md": '# A\n\n[t](issues/01-x.md "title")\n\n## Tickets\n\n- [x] 01-x\n- [x] [02-y](issues/02-y.md)\n', ".scratch/a/issues/01-x.md": T(""), ".scratch/a/issues/02-y.md": T("") });
  assert.deepStrictEqual(plan(vault).convert.map((f) => [f.status, f.statusFrom]), [["done", "checklist"], ["done", "checklist"]]);
  apply(vault);
  const spec = path.join(repo, ".scratch/a/spec.md");
  fs.writeFileSync(spec, fs.readFileSync(spec, "utf8").replace(' "title"', "").replace("](issues/02-y.md)", "](../../docs/specs/a/issues/a-02-y.md)"));
  commitAll(repo, `${DAY}T13:00:00Z`);
  apply(vault);
  const text = section(read(repo, "docs/specs/a/a - spec.md"));
  assert.match(text, /- \[x\] \[\[a-01-x\|01-x\]\] · `done`\n- \[x\] \[\[a-02-y\|02-y\]\] · `done`\n$/);
});

test("statuses and blockers written as list items or below a heading are read, and stay", () => {
  const { repo } = feature(null, {
    "01-x": "# T\n\n- **Status:** in-progress\n- **Blocked by:** 02\n",
    "02-y": "# T\n\n## Meta\n\n**Status:** done\n**Blocked by:** the wiki\n",
    "03-z": "# T\n\n## Meta\n\n```\n**Status:** done\n```\n",
  });
  assert.match(ticket(repo, "01-x"), /^status: in-progress\nblocked-by: \["\[\[a-02-y\]\]"\]\n[\s\S]*- \*\*Status:\*\* in-progress\n- \*\*Blocked by:\*\* 02\n/m);
  assert.match(ticket(repo, "02-y"), /^status: done\nblocked-by: \[\]\n[\s\S]*\*\*Blocked by:\*\* the wiki\n/m);
  assert.match(ticket(repo, "03-z"), /^status: needs-triage$/m);
});

test("a blocker below a heading that is not a number is an open item", () => {
  const { vault } = makeProject({ ".scratch/a/issues/01-x.md": "# T\n\n## Meta\n\n**Blocked by:** the wiki\n" });
  assert.deepStrictEqual(plan(vault).openBlockers.map((o) => o.text), ["the wiki"]);
});

test("a ticket that names itself as its blocker is an open item, not a link to itself", () => {
  const { vault } = makeProject({ ".scratch/a/issues/01-x.md": "# T\n\n**Blocked by:** 01\n" });
  const p = plan(vault);
  assert.deepStrictEqual([p.convert[0].blockers, p.openBlockers.map((o) => o.text)], [[], ["01"]]);
});

test("code inside a list item, a quote or indented as code is not changed", () => {
  const code = "- item\n\n    ```\n    [s](../spec.md) [[01-x]]\n    ```\n\n> ```\n> [s](../spec.md)\n> ```\n\nText:\n\n    [s](../spec.md) [[01-x]]\n\nAnd [s](../spec.md).\n";
  const { repo } = feature(null, { "01-x": T("done"), "02-y": T("done", `\n${code}`) });
  assert.ok(ticket(repo, "02-y").endsWith(code.replace("And [s](../spec.md)", "And [[a - spec|s]]")));
});

test("a rule at the top of a file is not taken for frontmatter", () => {
  const text = "---\n\nIntro text\n\n---\n\n# T\n";
  const { repo } = feature(null, { "01-x": text });
  assert.match(ticket(repo, "01-x"), /^---\nnote-type: ticket\n[\s\S]*?\nblocked-by: \[\]\n---\n---\n\nIntro text\n\n---\n\n# T\n/);
});

test("an empty status in the frontmatter puts no empty code in the checklist", () => {
  const { spec } = feature(null, { "01-x": "---\nstatus:\n---\n# T\n" });
  assert.match(spec, /- \[ \] \[\[a-01-x\]\]\n/);
});

test("a project note that is not UTF-8 is left alone, and what to add is said", () => {
  const { vault, repo } = makeProject({ ".scratch/a/spec.md": "# A\n" });
  const note = path.join(repo, "docs/api.md");
  fs.appendFileSync(note, Buffer.from([0x63, 0x61, 0x66, 0xe9, 0x0a]));
  commitAll(repo, `${DAY}T13:00:00Z`);
  const before = fs.readFileSync(note);
  assert.match(plan(vault).manual.join(), /\[\[a - spec\]\] from docs\/api\.md/);
  apply(vault);
  assert.ok(fs.readFileSync(note).equals(before));
});
