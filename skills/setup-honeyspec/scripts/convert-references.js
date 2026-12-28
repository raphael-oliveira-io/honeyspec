// Finds what points at a file's old name: wikilinks, which can be updated, and paths written in any text, which are only
// listed. Every path here is relative to the vault, with "/".

const fs = require("fs");
const path = require("path");
const { linesOf, fenced, maskLines } = require("./convert-text");
const { noteName } = require("./convert-blockers");

const { posix } = path;
const withoutExt = (rel) => rel.replace(/\.md$/i, "");
const WIKILINK = /\[\[([^\]|#\\]+)(?:[#|\\][^\]]*)?\]\]/g;
const BIGGEST = 1 << 20;

// What a wikilink written in a file points at, when it is one of the moved files. moves: Map of old to new path, for the
// files whose name changes. notes: the vault's other notes. Returns (target, file) => { from } | { fits: [path] } | null.
function linkResolver(moves, notes) {
  const byName = new Map();
  for (const rel of new Set([...notes, ...moves.keys()])) {
    const key = noteName(rel).toLowerCase();
    byName.set(key, [...(byName.get(key) || []), rel]);
  }
  return (target, file) => {
    let wanted = withoutExt(target.trim()).toLowerCase();
    const relative = /^\.\.?\//.test(wanted);
    if (relative) wanted = posix.join(posix.dirname(file).toLowerCase(), wanted);
    const same = (rel) => withoutExt(rel).toLowerCase() === wanted;
    let fits = (byName.get(posix.basename(wanted)) || [])
      .filter((rel) => same(rel) || (!relative && withoutExt(rel).toLowerCase().endsWith(`/${wanted}`)) || !/\//.test(wanted));
    if (fits.length > 1 && /\//.test(wanted) && fits.some(same)) fits = fits.filter(same);
    if (!fits.some((rel) => moves.has(rel))) return null;
    return fits.length === 1 ? { from: fits[0] } : { fits: fits.sort() };
  };
}

// The text with replace(link, target) in place of each wikilink outside code.
function mapWikilinks(text, replace) {
  const lines = linesOf(text);
  const code = fenced(lines), maskedLines = maskLines(lines, code);
  return lines.map((line, i) => {
    if (code[i] || !line.includes("[[")) return line;
    const masked = maskedLines[i];
    let out = "", at = 0;
    for (const m of masked.matchAll(WIKILINK)) {
      out += line.slice(at, m.index) + replace(m[0], m[1]);
      at = m.index + m[0].length;
    }
    return out + line.slice(at);
  }).join("");
}

// The text of a file with its wikilinks to moved files under their new names, keeping the text and section of each.
function updateLinks(text, file, resolve, moves) {
  return mapWikilinks(text, (link, target) => {
    const from = resolve(target, file)?.from;
    return from ? `[[${noteName(moves.get(from))}${link.slice(2 + target.length)}` : link;
  });
}

// The wikilinks of a text whose old name fits more than one file: [{ link, fits }].
function ambiguousLinks(text, file, resolve) {
  const found = new Map();
  mapWikilinks(text, (link, target) => {
    const fits = resolve(target, file)?.fits;
    if (fits) found.set(link, fits);
    return link;
  });
  return [...found].map(([link, fits]) => ({ link, fits }));
}

// The paths written in a text that are a moved file's old path, as [{ old, from }]: from the file's own folder, from the
// vault, from the project when the file is in it, or at the end of an address that names the project's folder.
function oldPaths(text, file, { moves, folder, repo, own }) {
  const byPath = new Map([...moves.keys()].flatMap((from) => [[from, from], [withoutExt(from), from]]));
  const project = posix.basename(folder === "." ? repo : folder);
  const dir = posix.dirname(file);
  const find = (written) => {
    const p = written.replace(/\\+/g, "/");
    if (!p.includes("/") && !/\.md$/i.test(p)) return undefined;
    if (/^([a-z][a-z0-9+.-]*:|\/)/i.test(p)) {
      const parts = p.split("/");
      const at = parts.indexOf(project);
      for (let i = at + 1; at !== -1 && i < parts.length; i++) {
        const from = byPath.get(posix.join(folder, parts.slice(i).join("/")));
        if (from) return from;
      }
      return undefined;
    }
    return byPath.get(posix.join(dir, p)) || byPath.get(posix.normalize(p)) || (own.has(file) ? byPath.get(posix.join(folder, p)) : undefined);
  };
  const found = new Map();
  const add = (old, from) => { if (from && from !== file && !found.has(old)) found.set(old, from); };
  for (const [token] of text.matchAll(/[^\s"'`()<>[\]{}|,;=*]+/g)) {
    if (!token.includes("/") && !token.includes("\\") && !/\.md/i.test(token)) continue;
    const old = token.replace(/[#?].*$/, "").replace(/(:\d+)+:?$/, "").replace(/[.:!]+$/, "");
    let plain = old;
    try { plain = decodeURIComponent(old); } catch {}
    add(old, find(plain));
  }
  // A path with spaces is not one token, so it is looked for as a whole.
  for (const from of moves.keys()) {
    const written = own.has(file) ? posix.relative(folder, from) : from;
    if (/\s/.test(written) && text.includes(written)) add(written, from);
  }
  return [...found].map(([old, from]) => ({ old, from }));
}

// A file's text, or null when it is not text, or too big to be something written by hand.
function readText(file) {
  try {
    if (fs.statSync(file).size > BIGGEST) return null;
    const raw = fs.readFileSync(file);
    return raw.includes(0) ? null : raw.toString("utf8");
  } catch { return null; }
}

module.exports = { linkResolver, updateLinks, ambiguousLinks, mapWikilinks, oldPaths, readText };
