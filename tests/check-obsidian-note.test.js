// Runs the hook as Claude Code does (JSON on stdin) against a throwaway vault.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const HOOK = path.join(__dirname, "..", "skills", "setup-honeyspec", "scripts", "check-obsidian-note.js");
const DAY = "2026-10-27";

function note(type, extra, body) {
  return `---\nnote-type: ${type}\nproject: p\n${extra}tags: [${type}]\ncreated: ${DAY}\n---\n${body}\n`;
}

// A small valid vault: entry note → project note → spec → one ticket, plus a glossary per repo.
function makeVault(conventionsExtra = "sdd: mattpocock\n") {
  const vault = fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-test-"));
  const files = {
    ".obsidian/app.json": "{}",
    "_Hub/Note-Conventions.md": `---\nnote-type: hub\nproject: system\n${conventionsExtra}tags: [hub]\ncreated: ${DAY}\n---\n# Note-Conventions\n\nBack to [[Sys]]\n`,
    "_Hub/Sys.md": `---\nnote-type: hub\nproject: system\ntags: [hub, moc]\ncreated: ${DAY}\n---\n# Sys\n\n- [[Note-Conventions]]\n- [[repo-a]]\n- [[repo-b]]\n`,
    "repo-a/docs/repo-a.md": note("project", "", "# repo-a\n\nBack to [[Sys]]\n\n- [[feat - spec]]\n- [[repo-a/GLOSSARY|glossary]]"),
    "repo-a/GLOSSARY.md": note("glossary", "", "# repo-a\n\nBack to [[repo-a]]"),
    "repo-a/docs/specs/feat/feat - spec.md": note("spec", "feature: feat\nstatus: ready-for-agent\n",
      "# feat - spec\n\nBack to [[repo-a]]\n\n## Tickets\n\n**Status:** none done → **next: 01**\n\n- [ ] [[feat-01-one]] · `ready-for-agent`\n"),
    "repo-a/docs/specs/feat/issues/feat-01-one.md": note("ticket", "feature: feat\nstatus: ready-for-agent\nblocked-by: []\n", "# 01\n\nBack to [[feat - spec]]"),
    "repo-a/docs/agents/issue-tracker.md": "# no frontmatter, ignored by the profile\n",
    "repo-b/docs/repo-b.md": note("project", "", "# repo-b\n\nBack to [[Sys]]\n\n- [[repo-b/GLOSSARY|glossary]]"),
    "repo-b/GLOSSARY.md": note("glossary", "", "# repo-b\n\nBack to [[repo-b]]"),
  };
  for (const [rel, text] of Object.entries(files)) write(vault, rel, text);
  return vault;
}

function write(vault, rel, text) {
  const file = path.join(vault, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return file;
}

function hook(file) {
  const r = spawnSync(process.execPath, [HOOK], { input: JSON.stringify({ tool_input: { file_path: file } }), encoding: "utf8" });
  const context = r.stdout ? JSON.parse(r.stdout).hookSpecificOutput.additionalContext : "";
  return { code: r.status, context, stderr: r.stderr };
}

test("every note of a valid vault passes in silence", () => {
  const vault = makeVault();
  for (const rel of ["_Hub/Sys.md", "_Hub/Note-Conventions.md", "repo-a/docs/repo-a.md", "repo-a/GLOSSARY.md", "repo-b/GLOSSARY.md",
    "repo-a/docs/specs/feat/feat - spec.md", "repo-a/docs/specs/feat/issues/feat-01-one.md", "repo-a/docs/agents/issue-tracker.md"]) {
    assert.deepStrictEqual(hook(path.join(vault, rel)), { code: 0, context: "", stderr: "" }, rel);
  }
});

test("a note outside an opt-in vault is ignored", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-out-"));
  assert.deepStrictEqual(hook(write(dir, "x.md", "no frontmatter")), { code: 0, context: "", stderr: "" });
});

test("missing frontmatter and back-link are reported, as a warning by default", () => {
  const vault = makeVault();
  const r = hook(write(vault, "repo-a/docs/bad.md", "# Bad\n"));
  assert.strictEqual(r.code, 0);
  assert.match(r.context, /Missing YAML frontmatter/);
  assert.match(r.context, /Back to \[\[Parent Note\]\]/);
  assert.match(r.context, /Fix the note now/);
});

test("a back-link inside a code block is not the note's own", () => {
  const vault = makeVault();
  const example = "```markdown\nBack to [[repo-a]]\n```";
  const r = hook(write(vault, "repo-a/docs/example.md", note("note", "", `# example\n\nSee [[example]].\n\n${example}`)));
  assert.match(r.context, /Back to \[\[Parent Note\]\]/);
  const own = hook(write(vault, "repo-a/docs/example.md", note("note", "", `# example\n\nBack to [[repo-a]]\n\n${example}`)));
  assert.doesNotMatch(own.context, /Back to \[\[Parent Note\]\]/);
});

test("a code block inside another one ends with the outer one", () => {
  const vault = makeVault();
  const r = hook(write(vault, "repo-a/docs/example.md", note("note", "",
    "# example\n\nSee [[example]].\n\n````markdown\n# Inner\n\n```markdown\nBack to [[repo-a]]\n```\n````")));
  assert.match(r.context, /Back to \[\[Parent Note\]\]/);
});

