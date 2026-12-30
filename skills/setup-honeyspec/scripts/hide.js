// What hiding a repo's non-note files covers, and what a hide left recorded in the vault. non-notes.js applies it; the
// note hook and the vault status read it.

const fs = require("fs");
const path = require("path");
const { isNote, holdsNotes } = require("./notes");
const { readSettings } = require("./vault");
const { observes } = require("./profile");

// The SDD's own config: inside docs/, which stays shown.
const SDD_CONFIG = "docs/agents";

const normal = (name) => name.trim().replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+$/, "");

// The repo's top-level folders and files, and docs/agents, split into what stays shown and what "hide" hides:
// { shown: { folders, files }, hidden: { folders, files } }, as names relative to the repo. Names that start with a
// dot are left out, because Obsidian does not show them. keep has the folder and file names to leave shown.
function planHide(repoDir, single, keep, profile) {
  const kept = new Set(keep.map((k) => normal(k).toLowerCase()));
  // In observe mode the folder of the SDD's files stays too: the index notes link them.
  const sdd = observes(profile) ? [profile.features.folder.split("/")[0]].filter((f) => fs.existsSync(path.join(repoDir, f))) : [];
  const must = [...new Set(["docs", ...(single ? ["_Hub"] : []), ...sdd])];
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

// The entries of Obsidian's excluded files that take the plan's hidden folders and files out of search and the graph.
// others are the entries that are not the repo's own: one of them that covers the same thing is not added again.
// Obsidian matches an entry as the start of a path, whatever its case, so a file whose name starts the path of
// something shown (LICENSE, next to a LICENSES/ that stays) gets no entry.
function exclusions(rel, { shown, hidden }, others) {
  const prefix = rel === "." ? "" : `${rel}/`;
  const taken = new Set(others.map((f) => f.toLowerCase()));
  const paths = ({ folders, files }) => [...folders.map((d) => `${prefix}${d}/`), ...files.map((f) => prefix + f)];
  const visible = paths(shown).map((p) => p.toLowerCase());
  return paths(hidden).filter((p) => !taken.has(p.toLowerCase()) && !visible.some((v) => v.startsWith(p.toLowerCase())));
}

// The line in a repo's block of honeyspec.css that remembers its --keep list and the excluded entries hide added.
function recordLine(keep, excluded) {
  return `/* honeyspec:record ${JSON.stringify({ keep, excluded }).replaceAll("*/", "*\\/")} */`;
}

// Every repo that hides its files, from the blocks of honeyspec.css: its folder → { keep, excluded }, or → null for a
// block without a record, which is the older hide that covers only folders.
function readHides(vault) {
  const file = ["honeyspec.css", "sdd-vault.css"].map((f) => path.join(vault, ".obsidian", "snippets", f)).find((f) => fs.existsSync(f));
  const css = file ? fs.readFileSync(file, "utf8").replaceAll("/* sdd-vault:", "/* honeyspec:") : "";
  const hides = new Map();
  for (const [, rel, block] of css.matchAll(/\/\* honeyspec:begin (.+?) \*\/([\s\S]*?)\/\* honeyspec:end \1 \*\//g)) {
    let record = null;
    try { record = JSON.parse(block.match(/\/\* honeyspec:record (.*) \*\//)[1]); } catch {}
    hides.set(rel, Array.isArray(record?.keep) && Array.isArray(record?.excluded) ? record : null);
  }
  return hides;
}

// Takes the entries out of every repo's record, so they are the user's own from now on and "show" leaves them. Returns
// the ones a record held.
function disown(vault, entries) {
  const file = path.join(vault, ".obsidian", "snippets", "honeyspec.css");
  if (!fs.existsSync(file)) return [];
  const wanted = new Set(entries.map((e) => e.toLowerCase()));
  const held = [];
  const css = fs.readFileSync(file, "utf8");
  const next = css.replace(/\/\* honeyspec:record (.*) \*\//g, (line, json) => {
    let record;
    try { record = JSON.parse(json); } catch { return line; }
    if (!Array.isArray(record?.excluded)) return line;
    const own = record.excluded.filter((e) => !wanted.has(e.toLowerCase()));
    if (own.length === record.excluded.length) return line;
    held.push(...record.excluded.filter((e) => wanted.has(e.toLowerCase())));
    return recordLine(record.keep, own);
  });
  if (held.length) fs.writeFileSync(file, next);
  return held;
}

// Obsidian's settings with its excluded files: { file, app, filters }. Throws when app.json is there but not readable.
function readExcluded(vault) {
  const file = path.join(vault, ".obsidian", "app.json");
  const app = readSettings(file);
  return { file, app, filters: app.userIgnoreFilters || [] };
}

// What is out of date in how a repo hides its non-note files, or null when nothing is or it hides nothing:
//   { notice: "older-hide" }  the block has no record, so it still hides only folders, and only in the explorer
//   { notice: "outdated-exclusions", add, remove, keep }  running hide again with keep would exclude the entries in
//     add (a new top-level folder or root file) and take out those in remove (a hidden folder that now holds notes)
// An entry whose folder or file is gone from the disk changes nothing in Obsidian, so it is not reported.
function hideNotice(vault, rel, profile) {
  const hides = readHides(vault);
  if (!hides.has(rel)) return null;
  const record = hides.get(rel);
  if (!record) return { notice: "older-hide" };
  let filters;
  try { filters = readExcluded(vault).filters; } catch { return null; }
  const others = filters.filter((f) => !record.excluded.includes(f));
  const now = exclusions(rel, planHide(path.join(vault, rel), rel === ".", record.keep, profile), others);
  const add = now.filter((e) => !record.excluded.includes(e));
  const remove = record.excluded.filter((e) => !now.includes(e) && fs.existsSync(path.join(vault, e)));
  return add.length || remove.length ? { notice: "outdated-exclusions", add, remove, keep: record.keep } : null;
}

module.exports = { planHide, exclusions, recordLine, readHides, disown, readExcluded, hideNotice };
