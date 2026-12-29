// Runs non-notes.js against throwaway vaults and checks the CSS snippet and its switch.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const SCRIPT = path.join(__dirname, "..", "skills", "setup-honeyspec", "scripts", "non-notes.js");
// Like the skill, run from the vault folder (the session's folder).
const run = (...argv) => spawnSync(process.execPath, [SCRIPT, ...argv], { encoding: "utf8", cwd: argv[argv.indexOf("--vault") + 1] });
const read = (...p) => fs.readFileSync(path.join(...p), "utf8");
const enabled = (vault) => JSON.parse(read(vault, ".obsidian", "appearance.json")).enabledCssSnippets;

function write(dir, file, text = "x\n") {
  fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  fs.writeFileSync(path.join(dir, file), text);
}
// What "list" says would be hidden and what stays shown, as two arrays of names.
function list(vault, folder, ...more) {
  const r = run("list", "--vault", vault, "--folder", folder, ...more);
  assert.strictEqual(r.status, 0, r.stderr);
  const names = (label) => r.stdout.match(label)[1].split(", ");
  return { hidden: names(/^Hidden by "hide": (.*), and any code folder added later\.$/m), shown: names(/^Still shown: (.*)\.$/m) };
}

function makeVault() {
  const vault = fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-folders-"));
  for (const d of ["repo-a/docs", "repo-a/src/billing", "repo-a/test", "repo-a/scripts", "repo-b/docs", "repo-b/lib"])
    fs.mkdirSync(path.join(vault, d), { recursive: true });
  fs.writeFileSync(path.join(vault, "repo-a", "src", "billing", "CONTEXT.md"), "# billing\n");
  fs.writeFileSync(path.join(vault, "repo-a", "test", "README.md"), "# tests\n");
  // The SDD's profile, which has the glossary names, is read from the Hub.
  write(vault, "_Hub/Note-Conventions.md", "---\nnote-type: hub\nsdd: mattpocock\n---\n");
  return vault;
}

test("list shows which folders hide would hide, and changes nothing", () => {
  const vault = makeVault();
  const r = run("list", "--vault", vault, "--folder", "repo-a");
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /Now: every folder and file is shown/);
  assert.match(r.stdout, /Hidden by "hide": scripts\/, test\//);
  assert.match(r.stdout, /Still shown: docs\/, src\/\./, "src holds a note, a README is not one");
  assert.ok(!fs.existsSync(path.join(vault, ".obsidian")));
});

