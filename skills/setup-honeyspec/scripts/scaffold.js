#!/usr/bin/env node
// Applies the honeyspec templates. Never overwrites a file; running it twice gives the same result.
//
// Usage:
//   node scaffold.js hub     --vault <dir> --sdd <profile id> --system <Name> [--description "<text>"] [--glossary <name>]
//   With --sdd custom, for an SDD without a profile, the hub mode also takes --sdd-name "<name>" --features <folder with one
//   folder per feature> --spec-files "a.md,b.md" [--task-file tasks.md] --folder <the repo being set up>, and writes them to
//   _Hub/profile.json. A vault that has that file keeps it.
//   node scaffold.js project --vault <dir> --repo <RepoName> --project <slug> [--feature <slug>]
//                            [--description "<text>"] [--folder <repo path relative to the vault>]
//   node scaffold.js conventions --vault <dir>
//   node scaffold.js rules --vault <dir>
//   node scaffold.js views --vault <dir> [--dry-run]
//   Every mode that writes graph colours takes [--graph-closed] (see below).
//   Hub and project take [--ignore "data/,dist/"] to add folders to Obsidian's ignore list.
//   The project mode reads the SDD from `sdd:` in _Hub/Note-Conventions.md unless --sdd is given.
//
// The hub mode writes the core templates (templates/hub/) with the profile's conventions.md, workflow.md and
// views.md filled in, and copies the profile's Bases views (views/*.base) to _Hub/. The project mode copies the
// profile's templates/project/, registers the repo in the entry note's Projects table and in Architecture, and
// appends a marked block to files the SDD's own setup wrote: each file under the profile's append/ goes to the
// same path in the repo, and config-block.md goes to the file that holds the profile's config block heading. A
// block is replaced in place on later runs; the rest of the file is never touched.
//
// With a profile in observe mode there is no first feature, so the project mode takes no --feature. The block goes in
// AGENTS.md (see vault.js), nothing of the SDD's is touched, and the repo's index notes are written (see indexes.js).
//
// Both modes also add the graph's missing colour groups to .obsidian/graph.json (see graph.js), and write the graph's
// look when the vault has no such file. The hub mode adds the group of _Hub, or one group per note type in a
// single-repo vault. The project mode adds the project's group, only with --feature (in observe mode, only while the
// repo has no project note): otherwise the repo was already set up, and a group missing there may have been deleted on purpose.
//
// While the vault has a graph tab open in Obsidian, the graph is not written, because the tab would write its old settings
// back. The rest is, and the output says so: close the tab and run the same command again, or pass --graph-closed
// when Obsidian is not running.
//
// The conventions mode rewrites only the profile section of _Hub/Note-Conventions.md (between the profile
// markers) with the installed profile's conventions.md, keeping the glossary name the section already uses.
//
// The rules mode puts the vault rules where the agents read them (see rules.js), moving them out of a file where they
// no longer belong. The hub mode does the same.
//
// The views mode gives a vault set up before they existed the views, colours and epic files it is missing, in one run: the
// .base files, the graph's colour groups, and a "## Views" section in the entry note and in each project note that
// does not embed a view's .base yet. It also adds what a project note needs for module and research notes, when the profile
// has them: the sections "## Modules" and "## Research" and the field no-module-note (see views.js). With several repos it
// also adds the epic template and the entry note's "## Epics" (see epics.js). With --dry-run it lists what it would add and
// writes nothing.
//
// Every mode that writes first renames what an older version of the plugin wrote under its old name (see migrate.js).
//
// The project repo is <vault>/<RepoName>, or <vault>/<folder> when it is nested
// (for example --repo Collector --folder services/collector). <RepoName> is always the name of the
// project note, and the paths to the Hub in the generated files are computed from the folder.
//
// Single-repo vault: when <vault> is itself a git repo, the repo is the vault. The hub mode then leaves
// _Hub a plain folder of that repo, writes the vault rules as a marked block in the repo's own CLAUDE.md or
// AGENTS.md (see rules.js), and adds Obsidian's per-user files to the repo's .gitignore. The
// project mode takes --folder . and refuses any other repo until the vault is split (see SKILL.md).

