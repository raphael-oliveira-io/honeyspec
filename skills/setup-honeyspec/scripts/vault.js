// What the scaffold writes and the vault status checks, computed in one place so both agree.

const fs = require("fs");
const path = require("path");
const { observes, sddVars } = require("./profile");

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

// The git repo that holds dir as a subfolder, or null. A `git init` inside one would nest a repo that git then skips.
function enclosingRepo(dir) {
  dir = realPath(dir);
  for (let up = path.dirname(dir); up !== dir; dir = up, up = path.dirname(dir)) {
    if (fs.existsSync(path.join(up, ".git"))) return up;
  }
  return null;
}

// Why a script must refuse this vault folder, when it is not the folder the session runs in or one inside it, or "".
function outsideCwd(vault) {
  const fromCwd = path.relative(realPath(process.cwd()), realPath(vault));
  if (!fromCwd.startsWith("..") && !path.isAbsolute(fromCwd)) return "";
  return `${vault} is outside the current folder (${process.cwd()}). The vault is the folder this session runs in: ` +
    `open the session in the vault folder and pass --vault . (for a vault of several repos, that is the parent folder holding them).`;
}

// text with its {{NAME}} filled in. The lines between {{#NAME}} and {{/NAME}}, each alone on its line, stay only when
// that variable is truthy.
function fill(text, vars) {
  const kept = text.replace(/^\{\{#([A-Z_]+)\}\}\r?\n([\s\S]*?)^\{\{\/\1\}\}(?:\r?\n|$)/gm, (m, k, body) => (vars[k] ? body : ""));
  return kept.replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => (k in vars ? vars[k] : m));
}

// Every file under dir, as paths relative to it.
function walk(dir, rel = "") {
  return fs.readdirSync(path.join(dir, rel), { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? walk(dir, path.join(rel, e.name)) : [path.join(rel, e.name)]));
}

// text with `line` added after the last line of the `## <heading>` section that `belongs`, or null without that section.
// header holds the lines to write first when the section has no such line yet.
function insertUnder(text, heading, line, belongs, header = []) {
  const lines = text.split("\n");
  const start = lines.findIndex((l) => l.trim() === `## ${heading}`);
  if (start === -1) return null;
  const cr = lines[start].endsWith("\r") ? "\r" : "";
  let at = start + 1;
  for (let i = start + 1; i < lines.length && !lines[i].startsWith("## "); i++) if (belongs(lines[i])) at = i + 1;
  const added = at === start + 1 ? ["", ...header, line] : [line];
  lines.splice(at, 0, ...added.map((l) => l + cr));
  return lines.join("\n");
}

// The glossary file name the SDD's skills use in this repo, as the profile says to read it, or undefined for an SDD that
// has no glossary.
function detectGlossary(repoDir, g) {
  if (!g) return undefined;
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

// The files a CLAUDE.md imports with @path, as vault-relative paths. Claude Code ignores an @ in code.
function imports(text, rel) {
  const prose = text.replace(/^(`{3,}|~{3,})[\s\S]*?^\1[`~]*[ \t]*$/gm, "").replace(/`[^`\n]*`/g, "");
  return [...prose.matchAll(/(?:^|\s)@([^\s]+)/g)].map((m) => path.posix.join(path.posix.dirname(rel), m[1].replace(/[.,;:]+$/, "")));
}

// Whether two root files are one file on disk, through a symlink or a hard link.
function sameFile(vault, a, b) {
  try {
    const [x, y] = [a, b].map((f) => fs.statSync(path.join(vault, f), { bigint: true }));
    return x.dev === y.dev && x.ino === y.ino;
  } catch { return false; }
}

// Where the block goes in observe mode, whose SDD has no config file that shows which one the agents read: AGENTS.md,
// and the CLAUDE.md that Claude Code reads when it does not import AGENTS.md. None of them may exist yet.
function observeBlockFiles(repoDir) {
  const claude = ["CLAUDE.md", ".claude/CLAUDE.md"].filter((f) => fs.existsSync(path.join(repoDir, f)));
  const reads = claude.some((f) => sameFile(repoDir, f, "AGENTS.md") || imports(fs.readFileSync(path.join(repoDir, f), "utf8"), f).includes("AGENTS.md"));
  return ["AGENTS.md", ...(reads ? [] : claude.slice(0, 1))];
}

// The blocks the profile puts in a repo, rendered with vars: [{ file, text }] where file is the absolute path,
// or { missing } when the SDD's own setup did not write the file the block goes in.
function profileBlocks(profile, repoDir, vars) {
  if (observes(profile)) {
    const text = fill(fs.readFileSync(path.join(profile.dir, "config-block.md"), "utf8"), { ...vars, ...sddVars(profile) });
    return observeBlockFiles(repoDir).map((f) => ({ file: path.join(repoDir, f), text }));
  }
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

// One of Obsidian's settings files in .obsidian/, or {} when it is not there yet. Throws when it is there but does not
// hold settings, so that no caller writes over what it could not read.
function readSettings(file) {
  if (!fs.existsSync(file)) return {};
  const settings = JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) throw new Error("it does not hold an object");
  return settings;
}

// Text with the markers of the plugin's old name, sdd-vault, turned into today's (see migrate.js).
function renameMarkers(text) {
  return text.replace(/<!-- sdd-vault:((?:vault-|profile:)?(?:begin|end)) -->/g, "<!-- honeyspec:$1 -->");
}

module.exports = { readSettings, renameMarkers, BEGIN, END, findVault, realPath, enclosingRepo, outsideCwd, fill, imports, sameFile, insertUnder, walk, detectGlossary, entryNote, profileBlocks, blockIn };
