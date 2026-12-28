// Turns the text of one existing file into the vault format, in memory. Only a closed list of changes is made:
// status and blocker lines move to the frontmatter, links to other converted files become wikilinks, and the
// frontmatter and the `Back to` line are added. checkText then compares both texts apart from that list.

const { frontmatter, hasBackLine } = require("./check-obsidian-note");

const linesOf = (text) => text.match(/[^\n]*\n|[^\n]+$/g) || [];
const bare = (line) => line.replace(/\r?\n$/, "");
const blank = (line) => !line.trim();
const plainText = (text) => text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// [text](path#section "title"), where the text may hold one level of brackets and the path one of parentheses.
const LINK = /(!?)\[((?:[^[\]]|\[[^[\]]*\])*)\]\((<[^<>]+>|(?:[^\s()]|\([^\s()]*\))+)(\s+(?:"[^"]*"|'[^']*'))?\s*\)/g;
const LINK_DEFINITION = /^\s{0,3}\[[^\]]+\]:\s*(<[^<>]+>|\S+)/;
const WIKILINK = /\[\[([^\]|#\\]+)(?:#[^\]|\\]*)?(?:\\?\|([^\]]*))?\]\]/g;

// The text as { bom, head, close, body }: head is the frontmatter's opening line and fields, close its last line.
function split(text) {
  const m = text.match(/^(\uFEFF?)(---\r?\n[\s\S]*?\r?\n)(---\r?\n)/);
  // Two rules with prose between them are not frontmatter.
  const isYaml = m && m[2].split(/\r?\n/).slice(1).every((l) => /^(?:\s.*|#.*|-\s.*|[^\s:][^:]*:(?:\s.*)?)?$/.test(l));
  if (isYaml) return { bom: m[1], head: m[2], close: m[3], body: text.slice(m[0].length) };
  const bom = text.startsWith("\uFEFF") ? "\uFEFF" : "";
  return { bom, head: "", close: "", body: text.slice(bom.length) };
}

// For each line, whether it is part of a code block: fenced, also inside a list item or a quote, or indented.
function fenced(lines) {
  let fence = null, inList = false, before = "blank";
  return lines.map((line) => {
    const mark = line.match(/^(?:[\s>]|[-*+]\s|\d+[.)]\s)*(`{3,}|~{3,})(.*)/);
    if (fence) {
      if (mark && mark[1][0] === fence[0] && mark[1].length >= fence.length && blank(mark[2])) fence = null;
      return true;
    }
    if (mark && !(mark[1][0] === "`" && mark[2].includes("`"))) {
      fence = mark[1];
      before = "text";
      return true;
    }
    if (blank(line)) { before = before === "code" ? "code" : "blank"; return false; }
    if (!inList && before !== "text" && /^(?: {4}|\t)/.test(line)) { before = "code"; return true; }
    inList = /^\s*(?:[-*+]|\d+[.)])\s/.test(line) || (inList && (/^\s/.test(line) || before === "text"));
    before = "text";
    return false;
  });
}

// The headings outside code, as { level, text }.
function headings(text) {
  const lines = linesOf(split(text).body);
  const code = fenced(lines);
  return lines.flatMap((l, i) => {
    const m = !code[i] && bare(l).match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
    return m ? [{ level: m[1].length, text: m[2], line: i }] : [];
  });
}

// A markdown link's section (#some-heading) as Obsidian names it: by the heading's own text.
function wikiSection(slug, targetText) {
  const slugOf = (h) => h.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").trim().replace(/\s/g, "-");
  const heading = headings(targetText).find((h) => slugOf(h.text) === slug.toLowerCase());
  return (heading ? heading.text : slug).replace(/[#|^\\[\]]/g, " ").replace(/\s+/g, " ").trim();
}

// A frontmatter value, quoted when YAML would read it as something other than this text.
function yaml(value) {
  return /^[A-Za-z][\w ./-]*$/.test(value) && !/^(true|false|null|yes|no|on|off|y|n)$/i.test(value) ? value : JSON.stringify(value);
}

function decode(dest) {
  const d = dest.replace(/^<|>$/g, "");
  try { return decodeURIComponent(d); } catch { return d; }
}
const isRelative = (dest) => !/^([a-z][a-z0-9+.-]*:|#|\/)/i.test(dest);

// The note names in a frontmatter's `blocked-by`.
const blockerLinks = (props) => [...(props.get("blocked-by") || "").matchAll(/\[\[([^\]|#]+)/g)].map((m) => m[1].trim());

// The line with its inline code blanked out, at the same length.
const maskCode = (line) => line.replace(/(`+)(?!`)(.*?[^`])\1(?!`)/g, (m) => "\0".repeat(m.length));

// Calls replace(match) for each relative link of a line, outside inline code.
function mapLinks(line, replace) {
  const masked = maskCode(line);
  let out = "", at = 0;
  for (const m of masked.matchAll(LINK)) {
    const raw = line.slice(m.index, m.index + m[0].length);
    const textAt = m.index + m[1].length + 1;
    const dest = decode(m[3]);
    if (m[3].includes("\0") || !isRelative(dest)) continue;
    out += line.slice(at, m.index) + replace({ raw, image: Boolean(m[1]), text: line.slice(textAt, textAt + m[2].length), dest, title: m[4] });
    at = m.index + raw.length;
  }
  return out + line.slice(at);
}

// The first line above the sections that is written `Label: value`, bold or not, as { index, value }.
function labelLine(lines, code, end, label) {
  const re = new RegExp(`^(?:\\*\\*)?${escapeRegExp(label)}(?:\\*\\*)?:(?:\\*\\*)?[ \\t]*(.*?)[ \\t]*$`, "i");
  for (let i = 0; i < end; i++) {
    const m = !code[i] && bare(lines[i]).match(re);
    if (m) return { index: i, value: m[1] };
  }
  return null;
}

// The values of the lines written `Label: value` anywhere in the text, also as list items, as [{ index, value }].
function looseLines(lines, code, label) {
  const re = new RegExp(`^\\s*(?:(?:[-*+]|\\d+[.)])\\s+)?\\**${escapeRegExp(label)}\\**:\\**[ \\t]*(.*?)[ \\t]*$`, "i");
  return lines.flatMap((l, index) => {
    const m = !code[index] && bare(l).match(re);
    return m ? [{ index, value: m[1] }] : [];
  });
}

// The status as the profile writes it, when it differs only in capitals.
const asKnown = (status, known) => (known.includes(status.toLowerCase()) ? status.toLowerCase() : status);

// A status written in the text in some other way, which stays there, or "": as a list item above the first section
// ("* Status: accepted"), opening the section named like the label ("## Status" and "Accepted" below it), or as a line
// below a heading. Only a known status, or a single word, is taken for one.
function statusInText(lines, code, top, sections, { label, known }) {
  const firstWord = (text) => text?.match(/^[*`]*([A-Za-z][\w-]*)/)?.[1].toLowerCase();
  const read = (value) => (known.includes(firstWord(value)) ? firstWord(value) : value.match(/^`?([A-Za-z][\w-]*)`?$/)?.[1]);
  const loose = looseLines(lines, code, label);
  const above = loose.filter((l) => l.index < top).map((l) => read(l.value)).find(Boolean);
  if (above) return above;
  const heading = sections.find((h) => h.text.toLowerCase() === label.toLowerCase());
  const word = firstWord(heading && lines.slice(heading.line + 1).find((l) => !blank(l)));
  return known.includes(word) ? word : loose.map((l) => read(l.value)).find(Boolean) || "";
}

// file: { text, fields, values, back, status: { label, default, known, checklist }, blockers: { label, read(value) }, link(dest) }
//   fields: the frontmatter fields the note needs, in order. values: the ones known beforehand.
//   back: the links of the `Back to` line. status.known are the statuses statusInText looks for, and
//   status.checklist is what the spec's checklist says, for a file with no status of its own. read(value, section) gives
//   { links: [note name], stays, open, guesses } for a blocker line, or for a section with that heading (see
//   convert-blockers.js). link(dest) gives { name, text } when dest is another converted file, "stays" when it is any
//   other file that exists, or null.
// Returns { text, status, statusFrom: "file" | "checklist" | "default", blockers, openBlockers: [{ id, text, line }],
// guesses: [{ id, text, blockers }], deadLinks: [link], problem }. With a problem, the file cannot be converted and the
// rest does not count.
function convertText(file) {
  const { bom, head, close, body } = split(file.text);
  const eol = /^[^\n]*\r\n/.test(file.text) ? "\r\n" : "\n";
  const props = (head && frontmatter(plainText(file.text))) || new Map();
  const needs = (field) => file.fields.includes(field) && !props.has(field);
  const lines = linesOf(body);
  const code = fenced(lines);
  const sections = headings(body).filter((h) => h.level > 1);
  const top = sections.length ? sections[0].line : lines.length;

  const values = { ...file.values };
  const moved = new Set();
  const deadLinks = [];
  let status = (props.get("status") || "").replace(/^(["'])(.*)\1$/, "$2");
  let statusFrom = "file";
  if (needs("status")) {
    const line = labelLine(lines, code, top, file.status.label);
    status = asKnown((line?.value || "").replace(/^`([^`]+)`$/, "$1"), file.status.known);
    if (status) moved.add(line.index);
    else status = statusInText(lines, code, top, sections, file.status);
    if (!status) {
      statusFrom = file.status.checklist ? "checklist" : "default";
      status = file.status.checklist || file.status.default;
    }
    values.status = yaml(status);
  }
  let blockers = blockerLinks(props), openBlockers = [], guesses = [];
  if (needs("blocked-by")) {
    const line = labelLine(lines, code, top, file.blockers.label);
    const heading = sections.find((h) => h.text.toLowerCase() === file.blockers.label.toLowerCase());
    // Anywhere else than above the sections, the line is read and stays.
    const said = line || looseLines(lines, code, file.blockers.label)[0];
    if (said || heading) {
      const at = said ? said.index : heading.line;
      const found = file.blockers.read(said ? said.value : bare(lines[at]), !said);
      blockers = found.links;
      guesses = found.guesses;
      openBlockers = found.open.map((o) => ({ ...o, line: bare(lines[at]) }));
      if (line && !found.stays) moved.add(at);
    }
    values["blocked-by"] = `[${blockers.map((b) => JSON.stringify(`[[${b}]]`)).join(", ")}]`;
  }

  let problem = "";
  const out = [];
  let titleAt = -1;
  for (let i = 0; i < lines.length; i++) {
    if (moved.has(i)) {
      // The line leaves with one of the blank lines around it.
      if ((!out.length || blank(out.at(-1))) && i + 1 < lines.length && blank(lines[i + 1])) i++;
      continue;
    }
    if (code[i]) { out.push(lines[i]); continue; }
    const definition = lines[i].match(LINK_DEFINITION);
    if (definition && isRelative(decode(definition[1])) && file.link(decode(definition[1]))) deadLinks.push(definition[0].trim());
    if (titleAt === -1 && /^#\s/.test(lines[i])) titleAt = out.length;
    out.push(mapLinks(lines[i], (l) => {
      const target = file.link(l.dest);
      if (!target) return l.raw;
      if (target === "stays" || l.image) { deadLinks.push(l.raw); return l.raw; }
      if (l.title || /[[\]|]/.test(l.text)) { problem ||= `this link cannot be written as a wikilink with the same text: ${l.raw}`; return l.raw; }
      const section = l.dest.includes("#") ? "#" + wikiSection(l.dest.slice(l.dest.indexOf("#") + 1), target.text) : "";
      const bar = /^\s*\|/.test(lines[i]) ? "\\|" : "|";
      return `[[${target.name}${section}${!section && l.text === target.name ? "" : bar + l.text}]]`;
    }));
  }

  if (!hasBackLine(plainText(body))) {
    const back = `Back to ${file.back}${eol}`;
    if (titleAt === -1) out.unshift(back, eol);
    else {
      if (!out[titleAt].endsWith("\n")) out[titleAt] += eol;
      const next = out[titleAt + 1];
      out.splice(titleAt + 1, 0, eol, back, ...(next && !blank(next) ? [eol] : []));
    }
  }
  const added = file.fields.filter((f) => !props.has(f)).map((f) => `${f}: ${values[f]}${eol}`).join("");
  const text = bom + (head || `---${eol}`) + added + (close || `---${eol}`) + out.join("");
  problem ||= checkText(file, text, [...moved].map((i) => lines[i]));
  return { text, status, statusFrom, blockers, openBlockers, guesses, deadLinks, problem };
}

// Compares the original with the result line by line, apart from the closed list of changes. Returns what is wrong, or "".
function checkText(file, result, movedLines) {
  const before = split(file.text), after = split(result);
  if (after.bom !== before.bom || !after.head.startsWith(before.head)) return "its frontmatter would change";
  const shown = (line) => mapLinks(line, (l) => (l.image || !file.link(l.dest) || file.link(l.dest) === "stays" ? l.raw : l.text))
    .replace(WIKILINK, (m, name, text) => text ?? name);
  const kept = (body) => {
    const lines = linesOf(body);
    const code = fenced(lines);
    return lines.map((l, i) => (code[i] ? l : shown(l))).filter((l) => !blank(l));
  };
  const old = kept(before.body), now = kept(after.body);
  for (const line of movedLines) old.splice(old.indexOf(shown(line)), 1);
  if (!hasBackLine(plainText(before.body))) now.splice(now.findIndex((l) => bare(l) === shown(`Back to ${file.back}`)), 1);
  // A last line without a line break may have gained one.
  const text = (lines) => lines.join("").replace(/\r?\n$/, "");
  return text(old) === text(now) ? "" : "its text would change in some other way";
}

module.exports = { convertText, yaml, blockerLinks, linesOf, bare, blank, fenced, maskCode };
