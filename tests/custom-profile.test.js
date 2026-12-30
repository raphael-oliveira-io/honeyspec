// An SDD with no profile: the vault keeps its own in _Hub/profile.json, and Honeyspec links the SDD's files.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { SCRIPTS, node } = require("./vault-helpers");
const { read, write, status } = require("./speckit-helpers");

const change = (name, extra = {}) => ({ [`openspec/changes/${name}/proposal.md`]: "# Why\n", [`openspec/changes/${name}/tasks.md`]: "- [x] 1.1 One\n- [ ] 1.2 Two\n", ...extra });
const ANSWERS = ["--sdd-name", "OpenSpec", "--features", "./openspec\\changes/", "--spec-files", "proposal.md, design.md", "--task-file", "tasks.md"];
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-custom-"));
const hub = (vault, ...argv) => node(vault, "scaffold.js", "hub", "--vault", ".", "--sdd", "custom", "--system", "Sys", "--folder", "api", ...argv);
const check = (vault, rel) => node(vault, "check-obsidian-note.js", path.join(vault, rel)).stdout;

function customVault() {
  const vault = tmp();
  write(vault, { "api/.git/x": "", ...Object.fromEntries(Object.entries({ ...change("add-item"), "openspec/changes/idea/design.md": "# Idea\n", "openspec/changes/archive/old/proposal.md": "# Old\n" }).map(([f, t]) => [`api/${f}`, t])) });
  for (const r of [hub(vault, ...ANSWERS), node(vault, "scaffold.js", "project", "--vault", ".", "--repo", "api", "--project", "api")]) assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  return vault;
}

