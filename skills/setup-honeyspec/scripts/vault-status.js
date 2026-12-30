#!/usr/bin/env node
// Vault status: which repos the vault holds and whether each one is in the vault format.
// The session-start warning, the note hook and the update-vault skill read it.
//
// Usage: node vault-status.js --vault <dir> [--json]
//   Prints one line per repo (or a JSON array with --json). Outside a honeyspec vault it prints nothing.
//
// A repo's states:
//   up-to-date       the SDD is configured, every profile block is there with the installed profile's text,
//                    and the entry note links the repo's project note
//   missing-blocks   some profile block is absent
//   outdated-blocks  every block is there but some differ from the installed profile's text
//   not-registered   the repo has no project note, or the entry note does not link it
//   vault-rules      the vault rules are missing, outdated or in the wrong file at the vault's root (rules lists the
//                    files to change; see rules.js). In a vault of several repos the root is not a repo, so it has an
//                    entry of its own, with folder "." and no project, only while this is wrong
//   missing-index, stale-index, damaged-index
//                    only for an SDD in observe mode: an index note is not there, differs from what the SDD's files
//                    give, or needs the user to repair it (indexes lists them; see indexes.js)
//   missing-validation   the vault chose the pre-commit hook and the repo does not have it (see validation.js). _Hub, when it
//                    is a repo of its own, has an entry for this state and the next, with no project, only while one holds
//   outdated-validation  the repo's copy of the note check is not the installed plugin's
//   no-sdd           the SDD's own setup has not run in the repo (steps lists what to do)
// A repo can be missing-blocks and not-registered at once. Only top-level config files are read.
//
// A repo that hides its non-note files can also have a notice beside its states, which never changes them (see
// hideNotice in hide.js): outdated-exclusions or older-hide. Only this command computes notices, because it means
// looking for notes in the repo's folders. The hooks and convert-existing do not.

const fs = require("fs");
const path = require("path");
const { loadProfile, vaultSdd, observes } = require("./profile");
const { checkSdd } = require("./check-sdd");
const { findVault, detectGlossary, entryNote, profileBlocks, blockIn } = require("./vault");
const { hideNotice } = require("./hide");
const { planRules } = require("./rules");
const { deriveIndexes } = require("./indexes");
const { choice, repoState } = require("./validation");

// The project note in a repo's docs/ folder: { name, project } from its file name and `project:` field.
function projectNote(repoDir) {
  const docs = path.join(repoDir, "docs");
  if (!fs.existsSync(docs)) return undefined;
  for (const f of fs.readdirSync(docs)) {
    if (!/\.md$/.test(f)) continue;
    let text;
    // A file nobody can read, such as a broken symlink, is not the project note.
    try { text = fs.readFileSync(path.join(docs, f), "utf8"); } catch { continue; }
    if (!/^note-type:\s*project\s*$/m.test(text)) continue;
    return { name: f.replace(/\.md$/, ""), project: text.match(/^project:\s*(.+?)\s*$/m)?.[1] };
  }
  return undefined;
}

// The folder in a row of the Projects table, which starts with the project's link and ends with the folder as code:
// | [[api]] | ... | `api/` |. Any other line gives "".
function tableFolder(line) {
  const row = line.trim();
  if (!row.startsWith("|") || !row.slice(1).trim().startsWith("[[")) return "";
  const parts = row.split("`");
  if (parts.length < 3 || parts.at(-1).trim() !== "|") return "";
  return parts.at(-2).replace(/\/+$/, "") || ".";
}

// The vault's repos as folders relative to the vault: "." in a single-repo vault, otherwise the git repos
// directly under the vault (except _Hub) plus the folders in the entry note's Projects table.
function vaultRepos(vault, entry) {
  if (fs.existsSync(path.join(vault, ".git"))) return ["."];
  const folders = new Set(fs.readdirSync(vault, { withFileTypes: true })
    .filter((e) => e.isDirectory() && e.name !== "_Hub" && fs.existsSync(path.join(vault, e.name, ".git")))
    .map((e) => e.name));
  if (entry) {
    const text = fs.readFileSync(path.join(vault, "_Hub", entry), "utf8");
    for (const line of text.split("\n")) {
      const folder = tableFolder(line);
      if (folder && folder !== "." && fs.existsSync(path.join(vault, folder))) folders.add(folder);
    }
  }
  return [...folders].sort();
}

// vaultStatus(vault) with each repo's notices: [{ notice, … }], empty for most repos.
function vaultStatusWithNotices(vault) {
  const profile = loadProfile(vaultSdd(vault) || "", vault);
  return vaultStatus(vault).map((s) => ({ ...s, notices: [hideNotice(vault, s.folder, profile)].filter(Boolean) }));
}

