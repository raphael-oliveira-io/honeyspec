#!/usr/bin/env node
// Shows or hides a repo's non-note files in Obsidian: its code folders, its root files and the SDD's config in
// docs/agents/. Nothing on disk moves. For the file explorer, a CSS snippet, .obsidian/snippets/honeyspec.css, holds one
// block per repo, and the snippet is switched on in .obsidian/appearance.json while any repo has its files hidden. For
// search and the graph, each hidden folder and file is an entry of Obsidian's excluded files, in .obsidian/app.json.
//
// Usage:
//   node non-notes.js list --vault <dir> --folder <repo path relative to the vault, "." for a single-repo vault> [--keep a,b]
//   node non-notes.js hide --vault <dir> --folder <path> [--keep "scripts,README.md"]
//   node non-notes.js show --vault <dir> --folder <path>
//
// "hide" hides every folder of the repo except docs/, _Hub/ in a single-repo vault, folders that hold notes and the
// --keep list, plus docs/agents/ and the root files that are not notes (see notes.js), minus the --keep list. Folders
// are hidden by exclusion, so code folders added later are hidden too. Run "hide" again with another --keep to change
// the list, or "show" to bring everything back.
//
// Excluded files is a plain list, so there a folder added later is only excluded when "hide" runs again. The repo's
// block records the --keep list and the entries "hide" added: "hide" replaces those, "show" removes them, and any other
// entry stays (see hide.js).

const fs = require("fs");
const path = require("path");
const { outsideCwd, readSettings } = require("./vault");
const { migrateVault } = require("./migrate");
const { loadProfile, vaultSdd } = require("./profile");
const { planHide, exclusions, recordLine, readHides, readExcluded } = require("./hide");

const SNIPPET = "honeyspec";

function args(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith("--")) out[argv[i].slice(2)] = argv[++i];
    else out._.push(argv[i]);
  }
  return out;
}

// The CSS that hides the plan: folders by exclusion, docs/agents and the root files by name.
function rule(rel, { shown, hidden }) {
  const prefix = rel === "." ? "" : `${rel}/`;
  const q = (p) => `"${(prefix + p).replace(/["\\]/g, "\\$&")}"`;
  const top = shown.folders.filter((d) => !d.includes("/"));
  const keep = top.map((d) => `:not([data-path=${q(d)}]):not([data-path^=${q(d + "/")}])`).join("");
  const title = prefix ? `.nav-folder-title[data-path^=${q("")}]${keep}` : `.nav-folder-title${keep}`;
  const named = [
    ...hidden.folders.filter((d) => d.includes("/")).map((d) => `.nav-folder:has(> .nav-folder-title[data-path=${q(d)}])`),
    ...hidden.files.map((f) => `.nav-file:has(> .nav-file-title[data-path=${q(f)}])`),
  ];
  return `/* ${rel === "." ? "this repo" : rel}: of its folders, only ${top.join(", ")} are shown */\n` +
    `.nav-folder:not(.mod-root):has(> ${title}) { display: none; }` +
    (named.length ? `\n${named.join(",\n")} { display: none; }` : "");
}

const names = ({ folders, files }) => [...folders.map((d) => d + "/"), ...files].join(", ");

const a = args(process.argv.slice(2));
const cmd = a._[0];
if (!["list", "hide", "show"].includes(cmd) || !a.vault || !a.folder) {
  console.error("Usage: non-notes.js list|hide|show --vault <dir> --folder <repo path, or . > [--keep a,b]");
  process.exit(1);
}
const vault = path.resolve(a.vault);
// The vault is the folder the session runs in, or one inside it: never write above the session's folder.
const outside = outsideCwd(vault);
if (outside) { console.error(outside); process.exit(1); }
const rel = path.posix.normalize(a.folder.replace(/\\/g, "/")).replace(/(.)\/+$/, "$1");
const repoDir = path.join(vault, rel);
if (!fs.existsSync(repoDir)) { console.error(`No folder ${repoDir}.`); process.exit(1); }
const single = rel === ".";
const where = single ? "this repo" : rel;
const keep = (a.keep || "").split(",").map((f) => f.trim()).filter(Boolean);
const sdd = vaultSdd(vault);
const plan = () => planHide(repoDir, single, keep, sdd && loadProfile(sdd, vault));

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