test("hide writes one rule per repo and switches the snippet on; --keep keeps folders shown", () => {
  const vault = makeVault();
  assert.strictEqual(run("hide", "--vault", vault, "--folder", "repo-a", "--keep", "scripts").status, 0);
  assert.strictEqual(run("hide", "--vault", vault, "--folder", "repo-b").status, 0);
  const css = read(vault, ".obsidian", "snippets", "honeyspec.css");
  assert.match(css, /\[data-path\^="repo-a\/"\]:not\(\[data-path="repo-a\/docs"\]\)/);
  assert.match(css, /:not\(\[data-path="repo-a\/scripts"\]\)/);
  assert.doesNotMatch(css, /repo-a\/test"/);
  assert.match(css, /\[data-path\^="repo-b\/"\]/);
  assert.deepStrictEqual(enabled(vault), ["honeyspec"]);
  assert.match(run("list", "--vault", vault, "--folder", "repo-a").stdout, /Now: non-note files are hidden/);

  // Hiding again with another list replaces the rule instead of adding one.
  run("hide", "--vault", vault, "--folder", "repo-a");
  const again = read(vault, ".obsidian", "snippets", "honeyspec.css");
  assert.strictEqual(again.split("honeyspec:begin repo-a").length, 2);
  assert.doesNotMatch(again, /repo-a\/scripts"/);
});

test("show removes the repo's rule, and switches the snippet off once no repo hides anything", () => {
  const vault = makeVault();
  run("hide", "--vault", vault, "--folder", "repo-a");
  run("hide", "--vault", vault, "--folder", "repo-b");
  run("show", "--vault", vault, "--folder", "repo-a");
  assert.doesNotMatch(read(vault, ".obsidian", "snippets", "honeyspec.css"), /repo-a/);
  assert.deepStrictEqual(enabled(vault), ["honeyspec"]);
  run("show", "--vault", vault, "--folder", "repo-b");
  assert.deepStrictEqual(enabled(vault), []);
  assert.match(run("show", "--vault", vault, "--folder", "repo-b").stdout, /already shown/);
});

test("in a single-repo vault _Hub and docs stay shown", () => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-folders-"));
  for (const d of ["_Hub", "docs", "src"]) fs.mkdirSync(path.join(repo, d));
  run("hide", "--vault", repo, "--folder", ".");
  const css = read(repo, ".obsidian", "snippets", "honeyspec.css");
  assert.match(css, /\.nav-folder:not\(\.mod-root\):has\(> \.nav-folder-title:not\(\[data-path="_Hub"\]\)/);
  assert.match(css, /:not\(\[data-path="docs"\]\)/);
  assert.doesNotMatch(css, /"src"/);
});

test("a vault passed through a symlink is still the current folder", () => {
  const vault = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-folders-")));
  const link = vault + "-link";
  fs.symlinkSync(vault, link, "junction");
  const r = spawnSync(process.execPath, [SCRIPT, "list", "--vault", link, "--folder", "."], { encoding: "utf8", cwd: vault });
  assert.strictEqual(r.status, 0, r.stderr);
});

test("list has the root files and docs/agents among what would be hidden, and keeps root notes shown", () => {
  const vault = makeVault();
  for (const f of ["README.md", "CLAUDE.md", "package.json", "ideas.md", "docs/agents/domain.md", ".gitignore"]) write(vault, `repo-a/${f}`);
  write(vault, "repo-a/GLOSSARY.md", "# No frontmatter yet\n");
  write(vault, "repo-a/plan.md", "---\r\nnote-type: note\r\n---\r\n# Plan\r\n");
  assert.deepStrictEqual(list(vault, "repo-a"), {
    hidden: ["docs/agents/", "scripts/", "test/", "CLAUDE.md", "README.md", "ideas.md", "package.json"],
    shown: ["docs/", "src/", "GLOSSARY.md", "plan.md"],
  });
});

test("a folder stays shown for a note or a glossary, not for loose markdown or notes in a folder the hook skips", () => {
  const vault = makeVault();
  write(vault, "repo-b/loose/deep/ideas.md", "# Ideas\n");
  write(vault, "repo-b/noted/deep/a.md", "---\nnote-type: note\n---\n");
  write(vault, "repo-b/kit/templates/a.md", "---\nnote-type: note\n---\n");
  write(vault, "repo-b/words/context.md");
  assert.deepStrictEqual(list(vault, "repo-b"), { hidden: ["kit/", "lib/", "loose/"], shown: ["docs/", "noted/", "words/"] });
});

test("hide hides root files and docs/agents in the snippet, and --keep leaves files and docs/agents shown", () => {
  const vault = makeVault();
  for (const f of ["README.md", "package.json", "docs/agents/domain.md"]) write(vault, `repo-a/${f}`);
  run("hide", "--vault", vault, "--folder", "repo-a");
  const css = read(vault, ".obsidian", "snippets", "honeyspec.css");
  for (const f of ["README.md", "package.json"]) assert.ok(css.includes(`.nav-file:has(> .nav-file-title[data-path="repo-a/${f}"])`), f);
  assert.ok(css.includes('.nav-folder:has(> .nav-folder-title[data-path="repo-a/docs/agents"])'));

  run("hide", "--vault", vault, "--folder", "repo-a", "--keep", "README.md, docs/agents/ ,scripts/");
  const kept = read(vault, ".obsidian", "snippets", "honeyspec.css");
  assert.doesNotMatch(kept, /README|docs\/agents/);
  assert.match(kept, /nav-file-title\[data-path="repo-a\/package\.json"\]/);
  assert.match(kept, /:not\(\[data-path="repo-a\/scripts"\]\)/);
});

test("in a single-repo vault the root files and docs/agents are hidden, and _Hub, docs and the glossary stay shown", () => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-folders-"));
  for (const f of ["_Hub/x.md", "docs/agents/domain.md", "src/a.js", "README.md"]) write(repo, f);
  write(repo, "_Hub/Note-Conventions.md", "---\nsdd: mattpocock\n---\n");
  write(repo, "GLOSSARY.md");
  assert.deepStrictEqual(list(repo, "."), { hidden: ["docs/agents/", "src/", "README.md"], shown: ["_Hub/", "docs/", "GLOSSARY.md"] });
  run("hide", "--vault", repo, "--folder", ".");
  const css = read(repo, ".obsidian", "snippets", "honeyspec.css");
  assert.match(css, /\.nav-file-title\[data-path="README\.md"\]/);
  assert.match(css, /\.nav-folder-title\[data-path="docs\/agents"\]/);
});
