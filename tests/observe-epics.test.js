// Epics in observe mode: the view reads the features' index notes, by the name the epic lists.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { SCRIPTS, node } = require("./vault-helpers");
const { read: readRaw, write, feature, observeVault } = require("./speckit-helpers");

// git may check the templates out with CRLF.
const read = (...p) => readRaw(...p).replace(/\r\n/g, "\n");

const TEMPLATE = ["_Hub", "templates", "Epic template.md"];
const says = (file) => {
  const r = spawnSync(process.execPath, [path.join(SCRIPTS, "check-obsidian-note.js")], { encoding: "utf8", input: JSON.stringify({ tool_input: { file_path: file } }) });
  return r.stderr || (r.stdout ? JSON.parse(r.stdout).hookSpecificOutput.additionalContext : "");
};
const epic = (features, links = "") => `---\nnote-type: epic\nproject: system\ntags: [epic, system]\ncreated: 2026-12-30\nfeatures: [${features}]\n---\n# Pay abroad\n\nBack to [[Sys]]\n\n## Specs\n\n${links}\n## Progress\n\n![[Epic.base#Progress]]\n`;

test("an epic lists its features' index notes with progress, and tells two repos with the same feature apart", () => {
  const { vault } = observeVault({ api: feature("001-pay"), web: { ...feature("001-pay"), ...feature("002-other") } });
  const view = read(vault, "_Hub", "Epic.base");
  assert.match(view, /note\["note-type"\] == "index"/);
  assert.match(view, /list\(this\.features\)\.contains\(file\.basename\)/);
  assert.match(view, /- note\.status\n +- note\.progress\n/);

  // The names the epic lists are the index files' own, which is what the view compares, and those files hold what it shows.
  for (const p of ["api", "web"]) {
    const index = read(vault, p, "specs", "001-pay", `${p} - 001-pay.md`);
    assert.match(index, new RegExp(`note-type: index\\nproject: ${p}\\n`));
    assert.match(index, /\nstatus: in-progress\nprogress: "?3\/4/);
  }
  const file = path.join(vault, "_Hub", "epics", "pay-abroad - epic.md");
  write(vault, { "_Hub/epics/pay-abroad - epic.md": epic("api - 001-pay, web - 001-pay", "- [[api - 001-pay]]: api, the charge\n- [[web - 001-pay]]: web, the form\n") });
  const entry = path.join(vault, "_Hub", "Sys.md");
  fs.writeFileSync(entry, read(entry).replace("## Views", "- [[pay-abroad - epic|Pay abroad]]\n\n## Views"));
  assert.strictEqual(says(file), "");
  fs.writeFileSync(file, epic(""));
  // A name the view cannot find is reported, whatever is wrong with it.
  for (const [features, unknown] of [["001-pay, web - 001-pay", '"001-pay"'], ["API - 001-pay, web - gone", '"API - 001-pay", "web - gone"'], ["spec", '"spec"']]) {
    fs.writeFileSync(file, epic(features));
    assert.ok(says(file).includes(`'features' lists ${unknown}, and no index note has exactly that name`), features);
  }
  fs.writeFileSync(file, epic("").replace("features: []", "features:\n  - \"api - 001-pay\"\n  - web - 001-pay"));
  assert.strictEqual(says(file), "");
  fs.renameSync(path.join(vault, "web/specs/001-pay"), path.join(vault, "web/specs/001-pay-card"));
  assert.match(node(vault, "index-notes.js", "--repo", "web").stdout, /Renamed[^\n]*\n[^\n]*update the links to \[\[web - 001-pay\]\], and that name in the `features:` of the epics/);
  assert.match(says(file), /lists "web - 001-pay",/);
  fs.writeFileSync(file, epic(""));
  assert.match(says(file), /'features' is empty, so the epic shows no progress\. List the name of the index note/);
});

test("the epic template and Note-Conventions name a feature by its index", () => {
  const { vault } = observeVault({ api: {}, web: {} });
  const template = read(vault, ...TEMPLATE);
  assert.match(template, /\nfeatures: \[<project> - <feature>, <project> - <feature>\]\n/);
  assert.match(template, /\n- \[\[<project> - <feature>\]\]: /);
  assert.match(template, /!\[\[Epic\.base#Progress\]\]/);
  assert.doesNotMatch(template, /\{\{/);
  assert.match(read(vault, "_Hub", "Note-Conventions.md"), /\nEpics: .*`features: \[<project> - <feature>, \.\.\.\]`/);
});

test("a single repo gets no epic view, template or rule", () => {
  const { vault } = observeVault({ ".": {} });
  assert.ok(!fs.existsSync(path.join(vault, "_Hub", "Epic.base")) && !fs.existsSync(path.join(vault, ...TEMPLATE)));
  assert.doesNotMatch(read(vault, "_Hub", "Note-Conventions.md"), /\nEpics: |SEVERAL_REPOS/);
});

test("an older vault gets the missing epic view and template from the views mode", () => {
  const { vault } = observeVault({ api: {}, web: {} });
  const before = [read(vault, "_Hub", "Epic.base"), read(vault, ...TEMPLATE)];
  fs.rmSync(path.join(vault, "_Hub", "Epic.base"));
  fs.rmSync(path.join(vault, ...TEMPLATE));
  const r = node(vault, "scaffold.js", "views", "--vault", ".");
  assert.strictEqual(r.status, 0, r.stderr);
  assert.deepStrictEqual([read(vault, "_Hub", "Epic.base"), read(vault, ...TEMPLATE)], before);
});

test("a custom SDD's epic view shows the status and no progress", () => {
  const { vault } = observeVault({ api: feature("001-pay") });
  const own = path.join(vault, "_Hub");
  fs.rmSync(path.join(own, "Epic.base"));
  fs.writeFileSync(path.join(own, "profile.json"), JSON.stringify({ name: "Mine", features: { folder: "specs", files: ["spec.md"], tasks: "tasks.md" } }));
  const conventions = path.join(own, "Note-Conventions.md");
  fs.writeFileSync(conventions, read(conventions).replace("sdd: speckit", "sdd: custom"));
  assert.strictEqual(node(vault, "scaffold.js", "views", "--vault", ".").status, 0);
  const view = read(own, "Epic.base");
  assert.match(view, /contains\(file\.basename\)[\s\S]*- note\.status/);
  assert.doesNotMatch(view, /note\.progress/);
  fs.rmSync(path.join(vault, ...TEMPLATE));
  assert.strictEqual(node(vault, "scaffold.js", "views", "--vault", ".").status, 0);
  assert.match(read(vault, ...TEMPLATE), /!\[\[Epic\.base#Progress\]\]/);
});

test("a link that starts with ./ or ../ counts only for the note it reaches", () => {
  const { vault } = observeVault({ api: {}, web: {} });
  const note = (body) => `---\nnote-type: note\nproject: web\ntags: [note, web]\ncreated: 2026-12-30\n---\n# N\n\nBack to [[web]]\n\n${body}`;
  const ideas = path.join(vault, "web/docs/a/ideas.md");
  write(vault, { "web/docs/a/ideas.md": note(""), "api/docs/hello.md": note("[[./a/ideas]] [[../docs/a/ideas]]\n") });
  assert.match(says(ideas), /No note links to \[\[ideas\]\]/);
  write(vault, { "web/docs/hi.md": note("[[../docs/a/ideas|x]]\n") });
  assert.strictEqual(says(ideas), "");
});
