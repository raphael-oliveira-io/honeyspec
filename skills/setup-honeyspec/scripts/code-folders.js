#!/usr/bin/env node
// Shows or hides a repo's code folders in Obsidian's file explorer. Nothing on disk moves: a CSS snippet,
// .obsidian/snippets/honeyspec.css, holds one rule per repo, and the snippet is switched on in
// .obsidian/appearance.json while any repo has its folders hidden.
//
// Usage:
//   node code-folders.js list --vault <dir> --folder <repo path relative to the vault, "." for a single-repo vault>
//   node code-folders.js hide --vault <dir> --folder <path> [--keep "scripts,tools"]
//   node code-folders.js show --vault <dir> --folder <path>
//
// "hide" hides every folder of the repo except docs/, _Hub/ in a single-repo vault, folders that hold notes and
// the --keep list. The rule hides by exclusion, so code folders added later are hidden too. Run "hide" again
// with another --keep to change the list, or "show" to bring every folder back.

const fs = require("fs");
const path = require("path");
const { realPath } = require("./vault");
const { migrateVault } = require("./migrate");

const SNIPPET = "honeyspec";
const SKIP_SCAN = new Set(["node_modules", "bin", "obj"]);
const NOT_NOTES = new Set(["readme.md", "claude.md", "agents.md", "changelog.md", "license.md"]);

function args(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith("--")) out[argv[i].slice(2)] = argv[++i];
    else out._.push(argv[i]);
  }
  return out;
}

// True when a note (a markdown file other than README, CLAUDE…) sits anywhere under dir.
function holdsNotes(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith(".") || SKIP_SCAN.has(e.name)) continue;
    if (e.isDirectory() ? holdsNotes(path.join(dir, e.name)) : /\.md$/i.test(e.name) && !NOT_NOTES.has(e.name.toLowerCase())) return true;
  }
  return false;
}

// The repo's top-level folders split into the ones Obsidian keeps showing and the ones "hide" hides.
function plan(repoDir, single, keep) {
  const shown = [], hidden = [];
  for (const e of fs.readdirSync(repoDir, { withFileTypes: true })) {
    if (!e.isDirectory() || e.name.startsWith(".")) continue;
    const kept = e.name === "docs" || (single && e.name === "_Hub") || keep.includes(e.name) ||
      (!SKIP_SCAN.has(e.name) && holdsNotes(path.join(repoDir, e.name)));
    (kept ? shown : hidden).push(e.name);
  }
  for (const must of single ? ["docs", "_Hub"] : ["docs"]) if (!shown.includes(must)) shown.push(must);
  return { shown: shown.sort(), hidden: hidden.sort() };
}

function rule(rel, shown) {
  const q = (p) => `"${p.replace(/["\\]/g, "\\$&")}"`;
  const prefix = rel === "." ? "" : `${rel}/`;
  const keep = shown.map((d) => `:not([data-path=${q(prefix + d)}]):not([data-path^=${q(prefix + d + "/")}])`).join("");
  const title = prefix ? `.nav-folder-title[data-path^=${q(prefix)}]${keep}` : `.nav-folder-title${keep}`;
  return `/* ${rel === "." ? "this repo" : rel}: only ${shown.join(", ")} are shown */\n` +
    `.nav-folder:not(.mod-root):has(> ${title}) { display: none; }`;
}

const a = args(process.argv.slice(2));
const cmd = a._[0];
if (!["list", "hide", "show"].includes(cmd) || !a.vault || !a.folder) {
  console.error("Usage: code-folders.js list|hide|show --vault <dir> --folder <repo path, or . > [--keep a,b]");
  process.exit(1);
}
const vault = path.resolve(a.vault);
// The vault is the folder the session runs in, or one inside it: never write above the session's folder.
const fromCwd = path.relative(realPath(process.cwd()), realPath(vault));
if (fromCwd.startsWith("..") || path.isAbsolute(fromCwd)) {
  console.error(`${vault} is outside the current folder (${process.cwd()}). The vault is the folder this session runs in: ` +
    `open the session in the vault folder and pass --vault . (for a vault of several repos, that is the parent folder holding them).`);
  process.exit(1);
}
const rel = a.folder === "." ? "." : a.folder.replace(/\\/g, "/").replace(/\/+$/, "");
const repoDir = path.join(vault, rel);
if (!fs.existsSync(repoDir)) { console.error(`No folder ${repoDir}.`); process.exit(1); }
const single = rel === ".";
const keep = (a.keep || "").split(",").map((f) => f.trim().replace(/\/+$/, "")).filter(Boolean);