const fs = require("fs");
const path = require("path");
const { loadProfile, vaultSdd, observes, sddVars, CUSTOM, customFile, customProfile, customProblem } = require("./profile");
const { BEGIN, END, outsideCwd, enclosingRepo, fill, insertUnder, walk, detectGlossary, entryNote, profileBlocks, readSettings } = require("./vault");
const { migrateVault } = require("./migrate");
const { planGraph, writeGraph, graphTabOpen, GRAPH_TAB_ADVICE, GRAPH_TAB_DRY_RUN } = require("./graph");
const { planViews, applyViews } = require("./views");
const { disown } = require("./hide");
const { planRules, applyRules } = require("./rules");
const { makeIgnored, vaultNotes } = require("./check-obsidian-note");
const { projectNote } = require("./vault-status");
const { deriveIndexes, writeIndexes, featureFolders } = require("./indexes");
const { TEMPLATE: EPIC_TEMPLATE, epicsIntro, epicVars, vaultViews } = require("./epics");

const TEMPLATES = path.join(__dirname, "..", "templates");
// The profile's section of Note-Conventions (templates/hub/_Hub/Note-Conventions.md).
const PROFILE_BEGIN = "<!-- honeyspec:profile:begin -->";
const PROFILE_END = "<!-- honeyspec:profile:end -->";
const OBSIDIAN_GITIGNORE = [".obsidian/workspace*.json", ".trash/"];

function args(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (["--dry-run", "--graph-closed"].includes(argv[i])) out[argv[i].slice(2)] = true;
    else if (argv[i].startsWith("--")) out[argv[i].slice(2)] = argv[++i];
    else out._.push(argv[i]);
  }
  return out;
}

function copyTree(srcDir, destDir, vars, report, skip = []) {
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const src = path.join(srcDir, entry.name);
    const dest = path.join(destDir, fill(entry.name, vars));
    if (skip.includes(src)) continue;
    if (entry.isDirectory()) {
      fs.mkdirSync(dest, { recursive: true });
      copyTree(src, dest, vars, report, skip);
    } else if (fs.existsSync(dest)) {
      report.skipped.push(dest);
    } else {
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, fill(fs.readFileSync(src, "utf8"), vars));
      report.created.push(dest);
    }
  }
}

// Writes the block between the honeyspec markers at the end of the file, or replaces it if it is already there.
// A missing file is created holding only the block.
function upsertBlock(file, block, report) {
  const text = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  // Keep the file's own line endings (git may check it out with CRLF), so an up-to-date block stays untouched.
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const wrapped = `${BEGIN}\n${block.trim()}\n${END}`.replace(/\r?\n/g, eol);
  const start = text.indexOf(BEGIN);
  const end = text.indexOf(END);
  let next;
  if (start !== -1 && end > start) next = text.slice(0, start) + wrapped + text.slice(end + END.length);
  else next = (text.trim() ? text.replace(/\s*$/, "") + eol + eol : "") + wrapped + eol;
  if (next === text) { report.skipped.push(file + " (block up to date)"); return; }
  fs.writeFileSync(file, next);
  (text ? report.updated : report.created).push(file);
}

// Claude Code reads a repo's AGENTS.md only while no CLAUDE.md sits in that folder or above it, and the vault adds
// one. A repo that has only AGENTS.md therefore gets a CLAUDE.md that imports it, so its instructions keep loading.
function keepAgentsLoaded(repoDir, report) {
  const file = path.join(repoDir, "CLAUDE.md");
  const has = (...p) => fs.existsSync(path.join(repoDir, ...p));
  if (!has("AGENTS.md") || has("CLAUDE.md") || has(".claude", "CLAUDE.md")) return;
  fs.writeFileSync(file, "@AGENTS.md\n");
  report.created.push(`${file} (imports AGENTS.md)`);
}