test("the answers give the vault its own profile, and Note-Conventions names it", () => {
  const vault = customVault();
  assert.deepStrictEqual(JSON.parse(read(vault, "_Hub/profile.json")), {
    id: "custom", name: "OpenSpec", custom: true, mode: "observe",
    validation: { files: ["openspec/changes"], steps: { configure: "Create the first feature with OpenSpec in this repo" } },
    features: { folder: "openspec/changes", files: ["proposal.md", "design.md", "tasks.md"], tasks: "tasks.md" },
    "graph-colors": { index: "#FF9A3C" },
  });
  assert.match(read(vault, "_Hub/Note-Conventions.md"), /^sdd: custom$/m);
  for (const f of ["_Hub/Note-Conventions.md", "_Hub/Sys.md", "_Hub/System Glossary.md", "api/AGENTS.md", "AGENTS.md"]) assert.doesNotMatch(read(vault, f), /Spec Kit|speckit|\.specify|undefined|\{\{/, f);
  const again = hub(vault, "--sdd-name", "Other", "--features", "x", "--spec-files", "y.md");
  assert.strictEqual(again.status, 0, again.stderr);
  assert.match(read(vault, "_Hub/profile.json"), /OpenSpec/);
});

test("indexes list the files and whether there are tasks, with no progress", () => {
  const vault = customVault();
  const feature = read(vault, "api/openspec/changes/add-item/api - add-item.md");
  assert.match(feature, /^status: has tasks$/m);
  assert.match(feature, /- \[\[\.\/proposal\|proposal\.md\]\]\n- \[\[\.\/tasks\|tasks\.md\]\]\n<!--/);
  assert.doesNotMatch(feature, /progress/i);
  assert.match(read(vault, "api/openspec/changes/api - specs.md"), /\| Feature \| Status \|\n\|---\|---\|\n\| \[\[api - add-item\\\|add-item\]\] \| has tasks \|\n\| \[\[api - idea\\\|idea\]\] \| no tasks \|\n<!--/);
});

test("the hook leaves that SDD's files alone and checks the notes, and status, hook and conventions work", () => {
  const vault = customVault();
  for (const f of ["add-item/proposal.md", "archive/old/proposal.md", "add-item/api - add-item.md", "api - specs.md"]) assert.strictEqual(check(vault, `api/openspec/changes/${f}`), "", f);
  for (const f of ["_Hub/Sys.md", "_Hub/Note-Conventions.md", "api/docs/api.md"]) assert.strictEqual(check(vault, f), "", f);
  write(vault, { "api/openspec/project.md": "# P\n", "api/docs/loose.md": "# L\n" });
  assert.strictEqual(check(vault, "api/openspec/project.md"), "");
  assert.match(check(vault, "api/docs/loose.md"), /Missing YAML frontmatter/);
  fs.rmSync(path.join(vault, "api/docs/loose.md"));
  assert.deepStrictEqual(status(vault).api.states, ["up-to-date"]);
  assert.strictEqual(node(vault, "check-sdd.js", "--sdd", "custom", "--repo", "api").status, 0);

  write(vault, Object.fromEntries(Object.entries(change("new")).map(([f, t]) => [`api/${f}`, t])));
  assert.deepStrictEqual(status(vault).api.states, ["missing-index", "stale-index"]);
  const said = spawnSync(process.execPath, [path.join(SCRIPTS, "check-obsidian-note.js")], { encoding: "utf8",
    input: JSON.stringify({ session_id: `c${process.pid}${Date.now()}`, tool_input: { file_path: path.join(vault, "api/openspec/changes/new/proposal.md") } }) }).stdout;
  assert.match(said, /\[\[api - new\]\]/);
  for (const argv of [["index-notes.js", "--repo", "api"], ["scaffold.js", "conventions", "--vault", "."], ["scaffold.js", "rules", "--vault", "."]]) assert.strictEqual(node(vault, ...argv).status, 0, argv.join(" "));
  assert.deepStrictEqual(status(vault).api.states, ["up-to-date"]);
  assert.strictEqual(node(vault, "scaffold.js", "views", "--vault", ".", "--dry-run").stdout, "No view, colour, embed, section or epic template is missing.\n");
});

test("answers that cannot work are refused, and nothing is written", () => {
  for (const [folder, why] of [[".kiro/specs", /starts with a dot/], ["../other", /inside the repo/], ["/abs", /inside the repo/], ["C:\\specs", /inside the repo/],
    ["templates/specs", /never looks inside/], ["missing", /Create the first feature with OpenSpec/], ["", /needs the folder/]]) {
    const vault = tmp();
    write(vault, { "api/.git/x": "", "api/.kiro/specs/a/proposal.md": "x" });
    const r = hub(vault, "--sdd-name", "OpenSpec", "--features", folder, "--spec-files", "proposal.md");
    assert.strictEqual(r.status, 1, folder);
    assert.match(r.stderr, why, folder);
    assert.deepStrictEqual(fs.readdirSync(vault), ["api"], folder);
  }
});

test("a second repo without that folder is told to create its first feature", () => {
  const vault = customVault();
  fs.mkdirSync(path.join(vault, "web", ".git"), { recursive: true });
  const r = node(vault, "check-sdd.js", "--sdd", "custom", "--repo", "web");
  assert.strictEqual(r.status, 1);
  assert.match(r.stdout, /Create the first feature with OpenSpec in this repo \(missing: openspec\/changes\)/);
});

test("without a usable _Hub/profile.json only files with note-type are checked", () => {
  const vault = customVault();
  for (const broken of ["{", "{}", null]) {
    if (broken === null) fs.rmSync(path.join(vault, "_Hub/profile.json")); else write(vault, { "_Hub/profile.json": broken });
    assert.strictEqual(check(vault, "api/openspec/changes/add-item/proposal.md"), "");
    write(vault, { "api/docs/x.md": "---\nnote-type: note\n---\n# X\n" });
    const first = check(vault, "api/docs/x.md");
    assert.match(first, /Frontmatter is missing: project/);
    // Told once per vault.
    if (broken === "{") assert.match(first, /_Hub\/profile\.json is missing or cannot be used/);
    assert.match(node(vault, "index-notes.js").stderr, /profile\.json/);
  }
});

test("the list of SDDs ends with the custom one", () => {
  const lines = node(tmp(), "profile.js").stdout.trim().split("\n").map((l) => l.split("\t")[0]);
  assert.deepStrictEqual(lines, ["mattpocock", "speckit", "custom"]);
});

test("when the features folder changes, the indexes in the old one go, except what the user changed", () => {
  const vault = customVault();
  write(vault, { "api/other/add-item/proposal.md": "# Why\n" });
  const own = path.join(vault, "_Hub/profile.json"), old = path.join(vault, "api/openspec/changes");
  fs.appendFileSync(path.join(old, "idea/api - idea.md"), "\nMine.\n");
  fs.writeFileSync(own, read(own).replaceAll("openspec/changes", "other"));
  assert.ok(status(vault).api.states.includes("stale-index"));
  const r = node(vault, "index-notes.js", "--repo", "api");
  assert.strictEqual(r.status, 1);
  assert.match(r.stdout, /Deleted \(2\)[\s\S]*To do by hand \(1\):\n {2}api\/openspec\/changes\/idea\/api - idea\.md/);
  assert.ok(!fs.existsSync(path.join(old, "api - specs.md")) && fs.existsSync(path.join(old, "add-item/proposal.md")));
  assert.strictEqual(check(vault, "api/other/api - specs.md"), "");
  assert.strictEqual(check(vault, "api/other/add-item/api - add-item.md"), "");
});
