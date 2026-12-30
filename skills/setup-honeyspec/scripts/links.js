// Which notes the vault has and what their wikilinks point to, shared by the note check and the done review.

const fs = require("fs");
const path = require("path");
const { IGNORED_DIRS, withoutFences } = require("./notes");
const { readHides } = require("./hide");

const IGNORED_NAMES = new Set(["readme.md", "claude.md", "agents.md", "changelog.md", "license.md", "skill.md"]);

// Vault-relative, lower-case, forward-slash paths that the checks skip.
function makeIgnored(vault, profileIgnore) {
  let filters = [];
  try {
    const app = JSON.parse(fs.readFileSync(path.join(vault, ".obsidian", "app.json"), "utf8"));
    filters = (app.userIgnoreFilters || []).map((f) => f.replace(/\\/g, "/").toLowerCase());
  } catch {}
  // The entries that hiding a repo's non-note files added are full paths from the vault's root. The user's own folder
  // entries, such as data/, match at any depth.
  const fromRoot = new Set([...readHides(vault).values()].flatMap((h) => h?.excluded || []).map((f) => f.toLowerCase()));
  const subpaths = profileIgnore.map((p) => p.toLowerCase());
  return (relLower) => {
    if (IGNORED_NAMES.has(path.posix.basename(relLower))) return true;
    if (relLower.split("/").slice(0, -1).some((s) => IGNORED_DIRS.has(s))) return true;
    if (subpaths.some((p) => relLower.includes(p))) return true;
    return filters.some((f) => (f.endsWith("/") ? relLower.startsWith(f) || (!fromRoot.has(f) && relLower.includes("/" + f)) : relLower === f));
  };
}

// Every checked note in the vault, as vault-relative paths.
function vaultNotes(vault, ignored) {
  const out = [];
  (function walk(rel) {
    for (const e of fs.readdirSync(path.join(vault, rel), { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) { if (!IGNORED_DIRS.has(e.name.toLowerCase())) walk(r); }
      else if (e.name.toLowerCase().endsWith(".md") && !ignored(r.toLowerCase())) out.push(r);
    }
  })("");
  return out;
}

// The text without code blocks, also inside a list item or a callout, and without inline code.
const withoutCode = (text) => text.replace(/^[ \t]*(?:(?:[-*+]|\d+[.)]|>)[ \t]*)*(`{3,}(?!.*`)|~{3,})[\s\S]*?^[ \t>]*\1[`~]*[ \t]*$/gm, "").replace(/(?<!`)(`+)(?!`)[^\n]*?(?<!`)\1(?!`)/g, "");

// What a note's wikilinks name, without alias, heading, .md or a leading ../: `[[a/b#c|d]]` → `a/b`. In a table the bar
// is written `\|`.
// A link in code is only an example, also in a code block inside a list item or a callout: Obsidian does not follow it, and
// Note-Conventions has some.
// from is the vault-relative path of the note that holds the text. With it, a link that starts with ./ or ../ comes back as
// a full path from the vault's root, with a / before it.
function wikilinks(text, from) {
  const plain = (t) => (from && /^\.\.?\//.test(t) ? path.posix.join("/", path.posix.dirname(from), t) : t.replace(/^(?:\.{0,2}\/)+/, ""));
  return [...withoutCode(text).matchAll(/\[\[([^\]|#]+)(?:[#|][^\]]*)?\]\]/g)].map((m) => plain(m[1].replace(/\\$/, "").trim().replace(/\.md$/i, "")));
}

// The same in lower case, to compare with pointsTo.
const wikilinkTargets = (text, from) => wikilinks(text, from).map((t) => t.toLowerCase());

// A file's path as wikilinks compare it: without .md, in lower case, and with accents in one form (macOS can store them in
// another one than the note's text has).
const linkKey = (rel) => rel.replace(/\.md$/i, "").toLowerCase().normalize("NFC");

// Whether a wikilink's target names the note at rel, a vault-relative path: by its path when the target has one
// (the whole path when it starts with /), otherwise by its file name.
function pointsTo(target, rel) {
  const key = linkKey(rel), wanted = linkKey(target);
  if (wanted.startsWith("/")) return `/${key}` === wanted;
  return wanted.includes("/") ? `/${key}`.endsWith(`/${wanted}`) : path.posix.basename(key) === wanted;
}

module.exports = { withoutFences, withoutCode, makeIgnored, vaultNotes, wikilinks, wikilinkTargets, linkKey, pointsTo };