// Appends the lines the file does not have yet, keeping the rest.
function addLines(file, list, report) {
  const text = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  const have = new Set(text.split(/\r?\n/).map((l) => l.trim()));
  const added = list.filter((l) => !have.has(l));
  if (!added.length) return;
  fs.writeFileSync(file, (text.trim() ? text.replace(/\s*$/, "") + "\n" : "") + added.join("\n") + "\n");
  report.updated.push(`${file} (added: ${added.join(", ")})`);
}

// Adds folders to Obsidian's ignore list (.obsidian/app.json → userIgnoreFilters), keeping what is there.
// A folder that hiding a repo's non-note files already excluded becomes the user's, so "show" does not bring it back.
function addIgnores(vault, list, report) {
  const file = path.join(vault, ".obsidian", "app.json");
  let app;
  try { app = readSettings(file); } catch {
    report.manual.push(`${file} is not valid JSON, so it was left as it is. Add these to Obsidian's excluded files: ${list.join(", ")}`);
    return;
  }
  const taken = disown(vault, list);
  if (taken.length) report.updated.push(`${path.join(vault, ".obsidian", "snippets", "honeyspec.css")} (now ignored by choice: ${taken.join(", ")})`);
  const current = app.userIgnoreFilters || [];
  const added = list.filter((f) => !current.includes(f));
  if (!added.length) return;
  app.userIgnoreFilters = [...current, ...added];
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(app, null, 2) + "\n");
  report.updated.push(`${file} (ignored: ${added.join(", ")})`);
}

// Adds the graph's missing colour groups, and its look when the vault has no graph.json yet.
function addGraph(vault, profile, wanted, report) {
  const plan = planGraph(vault, profile, wanted);
  if (plan.unreadable) { report.manual.push(`${plan.file} is not valid JSON, so the graph colours were not added.`); return; }
  if (!plan.isNew && !plan.added.length) { report.skipped.push(`${plan.file} (colour groups already there)`); return; }
  const colours = plan.added.map((g) => `${g.query} ${g.hex}`).join(", ");
  if (graphHeld) { report.held.push(`${plan.file} (colours: ${colours})`); return; }
  writeGraph(plan);
  if (plan.isNew) report.created.push(`${plan.file} (colours: ${colours})`);
  else report.updated.push(`${plan.file} (colours: ${colours})`);
}

// Writes the repo's index notes, and says when the project note, which may be the user's, does not link the project's.
function addIndexes(repoDir, report) {
  const note = projectNote(repoDir);
  if (!note?.project) {
    report.manual.push(`Give the project note in ${path.join(repoDir, "docs")} the frontmatter 'note-type: project' and 'project: ${a.project}', then run this again: without them the index notes cannot be written.`);
    return;
  }
  const indexes = deriveIndexes(repoDir, profile, { project: note.project, note: note.name });
  writeIndexes(indexes);
  for (const { file, state, why } of indexes) {
    if (state === "missing") report.created.push(file);
    else if (state === "stale") report.updated.push(file);
    else if (state === "damaged") report.manual.push(`${file} was left as it is: ${why}`);
  }
  const noteFile = path.join(repoDir, "docs", `${note.name}.md`), link = `[[${path.basename(indexes.at(-1).file, ".md")}]]`;
  if (!fs.readFileSync(noteFile, "utf8").includes(link)) report.manual.push(`Link ${link} from ${noteFile}.`);
}

// Puts the vault rules in the root files the agents read.
function writeRules() {
  const plan = planRules(vault, profile, (entryNote(vault) || "").replace(/\.md$/, "") || a.system);
  if (plan.length) applyRules(vault, plan, report);
  else report.skipped.push(`${vault} (vault rules up to date)`);
}

// Inserts `line` as the last line of the block that follows `## <heading>` and whose lines match `belongs`,
// unless the note already links to the repo.
function registerIn(file, heading, line, repo, belongs, report) {
  if (!fs.existsSync(file)) return;
  const text = fs.readFileSync(file, "utf8");
  if (text.includes(`[[${repo}]]`)) { report.skipped.push(`${file} (already lists [[${repo}]])`); return; }
  const next = insertUnder(text, heading, line, belongs);
  if (next === null) { report.manual.push(`Link [[${repo}]] from ${file} by hand (it has no "## ${heading}" section).`); return; }
  fs.writeFileSync(file, next);
  report.updated.push(`${file} (registered [[${repo}]])`);
}