// "list" changes nothing, so a vault still under the plugin's old name is renamed only by the commands that write.
if (cmd !== "list") migrateVault(vault);

const file = path.join(vault, ".obsidian", "snippets", `${SNIPPET}.css`);
const appearance = path.join(vault, ".obsidian", "appearance.json");
const begin = `/* honeyspec:begin ${rel} */`;
const end = `/* honeyspec:end ${rel} */`;
const oldFile = path.join(vault, ".obsidian", "snippets", "sdd-vault.css");
const css = fs.existsSync(file) ? fs.readFileSync(file, "utf8")
  : fs.existsSync(oldFile) ? fs.readFileSync(oldFile, "utf8").replaceAll("/* sdd-vault:", "/* honeyspec:") : "";
const at = css.indexOf(begin);
const blockEnd = at === -1 ? -1 : css.indexOf(end, at);

function setEnabled(on) {
  let app = {};
  try { app = JSON.parse(fs.readFileSync(appearance, "utf8")); } catch {}
  const list = (app.enabledCssSnippets || []).filter((s) => s !== SNIPPET);
  app.enabledCssSnippets = on ? [...list, SNIPPET] : list;
  fs.mkdirSync(path.dirname(appearance), { recursive: true });
  fs.writeFileSync(appearance, JSON.stringify(app, null, 2) + "\n");
}

if (cmd === "list") {
  const { shown, hidden } = plan(repoDir, single, keep);
  console.log(`Now: ${at === -1 ? "every folder is shown" : "code folders are hidden"} in ${single ? "this repo" : rel}.`);
  console.log(`Hidden by "hide": ${hidden.length ? hidden.map((d) => d + "/").join(", ") : "none"}, and any code folder added later.`);
  console.log(`Still shown: ${shown.map((d) => d + "/").join(", ")}.`);
} else if (cmd === "hide") {
  const { shown, hidden } = plan(repoDir, single, keep);
  const block = `${begin}\n${rule(rel, shown)}\n${end}`;
  const header = "/* Written by honeyspec: hides code folders from Obsidian's file explorer. The folders themselves are not changed.\n" +
    "   Change it with the setup-honeyspec skill, or turn it off in Settings → Appearance → CSS snippets. */\n";
  const next = at !== -1 && blockEnd !== -1
    ? css.slice(0, at) + block + css.slice(blockEnd + end.length)
    : (css.trim() ? css.replace(/\s*$/, "") + "\n\n" : header + "\n") + block + "\n";
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, next);
  setEnabled(true);
  console.log(`Hidden in ${single ? "this repo" : rel}: ${hidden.length ? hidden.map((d) => d + "/").join(", ") : "none yet"}, and any code folder added later.`);
  console.log(`Still shown: ${shown.map((d) => d + "/").join(", ")}.`);
} else {
  if (at === -1 || blockEnd === -1) { console.log(`Every folder of ${single ? "this repo" : rel} is already shown.`); process.exit(0); }
  const next = (css.slice(0, at).replace(/\s*$/, "") + "\n" + css.slice(blockEnd + end.length).replace(/^\s*/, "\n")).replace(/\n{3,}/g, "\n\n");
  fs.writeFileSync(file, next);
  if (!next.includes("/* honeyspec:begin ")) setEnabled(false);
  console.log(`Every folder of ${single ? "this repo" : rel} is shown again.`);
}
