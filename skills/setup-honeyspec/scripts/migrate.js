// The plugin was called sdd-vault up to 0.1.2, and vaults made by it carry that name: in the markers around its
// blocks, in one line of Note-Conventions and in the CSS snippet that hides non-note files. migrateVault renames them
// in place and leaves the text around them alone. Running it twice gives the same result.

const fs = require("fs");
const path = require("path");
const { vaultRepos } = require("./vault-status");
const { entryNote, renameMarkers } = require("./vault");

const OLD = "sdd-vault";
const NEW = "honeyspec";

function rewrite(file, change, changed) {
  if (!fs.existsSync(file)) return;
  const text = fs.readFileSync(file, "utf8");
  const next = change(text);
  if (next === text) return;
  fs.writeFileSync(file, next);
  changed.push(file);
}

function migrateSnippet(vault, changed) {
  const snippet = (name) => path.join(vault, ".obsidian", "snippets", `${name}.css`);
  if (!fs.existsSync(snippet(OLD)) || fs.existsSync(snippet(NEW))) return;
  fs.writeFileSync(snippet(NEW), fs.readFileSync(snippet(OLD), "utf8").replaceAll(`/* ${OLD}:`, `/* ${NEW}:`)
    .replace(`Written by ${OLD}:`, `Written by ${NEW}:`).replace(`setup-${OLD} skill`, `setup-${NEW} skill`));
  fs.unlinkSync(snippet(OLD));
  changed.push(snippet(NEW));

  const file = path.join(vault, ".obsidian", "appearance.json");
  let app;
  try { app = JSON.parse(fs.readFileSync(file, "utf8")); } catch { return; }
  if (!app.enabledCssSnippets?.includes(OLD)) return;
  app.enabledCssSnippets = app.enabledCssSnippets.map((s) => (s === OLD ? NEW : s));
  fs.writeFileSync(file, JSON.stringify(app, null, 2) + "\n");
  changed.push(file);
}

// Returns the files it changed.
function migrateVault(vault) {
  const changed = [];
  const conventions = path.join(vault, "_Hub", "Note-Conventions.md");
  if (!fs.existsSync(conventions)) return changed;
  rewrite(conventions, (t) => renameMarkers(t).replace(`\`${OLD}\` plugin's hook`, `\`${NEW}\` plugin's hook`), changed);
  for (const folder of new Set([".", ...vaultRepos(vault, entryNote(vault))])) {
    const repo = path.join(vault, folder);
    const agents = path.join(repo, "docs", "agents");
    const docs = fs.existsSync(agents) ? fs.readdirSync(agents).filter((f) => f.endsWith(".md")).map((f) => path.join(agents, f)) : [];
    for (const file of [path.join(repo, "CLAUDE.md"), path.join(repo, "AGENTS.md"), ...docs]) rewrite(file, renameMarkers, changed);
  }
  migrateSnippet(vault, changed);
  return changed;
}

module.exports = { migrateVault };
