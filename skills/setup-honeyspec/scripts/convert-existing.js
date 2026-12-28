#!/usr/bin/env node
// Converts a project's existing files (specs, tickets, maps, ADRs and glossary that are not in the vault format,
// most often because they were written before the setup) into the vault format.
//
// Usage: node convert-existing.js plan --vault <dir> --folder <repo path relative to the vault, or . > [--json]
//   Prints what would be converted, with each file's current path, new path and `created` date, and which files
//   would not be converted. It writes nothing. Paths are relative to the project's folder.
//   With --json: { project, folder, convert: [{ type, from, to, created }], notConverted: [path], refusals: [text] }.
//   When the project cannot be converted it says why and exits 1.
//
// Where the existing files sit is the profile's `existing` list: { type, from, to } per kind of file, where `from`
// and `to` are paths in the project with placeholders. {project} and {glossary} have one value per project;
// {feature}, {number} and {slug} are read from the file's current path. Every other file in the folders the `from`
// paths name is reported as not converted.

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const { loadProfile, vaultSdd } = require("./profile");
const { outsideCwd, walk, detectGlossary } = require("./vault");
const { vaultStatus, describe } = require("./vault-status");
const { frontmatter, readNote, requiredFields, hasBackLine } = require("./check-obsidian-note");

const PLACEHOLDERS = { feature: "[^/]+", number: "\\d+", slug: "[^/]+" };

// The path pattern with the values it has one of, leaving the other placeholders as they are.
const fillPattern = (pattern, values) => pattern.replace(/\{(\w+)\}/g, (m, k) => values[k] ?? m);

// A path pattern as a regular expression with one named group per placeholder. A repeated one must repeat its value.
function patternRegExp(pattern) {
  const seen = new Set();
  const source = pattern.split(/(\{\w+\})/).map((part) => {
    const name = part.match(/^\{(\w+)\}$/)?.[1];
    if (!name) return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (seen.has(name)) return `\\k<${name}>`;
    seen.add(name);
    return `(?<${name}>${PLACEHOLDERS[name]})`;
  }).join("");
  return new RegExp(`^${source}$`);
}

// The files under the folders the patterns name, and the files they name outright, as paths relative to repoDir.
function candidates(repoDir, patterns) {
  const found = new Set();
  for (const pattern of patterns) {
    if (!pattern.includes("{")) {
      if (fs.existsSync(path.join(repoDir, pattern))) found.add(pattern);
      continue;
    }
    const folder = pattern.slice(0, pattern.indexOf("{")).replace(/\/[^/]*$/, "");
    if (!fs.existsSync(path.join(repoDir, folder))) continue;
    for (const rel of walk(path.join(repoDir, folder))) found.add(`${folder}/${rel.split(path.sep).join("/")}`);
  }
  return [...found].sort();
}

// When each file was first committed, in ms, by path. Empty without git or without commits.
function firstCommits(repoDir, files) {
  const dates = new Map();
  // The top folders and not each file: a command line on Windows holds only so many paths.
  const top = [...new Set(files.map((f) => f.split("/")[0]))];
  if (!top.length) return dates;
  const r = spawnSync("git", ["-c", "core.quotepath=false", "log", "--format=%x01%at", "--name-only", "--relative", "--", ...top],
    { cwd: repoDir, encoding: "utf8", maxBuffer: 1 << 30 });
  if (r.status !== 0) return dates;
  let at = 0;
  for (const line of r.stdout.split("\n")) {
    if (line.startsWith("\x01")) at = Number(line.slice(1)) * 1000;
    else if (line) dates.set(line, Math.min(at, dates.get(line) ?? Infinity));
  }
  return dates;
}

// The oldest of the first commit and the file's dates on disk, as YYYY-MM-DD. Some disks give no birth time (0).
function createdDate(file, committed) {
  const { birthtimeMs, mtimeMs } = fs.statSync(file);
  const oldest = new Date(Math.min(...[committed, birthtimeMs, mtimeMs].filter((ms) => ms > 0)));
  const two = (n) => String(n).padStart(2, "0");
  return `${oldest.getFullYear()}-${two(oldest.getMonth() + 1)}-${two(oldest.getDate())}`;
}

