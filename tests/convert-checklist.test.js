// The spec's `## Tickets` section after a conversion: created or brought in line with the tickets.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const { read, convert, makeProject, plan, apply } = require("./convert-helpers");

const ticket = (n, status, blockers = "None") => `# ${n}\n\n**Blocked by:** ${blockers}\n\n${status ? `**Status:** ${status}\n\n` : ""}- [ ] x\n`;

// A feature "login" with the given text after the spec's intro and tickets by slug, converted. Returns the spec's text
// from the end of the intro on. The note check must have nothing to say.
function converted(tickets, tail, eol = "\n") {
  const files = { ".scratch/login/spec.md": `# Login\n\nStatus: ready-for-agent\n\nIntro.\n${tail}`.replace(/\n/g, eol) };
  for (const [slug, text] of Object.entries(tickets)) files[`.scratch/login/issues/${slug}.md`] = text;
  const { vault, repo } = makeProject(files);
  const p = plan(vault);
  assert.match(apply(vault), /Note check: no problems/);
  const spec = read(repo, "docs/specs/login/login - spec.md");
  return { p, repo, spec: spec.slice(spec.indexOf("Intro.") + "Intro.".length + eol.length) };
}

test("a spec with tickets and no section gets one, in order", () => {
  const tickets = { "10-last": ticket(10, "ready-for-agent", "02, 03"), "01-a": ticket(1, "done"), "02-b": ticket(2, "done"), "03-c": ticket(3, "ready-for-agent") };
  for (const eol of ["\n", "\r\n"]) {
    assert.strictEqual(converted(tickets, "\n## Notes\n\nOne.", eol).spec, ("\n## Notes\n\nOne.\n\n## Tickets\n\n**Status:** 01–02 done → **next: 03**\n\n" +
      "- [x] [[login-01-a]] · `done`\n- [x] [[login-02-b]] · `done`\n- [ ] [[login-03-c]] · `ready-for-agent`\n" +
      "- [ ] [[login-10-last]] · `ready-for-agent` · blocked by 02, 03\n").replace(/\n/g, eol));
  }
});

test("an existing section is corrected and its extra text stays", () => {
  const tail = "\n## Tickets\n\nOrder matters.\n\n**Status:** none done → **next: 01** (Ana is on it)\n\n" +
    "- [ ] [01-a](issues/01-a.md) · `ready-for-agent` · blocked by nobody (see `notes`)\n  - a detail\n" +
    "- [x] 02-b · done, really\n* [[03-c]] uses `cookies`\n- [ ] an item of its own\n\n## Notes\n\n- [ ] 01 not a ticket line\n";
  const { spec } = converted({ "01-a": ticket(1, "done"), "02-b": ticket(2, "ready-for-agent"), "03-c": ticket(3, "needs-info") }, tail);
  assert.strictEqual(spec, "\n## Tickets\n\nOrder matters.\n\n**Status:** 01 done → **next: 02** (Ana is on it)\n\n" +
    "- [x] [[login-01-a|01-a]] · `done` · blocked by nobody (see `notes`)\n  - a detail\n" +
    "- [ ] [[login-02-b|02-b]] · `ready-for-agent`, really\n* [ ] [[login-03-c|03-c]] · `needs-info` uses `cookies`\n- [ ] an item of its own\n\n## Notes\n\n- [ ] 01 not a ticket line\n");
});

test("a ticket missing from the section is added in its place", () => {
  const tail = "\n## Tickets\n\n- [ ] [02-b](issues/02-b.md) · `ready-for-agent`\n  more on it\n- [ ] [04-d](issues/04-d.md) · `ready-for-agent`\n";
  const t = (n) => ticket(n, "ready-for-agent");
  const { spec } = converted({ "01-a": t(1), "02-b": t(2), "03-c": t(3), "04-d": t(4), "05-e": t(5) }, tail);
  assert.strictEqual(spec, "\n## Tickets\n\n**Status:** none done → **next: 01**\n\n- [ ] [[login-01-a]] · `ready-for-agent`\n" +
    "- [ ] [[login-02-b|02-b]] · `ready-for-agent`\n  more on it\n- [ ] [[login-03-c]] · `ready-for-agent`\n" +
    "- [ ] [[login-04-d|04-d]] · `ready-for-agent`\n- [ ] [[login-05-e]] · `ready-for-agent`\n");
});

