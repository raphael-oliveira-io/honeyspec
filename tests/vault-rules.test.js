// Where the vault rules go, what vault-status says when they are elsewhere, and that update-vault's command fixes it.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { node, makeRepo, makeVault } = require("./vault-helpers");

const RULES = /<!-- honeyspec:vault-begin -->[\s\S]*Read `_Hub\/Note-Conventions\.md` before[\s\S]*<!-- honeyspec:vault-end -->/;
const raw = (...p) => fs.readFileSync(path.join(...p), "utf8");
// Git may check the fixtures out with CRLF.
const read = (...p) => raw(...p).replace(/\r\n/g, "\n");
const exists = (...p) => fs.existsSync(path.join(...p));
const root = (vault) => JSON.parse(node(vault, "vault-status.js", "--vault", ".", "--json").stdout).find((s) => s.folder === ".");
const fix = (vault) => {
  const r = node(vault, "scaffold.js", "rules", "--vault", ".");
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  return r.stdout;
};
const count = (text, part) => text.split(part).length - 1;

// A repo with its SDD block in AGENTS.md (or CLAUDE.md), set up as a single-repo vault, with these files written first.
function single({ sddIn = "AGENTS.md", files = {} } = {}) {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-rules-"));
  makeRepo(repo);
  if (sddIn !== "AGENTS.md") fs.renameSync(path.join(repo, "AGENTS.md"), path.join(repo, sddIn));
  for (const [f, text] of Object.entries(files)) fs.writeFileSync(path.join(repo, f), text);
  const go = (...argv) => { const r = node(repo, "scaffold.js", ...argv); assert.strictEqual(r.status, 0, r.stdout + r.stderr); return r.stdout; };
  go("hub", "--vault", ".", "--sdd", "mattpocock", "--system", "Sys", "--glossary", "GLOSSARY");
  go("project", "--vault", ".", "--repo", "App", "--project", "app", "--feature", "f", "--folder", ".");
  assert.deepStrictEqual(root(repo).states, ["up-to-date"]);
  return repo;
}