test("a relative markdown link between notes is reported", () => {
  const vault = makeVault();
  const r = hook(write(vault, "repo-a/docs/rel.md", note("note", "", "# rel\n\nBack to [[repo-a]]\n\nSee [spec](specs/feat/feat%20-%20spec.md) and [[rel]].")));
  assert.match(r.context, /Relative markdown links/);
});

test("a second note with the same file name is reported", () => {
  const vault = makeVault();
  const r = hook(write(vault, "repo-b/docs/repo-a.md", note("note", "", "# dup\n\nBack to [[repo-b]]")));
  assert.match(r.context, /same file name.*repo-a\/docs\/repo-a\.md/s);
});

test("glossary names are exempt from unique names when linked by path", () => {
  const vault = makeVault();
  assert.strictEqual(hook(path.join(vault, "repo-b/GLOSSARY.md")).context, "");
});

// A single-repo vault: the repo is the vault's root, so the glossary sits there. Returns the glossary's path.
function makeRootGlossary(projectBody) {
  const vault = makeVault();
  for (const repo of ["repo-a", "repo-b"]) fs.rmSync(path.join(vault, repo), { recursive: true });
  write(vault, "docs/repo-a.md", note("project", "", `# repo-a\n\nBack to [[Sys]]\n\n${projectBody}`));
  return write(vault, "GLOSSARY.md", note("glossary", "", "# repo-a\n\nBack to [[repo-a]]"));
}

test("a glossary at the vault's root passes when linked by its plain name", () => {
  for (const link of ["[[GLOSSARY]]", "[[GLOSSARY|repo-a glossary]]"]) {
    const glossary = makeRootGlossary(`- ${link}`);
    assert.deepStrictEqual(hook(glossary), { code: 0, context: "", stderr: "" }, link);
  }
});

test("a glossary at the vault's root that nothing links to gets a warning", () => {
  const glossary = makeRootGlossary("No link here.");
  assert.match(hook(glossary).context, /\(warning\) No note links to \[\[GLOSSARY\]\]/);
});

test("a repo's glossary linked only by its plain name gets a warning", () => {
  const vault = makeVault();
  write(vault, "repo-a/docs/repo-a.md", note("project", "", "# repo-a\n\nBack to [[Sys]]\n\n- [[feat - spec]]\n- [[GLOSSARY]]"));
  assert.match(hook(path.join(vault, "repo-a/GLOSSARY.md")).context, /\(warning\) No note links to \[\[GLOSSARY\]\]/);
});

test("a note that nothing links to gets a warning", () => {
  const vault = makeVault();
  const r = hook(write(vault, "repo-a/docs/orphan.md", note("note", "", "# orphan\n\nBack to [[repo-a]]")));
  assert.match(r.context, /\(warning\) No note links to \[\[orphan\]\]/);
  assert.doesNotMatch(r.context, /Fix the note now/);
});

test("a link in a table, with its bar escaped, counts as a link", () => {
  const vault = makeVault();
  write(vault, "repo-a/docs/table.md", note("note", "", "# table\n\nBack to [[repo-a]]\n\n| a |\n|---|\n| [[listed\\|here]] |"));
  assert.strictEqual(hook(write(vault, "repo-a/docs/listed.md", note("note", "", "# listed\n\nBack to [[repo-a]]"))).context, "");
});

test("the profile's extra fields are required", () => {
  const vault = makeVault();
  const file = write(vault, "repo-a/docs/specs/feat/issues/feat-01-one.md", note("ticket", "feature: feat\nstatus: ready-for-agent\n", "# 01\n\nBack to [[feat - spec]]"));
  assert.match(hook(file).context, /missing: blocked-by \(note-type: ticket\)/);
});

test("a ticket whose status disagrees with the spec checklist gets a warning", () => {
  const vault = makeVault();
  const file = write(vault, "repo-a/docs/specs/feat/issues/feat-01-one.md", note("ticket", "feature: feat\nstatus: done\nblocked-by: []\n", "# 01\n\nBack to [[feat - spec]]"));
  const r = hook(file);
  assert.match(r.context, /has status: done, but its item in the spec is \[ \]/);
  assert.match(r.context, /spec shows `ready-for-agent`/);
});

test("an unknown sdd falls back to core rules, with one notice", () => {
  const vault = makeVault("sdd: nope\n");
  const ticket = write(vault, "repo-a/docs/specs/feat/issues/feat-01-one.md", note("ticket", "feature: feat\nstatus: done\n", "# 01\n\nBack to [[feat - spec]]"));
  const first = hook(ticket);
  assert.match(first.context, /sdd: nope, but no such profile exists/);
  assert.doesNotMatch(first.context, /blocked-by|checklist/);
  assert.strictEqual(hook(ticket).context, "");
});

test("hook-mode: block turns errors into exit 2", () => {
  const vault = makeVault("sdd: mattpocock\nhook-mode: block\n");
  const r = hook(write(vault, "repo-a/docs/bad.md", "# Bad\n"));
  assert.strictEqual(r.code, 2);
  assert.match(r.stderr, /Missing YAML frontmatter/);
});

test("by hand it takes a path and exits 1 on a problem", () => {
  const vault = makeVault();
  const file = write(vault, "repo-a/docs/bad.md", "# Bad\n");
  const r = spawnSync(process.execPath, [HOOK, file], { encoding: "utf8" });
  assert.strictEqual(r.status, 1);
  assert.match(r.stdout, /Missing YAML frontmatter/);
});
