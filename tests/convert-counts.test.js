// What the setup and update-vault say when they finish: how many existing files each project has, and nothing when none.
const test = require("node:test");
const assert = require("node:assert");

const { LOGIN, write, files, makeProject, apply } = require("./convert-helpers");
const { node, makeVault } = require("./vault-helpers");

const counts = (vault, ...argv) => node(vault, "convert-existing.js", "plan", "--vault", ".", "--counts", ...argv);

test("each project with existing files gets one line, and nothing is written", () => {
  const vault = makeVault("api", "web", "jobs");
  write(vault, { ...Object.fromEntries(Object.entries(LOGIN).map(([f, t]) => [`api/${f}`, t])), "jobs/docs/adr/0001-x.md": "# X\n", "web/.scratch/todo.md": "x\n" });
  const before = files(vault);
  const r = counts(vault);
  assert.deepStrictEqual([r.status, r.stdout], [0, "api (api/): spec 1, ticket 2\njobs (jobs/): adr 1\n"]);
  assert.strictEqual(counts(vault, "--folder", "jobs").stdout, "jobs (jobs/): adr 1\n");
  assert.deepStrictEqual(files(vault), before);
});

test("a project just set up, or already converted, has nothing to say", () => {
  assert.deepStrictEqual([counts(makeVault("api")).stdout, counts(makeVault("api")).status], ["", 0]);
  const { vault } = makeProject(LOGIN);
  apply(vault);
  assert.strictEqual(counts(vault).stdout, "");
});

test("a project that cannot be planned is left out, and does not stop the others", () => {
  const vault = makeVault("api", "web");
  write(vault, { "api/.scratch/login/spec.md": "# Login\n", "web/.scratch/login/spec.md": "# Login\n", "web/docs/agents/domain.md": "# Domain\n" });
  const r = counts(vault);
  assert.deepStrictEqual([r.status, r.stdout], [0, "api (api/): spec 1\n"]);
});
