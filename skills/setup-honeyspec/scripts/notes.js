// What counts as a note, for the note hook and for the scripts that hide everything else: a markdown file with
// `note-type` in its frontmatter, or one with a glossary name from the profile, outside the skipped folders.

const fs = require("fs");
const path = require("path");

// Folders that hold no notes, in lower case and at any depth.
const IGNORED_DIRS = new Set([".claude", ".agents", ".obsidian", ".git", ".scratch", ".trash", "bin", "obj", "node_modules", "templates"]);

// A note's text without a byte order mark and with LF line endings.
const cleanText = (text) => text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
const readNote = (file) => cleanText(fs.readFileSync(file, "utf8"));

function frontmatter(text) {
  const fm = text.match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
  if (!fm) return null;
  const props = new Map();
  // A comment ends a value that is not in quotes or brackets, or comes after the closing one.
  const value = (v) => (/^["'[{]/.test(v) ? v.replace(/^(\[.*\]|"[^"]*"|'[^']*')\s+#.*$/, "$1") : v.replace(/(^|\s)#.*$/, "")).trim();
  let last;
  for (const line of fm[1].split("\n")) {
    // A [list] can go on over several lines.
    if (last && /^\[/.test(props.get(last)) && !/\]$/.test(props.get(last)) && !/^[A-Za-z][\w-]*:/.test(line)) {
      props.set(last, value(`${props.get(last)} ${line.replace(/(^|\s)#[^"'\]]*$/, "").trim()}`));
      continue;
    }
    const m = line.match(/^([A-Za-z][\w-]*):\s*(.*)$/);
    const item = line.match(/^\s*-\s+(.*)$/);
    if (m) props.set(last = m[1], value(m[2]));
    // A list with one item per line reads as "a, b".
    else if (item && last) props.set(last, [props.get(last), value(item[1])].filter(Boolean).join(", "));
  }
  return props;
}

// The text without its fenced code blocks. A block ends at a line with only its own fence, at least as long.
const withoutFences = (text) => text.replace(/^(`{3,}|~{3,})[\s\S]*?^\1[`~]*[ \t]*$/gm, "");

// What a status means, in lower case: "done" for "**done**", "Done." and "done (PR 12)". With more words it is the whole text.
const statusWord = (status) => (status.match(/^[*_`]*([A-Za-z][\w-]*?)[*_`]*(?=[.!]?[*_`]*$|\s*\()/)?.[1] || status).toLowerCase();

const unquote = (v) => (v || "").replace(/^["']|["']$/g, "").trim();

// The items of a list in the frontmatter, written as [a, "b"], as one item per line or as a single value.
const listOf = (value) => (value || "").replace(/^\[(.*)\]$/, "$1").split(",").map((v) => unquote(v.trim())).filter(Boolean);

// The names, in lower case and without .md, that the profile's SDD gives a glossary.
function glossaryNames(profile) {
  const names = [...(profile?.validation?.glossary?.names || []), ...(profile?.rules?.["unique-name-exceptions"] || [])];
  return new Set(names.map((n) => n.toLowerCase()));
}

// Whether the file is a note, going by its name and frontmatter. The caller skips IGNORED_DIRS.
function isNote(file, profile) {
  if (!/\.md$/i.test(file)) return false;
  if (glossaryNames(profile).has(path.basename(file).slice(0, -3).toLowerCase())) return true;
  try { return Boolean(frontmatter(readNote(file))?.has("note-type")); } catch { return false; }
}

// Whether a note sits anywhere under dir.
function holdsNotes(dir, profile) {
  if (IGNORED_DIRS.has(path.basename(dir).toLowerCase())) return false;
  return fs.readdirSync(dir, { withFileTypes: true }).some((e) => !e.name.startsWith(".") &&
    (e.isDirectory() ? holdsNotes(path.join(dir, e.name), profile) : isNote(path.join(dir, e.name), profile)));
}

module.exports = { IGNORED_DIRS, cleanText, readNote, statusWord, unquote, listOf, frontmatter, withoutFences, isNote, holdsNotes };
