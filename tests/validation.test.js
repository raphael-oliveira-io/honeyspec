// The pre-commit hook a vault can opt into: choosing it, installing it, and real git commits that run it.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { SCRIPTS, node, makeRepo, makeVault, commitAll } = require("./vault-helpers");
const { addSetting, DATE, LINE, BROKEN, GOOD, byHand, chosenVault, choose, commit, conventions, git, hookOf, identify, install, installedVault, linkFrom, note, read, write } = require("./validation-helpers");

test("the choice is recorded in Note-Conventions, and only there", () => {
  const vault = makeVault("api");
  const show = () => node(vault, "validation.js", "choice", "--vault", ".").stdout.trim();
  assert.strictEqual(show(), "not asked");
  const before = read(conventions(vault));
  choose(vault, "pre-commit");
  assert.strictEqual(show(), "pre-commit");
  assert.match(read(conventions(vault)), /^validation: \[pre-commit\]\r?$/m);
  assert.strictEqual(read(conventions(vault)).replace(/validation: \[pre-commit\]\r?\n/, ""), before);
  choose(vault, "none");
  assert.strictEqual(show(), "none");
  assert.match(read(conventions(vault)), /^validation: \[\]\r?$/m);
});

test("a choice written as a list, in a note with Windows line endings, is read and replaced", () => {
  const vault = makeVault("api");
  const file = conventions(vault);
  fs.writeFileSync(file, read(file).replace(/\r\n/g, "\n").replace("---\n", "---\nvalidation:\n  - pre-commit\n").replace(/\n/g, "\r\n"));
  assert.strictEqual(node(vault, "validation.js", "choice", "--vault", ".").stdout.trim(), "pre-commit");
  choose(vault, "none");
  const text = read(file);
  assert.match(text, /^validation: \[\]\r$/m);
  assert.doesNotMatch(text, /- pre-commit/);
  assert.doesNotMatch(text, /[^\r]\n/);
});

test("nothing is installed while the vault has not chosen the hook", () => {
  const vault = makeVault("api");
  commitAll(path.join(vault, "api"), DATE);
  for (const setup of [() => {}, () => choose(vault, "none")]) {
    setup();
    assert.strictEqual(node(vault, "validation.js", "install", "--vault", ".").status, 1);
    assert.ok(!fs.existsSync(hookOf(path.join(vault, "api"))));
  }
});

