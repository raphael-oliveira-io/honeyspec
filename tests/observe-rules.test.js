// The note hook in a vault of an SDD in observe mode: the SDD's own files are left alone, notes are checked.
const test = require("node:test");
const assert = require("node:assert");
const path = require("node:path");
const { node } = require("./vault-helpers");
const { feature, handVault, write } = require("./speckit-helpers");

// The problems the check finds in a file of the vault, or "" for none.
const problems = (vault, rel) => node(vault, "check-obsidian-note.js", path.join(vault, rel)).stdout;
const note = (type, body) => `---\nnote-type: ${type}\nproject: api\ntags: [${type}]\ncreated: 2026-12-30\n---\n${body}`;

test("Spec Kit's own files draw no warning, in two features that repeat every name", () => {
  const vault = handVault({ api: { ...feature("001-add"), ...feature("002-list"), "specs/archive/000-old/spec.md": "# Old\n" } });
  for (const f of ["001-add/spec.md", "001-add/plan.md", "001-add/tasks.md", "002-list/spec.md", "002-list/plan.md",
    "002-list/tasks.md", "002-list/checklists/requirements.md", "archive/000-old/spec.md"]) {
    assert.strictEqual(problems(vault, `api/specs/${f}`), "", f);
  }
  assert.strictEqual(problems(vault, "api/.specify/memory/constitution.md"), "");
});

test("a note outside the features folder, and one with note-type inside it, are still checked", () => {
  const vault = handVault({ api: { ...feature("001-add"), "docs/loose.md": "# Loose\n", "specs/001-add/mine.md": note("note", "# Mine\n") } });
  assert.match(problems(vault, "api/docs/loose.md"), /Missing YAML frontmatter/);
  assert.match(problems(vault, "api/specs/001-add/mine.md"), /Back to/);
  // A folder with the same name in the Hub is not a repo's features folder.
  write(vault, { "_Hub/specs/x.md": "# X\n" });
  assert.match(problems(vault, "_Hub/specs/x.md"), /Missing YAML frontmatter/);
});

test("a user's note named like a Spec Kit file is the one told to change", () => {
  const vault = handVault({ api: { ...feature("001-add"), "docs/plan.md": note("note", "# Plan\n\nBack to [[api]]\n") } });
  const said = problems(vault, "api/docs/plan.md");
  assert.match(said, /\[\[plan\]\] is ambiguous: api\/specs\/001-add\/plan\.md\. Rename this note\. Never rename the files of GitHub Spec Kit/);
});

test("in a steer-mode vault the same files are flagged as before", () => {
  const vault = handVault({ api: feature("001-add") }, "mattpocock");
  const said = problems(vault, "api/specs/001-add/plan.md");
  assert.match(said, /Missing YAML frontmatter/);
  assert.match(said, /Relative markdown links/);
});
