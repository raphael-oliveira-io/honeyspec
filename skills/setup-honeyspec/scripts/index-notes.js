#!/usr/bin/env node
// Writes the index notes of a repo whose SDD is in observe mode (see indexes.js). The update-index skill runs it after an
// SDD command, the setup once, and update-vault when they are out of date. It writes only index notes, and running it
// again changes nothing.
//
// Usage: node index-notes.js [--repo <dir>] [--feature <feature folder>] [--dry-run]
//   --repo is a repo of the vault, or a folder inside it (default: the current folder). The vault folder of a vault of
//   several repos means all of them.
//   --feature writes only that feature's index, and the project's.
//   --dry-run lists what it would write.
// Exit 0 = every index is up to date now; exit 1 = nothing was written, or an index was left for the user to repair.

const fs = require("fs");
const path = require("path");
const { loadProfile, vaultSdd, observes, CUSTOM, customFile } = require("./profile");
const { findVault, entryNote, outsideCwd, realPath } = require("./vault");
const { vaultRepos, projectNote } = require("./vault-status");
const { deriveIndexes, writeIndexes } = require("./indexes");

const holds = (dir, inner) => { const rel = path.relative(dir, inner); return !rel.startsWith("..") && !path.isAbsolute(rel); };

function main(argv) {
  const option = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined);
  const fail = (text) => { console.error(text); return 1; };
  const dir = realPath(option("--repo") || ".");
  const vault = findVault(dir);
  if (!vault) return fail(`${dir} is not in a honeyspec vault. Run /honeyspec:setup-honeyspec first.`);
  const profile = loadProfile(vaultSdd(vault) || "", vault);
  if (!profile) return fail(vaultSdd(vault) === CUSTOM ? `${customFile(vault)} is missing or cannot be used.` : `_Hub/Note-Conventions.md names no SDD that Honeyspec knows.`);
  if (!observes(profile)) return fail(`This vault's SDD writes in the vault format by itself, so it has no index notes.`);

  const all = vaultRepos(vault, entryNote(vault)).map((folder) => path.join(vault, folder));
  const here = all.filter((r) => holds(r, dir)).sort((a, b) => b.length - a.length).slice(0, 1);
  const repos = here.length ? here : dir === vault ? all : [];
  if (!repos.length) return fail(`${dir} is not a repo of the vault ${vault}.`);
  // Like every script, it writes only where the session runs: the vault, or the repo.
  const outside = repos.find((r) => outsideCwd(r) && !holds(r, realPath(process.cwd())));
  if (outside) return fail(`${outside} is outside the current folder (${process.cwd()}). Run this from the repo or the vault folder.`);

  const lines = { Created: [], Updated: [], Renamed: [], Deleted: [], "To do by hand": [] };
  const epics = fs.existsSync(path.join(vault, "_Hub", "epics")) ? ", and that name in the `features:` of the epics in _Hub/epics/" : "";
  const feature = option("--feature")?.replace(/[\\/]+$/, "").split(/[\\/]/).at(-1);
  for (const repo of repos) {
    const note = projectNote(repo);
    if (!note?.project) { lines["To do by hand"].push(`${repo} has no note in docs/ with 'note-type: project' and 'project:'. Run /honeyspec:setup-honeyspec for it.`); continue; }
    const indexes = deriveIndexes(repo, profile, { project: note.project, note: note.name });
    if (feature && !indexes.some((x) => x.feature === feature)) return fail(`No feature ${feature} in ${path.join(repo, profile.features.folder)}.`);
    const chosen = indexes.filter((x) => !feature || !x.feature || x.feature === feature);
    if (!argv.includes("--dry-run")) writeIndexes(chosen);
    for (const { file, from, state, extra, why } of chosen) {
      const name = (f) => path.relative(vault, f).split(path.sep).join("/");
      if (state === "missing") lines.Created.push(name(file));
      else if (state === "damaged") lines["To do by hand"].push(`${name(file)} was left as it is: ${why}`);
      else if (state === "stray") lines.Deleted.push(`${name(file)} (it belongs to no feature any more)`);
      else if (state === "stale" && from !== file) lines.Renamed.push(`${name(from)} → ${name(file)} (update the links to [[${path.basename(from, ".md")}]]${epics})`);
      else if (state === "stale") lines.Updated.push(name(file));
      for (const e of extra) lines["To do by hand"].push(`${name(e)} is another index in the same folder. Delete it, after moving any text of your own.`);
    }
  }
  const said = Object.entries(lines).filter(([, l]) => l.length).map(([title, l]) => `${title} (${l.length}):\n  ${l.join("\n  ")}`);
  if (argv.includes("--dry-run") && said.length) console.log("Nothing was written (--dry-run).");
  console.log(said.join("\n") || "Every index is up to date.");
  return lines["To do by hand"].length ? 1 : 0;
}

if (require.main === module) process.exit(main(process.argv.slice(2)));