const a = args(process.argv.slice(2));
const mode = a._[0];
if (!["hub", "project", "conventions", "rules", "views"].includes(mode) || !a.vault) {
  console.error("Usage: scaffold.js hub|project|conventions|rules|views --vault <dir> ... (see the header of this script)");
  process.exit(1);
}

if (a["dry-run"] && mode !== "views") { console.error("Only the views mode takes --dry-run."); process.exit(1); }

const vault = path.resolve(a.vault);
// The vault is the folder the session runs in, or one inside it: never write above the session's folder.
const outside = outsideCwd(vault);
if (outside) { console.error(outside); process.exit(1); }
const graphHeld = !a["graph-closed"] && graphTabOpen(vault);
const singleRepo = fs.existsSync(path.join(vault, ".git"));
const sdd = a.sdd || vaultSdd(vault);
// Without .git, a repo that is its own vault would be written as a vault of several repos. The SDD's files are only ever
// in a repo, so finding them in the vault folder (or being told that the vault is the repo) gives the case away.
function refuseWithoutGit({ validation }) {
  const isVault = a.folder !== undefined && path.resolve(vault, a.folder) === vault;
  const vaultIsProject = mode === "hub" ? isVault || validation.files.some((f) => fs.existsSync(path.join(vault, f))) : mode === "project" && isVault;
  if (singleRepo || !vaultIsProject) return;
  const outer = enclosingRepo(vault);
  console.error(`${vault} is a project, but not the root of a git repo, so it would be set up as a vault of several repos. Nothing was written. ` +
    (outer
      ? `It is a subfolder of the git repo ${outer}: do not create a git repo inside it. Open the session in ${outer} and run the setup there. `
      : `Run \`git init -b main\` in it, then run this again. `) +
    `If it is meant to hold several repos, the SDD's files (${validation.files.join(", ")}) belong inside each repo, not here.`);
  process.exit(1);
}
// The vault's own profile, written once the answers hold for the repo being set up.
let newProfile = null;
if (sdd === CUSTOM && mode === "hub" && !fs.existsSync(customFile(vault))) {
  if (!a.system || !a["sdd-name"]) { console.error("--sdd custom needs --system, --sdd-name, --features and --spec-files (see the header of this script)."); process.exit(1); }
  newProfile = customProfile({ name: a["sdd-name"], folder: a.features, specs: (a["spec-files"] || "").split(","), tasks: a["task-file"] });
  const { features } = newProfile;
  const problem = customProblem(features);
  if (problem) { console.error(`${problem}\nNothing was written.`); process.exit(1); }
  if (!featureFolders(path.join(vault, a.folder || "."), features).length) {
    console.error(`No folder in ${path.join(vault, a.folder || ".", features.folder)} has any of these files: ${features.files.join(", ")}. ` +
      `Honeyspec needs one folder per feature. Create the first feature with ${newProfile.name}, or correct the answers, and run this again.\nNothing was written.`);
    process.exit(1);
  }
  refuseWithoutGit(newProfile);
  fs.mkdirSync(path.dirname(customFile(vault)), { recursive: true });
  fs.writeFileSync(customFile(vault), JSON.stringify(newProfile, null, 2) + "\n");
}
const profile = sdd && loadProfile(sdd, vault);
if (!profile) { console.error(sdd === CUSTOM ? `${customFile(vault)} is missing or cannot be used.` : sdd ? `No profile '${sdd}'.` : "--sdd is required (no sdd: in _Hub/Note-Conventions.md yet)."); process.exit(1); }
refuseWithoutGit(profile);
const read = (f) => fs.readFileSync(path.join(profile.dir, f), "utf8");

