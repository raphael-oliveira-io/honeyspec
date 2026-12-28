// When the conversion must refuse, and that refusing changes nothing.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const { DAY, LOGIN, files, write, convert, makeProject, plan, apply } = require("./convert-helpers");
const { commitAll } = require("./vault-helpers");

// Applies the current plan and expects a refusal that leaves the project as it was.
function refused(vault, repo) {
  const before = files(repo);
  const p = plan(vault);
  const r = convert(vault, "apply", "--plan", p.id);
  assert.strictEqual(r.status, 1, r.stdout);
  assert.deepStrictEqual(files(repo), before);
  assert.ok(p.refusals.length, "the plan already says it");
  assert.match(convert(vault, "plan").stdout, /Cannot be applied yet/);
  return r.stderr;
}

test("files that are not in git are all named", () => {
  const { vault, repo } = makeProject({ ".gitignore": ".scratch/\n", ...LOGIN });
  assert.match(refused(vault, repo), /Not in git[^:]*:\n {2}\.scratch\/login\/spec\.md\n {2}\.scratch\/login\/issues\/01-form\.md\n {2}\.scratch\/login\/issues\/02-cookie\.md\n/);
});

test("files with uncommitted changes are all named, the project note included", () => {
  const { vault, repo } = makeProject(LOGIN);
  for (const f of [".scratch/login/spec.md", "docs/api.md"]) fs.appendFileSync(path.join(repo, f), "\nMore.\n");
  assert.match(refused(vault, repo), /Uncommitted changes[^:]*:\n {2}\.scratch\/login\/spec\.md\n {2}docs\/api\.md\n/);
});

test("unrelated uncommitted changes do not stop it", () => {
  const { vault, repo } = makeProject({ ...LOGIN, "src/a.js": "1\n" });
  write(repo, { "src/a.js": "2\n", "src/new.js": "3\n" });
  apply(vault);
  assert.strictEqual(files(repo)["src/a.js"], "2\n");
});

test("new names already taken are all named, wherever in the vault they are", () => {
  const { vault, repo } = makeProject({ ...LOGIN, "docs/specs/login/login - spec.md": "# Mine\n" });
  write(vault, { "_Hub/Login-01-Form.md": "# Other\n" });
  const err = refused(vault, repo);
  assert.match(err, /spec\.md → .*: api\/docs\/specs\/login\/login - spec\.md already has this name/);
  assert.match(err, /01-form\.md → .*: _Hub\/Login-01-Form\.md already has this name/);
});

test("a plan that no longer matches the project is refused", () => {
  const { vault, repo } = makeProject(LOGIN);
  const { id } = plan(vault);
  fs.appendFileSync(path.join(repo, ".scratch/login/spec.md"), "\nMore.\n");
  commitAll(repo, `${DAY}T13:00:00Z`);
  const before = files(repo);
  const r = convert(vault, "apply", "--plan", id);
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /changed since plan[\s\S]*Nothing was changed/);
  assert.deepStrictEqual(files(repo), before);
});

test("when writing fails halfway, the commands it prints take the project back", () => {
  // The second feature's folder cannot be created, because a file has its name.
  const { vault, repo } = makeProject({ ...LOGIN, ".scratch/zeta/spec.md": "# Zeta\n", "docs/specs/zeta": "a file\n" });
  const before = files(repo);
  const r = convert(vault, "apply", "--plan", plan(vault).id);
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /failed halfway[\s\S]*Created \(1\):\n {2}docs\/specs\/login\/login - spec\.md/);
  const commands = r.stderr.split("\n").filter((l) => /^ {2}git /.test(l));
  assert.ok(commands.length);
  for (const c of commands) require("node:child_process").execSync(c.trim(), { cwd: repo, stdio: "pipe" });
  assert.deepStrictEqual(files(repo), before);
});
