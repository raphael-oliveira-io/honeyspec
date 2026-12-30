// The vault rules: the plain instruction to read _Hub/Note-Conventions.md before writing a note, in a marked block of
// the files the agents read at the vault's root. vault-status.js reports what is wrong and scaffold.js fixes it, both
// from planRules, so they always agree.
//
// Single-repo vault: the rules go in the file that holds the SDD's config block. When that is AGENTS.md, which Claude
// Code does not read beside a CLAUDE.md, a CLAUDE.md (or the repo's .claude/CLAUDE.md) imports AGENTS.md and
// Note-Conventions.
// A CLAUDE.md that is a link to AGENTS.md is the same file: it gets the rules once, with no import.
// Vault of several repos: both root files get the rules. AGENTS.md never gets an import: only Claude Code follows them.

const fs = require("fs");
const path = require("path");
const { fill, renameMarkers } = require("./vault");

const TEMPLATES = path.join(__dirname, "..", "templates");
const BEGIN = "<!-- honeyspec:vault-begin -->";
const END = "<!-- honeyspec:vault-end -->";
const CONVENTIONS = "_Hub/Note-Conventions.md";
const FILES = ["CLAUDE.md", ".claude/CLAUDE.md", "AGENTS.md"];

const template = (name, system) => fill(fs.readFileSync(path.join(TEMPLATES, name), "utf8"), { SYSTEM: system }).replace(/\r\n/g, "\n").trim();

// A root file as { text, own, block }: its whole text, the text outside the rules block, and the block's text, or null
// for no block. A missing file has text null. damaged: a marker is missing or repeated, so nobody can tell where
// the block ends.
function readRules(vault, rel) {
  const file = path.join(vault, rel);
  if (!fs.existsSync(file)) return { text: null, own: "", block: null };
  const text = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  const named = renameMarkers(text);
  const start = named.indexOf(BEGIN), end = named.indexOf(END);
  if (start === -1 && end === -1) return { text, own: text, block: null };
  if (start === -1 || end < start || named.lastIndexOf(BEGIN) !== start || named.lastIndexOf(END) !== end) return { text, own: text, block: null, damaged: true };
  // A block still under the plugin's old name is there, but its markers have to change.
  const block = named.slice(start + BEGIN.length, end).trim();
  return { text, own: named.slice(0, start) + named.slice(end + END.length), block: named === text ? block : `${block}\n(old markers)` };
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

// What each file should hold: { file: block text, or null for no block }. A linked file is left out: the file it is
// linked to speaks for both.
function wanted(vault, profile, system, now) {
  const linked = ["CLAUDE.md", ".claude/CLAUDE.md"].filter((f) => sameFile(vault, f, "AGENTS.md"));
  const out = wantedApart(vault, profile, system, now, linked.length > 0);
  if (sameFile(vault, "CLAUDE.md", ".claude/CLAUDE.md")) linked.push(".claude/CLAUDE.md");
  for (const f of linked) delete out[f];
  return out;
}

// The same, as if no file were linked. claudeReadsAgents: Claude Code already reads AGENTS.md through a link.
function wantedApart(vault, profile, system, now, claudeReadsAgents) {
  const single = fs.existsSync(path.join(vault, ".git"));
  const rules = template(single ? "single-repo-vault.md" : "vault-root.md", system);
  const out = { "CLAUDE.md": null, ".claude/CLAUDE.md": null, "AGENTS.md": null };
  if (!single) {
    out["AGENTS.md"] = rules;
    // A CLAUDE.md written before the rules had a block, or by the user, is fine as long as it imports the conventions.
    const claude = now["CLAUDE.md"];
    if (claude.block !== null || !imports(claude.own, "CLAUDE.md").includes(CONVENTIONS)) out["CLAUDE.md"] = `${rules}\n\n@${CONVENTIONS}`;
    return out;
  }
  const cb = profile.validation.configBlock;
  const sddFile = cb?.files.find((f) => now[f]?.own.split("\n").some((l) => l.trim() === cb.heading));
  if (sddFile !== "AGENTS.md" && !claudeReadsAgents) {
    out["CLAUDE.md"] = `${rules}\n\n@${CONVENTIONS}`;
    return out;
  }
  out["AGENTS.md"] = rules;
  if (claudeReadsAgents) return out;
  // Claude Code loads both CLAUDE.md files, so an import in either is enough.
  const have = ["CLAUDE.md", ".claude/CLAUDE.md"].flatMap((f) => imports(now[f].own, f));
  const missing = ["AGENTS.md", CONVENTIONS].filter((f) => !have.includes(f));
  const file = now["CLAUDE.md"].text === null && now[".claude/CLAUDE.md"].text !== null ? ".claude/CLAUDE.md" : "CLAUDE.md";
  if (missing.length) out[file] = missing.map((f) => `@${path.posix.relative(path.posix.dirname(file), f)}`).join("\n");
  return out;
}

// What has to change for the vault rules to be in place: [{ file, text, damaged }], where text is the block the file
// should hold, or null when the file holds a block that belongs somewhere else. Empty when everything is right.
function planRules(vault, profile, system) {
  const now = Object.fromEntries(FILES.map((f) => [f, readRules(vault, f)]));
  return Object.entries(wanted(vault, profile, system, now))
    .filter(([file, text]) => now[file].damaged || now[file].block !== text)
    .map(([file, text]) => ({ file, text, damaged: Boolean(now[file].damaged) }));
}

// Applies planRules, keeping everything outside the blocks and each file's line endings.
function applyRules(vault, plan, report) {
  for (const { file: rel, text, damaged } of plan) {
    const file = path.join(vault, rel);
    if (damaged) {
      report.manual.push(`${file} does not have exactly one pair of the markers ${BEGIN} and ${END}, so it was left as it is. Delete that block and every one of those markers, keeping your own text, and run this again.`);
      continue;
    }
    const raw = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
    const eol = raw.includes("\r\n") ? "\r\n" : "\n";
    const old = renameMarkers(raw.replace(/\r\n/g, "\n"));
    const block = text === null ? "" : `${BEGIN}\n${text}\n${END}`;
    const start = old.indexOf(BEGIN), end = old.indexOf(END);
    let next;
    if (start !== -1 && end > start) {
      const before = old.slice(0, start), after = old.slice(end + END.length);
      next = block ? before + block + after : [before.trimEnd(), after.trim()].filter(Boolean).join("\n\n") + "\n";
    } else next = (old.trim() ? old.trimEnd() + "\n\n" : "") + block + "\n";
    fs.writeFileSync(file, next.replace(/\n/g, eol));
    (raw ? report.updated : report.created).push(file);
  }
}

module.exports = { planRules, applyRules };