test("install creates the hook, and a second run changes nothing", () => {
  const { vault, repo } = chosenVault();
  assert.match(install(vault), /^api: installed$/m);
  const hook = read(hookOf(repo));
  assert.match(hook, /^#!\/bin\/sh\n# honeyspec:begin\n.*\n# honeyspec:end\n$/);
  if (process.platform !== "win32") assert.ok(fs.statSync(hookOf(repo)).mode & 0o100);
  const time = fs.statSync(path.join(repo, ".git", "honeyspec", "pre-commit")).mtimeMs;
  assert.match(install(vault), /^api: already installed$/m);
  assert.strictEqual(read(hookOf(repo)), hook);
  assert.strictEqual(fs.statSync(path.join(repo, ".git", "honeyspec", "pre-commit")).mtimeMs, time);
});

test("an existing hook keeps its content, and the check runs even when that hook ends early", () => {
  const { vault, repo } = chosenVault();
  const own = "#!/bin/sh\necho own-hook-ran\nexit 0\n";
  write(hookOf(repo), own, 0o755);
  install(vault);
  const hook = read(hookOf(repo));
  assert.strictEqual(hook.replace(/# honeyspec:begin\n.*\n# honeyspec:end\n/, ""), own);
  install(vault);
  assert.strictEqual(read(hookOf(repo)), hook);
  write(path.join(repo, "docs", "x.md"), BROKEN);
  git(repo, "add", "-A");
  const { status, out } = commit(repo);
  assert.strictEqual(status, 0, out);
  assert.match(out, /Back to/);
  assert.match(out, /own-hook-ran/);
});

for (const [name, prepare] of Object.entries(byHand)) {
  test(`with ${name}, install changes no hook and prints the line to add`, () => {
    const { vault, repo } = chosenVault();
    prepare(repo);
    const files = [hookOf(repo), path.join(repo, ".githooks", "pre-commit"), path.join(repo, ".husky", "pre-commit")];
    const snapshot = () => files.map((f) => (fs.existsSync(f) ? read(f) : null));
    const before = snapshot();
    const out = install(vault);
    assert.match(out, /^api: add the line by hand/m);
    assert.match(out, LINE);
    assert.deepStrictEqual(snapshot(), before);
  });
}

test("the printed line works in a shared hook, and does nothing for someone without the copy", () => {
  const { vault, repo } = chosenVault();
  addSetting(vault, "hook-mode: block");
  git(repo, "config", "core.hooksPath", ".githooks");
  const line = install(vault).split("\n").find((l) => LINE.test(l));
  write(path.join(repo, ".githooks", "pre-commit"), `#!/bin/sh\n${line}\n`, 0o755);
  write(path.join(repo, "docs", "x.md"), BROKEN);
  git(repo, "add", "-A");
  assert.strictEqual(commit(repo).status, 1);
  fs.rmSync(path.join(repo, ".git", "honeyspec"), { recursive: true });
  assert.deepStrictEqual(commit(repo), { status: 0, out: "" });
});

test("a broken note warns and is committed; a note that passes prints nothing", () => {
  const { repo } = installedVault();
  write(path.join(repo, "docs", "good.md"), GOOD);
  linkFrom(repo, "good");
  git(repo, "add", "-A");
  assert.deepStrictEqual(commit(repo), { status: 0, out: "" });
  write(path.join(repo, "docs", "bad.md"), BROKEN);
  git(repo, "add", "-A");
  const { status, out } = commit(repo);
  assert.strictEqual(status, 0, out);
  assert.match(out, /api\/docs\/bad\.md/);
  assert.match(out, /Missing the navigation line/);
  assert.match(out, /the commit goes on/);
  assert.strictEqual(git(repo, "status", "--porcelain"), "");
});

test("with hook-mode: block an error stops the commit and a warning does not", () => {
  const { repo } = installedVault("block");
  write(path.join(repo, "docs", "x.md"), BROKEN);
  git(repo, "add", "-A");
  const { status, out } = commit(repo);
  assert.strictEqual(status, 1);
  assert.match(out, /commit stopped/);
  // Fixed, but linked from nowhere: only a warning.
  write(path.join(repo, "docs", "x.md"), GOOD);
  git(repo, "add", "-A");
  const second = commit(repo);
  assert.strictEqual(second.status, 0, second.out);
  assert.match(second.out, /No note links to \[\[x\]\]/);
});

test("the staged version is what counts, not the one on disk", () => {
  const { repo } = installedVault("block");
  const file = path.join(repo, "docs", "x.md");
  write(file, BROKEN);
  linkFrom(repo, "x");
  git(repo, "add", "-A");
  write(file, GOOD);
  assert.strictEqual(commit(repo).status, 1, "the fix is not staged");
  assert.strictEqual(commit(repo, "-a").status, 0, "commit -a takes the fix");
  write(file, BROKEN);
  write(path.join(repo, "code.txt"), "x");
  git(repo, "add", "code.txt");
  assert.deepStrictEqual(commit(repo), { status: 0, out: "" }, "a broken note that is not staged says nothing");
});

test("a link from a note that git does not track does not count", () => {
  const { repo } = installedVault();
  write(path.join(repo, "docs", "x.md"), GOOD);
  write(path.join(repo, "docs", "parent.md"), note("note", "", "Back to [[api]]\n\n[[x]]"));
  git(repo, "add", "docs/x.md");
  assert.match(commit(repo).out, /No note links to \[\[x\]\]/);
});

test("a ticket whose status does not match the staged checklist warns", () => {
  const { repo } = installedVault();
  const dir = path.join(repo, "docs", "specs", "f");
  const spec = (box, status) => note("spec", "feature: f\nstatus: ready-for-agent\n", `Back to [[api]]\n\n## Tickets\n\n- [${box}] [[f-01-a]] · \`${status}\``);
  const ticket = (status) => note("ticket", `feature: f\nstatus: ${status}\nblocked-by: []\n`, "Back to [[f - spec]]");
  write(path.join(dir, "f - spec.md"), spec(" ", "ready-for-agent"));
  write(path.join(dir, "issues", "f-01-a.md"), ticket("ready-for-agent"));
  linkFrom(repo, "f - spec");
  git(repo, "add", "-A");
  assert.deepStrictEqual(commit(repo), { status: 0, out: "" });
  write(path.join(dir, "issues", "f-01-a.md"), ticket("done"));
  write(path.join(dir, "f - spec.md"), spec("x", "done"));
  git(repo, "add", "docs/specs/f/issues");
  assert.match(commit(repo).out, /should be \[x\]/, "the spec's new checklist is not staged");
});

test("the hook works after the folder it was installed from is gone, also in a repo of ES modules", () => {
  const { vault, repo } = chosenVault();
  const plugin = fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-plugin-"));
  fs.cpSync(path.join(SCRIPTS, ".."), path.join(plugin, "setup-honeyspec"), { recursive: true });
  const r = spawnSync(process.execPath, [path.join(plugin, "setup-honeyspec", "scripts", "validation.js"), "install", "--vault", "."], { cwd: vault, encoding: "utf8" });
  assert.strictEqual(r.status, 0, r.stderr);
  fs.rmSync(plugin, { recursive: true });
  write(path.join(repo, "package.json"), '{ "type": "module" }\n');
  write(path.join(repo, "docs", "x.md"), BROKEN);
  git(repo, "add", "-A");
  assert.match(commit(repo).out, /Missing the navigation line/);
});

test("a check that crashes says so and lets the commit go on, also with hook-mode: block", () => {
  const { repo } = installedVault("block");
  fs.writeFileSync(path.join(repo, ".git", "honeyspec", "scripts", "notes.js"), "throw new Error('broken copy');\n");
  write(path.join(repo, "docs", "x.md"), BROKEN);
  git(repo, "add", "-A");
  const { status, out } = commit(repo);
  assert.strictEqual(status, 0);
  assert.match(out, /were not checked/);
});

test("validation: [] silences a hook that is installed", () => {
  const { vault, repo } = installedVault("block");
  choose(vault, "none");
  write(path.join(repo, "docs", "x.md"), BROKEN);
  git(repo, "add", "-A");
  assert.deepStrictEqual(commit(repo), { status: 0, out: "" });
});

test("a merge does not stop on the notes the other branch brings", () => {
  const { repo } = installedVault("block");
  write(path.join(repo, "a.txt"), "1\n");
  git(repo, "add", "-A");
  commit(repo);
  const main = git(repo, "branch", "--show-current").trim();
  git(repo, "checkout", "-q", "-b", "other");
  write(path.join(repo, "docs", "theirs.md"), BROKEN);
  write(path.join(repo, "a.txt"), "2\n");
  git(repo, "add", "-A");
  assert.strictEqual(commit(repo, "--no-verify").status, 0);
  git(repo, "checkout", "-q", main);
  write(path.join(repo, "a.txt"), "3\n");
  assert.strictEqual(commit(repo, "-a").status, 0);
  spawnSync("git", ["merge", "other"], { cwd: repo });
  write(path.join(repo, "a.txt"), "4\n");
  git(repo, "add", "-A");
  assert.deepStrictEqual(commit(repo), { status: 0, out: "" });
});

test("a project that is not a git repo of its own is left alone", () => {
  const { vault, repo } = chosenVault();
  fs.rmSync(path.join(repo, ".git"), { recursive: true });
  assert.match(install(vault), /^api: skipped/m);
});

test("a single-repo vault gets the hook in its own git directory", () => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-single-"));
  makeRepo(repo);
  node(repo, "scaffold.js", "hub", "--vault", ".", "--sdd", "mattpocock", "--system", "Sys", "--glossary", "GLOSSARY");
  node(repo, "scaffold.js", "project", "--vault", ".", "--repo", "App", "--project", "app", "--feature", "f", "--folder", ".");
  commitAll(repo, DATE);
  identify(repo);
  choose(repo, "pre-commit");
  assert.match(install(repo), /^App: installed$/m);
  write(path.join(repo, "docs", "x.md"), BROKEN);
  git(repo, "add", "-A");
  assert.match(commit(repo).out, /docs\/x\.md/);
});

test("a hook with Windows line endings keeps every byte of its content", () => {
  for (const own of ["#!/usr/bin/env bash\r\necho caf\u00e9\r\n", "#!/bin/sh -e\r\n", "#!/bin/sh"]) {
    const { vault, repo } = chosenVault();
    write(hookOf(repo), own, 0o755);
    assert.match(install(vault), /^api: installed$/m);
    const hook = read(hookOf(repo));
    assert.ok(hook.startsWith(own.split("\n")[0]), JSON.stringify(hook));
    assert.strictEqual(hook.replace(/# honeyspec:begin\n.*\n# honeyspec:end\n/, "").trimEnd(), own.trimEnd());
    assert.match(install(vault), /^api: already installed$/m);
  }
});

test("a hook run by another program in a folder named after a shell is left alone", () => {
  const { vault, repo } = chosenVault();
  const own = "#!/opt/sh/bin/python3\nprint('x')\n";
  write(hookOf(repo), own, 0o755);
  assert.match(install(vault), /^api: add the line by hand/m);
  assert.strictEqual(read(hookOf(repo)), own);
});

test("a repo whose hooks folder is a file does not keep the others from getting the hook", () => {
  const vault = makeVault("api", "web");
  for (const r of ["api", "web"]) commitAll(path.join(vault, r), DATE);
  choose(vault, "pre-commit");
  fs.rmSync(path.join(vault, "api", ".git", "hooks"), { recursive: true, force: true });
  fs.writeFileSync(path.join(vault, "api", ".git", "hooks"), "");
  const out = install(vault);
  assert.match(out, /^api: add the line by hand/m);
  assert.match(out, /^web: installed$/m);
});

test("a comment after the choice does not count as the choice", () => {
  const vault = makeVault("api");
  addSetting(vault, "validation: [] # was [pre-commit]");
  assert.strictEqual(node(vault, "validation.js", "choice", "--vault", ".").stdout.trim(), "none");
});

test("a repo that keeps its git directory outside the vault gets nothing", () => {
  const { vault, repo } = chosenVault();
  const outside = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-gitdir-")), "git");
  git(repo, "init", "-q", `--separate-git-dir=${outside}`);
  assert.match(install(vault), /^api: skipped/m);
  assert.ok(!fs.existsSync(path.join(outside, "honeyspec")));
});

test("without Node the hook says so and lets the commit go on", { skip: process.platform === "win32" && "needs /bin/sh" }, () => {
  const { repo } = installedVault("block");
  const r = spawnSync("/bin/sh", [path.join(repo, ".git", "honeyspec", "pre-commit")], { cwd: repo, encoding: "utf8", env: { PATH: "/nonexistent" } });
  assert.strictEqual(r.status, 0);
  assert.match(r.stderr, /Node\.js was not found/);
});

test("for a hook that is not a shell script, install prints a hook that runs both", () => {
  const { vault, repo } = chosenVault();
  // Node stands in for the other language: it is on every machine that runs these tests.
  write(hookOf(repo), "#!/usr/bin/env node\nconsole.log('own-hook-ran');\n", 0o755);
  const out = install(vault);
  assert.match(out, /do not add the line to it/);
  assert.doesNotMatch(out, /The line to add to the pre-commit hook/);
  fs.renameSync(hookOf(repo), `${hookOf(repo)}-own`);
  write(hookOf(repo), out.slice(out.indexOf("#!/bin/sh")), 0o755);
  write(path.join(repo, "docs", "x.md"), BROKEN);
  git(repo, "add", "-A");
  const r = commit(repo);
  assert.strictEqual(r.status, 0, r.out);
  assert.match(r.out, /Missing the navigation line/);
  assert.match(r.out, /own-hook-ran/);
});