test("the status line: what is next is not blocked, and nothing is next when all is closed", () => {
  const statusLine = (tickets) => converted(tickets, "").spec.match(/\*\*Status:.*/)[0];
  assert.strictEqual(statusLine({ "01-a": ticket(1, "done"), "02-b": ticket(2, "ready-for-agent", "03"), "03-c": ticket(3, "ready-for-agent"), "04-d": ticket(4, "done") }),
    "**Status:** 01, 04 done → **next: 03**");
  assert.strictEqual(statusLine({ "01-a": ticket(1, "done"), "02-b": ticket(2, "wontfix") }), "**Status:** 01 done");
  assert.strictEqual(statusLine({ "01-a": ticket(1, "ready-for-agent", "signup 02"), "02-b": ticket(2, "ready-for-agent") }), "**Status:** none done → **next: 02**");
});

test("the ticket's status wins, and the plan lists each disagreement", () => {
  const tail = "\n## Tickets\n\n- [ ] [01-a](issues/01-a.md) · `ready-for-agent`\n- [x] [02-b](issues/02-b.md) · `needs-info`\n- [ ] [03-c](issues/03-c.md) · `done`\n";
  const files = { "01-a": ticket(1, "done"), "02-b": ticket(2, "needs-info"), "03-c": ticket(3, "done") };
  const { p, repo } = converted(files, tail);
  assert.deepStrictEqual(p.disagreements, [
    { file: ".scratch/login/issues/01-a.md", status: "done", checklist: "[ ] ready-for-agent" },
    { file: ".scratch/login/issues/02-b.md", status: "needs-info", checklist: "[x] needs-info" },
    { file: ".scratch/login/issues/03-c.md", status: "done", checklist: "[ ] done" },
  ]);
  assert.match(read(repo, "docs/specs/login/issues/login-01-a.md"), /^status: done$/m);
});

test("a ticket with no status takes the checklist's, and needs-triage when neither has one", () => {
  const tail = "\n## Tickets\n\n- [ ] [01-a](issues/01-a.md) · `needs-info`\n- [x] [02-b](issues/02-b.md)\n- [ ] [03-c](issues/03-c.md)\n";
  const { p, repo, spec } = converted({ "01-a": ticket(1), "02-b": ticket(2), "03-c": ticket(3), "04-d": ticket(4) }, tail);
  const found = p.convert.filter((f) => f.type === "ticket").map((f) => [f.status, f.statusFrom]);
  assert.deepStrictEqual(found, [["needs-info", "checklist"], ["done", "checklist"], ["needs-triage", "default"], ["needs-triage", "default"]]);
  assert.deepStrictEqual(p.disagreements, []);
  assert.match(read(repo, "docs/specs/login/issues/login-02-b.md"), /^status: done$/m);
  assert.match(spec, /- \[x\] \[\[login-02-b\|02-b\]\] · `done`\n/);
});

test("a status outside the triage labels is kept as written, without its backticks", () => {
  const { spec, repo } = converted({ "01-a": ticket(1, "waiting for Ana"), "02-b": ticket(2, "`done`") }, "");
  assert.match(spec, /- \[ \] \[\[login-01-a\]\] · `waiting for Ana`\n- \[x\] \[\[login-02-b\]\] · `done`\n/);
  assert.match(read(repo, "docs/specs/login/issues/login-01-a.md"), /^status: waiting for Ana$/m);
});

test("a spec without tickets gets no section, and a checklist in a code block is not touched", () => {
  const tail = "\n```\n## Tickets\n- [ ] 01-a\n```\n";
  assert.strictEqual(converted({}, tail).spec, tail);
  assert.ok(converted({ "01-a": ticket(1, "done") }, tail).spec.startsWith(tail + "\n## Tickets\n"));
});
