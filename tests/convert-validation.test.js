// Prose that looks like a status or a checklist line, other ways to write a finished status, and damage the conversion's
// own checks must catch.
const test = require("node:test");
const assert = require("node:assert");

const { read, makeProject, plan, apply } = require("./convert-helpers");
const { node } = require("./vault-helpers");
const { convertText, checkText } = require("../skills/setup-honeyspec/scripts/convert-text");
const { alignChecklist, checkChecklist } = require("../skills/setup-honeyspec/scripts/convert-checklist");

const T = (status, more = "") => `# T\n${status ? `\n**Status:** ${status}\n` : ""}${more}`;
const ticket = (repo, name) => read(repo, `docs/specs/a/issues/a-${name}.md`);
function feature(checklist, tickets) {
  const made = makeProject({ ".scratch/a/spec.md": checklist === null ? "# A\n" : `# A\n\n## Tickets\n\n${checklist}`,
    ...Object.fromEntries(Object.entries(tickets).map(([k, v]) => [`.scratch/a/issues/${k}.md`, v])) });
  const p = plan(made.vault);
  const out = apply(made.vault);
  return { ...made, p, out, spec: read(made.repo, "docs/specs/a/a - spec.md") };
}

test("a line of a section that only looks like a status is not the ticket's status", () => {
  const { repo, spec } = feature("- [x] 01-x · done\n- [x] 02-y\n- [x] 03-z\n", {
    "01-x": T("", "\n## Response\n\nStatus: OK\n"),
    "02-y": T("", "\n## Acceptance\n\n- Status: pending\n"),
    "03-z": T("", "\n## Notes\n\nStatus: wontfix means closed.\n"),
  });
  for (const name of ["01-x", "02-y", "03-z"]) assert.match(ticket(repo, name), /^status: done$/m);
  assert.strictEqual(spec.match(/- \[x\]/g).length, 3);
});

test("a list item that speaks of tickets is not a checklist line, linked or not", () => {
  const prose = "- [[01-x]] and [[02-y]] can run in parallel\n- 01-x comes first\n- 02-y: after the review\n";
  const { repo, spec } = feature(`${prose}\n- [x] 01-x\n- [ ] 02-y\n`, { "01-x": T(""), "02-y": T("ready-for-agent") });
  assert.match(spec, /\n- \[\[a-01-x\]\] and \[\[a-02-y\]\] can run in parallel\n- 01-x comes first\n- 02-y: after the review\n/);
  assert.match(ticket(repo, "01-x"), /^status: done$/m);
  assert.match(spec, /- \[x\] \[\[a-01-x\|01-x\]\] · `done`\n- \[ \] \[\[a-02-y\|02-y\]\] · `ready-for-agent`\n$/);
});

test("a finished status with something around it still counts as finished", () => {
  const { spec, p, out } = feature("- [x] 01-x\n- [x] 02-y\n- [x] 03-z\n- [x] 04-w\n- [ ] 05-v\n", {
    "01-x": T("**done**"), "02-y": T("Done."), "03-z": T("done (PR 12)"), "04-w": "---\nstatus: done # shipped\n---\n# T\n", "05-v": T("done when merged"),
  });
  assert.match(spec, /\*\*Status:\*\* 01–04 done → \*\*next: 05\*\*\n/);
  assert.strictEqual(spec.match(/- \[x\]/g).length, 4);
  assert.match(spec, /\[\[a-03-z\|03-z\]\] · `done \(PR 12\)`\n/);
  assert.deepStrictEqual(p.disagreements, []);
  assert.match(out, /Note check: no problems/);
});

test("blockers written as a YAML list are read", () => {
  const { spec } = feature(null, { "01-x": '---\nstatus: ready-for-agent\nblocked-by:\n  - "[[02-y]]"\n---\n# T\n', "02-y": T("ready-for-agent") });
  assert.match(spec, /next: 02\*\*[\s\S]*\[\[a-01-x\]\] · `ready-for-agent` · blocked by 02\n/);
});

test("code inside a list item, or over two lines, and comments are not changed", () => {
  const kept = "- item\n\n      [s](../spec.md)\n\n- a `code\n  [s](../spec.md)` span\n\n<!--\nStatus: wontfix\n[s](../spec.md)\n-->\n";
  const { repo } = feature(null, { "01-x": `# T\n\n${kept}\nSee [s](../spec.md).\n` });
  assert.ok(ticket(repo, "01-x").endsWith(`${kept}\nSee [[a - spec|s]].\n`));
  assert.match(ticket(repo, "01-x"), /^status: needs-triage$/m);
});

