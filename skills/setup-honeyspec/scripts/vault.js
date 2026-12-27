// What the scaffold writes and the vault status checks, computed in one place so both agree.

const fs = require("fs");
const path = require("path");

const BEGIN = "<!-- honeyspec:begin -->";
const END = "<!-- honeyspec:end -->";

// The opt-in vault that holds dir: the nearest folder, dir itself or above, with .obsidian/ and _Hub/Note-Conventions.md.
function findVault(dir) {
  dir = path.resolve(dir);
  while (true) {
    if (fs.existsSync(path.join(dir, ".obsidian")) && fs.existsSync(path.join(dir, "_Hub", "Note-Conventions.md"))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

// The path with its symlinks resolved, also for a folder that does not exist yet. process.cwd() comes resolved on
// macOS and Linux and a path the user passes does not, so two paths are only comparable after this.
function realPath(p) {
  p = path.resolve(p);
  if (fs.existsSync(p)) return fs.realpathSync.native(p);
  const parent = path.dirname(p);
  return parent === p ? p : path.join(realPath(parent), path.basename(p));
}

function fill(text, vars) {
  return text.replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => (k in vars ? vars[k] : m));
}

// Every file under dir, as paths relative to it.
function walk(dir, rel = "") {
  return fs.readdirSync(path.join(dir, rel), { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? walk(dir, path.join(rel, e.name)) : [path.join(rel, e.name)]));
}

// The glossary file name the SDD's skills use in this repo, as the profile says to read it.
function detectGlossary(repoDir, g) {
  try {
    const text = fs.readFileSync(path.join(repoDir, g.readFrom), "utf8");
    return g.names.find((n) => new RegExp(`\\b${n}\\.md\\b`).test(text)) || g.default;
  } catch {}
  return g.default;
}

// The vault's entry note file name: the Hub note tagged moc, or else the parent Note-Conventions links back to
// (a vault that already had its own entry note keeps it as it was).
function entryNote(vault) {
  const hubDir = path.join(vault, "_Hub");
  if (!fs.existsSync(hubDir)) return undefined;
  const tagged = fs.readdirSync(hubDir).find((f) => /\.md$/.test(f) && /\btags:\s*\[[^\]]*\bmoc\b/.test(fs.readFileSync(path.join(hubDir, f), "utf8")));
  if (tagged) return tagged;
  let parent;
  try { parent = fs.readFileSync(path.join(hubDir, "Note-Conventions.md"), "utf8").match(/^Back to \[\[([^\]|#]+)/m)?.[1]; } catch {}
  return parent && fs.existsSync(path.join(hubDir, `${parent}.md`)) ? `${parent}.md` : undefined;
}

// The blocks the profile puts in a repo, rendered with vars: [{ file, text }] where file is the absolute path,
// or { missing } when the SDD's own setup did not write the file the block goes in.
function profileBlocks(profile, repoDir, vars) {
  const out = [];
  const appendDir = path.join(profile.dir, "append");
  for (const rel of fs.existsSync(appendDir) ? walk(appendDir) : []) {
    const file = path.join(repoDir, rel);
    const text = fill(fs.readFileSync(path.join(appendDir, rel), "utf8"), vars);
    out.push(fs.existsSync(file) ? { file, text } : { missing: file });
  }
  const cb = profile.validation.configBlock;
  if (cb && fs.existsSync(path.join(profile.dir, "config-block.md"))) {
    const file = cb.files.map((f) => path.join(repoDir, f))
      .find((f) => fs.existsSync(f) && fs.readFileSync(f, "utf8").split(/\r?\n/).some((l) => l.trim() === cb.heading));
    const text = fill(fs.readFileSync(path.join(profile.dir, "config-block.md"), "utf8"), vars);
    out.push(file ? { file, text } : { missing: path.join(repoDir, `${cb.files.join(" or ")} with '${cb.heading}'`) });
  }
  return out;
}

// The text between the honeyspec markers in a file, as written there (line endings normalized), or null.
function blockIn(file) {
  const text = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  const start = text.indexOf(BEGIN);
  const end = text.indexOf(END);
  return start !== -1 && end > start ? text.slice(start + BEGIN.length, end).trim() : null;
}

// Text with the markers of the plugin's old name, sdd-vault, turned into today's (see migrate.js).
function renameMarkers(text) {
  return text.replace(/<!-- sdd-vault:((?:vault-|profile:)?(?:begin|end)) -->/g, "<!-- honeyspec:$1 -->");
}

module.exports = { renameMarkers, BEGIN, END, findVault, realPath, fill, walk, detectGlossary, entryNote, profileBlocks, blockIn };
