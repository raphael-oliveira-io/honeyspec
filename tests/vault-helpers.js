// Throwaway vaults built by the scaffold, shared by the tests that read vault status.
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const ROOT = path.join(__dirname, "..");
const SCRIPTS = path.join(ROOT, "skills", "setup-honeyspec", "scripts");
const SDD_REPO = path.join(__dirname, "fixtures", "sdd-repo");
const SKILLS = ["setup-matt-pocock-skills", "grill-with-docs", "domain-modeling", "to-spec", "to-tickets", "implement"];

function node(cwd, script, ...argv) {
  return spawnSync(process.execPath, [path.join(SCRIPTS, script), ...argv], { encoding: "utf8", cwd });
}

// A repo as the SDD's own setup leaves it, with the skills in the repo so the check does not depend on this machine.
function makeRepo(dir) {
  fs.mkdirSync(path.join(dir, ".git"), { recursive: true });
  fs.mkdirSync(path.join(dir, "docs", "agents"), { recursive: true });
  for (const f of fs.readdirSync(path.join(SDD_REPO, "docs", "agents")))
    fs.copyFileSync(path.join(SDD_REPO, "docs", "agents", f), path.join(dir, "docs", "agents", f));
  fs.copyFileSync(path.join(SDD_REPO, "AGENTS.md"), path.join(dir, "AGENTS.md"));
  for (const s of SKILLS) {
    fs.mkdirSync(path.join(dir, ".claude", "skills", s), { recursive: true });
    fs.writeFileSync(path.join(dir, ".claude", "skills", s, "SKILL.md"), `# ${s}\n`);
  }
}

// A vault of several repos, each set up by the scaffold.
function makeVault(...repos) {
  const vault = fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-status-"));
  node(vault, "scaffold.js", "hub", "--vault", ".", "--sdd", "mattpocock", "--system", "Sys", "--glossary", "GLOSSARY");
  for (const r of repos) {
    makeRepo(path.join(vault, r));
    const s = node(vault, "scaffold.js", "project", "--vault", ".", "--repo", r, "--project", r, "--feature", "f");
    assert.strictEqual(s.status, 0, s.stdout + s.stderr);
  }
  return vault;
}

module.exports = { SCRIPTS, node, makeRepo, makeVault };
