// What hiding a repo's non-note files covers. non-notes.js applies it.

const fs = require("fs");
const path = require("path");
const { isNote, holdsNotes } = require("./notes");

// The SDD's own config: inside docs/, which stays shown.
const SDD_CONFIG = "docs/agents";

const normal = (name) => name.trim().replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+$/, "");

// The repo's top-level folders and files, and docs/agents, split into what stays shown and what "hide" hides:
// { shown: { folders, files }, hidden: { folders, files } }, as names relative to the repo. Names that start with a
// dot are left out, because Obsidian does not show them. keep has the folder and file names to leave shown.
function planHide(repoDir, single, keep, profile) {
  const kept = new Set(keep.map((k) => normal(k).toLowerCase()));
  const must = single ? ["docs", "_Hub"] : ["docs"];
  const shown = { folders: [...must], files: [] }, hidden = { folders: [], files: [] };
  for (const e of fs.readdirSync(repoDir, { withFileTypes: true })) {
    if (e.name.startsWith(".") || must.includes(e.name)) continue;
    const full = path.join(repoDir, e.name);
    const inPlan = (isShown) => (isShown ? shown : hidden);
    if (e.isDirectory()) inPlan(kept.has(e.name.toLowerCase()) || holdsNotes(full, profile)).folders.push(e.name);
    else if (e.isFile()) inPlan(kept.has(e.name.toLowerCase()) || isNote(full, profile)).files.push(e.name);
  }
  if (fs.existsSync(path.join(repoDir, SDD_CONFIG))) (kept.has(SDD_CONFIG) ? shown : hidden).folders.push(SDD_CONFIG);
  for (const part of [shown, hidden]) { part.folders.sort(); part.files.sort(); }
  return { shown, hidden };
}

module.exports = { planHide, normal };
