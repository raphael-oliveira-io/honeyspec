// What the conversion changes in a file's text, and that nothing else changes.
const test = require("node:test");
const assert = require("node:assert");

const { DAY, LOGIN, read, convert, makeProject, apply } = require("./convert-helpers");

const ticket = (repo, name = "login-01-form") => read(repo, `docs/specs/login/issues/${name}.md`);

test("text and line endings are kept, with LF and with CRLF", () => {
  const body = "Tabs\tand  double  spaces.  \n\n\n```\n**Status:** in code [x](../spec.md)\n```\n\nInline `[x](../spec.md)`, é, ✓\n\n## Comments\n\nStatus: not this one\n\nno last line break";
  for (const eol of ["\n", "\r\n"]) {
    const { vault, repo } = makeProject({ ...LOGIN, ".scratch/login/issues/01-form.md": `# 01: Form\n\nStatus: done\n\n${body}`.replace(/\n/g, eol) });
    apply(vault);
    const now = ticket(repo);
    assert.ok(now.endsWith(`# 01: Form\n\nBack to [[login - spec]]\n\n${body}`.replace(/\n/g, eol)), JSON.stringify(now));
    assert.strictEqual(now.split("\n").length, now.split(eol).length, "one kind of line ending");
  }
});

test("a back line inside a code block does not stand for the ticket's own", () => {
  const body = "Example:\n\n```markdown\n# Note\n\nBack to [[Note]]\n```\n";
  const { vault, repo } = makeProject({ ...LOGIN, ".scratch/login/issues/01-form.md": `# 01: Form\n\nStatus: done\n\n${body}` });
  assert.match(apply(vault), /Note check: no problems/);
  assert.ok(ticket(repo).endsWith(`# 01: Form\n\nBack to [[login - spec]]\n\n${body}`), ticket(repo));
});

test("fields already in the frontmatter are kept, and so is the line that repeats one of them", () => {
  const { vault, repo } = makeProject({ ...LOGIN,
    ".scratch/login/issues/01-form.md": "---\nowner: Ana   # lead\nstatus: claimed\n---\n# 01: Form\n\nStatus: done\n" });
  apply(vault);
  assert.strictEqual(ticket(repo), `---\nowner: Ana   # lead\nstatus: claimed\nnote-type: ticket\nproject: api\ntags: [ticket, api]\ncreated: ${DAY}\n` +
    "feature: login\nblocked-by: []\n---\n# 01: Form\n\nBack to [[login - spec]]\n\nStatus: done\n");
});

test("a ticket with no status gets needs-triage, and an unknown status is kept as written", () => {
  const { vault, repo } = makeProject({ ".scratch/login/spec.md": "# Login\n", ".scratch/login/issues/01-form.md": "# 01: Form\n",
    ".scratch/login/issues/02-cookie.md": "# 02: Cookie\n\n**Status:** done: see PR 4\n" });
  assert.match(convert(vault, "plan").stdout, /01-form\.md → .*status needs-triage, none was written/);
  apply(vault);
  assert.match(ticket(repo), /^status: needs-triage$/m);
  assert.match(ticket(repo, "login-02-cookie"), /^status: "done: see PR 4"$/m);
});

test("the other wordings of a link become wikilinks with the same text", () => {
  const { vault, repo } = makeProject({ ...LOGIN, ".scratch/login/issues/01-form.md":
    "# 01: Form\n\n[a `b` c](./02-cookie.md#whats-next) and [login - spec](<../spec.md>), [web](https://x.y/spec.md), [here](#top)\n\n" +
    "| t |\n|---|\n| [spec](../spec.md) |\n",
    ".scratch/login/issues/02-cookie.md": "# 02: Cookie\n\n## What's next?\n" });
  apply(vault);
  assert.match(ticket(repo), /\n\[\[login-02-cookie#What's next\?\|a `b` c\]\] and \[\[login - spec\]\], \[web\]\(https:\/\/x\.y\/spec\.md\), \[here\]\(#top\)\n/);
  assert.match(ticket(repo), /\n\| \[\[login - spec\\\|spec\]\] \|\n/);
});