test("a status line above a rule does not turn the text before it into a heading", () => {
  const { repo } = feature(null, { "01-x": "# T\n\nIntro\nStatus: done\n---\n\nText\n" });
  assert.match(ticket(repo, "01-x"), /^status: done$/m);
  assert.ok(ticket(repo, "01-x").endsWith("Intro\nStatus: done\n---\n\nText\n"));
});

test("a status line that is also in a code block is moved, and the code stays", () => {
  const { repo, p } = feature(null, { "01-x": "# T\n\n```\n**Status:** done\n```\n\n**Status:** done\n\nText\n" });
  assert.deepStrictEqual(p.skipped, []);
  assert.ok(ticket(repo, "01-x").endsWith("```\n**Status:** done\n```\n\nText\n"));
});

test("frontmatter that ends the file gets no second block", () => {
  const { repo } = feature(null, { "01-x": "---\nstatus: done\n---" });
  assert.match(ticket(repo, "01-x"), /^---\nstatus: done\nnote-type: ticket\n[^]*?\n---\nBack to \[\[a - spec\]\]\n/);
  assert.strictEqual(ticket(repo, "01-x").match(/^---$/gm).length, 2);
});

test("counting a folder that is no project of the vault says so", () => {
  const { vault } = makeProject({});
  const wrong = node(vault, "convert-existing.js", "plan", "--vault", ".", "--counts", "--folder", "nope");
  assert.deepStrictEqual([wrong.status, wrong.stdout], [1, ""]);
  assert.match(wrong.stderr, /No project in nope\//);
});

const statuses = { known: ["ready-for-agent", "done", "wontfix"], done: ["done"], closed: ["wontfix"] };
const tickets = [["01", "x", "done"], ["02", "y", "ready-for-agent"], ["03", "z", "ready-for-agent"]]
  .map(([number, slug, status]) => ({ name: `a-${number}-${slug}`, stem: `${number}-${slug}`, number, status, blockers: [] }));

test("the check of a checklist catches damage", () => {
  const before = "# A\n\n## Tickets\n\n- [ ] 01-x when done, see 02\n- [ ] [[02-y]] · `done` (Ana)\n- 01-x and 02-y in parallel\n";
  const good = alignChecklist(before, tickets, statuses);
  assert.strictEqual(checkChecklist(before, good, tickets, statuses), "");
  for (const [from, to] of [["- [x] [[a-01", "- [ ] [[a-01"], ["`ready-for-agent` (Ana)", "`done` (Ana)"], ["[[a-01-x|01-x]]", "[[a-03-z|01-x]]"],
    ["next: 02", "next: 03"], ["01 done", "02 done"], ["when done,", "when,"], ["see 02", "see"], ["(Ana)", "(Ana) soon"],
    ["- 01-x and 02-y in", "- [x] [[a-01-x|01-x]] · `done` and 02-y in"], ["[[a-03-z]]", "[[a-04-w]]"]]) {
    assert.ok(good.includes(from), `${from} in ${good}`);
    assert.notStrictEqual(checkChecklist(before, good.replace(from, to), tickets, statuses), "", `${from} → ${to}`);
  }
});

test("the check of a text catches damage", () => {
  const file = {
    text: "# T\n\n**Status:** done\n\nOne [s](s.md).\n\nTwo.\n\n```\na\n\nb\n```\n", fields: ["note-type", "status"], values: { "note-type": "ticket" }, back: "[[a - spec]]",
    status: { label: "Status", default: "needs-triage", known: statuses.known }, blockers: { label: "Blocked by" }, link: (d) => (d === "s.md" ? { name: "a - spec", text: "" } : null),
  };
  const r = convertText(file);
  const checked = (text) => checkText(file, text, r.moved, r.values);
  assert.deepStrictEqual([r.problem, checked(r.text)], ["", ""]);
  for (const [from, to] of [["status: done", "status: wontfix"], ["[[a - spec|s]]", "[[b - spec|s]]"], ["One [[a - spec|s]].\n\nTwo", "One [[a - spec|s]].\nTwo"], ["a\n\nb", "a\nb"], ["Two.", ""]]) {
    assert.ok(r.text.includes(from), from);
    assert.notStrictEqual(checked(r.text.replace(from, to)), "", `${from} → ${to}`);
  }
});
