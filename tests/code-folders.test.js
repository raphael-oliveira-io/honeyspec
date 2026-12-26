// Runs code-folders.js against throwaway vaults and checks the CSS snippet and its switch.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const SCRIPT = path.join(__dirname, "..", "skills", "setup-sdd-vault", "scripts", "code-folders.js");
// Like the skill, run from the vault folder (the session's folder).
const run = (...argv) => spawnSync(process.execPath, [SCRIPT, ...argv], { encoding: "utf8", cwd: argv[argv.indexOf("--vault") + 1] });
const read = (...p) => fs.readFileSync(path.join(...p), "utf8");
const enabled = (vault) => JSON.parse(read(vault, ".obsidian", "appearance.json")).enabledCssSnippets;

function makeVault() {
  const vault = fs.mkdtempSync(path.join(os.tmpdir(), "sdd-vault-folders-"));
  for (const d of ["repo-a/docs", "repo-a/src/billing", "repo-a/test", "repo-a/scripts", "repo-b/docs", "repo-b/lib"])
    fs.mkdirSync(path.join(vault, d), { recursive: true });
  fs.writeFileSync(path.join(vault, "repo-a", "src", "billing", "CONTEXT.md"), "# billing\n");
  fs.writeFileSync(path.join(vault, "repo-a", "test", "README.md"), "# tests\n");
  return vault;
}

test("list shows which folders hide would hide, and changes nothing", () => {
  const vault = makeVault();
  const r = run("list", "--vault", vault, "--folder", "repo-a");
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /Now: every folder is shown/);
  assert.match(r.stdout, /Hidden by "hide": scripts\/, test\//);
  assert.match(r.stdout, /Still shown: docs\/, src\/\./, "src holds a note, a README is not one");
  assert.ok(!fs.existsSync(path.join(vault, ".obsidian")));
});

test("hide writes one rule per repo and switches the snippet on; --keep keeps folders shown", () => {
  const vault = makeVault();
  assert.strictEqual(run("hide", "--vault", vault, "--folder", "repo-a", "--keep", "scripts").status, 0);
  assert.strictEqual(run("hide", "--vault", vault, "--folder", "repo-b").status, 0);
  const css = read(vault, ".obsidian", "snippets", "sdd-vault.css");
  assert.match(css, /\[data-path\^="repo-a\/"\]:not\(\[data-path="repo-a\/docs"\]\)/);
  assert.match(css, /:not\(\[data-path="repo-a\/scripts"\]\)/);
  assert.doesNotMatch(css, /repo-a\/test"/);
  assert.match(css, /\[data-path\^="repo-b\/"\]/);
  assert.deepStrictEqual(enabled(vault), ["sdd-vault"]);
  assert.match(run("list", "--vault", vault, "--folder", "repo-a").stdout, /Now: code folders are hidden/);

  // Hiding again with another list replaces the rule instead of adding one.
  run("hide", "--vault", vault, "--folder", "repo-a");
  const again = read(vault, ".obsidian", "snippets", "sdd-vault.css");
  assert.strictEqual(again.split("sdd-vault:begin repo-a").length, 2);
  assert.doesNotMatch(again, /repo-a\/scripts"/);
});

test("show removes the repo's rule, and switches the snippet off once no repo hides anything", () => {
  const vault = makeVault();
  run("hide", "--vault", vault, "--folder", "repo-a");
  run("hide", "--vault", vault, "--folder", "repo-b");
  run("show", "--vault", vault, "--folder", "repo-a");
  assert.doesNotMatch(read(vault, ".obsidian", "snippets", "sdd-vault.css"), /repo-a/);
  assert.deepStrictEqual(enabled(vault), ["sdd-vault"]);
  run("show", "--vault", vault, "--folder", "repo-b");
  assert.deepStrictEqual(enabled(vault), []);
  assert.match(run("show", "--vault", vault, "--folder", "repo-b").stdout, /already shown/);
});

test("in a single-repo vault _Hub and docs stay shown", () => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "sdd-vault-folders-"));
  for (const d of ["_Hub", "docs", "src"]) fs.mkdirSync(path.join(repo, d));
  run("hide", "--vault", repo, "--folder", ".");
  const css = read(repo, ".obsidian", "snippets", "sdd-vault.css");
  assert.match(css, /\.nav-folder:not\(\.mod-root\):has\(> \.nav-folder-title:not\(\[data-path="_Hub"\]\)/);
  assert.match(css, /:not\(\[data-path="docs"\]\)/);
  assert.doesNotMatch(css, /"src"/);
});

test("a vault passed through a symlink is still the current folder", () => {
  const vault = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "sdd-vault-folders-")));
  const link = vault + "-link";
  fs.symlinkSync(vault, link, "junction");
  const r = spawnSync(process.execPath, [SCRIPT, "list", "--vault", link, "--folder", "."], { encoding: "utf8", cwd: vault });
  assert.strictEqual(r.status, 0, r.stderr);
});