test("the SDD block in AGENTS.md: the rules go there with no import, and a new CLAUDE.md has the two imports", () => {
  const repo = single();
  assert.match(read(repo, "AGENTS.md"), RULES);
  assert.doesNotMatch(read(repo, "AGENTS.md"), /@_Hub|@AGENTS/);
  assert.match(read(repo, "CLAUDE.md"), /@AGENTS\.md\n@_Hub\/Note-Conventions\.md\n/);
  assert.doesNotMatch(read(repo, "CLAUDE.md"), /Read `_Hub/);
});

test("the SDD block in CLAUDE.md: the rules and the import go there, and no AGENTS.md is made", () => {
  const repo = single({ sddIn: "CLAUDE.md" });
  assert.match(read(repo, "CLAUDE.md"), RULES);
  assert.match(read(repo, "CLAUDE.md"), /\n@_Hub\/Note-Conventions\.md\n/);
  assert.ok(!exists(repo, "AGENTS.md"));
});

test("an existing CLAUDE.md keeps its content and gains only the import it lacks", () => {
  const repo = single({ files: { "CLAUDE.md": "# Mine\n\n@AGENTS.md\n" } });
  assert.match(read(repo, "CLAUDE.md"), /^# Mine\n\n@AGENTS\.md\n/);
  assert.strictEqual(count(read(repo, "CLAUDE.md"), "@AGENTS.md"), 1);
  assert.strictEqual(count(read(repo, "CLAUDE.md"), "@_Hub/Note-Conventions.md"), 1);

  const both = single({ files: { "CLAUDE.md": "@./AGENTS.md\n@_Hub/Note-Conventions.md\n" } });
  assert.strictEqual(read(both, "CLAUDE.md"), "@./AGENTS.md\n@_Hub/Note-Conventions.md\n");

  // An @ in code is no import.
  const code = single({ files: { "CLAUDE.md": "Use `@AGENTS.md` here.\n" } });
  assert.match(read(code, "CLAUDE.md"), /\n@AGENTS\.md\n@_Hub/);
});

test("a repo that keeps .claude/CLAUDE.md gets the imports there, relative to it", () => {
  const repo = single({ files: { ".claude/CLAUDE.md": "@../AGENTS.md\n" } });
  assert.strictEqual(read(repo, ".claude", "CLAUDE.md"),
    "@../AGENTS.md\n\n<!-- honeyspec:vault-begin -->\n@../_Hub/Note-Conventions.md\n<!-- honeyspec:vault-end -->\n");
  assert.ok(!exists(repo, "CLAUDE.md"));
});

test("rules in the wrong file, as 0.2.x left them, are drift, and the rules mode moves them", () => {
  const repo = single();
  const good = [read(repo, "AGENTS.md"), read(repo, "CLAUDE.md")];
  const block = good[0].match(/<!-- honeyspec:vault-begin -->[\s\S]*<!-- honeyspec:vault-end -->/)[0];
  fs.writeFileSync(path.join(repo, "AGENTS.md"), good[0].replace(block, "").trimEnd() + "\n");
  fs.writeFileSync(path.join(repo, "CLAUDE.md"), `@AGENTS.md\n\n${block.replace("<!-- honeyspec:vault-end", "\n@_Hub/Note-Conventions.md\n<!-- honeyspec:vault-end")}\n`);
  assert.deepStrictEqual(root(repo).states, ["vault-rules"]);
  assert.deepStrictEqual(root(repo).rules, ["CLAUDE.md", "AGENTS.md"]);
  const warned = node(repo, "vault-status.js", "--vault", ".").stdout;
  assert.match(warned, /vault-rules \(CLAUDE\.md, AGENTS\.md\)/);

  fix(repo);
  assert.deepStrictEqual(root(repo).states, ["up-to-date"]);
  assert.match(read(repo, "AGENTS.md"), RULES);
  assert.strictEqual(read(repo, "CLAUDE.md"), "@AGENTS.md\n\n<!-- honeyspec:vault-begin -->\n@_Hub/Note-Conventions.md\n<!-- honeyspec:vault-end -->\n");
  const after = [read(repo, "AGENTS.md"), read(repo, "CLAUDE.md")];
  assert.match(fix(repo), /vault rules up to date/);
  assert.deepStrictEqual([read(repo, "AGENTS.md"), read(repo, "CLAUDE.md")], after);
});

test("missing or outdated rules are drift, and fixing them keeps the rest of the file and its CRLF", () => {
  const repo = single();
  const file = path.join(repo, "AGENTS.md");
  fs.writeFileSync(file, read(file).replace("Read `_Hub", "Look at `_Hub").replace(/\n/g, "\r\n"));
  assert.deepStrictEqual(root(repo).rules, ["AGENTS.md"]);
  fix(repo);
  assert.deepStrictEqual(root(repo).states, ["up-to-date"]);
  assert.match(raw(file), /^## Agent skills\r\n/);
  assert.doesNotMatch(raw(file), /[^\r]\n/);

  fs.rmSync(path.join(repo, "CLAUDE.md"));
  assert.deepStrictEqual(root(repo).rules, ["CLAUDE.md"]);
});

test("a vault of several repos has both root files with the same rules, and the import only in CLAUDE.md", () => {
  const vault = makeVault("api");
  const [claude, agents] = [read(vault, "CLAUDE.md"), read(vault, "AGENTS.md")];
  assert.match(agents, RULES);
  assert.doesNotMatch(agents, /@_Hub/);
  assert.strictEqual(claude.replace("\n\n@_Hub/Note-Conventions.md", ""), agents);
  assert.strictEqual(root(vault), undefined);
});

test("a missing root AGENTS.md is drift of the vault folder, told at its root and not inside a repo", () => {
  const vault = makeVault("api");
  fs.rmSync(path.join(vault, "AGENTS.md"));
  // As 0.2.x wrote it: no block, but it imports the conventions, so it stays as it is.
  fs.writeFileSync(path.join(vault, "CLAUDE.md"), "# Sys\n\n@_Hub/Note-Conventions.md\n");
  assert.deepStrictEqual([root(vault).states, root(vault).rules], [["vault-rules"], ["AGENTS.md"]]);
  const { driftWarning } = require("../skills/setup-honeyspec/scripts/vault-status");
  assert.match(driftWarning(vault), /The vault folder is not in the vault format: the vault rules .*\(AGENTS\.md\)/);
  assert.strictEqual(driftWarning(path.join(vault, "api")), "");

  fix(vault);
  assert.strictEqual(root(vault), undefined);
  assert.strictEqual(read(vault, "CLAUDE.md"), "# Sys\n\n@_Hub/Note-Conventions.md\n");
  assert.match(fix(vault), /vault rules up to date/);
});

test("the Gemini CLI hint shows only for a repo with .gemini/, and its settings are left alone", () => {
  const vault = makeVault("api");
  const setUp = () => node(vault, "scaffold.js", "project", "--vault", ".", "--repo", "api", "--project", "api", "--feature", "f").stdout;
  assert.doesNotMatch(setUp(), /Gemini/);
  fs.mkdirSync(path.join(vault, "api", ".gemini"));
  assert.match(setUp(), /Tell the user: .*"fileName": \["AGENTS\.md"/);
  assert.deepStrictEqual(fs.readdirSync(path.join(vault, "api", ".gemini")), []);
});

test("a CLAUDE.md linked to AGENTS.md is one file: it gets the rules once, with no import, and stays settled", () => {
  const settled = (vault, before) => {
    assert.match(before, RULES);
    assert.strictEqual(count(before, "honeyspec:vault-begin"), 1);
    assert.doesNotMatch(before, /@_Hub|@AGENTS/);
    for (let i = 0; i < 2; i++) assert.match(fix(vault), /vault rules up to date/);
    assert.strictEqual(read(vault, "AGENTS.md"), before);
    assert.strictEqual(read(vault, "CLAUDE.md"), before);
  };
  const repo = single();
  fs.rmSync(path.join(repo, "CLAUDE.md"));
  fs.linkSync(path.join(repo, "AGENTS.md"), path.join(repo, "CLAUDE.md"));
  settled(repo, read(repo, "AGENTS.md"));

  // As 0.2.x left it: the full rules with the import, in the shared file.
  fs.writeFileSync(path.join(repo, "AGENTS.md"), read(repo, "AGENTS.md").replace("<!-- honeyspec:vault-end", "\n@_Hub/Note-Conventions.md\n<!-- honeyspec:vault-end"));
  assert.deepStrictEqual(root(repo).rules, ["AGENTS.md"]);
  fix(repo);
  assert.deepStrictEqual(root(repo).states, ["up-to-date"]);
  settled(repo, read(repo, "AGENTS.md"));

  const vault = makeVault("api");
  fs.rmSync(path.join(vault, "CLAUDE.md"));
  fs.linkSync(path.join(vault, "AGENTS.md"), path.join(vault, "CLAUDE.md"));
  settled(vault, read(vault, "AGENTS.md"));
});

test("a block with a marker missing or repeated is left alone and reported, so no text of the user's is lost", () => {
  const repo = single();
  const file = path.join(repo, "AGENTS.md");
  const good = read(file);
  fs.writeFileSync(file, read(file).replace("<!-- honeyspec:vault-end -->", "") + "\nMine.\n");
  const leftAlone = () => {
    const before = read(file);
    assert.deepStrictEqual(root(repo).rules, ["AGENTS.md"]);
    for (let i = 0; i < 2; i++) assert.match(fix(repo), /To do by hand[\s\S]*AGENTS\.md does not have exactly one pair of the markers/);
    assert.strictEqual(read(file), before);
  };
  leftAlone();
  // As an older version left it when the end marker was missing: a second whole block after the user's text.
  fs.writeFileSync(file, read(file) + good.match(/<!-- honeyspec:vault-begin -->[\s\S]*<!-- honeyspec:vault-end -->/)[0] + "\n");
  leftAlone();
});