// [{ folder, repo, project, states, blocks, rules, indexes, steps }] for every repo of the vault, or [] outside a honeyspec
// vault. withIndexes false leaves the index notes out.
function vaultStatus(vault, withIndexes = true) {
  vault = path.resolve(vault);
  const sdd = vaultSdd(vault);
  const profile = sdd && loadProfile(sdd, vault);
  if (!profile || !fs.existsSync(path.join(vault, ".obsidian"))) return [];
  const entry = entryNote(vault);
  const entryText = entry ? fs.readFileSync(path.join(vault, "_Hub", entry), "utf8") : "";

  // In a single-repo vault the repo's own files carry the vault rules.
  const rules = isSingle(vault) ? rulesToFix(vault, profile, entry) : [];

  const validated = choice(vault) === "pre-commit";

  return vaultRepos(vault, entry).map((folder) => {
    const repoDir = path.join(vault, folder);
    const note = projectNote(repoDir);
    const repo = note?.name || path.basename(repoDir);
    // Whether the SDD's setup ran in the repo. This also runs in a hook, where nobody can say which plugins are on.
    const sddCheck = checkSdd(profile, repoDir, "yes");
    if (!sddCheck.ok) return { folder, repo, project: note?.project, states: ["no-sdd"], blocks: [], rules: [], indexes: [], steps: sddCheck.steps };

    const vars = {
      HUB: path.relative(repoDir, path.join(vault, "_Hub")).split(path.sep).join("/"),
      SYSTEM: entry?.replace(/\.md$/, ""),
      REPO: note?.name,
      PROJECT: note?.project,
      GLOSSARY: detectGlossary(repoDir, profile.validation.glossary),
      SEVERAL_REPOS: !isSingle(vault),
    };
    const missing = [], outdated = [];
    for (const b of profileBlocks(profile, repoDir, vars)) {
      const rel = (f) => path.relative(repoDir, f).split(path.sep).join("/");
      if (b.missing || !fs.existsSync(b.file)) { missing.push(rel(b.missing || b.file)); continue; }
      const found = blockIn(b.file);
      // A block under the plugin's old name is there, but the update has to rename its markers.
      const oldName = found === null && fs.readFileSync(b.file, "utf8").includes("<!-- sdd-vault:begin -->");
      if (oldName) outdated.push(rel(b.file));
      else if (found === null) missing.push(rel(b.file));
      // Without a project note the repo's own values are unknown, so the text cannot be compared.
      else if (note && found !== b.text.replace(/\r\n/g, "\n").trim()) outdated.push(rel(b.file));
    }
    const states = [];
    if (missing.length) states.push("missing-blocks");
    else if (outdated.length) states.push("outdated-blocks");
    if (!note || !entryText.includes(`[[${note.name}]]`)) states.push("not-registered");
    if (rules.length) states.push("vault-rules");
    // The index notes need the project's name, which is in its note.
    const indexes = withIndexes && observes(profile) && note?.project
      ? deriveIndexes(repoDir, profile, { project: note.project, note: note.name }).filter((x) => x.state !== "up-to-date")
        .map((x) => ({ file: path.relative(repoDir, x.file).split(path.sep).join("/"), state: x.state === "stray" ? "stale" : x.state })) : [];
    for (const st of ["missing", "stale", "damaged"]) if (indexes.some((x) => x.state === st)) states.push(`${st}-index`);
    // A repo still to be registered gets the hook when it is.
    const validation = validated && note ? repoState(vault, repoDir) : "";
    if (validation) states.push(`${validation}-validation`);
    if (!states.length) states.push("up-to-date");
    return { folder, repo, project: note?.project, states, blocks: missing.length ? missing : outdated, rules, indexes, steps: [] };
  });
}

const isSingle = (vault) => fs.existsSync(path.join(vault, ".git"));

// The root files whose vault rules have to change. Without an entry note the rules have nothing to point to.
const rulesToFix = (vault, profile, entry) => (entry ? planRules(vault, profile, entry.replace(/\.md$/, "")).map((r) => r.file) : []);

// The root of a vault of several repos, as a list of one entry shaped like a repo's while its vault rules need fixing,
// and empty otherwise. It is no repo, so vaultStatus leaves it out.
function rootStatus(vault) {
  vault = path.resolve(vault);
  const profile = loadProfile(vaultSdd(vault) || "", vault);
  if (!profile || isSingle(vault) || !fs.existsSync(path.join(vault, ".obsidian"))) return [];
  const rules = rulesToFix(vault, profile, entryNote(vault));
  return rules.length ? [{ folder: ".", repo: "The vault folder", states: ["vault-rules"], blocks: [], rules, indexes: [], steps: [], notices: [] }] : [];
}

// _Hub in a vault of several repos, as a list of one entry while it lacks the pre-commit hook the vault chose.
function hubStatus(vault) {
  vault = path.resolve(vault);
  if (isSingle(vault) || choice(vault) !== "pre-commit") return [];
  const state = repoState(vault, path.join(vault, "_Hub"));
  return state ? [{ folder: "_Hub", repo: "_Hub", states: [`${state}-validation`], blocks: [], rules: [], indexes: [], steps: [], notices: [] }] : [];
}

const DESCRIBE = {
  "missing-blocks": "the vault blocks are missing",
  "outdated-blocks": "the vault blocks are outdated",
  "not-registered": "it is not registered in the Hub",
  "vault-rules": "the vault rules are missing, outdated or in the wrong file",
  "missing-validation": "the pre-commit hook this vault chose is missing",
  "outdated-validation": "its pre-commit hook runs an outdated copy of the note check",
};