const vars = {
  DATE: new Date().toISOString().slice(0, 10),
  SDD: profile.id,
  SYSTEM: a.system,
  SYSTEM_DESCRIPTION: a.description || "<Describe the system in 1–2 sentences.>",
  GLOSSARY: a.glossary || profile.validation.glossary?.default,
  REPO: a.repo,
  PROJECT: a.project,
  FEATURE: a.feature,
  SEVERAL_REPOS: !singleRepo,
  PROJECT_DESCRIPTION: a.description || "<Describe the project in 1–2 sentences.>",
  ...sddVars(profile),
};
// What the Hub notes say about the SDD's own files and glossaries.
vars.SDD_EXEMPT = observes(profile) ? ` Nor does it apply to the files ${profile.name} writes, which stay exactly as it writes them (section 6).` : "";
vars.PROJECT_GLOSSARIES = observes(profile) ? `${profile.name} keeps no glossary of its own, so every project's terms go here.`
  : `Each project has its own \`${vars.GLOSSARY}.md\` at its repo root, written little by little by the SDD's skills as terms get resolved. A project glossary never contradicts this note.`;
let firstSetup = false;
const report = { created: newProfile ? [customFile(vault)] : [], updated: [], skipped: [], missing: [], manual: [], held: [] };

if (["rules", "views"].includes(mode) && !fs.existsSync(path.join(vault, "_Hub", "Note-Conventions.md"))) {
  console.error(`${vault} has no _Hub/Note-Conventions.md. Run the 'hub' mode first.`);
  process.exit(1);
}

if (!a["dry-run"]) for (const file of migrateVault(vault)) report.updated.push(`${file} (sdd-vault renamed to honeyspec)`);

if (mode === "views") {
  const plan = planViews(vault, profile);
  if (!a["dry-run"]) applyViews(plan, !graphHeld);
  const held = graphHeld && plan.graphList.length > 0;
  // The dry run lists the graph's additions either way, and says when they would have to wait.
  const lines = held && !a["dry-run"] ? plan.list : [...plan.list, ...plan.graphList];
  if (lines.length) console.log(`${a["dry-run"] ? "Would add" : "Added"} (${lines.length}):\n  ${lines.join("\n  ")}`);
  else if (!held) console.log("No view, colour, embed, section or epic template is missing.");
  if (held && !a["dry-run"]) console.log(`Not written (${plan.graphList.length}):\n  ${plan.graphList.join("\n  ")}`);
  if (held) console.log(a["dry-run"] ? GRAPH_TAB_DRY_RUN : GRAPH_TAB_ADVICE);
  if (report.updated.length) console.log(`Updated (${report.updated.length}):\n  ` + report.updated.join("\n  "));
  if (plan.manual.length) console.log(`To do by hand (${plan.manual.length}):\n  ` + plan.manual.join("\n  "));
  process.exit(0);
}