const hide = readHides(vault).get(rel);
const own = hide?.excluded || [];
// Both settings files are read before anything is written.
function readOrStop(settingsFile, readIt) {
  try { return readIt(); } catch (e) {
    console.error(`${settingsFile} is not valid JSON, so nothing was changed: ${e.message}`);
    process.exit(1);
  }
}
const excluded = readOrStop(path.join(vault, ".obsidian", "app.json"), () => readExcluded(vault));
const look = cmd === "list" ? null : readOrStop(appearance, () => readSettings(appearance));
const others = excluded.filters.filter((f) => !own.includes(f));

// Puts the repo's entries in Obsidian's excluded files, after the ones that are not its own.
function writeExcluded(entries) {
  const next = [...others, ...entries];
  if (JSON.stringify(next) === JSON.stringify(excluded.filters)) return;
  excluded.app.userIgnoreFilters = next;
  fs.writeFileSync(excluded.file, JSON.stringify(excluded.app, null, 2) + "\n");
}

function setEnabled(on) {
  const list = (look.enabledCssSnippets || []).filter((s) => s !== SNIPPET);
  look.enabledCssSnippets = on ? [...list, SNIPPET] : list;
  fs.mkdirSync(path.dirname(appearance), { recursive: true });
  fs.writeFileSync(appearance, JSON.stringify(look, null, 2) + "\n");
}

if (cmd === "list") {
  const { shown, hidden } = plan();
  console.log(`Now: ${at === -1 ? "every folder and file is shown" : "non-note files are hidden"} in ${where}.`);
  if (hide === null) console.log(`It uses the older hide, which covers only folders and only the explorer. Run "hide" to cover all of them.`);
  if (hide?.keep.length) console.log(`Its --keep list now: ${hide.keep.join(", ")}.`);
  console.log(`Hidden by "hide": ${names(hidden) || "none"}, and any code folder added later.`);
  console.log(`Still shown: ${names(shown)}.`);
} else if (cmd === "hide") {
  const { shown, hidden } = plan();
  const entries = exclusions(rel, { shown, hidden }, others);
  const block = `${begin}\n${recordLine(keep, entries)}\n${rule(rel, { shown, hidden })}\n${end}`;
  const header = "/* Written by honeyspec: hides non-note files from Obsidian's file explorer. The files themselves are not changed.\n" +
    "   Change it with the setup-honeyspec skill, or turn it off in Settings → Appearance → CSS snippets. */\n";
  const next = at !== -1 && blockEnd !== -1
    ? css.slice(0, at) + block + css.slice(blockEnd + end.length)
    : (css.trim() ? css.replace(/\s*$/, "") + "\n\n" : header + "\n") + block + "\n";
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, next);
  setEnabled(true);
  writeExcluded(entries);
  console.log(`Hidden in ${where}: ${names(hidden) || "none yet"}, and any code folder added later.`);
  console.log(`Still shown: ${names(shown)}.`);
} else {
  if (at === -1 || blockEnd === -1) { console.log(`Every folder and file of ${where} is already shown.`); process.exit(0); }
  const next = (css.slice(0, at).replace(/\s*$/, "") + "\n" + css.slice(blockEnd + end.length).replace(/^\s*/, "\n")).replace(/\n{3,}/g, "\n\n");
  fs.writeFileSync(file, next);
  if (!next.includes("/* honeyspec:begin ")) setEnabled(false);
  writeExcluded([]);
  console.log(`Every folder and file of ${where} is shown again.`);
}