// The files a repo's states are about, in brackets, or "".
function files(s) {
  const all = [...new Set([...s.blocks, ...s.rules, ...s.indexes.map((x) => x.file)])];
  return all.length ? ` (${all.join(", ")})` : "";
}

// One repo's problem in words, or "" when it is in the vault format. Its index notes are apart, in describeIndexes.
function describe(s) {
  if (s.states.includes("no-sdd")) return `${s.repo} does not have the SDD set up yet: ${s.steps.join(" ")}`;
  const what = s.states.map((st) => DESCRIBE[st]).filter(Boolean).join(" and ");
  if (!what) return "";
  return `${s.repo} is not in the vault format: ${what}${files({ ...s, indexes: [] })}.`;
}

// The command that writes the index notes of a repo.
const indexCommand = (repoDir) => `node "${path.join(__dirname, "index-notes.js")}" --repo "${repoDir}"`;

// What is wrong with a repo's index notes and how to fix it, or "".
function describeIndexes(vault, s) {
  const named = (damaged) => s.indexes.filter((x) => (x.state === "damaged") === damaged).map((x) => x.file);
  const old = named(false), damaged = named(true);
  const shown = (list) => list.slice(0, 5).join(", ") + (list.length > 5 ? ` and ${list.length - 5} more` : "");
  return [
    old.length && `The index notes of ${s.repo} are out of date (${shown(old)}). Tell the user, and if they agree run: ${indexCommand(path.join(vault, s.folder))}`,
    damaged.length && `Only the user can repair these index notes of ${s.repo}: ${shown(damaged)}. Tell the user. To see why, run: ${indexCommand(path.join(vault, s.folder))} --dry-run`,
  ].filter(Boolean).join(" ");
}

// The warning for a session or a write in dir, or "" when there is nothing to say. Inside a repo it covers that
// repo; in the vault folder of a vault with several repos, one line per repo that needs attention. withIndexes
// false leaves the index notes out, for the note hook, which has its own warning about them.
function driftWarning(dir, withIndexes = true) {
  const vault = findVault(dir);
  if (!vault) return "";
  const status = [...vaultStatus(vault, withIndexes), ...hubStatus(vault)];
  const single = isSingle(vault);
  const action = single
    ? "Tell the user, and to run /honeyspec:update-vault here to fix it."
    : `Tell the user, and to open a session in the vault folder (${vault}) and run /honeyspec:update-vault to fix it.`;
  const here = path.resolve(dir);
  const inside = (s) => {
    const rel = path.relative(path.join(vault, s.folder), here);
    return !rel.startsWith("..") && !path.isAbsolute(rel);
  };
  const repo = single ? status[0] : status.filter(inside).sort((a, b) => b.folder.length - a.folder.length)[0];
  if (repo) {
    const text = describe(repo), indexes = describeIndexes(vault, repo);
    const format = !text || repo.states.includes("no-sdd") ? text : `${text} ${action}`;
    return format || indexes ? `honeyspec: ${[format, indexes].filter(Boolean).join("\n")}` : "";
  }
  if (here !== vault) return "";
  const lines = [...rootStatus(vault), ...status].map(describe).filter(Boolean);
  const indexes = status.map((s) => describeIndexes(vault, s)).filter(Boolean).map((t) => `honeyspec: ${t}`);
  if (!lines.length) return indexes.join("\n");
  return [`honeyspec: repos of this vault that need attention:\n${lines.map((l) => `- ${l}`).join("\n")}\n` +
    `Tell the user, and to run /honeyspec:update-vault in this folder to fix the vault format (repos without the SDD need its own setup first).`, ...indexes].join("\n");
}

function describeNotice({ notice, add, remove }) {
  if (notice === "older-hide") return "older-hide: it hides only folders, and only in the explorer. Hiding now also covers root files, docs/agents/, search and the graph.";
  const parts = [add.length && `to exclude: ${add.join(", ")}`, remove.length && `to show again: ${remove.join(", ")}`];
  return `outdated-exclusions: ${parts.filter(Boolean).join("; ")}`;
}

function main() {
  const i = process.argv.indexOf("--vault");
  if (i === -1) { console.error("Usage: vault-status.js --vault <dir> [--json]"); return 1; }
  const vault = path.resolve(process.argv[i + 1]);
  const status = [...rootStatus(vault), ...vaultStatusWithNotices(vault), ...hubStatus(vault)];
  if (process.argv.includes("--json")) { console.log(JSON.stringify(status, null, 2)); return 0; }
  for (const s of status) {
    const detail = s.states.includes("no-sdd") ? `: ${s.steps.join(" ")}` : files(s);
    console.log(`${s.repo} (${s.folder === "." ? "this folder" : s.folder + "/"}): ${s.states.join(", ")}${detail}`);
    for (const n of s.notices) console.log(`  ${describeNotice(n)}`);
  }
  return 0;
}

if (require.main === module) process.exit(main());

module.exports = { vaultStatus, vaultRepos, projectNote, describe, driftWarning, indexCommand };