if (mode === "conventions") {
  const file = path.join(vault, "_Hub", "Note-Conventions.md");
  const text = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  const start = text.indexOf(PROFILE_BEGIN);
  const end = text.indexOf(PROFILE_END);
  if (start === -1 || end < start) { console.error(`No profile section (${PROFILE_BEGIN} … ${PROFILE_END}) in ${file}.`); process.exit(1); }
  const g = profile.validation.glossary;
  const current = text.slice(start, end);
  if (g) vars.GLOSSARY = g.names.find((n) => current.includes(`${n}.md`)) || g.default;
  vars.SYSTEM = (entryNote(vault) || "").replace(/\.md$/, "") || a.system;
  // Keep the note's own line endings (git may check it out with CRLF), so an up-to-date section stays untouched.
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const section = fill(read("conventions.md"), vars).replace(/\r\n/g, "\n").trimEnd().replace(/\n/g, eol);
  const next = text.slice(0, start + PROFILE_BEGIN.length) + eol + section + eol + text.slice(end);
  if (next === text) report.skipped.push(`${file} (profile section up to date)`);
  else { fs.writeFileSync(file, next); report.updated.push(`${file} (profile section)`); }
} else if (mode === "rules") {
  if (!entryNote(vault)) { console.error("No _Hub entry note found (tagged moc, or linked from Note-Conventions)."); process.exit(1); }
  writeRules();
} else if (mode === "hub") {
  if (!a.system) { console.error("--system is required"); process.exit(1); }
  vars.SDD_CONVENTIONS = fill(read("conventions.md"), vars).trimEnd();
  vars.SDD_WORKFLOW = fill(read("workflow.md"), vars);
  vars.EPICS_INTRO = epicsIntro(singleRepo);
  Object.assign(vars, epicVars(profile));
  vars.SDD_VIEWS = fill(read("views.md"), vars).trimEnd();
  fs.mkdirSync(vault, { recursive: true });
  // A single-repo vault has no _Hub repo to ignore files in (the repo's own .gitignore does it) and no epics.
  const skip = singleRepo ? [path.join("_Hub", ".gitignore"), path.dirname(EPIC_TEMPLATE)].map((f) => path.join(TEMPLATES, "hub", f)) : [];
  copyTree(path.join(TEMPLATES, "hub"), vault, vars, report, skip);
  // The profile's Bases views. Once written they are the user's: a file that exists stays as it is.
  const views = path.join(profile.dir, "views");
  const mine = vaultViews(profile, singleRepo);
  copyTree(views, path.join(vault, "_Hub"), vars, report, walk(views).filter((f) => !mine.includes(f)).map((f) => path.join(views, f)));
  addGraph(vault, profile, { single: singleRepo, hub: true }, report);
  writeRules();
  if (singleRepo) addLines(path.join(vault, ".gitignore"), OBSIDIAN_GITIGNORE, report);
} else {
  for (const k of ["repo", "project"]) if (!a[k]) { console.error(`--${k} is required`); process.exit(1); }
  const hubDir = path.join(vault, "_Hub");
  const hubMoc = entryNote(vault);
  if (!hubMoc) { console.error("No _Hub entry note found (tagged moc, or linked from Note-Conventions). Run the 'hub' mode first."); process.exit(1); }
  vars.SYSTEM = a.system || hubMoc.replace(/\.md$/, "");
  if (a.repo.toLowerCase() === hubMoc.replace(/\.md$/, "").toLowerCase()) {
    console.error(`The project note would be named ${a.repo}.md, like the Hub's entry note, and Obsidian links by file name. ` +
      `Pick another --repo name (for example the repo's own name if the system is named after it).`);
    process.exit(1);
  }
  const repoDir = path.join(vault, a.folder || a.repo);
  if (singleRepo && repoDir !== vault) {
    console.error(`${vault} is a single-repo vault: the repo is the vault, so no other repo fits in it. ` +
      `To add ${a.repo}, first split it into a vault that holds several repos (see growing-to-several-repos.md in the setup skill). ` +
      `To set up this repo itself, pass --folder .`);
    process.exit(1);
  }
  // The files of an SDD in observe mode are never renamed, so the new note is the one that needs a free name.
  if (observes(profile) && !(fs.existsSync(repoDir) && projectNote(repoDir))) {
    const own = path.join(repoDir, "docs", `${a.repo}.md`);
    const twin = vaultNotes(vault, makeIgnored(vault, profile.rules?.ignore || []))
      .find((n) => path.posix.basename(n).toLowerCase() === `${a.repo}.md`.toLowerCase() && path.join(vault, n) !== own);
    if (twin) {
      console.error(`The project note would be named ${a.repo}.md, like ${twin}, and Obsidian links by file name. ` +
        `Pick another --repo name (for example ${a.repo}-project) and pass --folder ${a.folder || a.repo}. Nothing was written.`);
      process.exit(1);
    }
  }
  // Feature notes are named after the feature, and Obsidian links by file name, so no two repos can share one.
  if (a.feature) {
    const inside = (n) => { const r = path.relative(repoDir, path.join(vault, n)); return !r.startsWith("..") && !path.isAbsolute(r); };
    const wanted = a.feature.toLowerCase();
    const named = vaultNotes(vault, makeIgnored(vault, profile.rules?.ignore || [])).filter((n) =>
      path.posix.basename(path.posix.dirname(n)).toLowerCase() === wanted && path.posix.basename(n).toLowerCase().startsWith(`${wanted} - `));
    const twin = named.find((n) => !inside(n));
    if (twin && !named.some(inside)) {
      console.error(`Another repo already has the feature ${a.feature} (${twin}), and its notes would have the same names, which Obsidian links by. ` +
        `Pick another --feature for ${a.repo} (for example ${a.project}-${a.feature}). Nothing was written.`);
      process.exit(1);
    }
  }
  vars.HUB = path.relative(repoDir, hubDir).split(path.sep).join("/");
  vars.GLOSSARY = a.glossary || detectGlossary(repoDir, profile.validation.glossary);
  fs.mkdirSync(repoDir, { recursive: true });
  firstSetup = observes(profile) ? !projectNote(repoDir) : Boolean(a.feature);
  // Without --feature (update-vault on a repo already set up) no feature files are created.
  const projectTemplates = path.join(profile.dir, "templates", "project");
  const featureFiles = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.name.includes("{{FEATURE}}") ? [p] : e.isDirectory() ? featureFiles(p) : [];
  });
  if (!a.feature) {
    // A note still to be created that names the feature (the project note of a new repo) needs --feature.
    const needs = walk(projectTemplates).find((rel) => !rel.includes("{{FEATURE}}") &&
      !fs.existsSync(path.join(repoDir, fill(rel, vars))) && fs.readFileSync(path.join(projectTemplates, rel), "utf8").includes("{{FEATURE}}"));
    if (needs) { console.error(`--feature is required: ${fill(needs, vars)} does not exist yet and names the first feature.`); process.exit(1); }
  }
  copyTree(projectTemplates, repoDir, vars, report, a.feature ? [] : featureFiles(projectTemplates));

  // A marked block at the end of each file the SDD's own setup wrote (append/<path>, and the config block's file).
  for (const b of profileBlocks(profile, repoDir, vars)) {
    if (b.missing) report.missing.push(b.missing);
    else upsertBlock(b.file, b.text, report);
  }
  keepAgentsLoaded(repoDir, report);
  if (observes(profile)) addIndexes(repoDir, report);

  const folder = path.relative(vault, repoDir).split(path.sep).join("/") || ".";
  if (firstSetup) addGraph(vault, profile, { single: singleRepo, folders: [folder] }, report);
  const role = a.description || "";
  registerIn(path.join(hubDir, hubMoc), "Projects", `| [[${a.repo}]] | ${role} | set up | \`${folder}/\` |`, a.repo, (l) => l.startsWith("|"), report);
  registerIn(path.join(hubDir, "Architecture.md"), "Projects", `- [[${a.repo}]]: ${role}`, a.repo, (l) => l.startsWith("- "), report);
}