function refusal(vault, folder, status, profile) {
  if (!status.length) return `${vault} is not a honeyspec vault with projects in it. Run /honeyspec:setup-honeyspec first.`;
  const s = status.find((p) => p.folder === folder);
  if (!s) return `No project in ${folder}/. The vault's projects are in: ${status.map((p) => p.folder).join(", ")}.`;
  if (s.states.includes("no-sdd")) return `${describe(s)} Then run /honeyspec:setup-honeyspec.`;
  if (!s.project) return `${s.repo} is not set up in this vault. Run /honeyspec:setup-honeyspec first.`;
  if (!s.states.includes("up-to-date")) return `${describe(s)} Run /honeyspec:update-vault first.`;
  if (!profile.existing) return `The profile '${profile.id}' does not say where existing files sit, so there is nothing to convert.`;
  return "";
}

function conversionPlan(vault, folder) {
  const status = vaultStatus(vault);
  const profile = loadProfile(vaultSdd(vault) || "");
  const refused = refusal(vault, folder, status, profile);
  if (refused) return { folder, convert: [], notConverted: [], refusals: [refused] };

  const { project } = status.find((p) => p.folder === folder);
  const repoDir = path.join(vault, folder);
  const values = { project, glossary: detectGlossary(repoDir, profile.validation.glossary) };
  const layout = profile.existing.map((kind) => {
    const from = fillPattern(kind.from, values), to = fillPattern(kind.to, values);
    return { type: kind.type, from, to, fromRe: patternRegExp(from), toRe: patternRegExp(to) };
  });
  const inFormat = (rel, type) => {
    const text = readNote(path.join(repoDir, rel));
    const props = frontmatter(text);
    return Boolean(props) && requiredFields(profile, type).every((k) => props.has(k)) && hasBackLine(text);
  };

  const files = candidates(repoDir, layout.map((k) => k.from));
  const commits = firstCommits(repoDir, files);
  const convert = [], notConverted = [];
  for (const from of files) {
    // A file that already has its new name may still lack frontmatter or the back line.
    const kind = layout.find((k) => k.fromRe.test(from)) || layout.find((k) => k.toRe.test(from));
    if (!kind) { notConverted.push(from); continue; }
    const match = from.match(kind.fromRe);
    const to = match ? fillPattern(kind.to, match.groups || {}) : from;
    if (to === from && inFormat(from, kind.type)) continue;
    const file = path.join(repoDir, from);
    const created = frontmatter(readNote(file))?.get("created") || createdDate(file, commits.get(from));
    convert.push({ type: kind.type, from, to, created });
  }
  const order = layout.map((k) => k.type);
  convert.sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type));
  return { project, folder, convert, notConverted, refusals: [] };
}

function printPlan(p) {
  const where = `${p.project} (${p.folder === "." ? "this repo" : p.folder + "/"})`;
  console.log(p.convert.length ? `${where}: ${p.convert.length} to convert` : `${where}: nothing to convert`);
  for (const type of new Set(p.convert.map((f) => f.type))) {
    const files = p.convert.filter((f) => f.type === type);
    console.log(`\n${type} (${files.length}):`);
    for (const f of files) console.log(`  ${f.from} → ${f.to === f.from ? "same name" : f.to} (created ${f.created})`);
  }
  if (p.notConverted.length) console.log(`\nNot converted, left where they are (${p.notConverted.length}):\n  ${p.notConverted.join("\n  ")}`);
}

function main(argv) {
  const option = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined);
  const vaultArg = option("--vault"), folderArg = option("--folder");
  if (argv[0] !== "plan" || !vaultArg || !folderArg) {
    console.error("Usage: convert-existing.js plan --vault <dir> --folder <repo path, or . > [--json]");
    return 1;
  }
  const vault = path.resolve(vaultArg);
  const folder = path.posix.normalize(folderArg.replace(/\\/g, "/")).replace(/(.)\/+$/, "$1");
  const outside = outsideCwd(vault);
  const p = outside ? { folder, convert: [], notConverted: [], refusals: [outside] } : conversionPlan(vault, folder);
  if (argv.includes("--json")) console.log(JSON.stringify(p, null, 2));
  else if (p.refusals.length) console.error(p.refusals.join("\n"));
  else printPlan(p);
  return p.refusals.length ? 1 : 0;
}

if (require.main === module) process.exit(main(process.argv.slice(2)));