if (a.ignore) addIgnores(vault, a.ignore.split(",").map((f) => f.trim()).filter(Boolean), report);

console.log(`Created (${report.created.length}):\n  ` + report.created.join("\n  "));
if (report.updated.length) console.log(`Obsidian block written (${report.updated.length}):\n  ` + report.updated.join("\n  "));
if (report.skipped.length) console.log(`Already there, left untouched (${report.skipped.length}):\n  ` + report.skipped.join("\n  "));
if (report.held.length) console.log(`Not written (${report.held.length}):\n  ` + report.held.join("\n  ") + `\n${GRAPH_TAB_ADVICE}`);
if (report.manual.length) console.log(`To do by hand (${report.manual.length}):\n  ` + report.manual.join("\n  "));
// Gemini CLI does not read AGENTS.md by default. Its settings are the user's, so the setup only says what to set.
if (firstSetup && fs.existsSync(path.join(vault, a.folder || a.repo, ".gemini"))) {
  console.log(`Tell the user: this repo has a .gemini/ folder. For Gemini CLI to read AGENTS.md, set "context": { "fileName": ["AGENTS.md", "GEMINI.md"] } in .gemini/settings.json.`);
}
if (report.missing.length) {
  console.log(`Missing, written by the SDD's own setup (${report.missing.length}):\n  ` + report.missing.join("\n  "));
  process.exit(2);
}
