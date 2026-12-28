// Turns the text of one existing file into the vault format, in memory. Only a closed list of changes is made:
// status and blocker lines move to the frontmatter, links to other converted files become wikilinks, and the
// frontmatter and the `Back to` line are added. checkText then compares both texts apart from that list.

const { frontmatter, hasBackLine, statusWord } = require("./check-obsidian-note");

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
  const m = text.match(/^(\uFEFF?)(---\r?\n[\s\S]*?\r?\n)(---(?:\r?\n|$))/);
  // Two rules with prose between them are not frontmatter.
  const isYaml = m && m[2].split(/\r?\n/).slice(1).every((l) => /^(?:\s.*|#.*|-\s.*|[^\s:][^:]*:(?:\s.*)?)?$/.test(l));
  if (isYaml) return { bom: m[1], head: m[2], close: m[3], body: text.slice(m[0].length) };
  const bom = text.startsWith("\uFEFF") ? "\uFEFF" : "";
  return { bom, head: "", close: "", body: text.slice(bom.length) };
}

// For each line, whether it is part of a code block (fenced, also inside a list item or a quote, or indented) or of a
// comment over several lines.
function fenced(lines) {
  // lists: where the text of each list item the line is in starts, from the outer one in.
  let fence = null, comment = false, lists = [], before = "blank";
  return lines.map((line, i) => {
    if (comment) { comment = !line.includes("-->"); return true; }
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
    if (/^ {0,3}<!--/.test(line) && !line.includes("-->") && lines.slice(i + 1).some((l) => l.includes("-->"))) return (comment = true);
    if (blank(line)) { before = before === "code" ? "code" : "blank"; return false; }
    const indent = line.match(/^[ \t]*/)[0].replace(/\t/g, "    ").length;
    const item = line.match(/^\s*((?:[-*+]|\d+[.)])\s+)/);
    if (before !== "text" || item) lists = lists.filter((at) => at <= indent);
    if (before !== "text" && !(item && lists.length) && indent >= (lists.at(-1) || 0) + 4) { before = "code"; return true; }
    if (item) lists.push(indent + item[1].length);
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

// Each line with its inline code blanked out, at the same length, also when a code span goes on in the next line.
function maskLines(lines, code) {
  const out = [];
  for (let i = 0; i < lines.length;) {
    let end = i + 1;
    if (!code[i] && !blank(lines[i])) while (end < lines.length && !code[end] && !blank(lines[end]) && !/^\s*(?:[-*+]\s|\d+[.)]\s|#|>|\|)/.test(lines[end])) end++;
    const masked = lines.slice(i, end).join("").replace(/(?<!`)(`+)(?!`)([^]*?[^`])\1(?!`)/g, (m) => m.replace(/[^\r\n]/g, "\0"));
    out.push(...linesOf(masked));
    i = end;
  }
  return out;
}

// Calls replace(match) for each relative link of a line, outside inline code. masked: the line as maskLines gives it.
function mapLinks(line, replace, masked) {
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

// The status as the profile writes it, when it differs only in capitals, bold or a period.
const asKnown = (status, known) => (known.find((k) => k === status.replace(/^\*\*(.*)\*\*$/, "$1").replace(/\.$/, "").toLowerCase()) || status);

// A line below a heading may be about anything, so only a known status with nothing but a remark after it counts there.
// A status written in the text in some other way, which stays there, or "": as a list item above the first section
// ("* Status: accepted"), opening the section named like the label ("## Status" and "Accepted" below it), or as a line
// below a heading. Above the sections, a known status or a single word is taken for one.
function statusInText(lines, code, top, sections, { label, known }) {
  const firstWord = (text) => text?.match(/^[*`]*([A-Za-z][\w-]*)/)?.[1].toLowerCase();
  const read = (value) => (known.includes(firstWord(value)) ? firstWord(value) : value.match(/^`?([A-Za-z][\w-]*)`?$/)?.[1]);
  const loose = looseLines(lines, code, label);
  const above = loose.filter((l) => l.index < top).map((l) => read(l.value)).find(Boolean);
  if (above) return above;
  const heading = sections.find((h) => h.text.toLowerCase() === label.toLowerCase());
  const word = firstWord(heading && lines.slice(heading.line + 1).find((l) => !blank(l)));
  if (known.includes(word)) return word;
  return loose.map((l) => statusWord(l.value.replace(/^([`*]*[\w-]+[`*]*)\s+by\s.*$/i, "$1"))).find((s) => known.includes(s)) || "";
}

// file: { text, fields, values, back, status: { label, default, known, checklist }, blockers: { label, read(value) }, link(dest) }
//   fields: the frontmatter fields the note needs, in order. values: the ones known beforehand.
//   back: the links of the `Back to` line. status.known are the statuses statusInText looks for, and
//   status.checklist is what the spec's checklist says, for a file with no status of its own. read(value, section) gives
//   { links: [note name], stays, open, guesses } for a blocker line, or for a section with that heading (see
//   convert-blockers.js). link(dest) gives { name, text } when dest is another converted file, "stays" when it is any
//   other file that exists, or null.
// Returns { text, status, statusFrom: "file" | "checklist" | "default", blockers, openBlockers: [{ id, text, line }],
// guesses: [{ id, text, blockers }], deadLinks: [link], moved: [line index], values, problem }. With a problem, the file cannot be converted and the
// rest does not count.
function convertText(file) {
  const { bom, head, close, body } = split(file.text);
  const eol = /^[^\n]*\r\n/.test(file.text) ? "\r\n" : "\n";
  const props = (head && frontmatter(plainText(file.text))) || new Map();
  const needs = (field) => file.fields.includes(field) && !props.has(field);
  const lines = linesOf(body);
  const code = fenced(lines), masked = maskLines(lines, code);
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

  // Without the lines that leave, a rule would come right below a paragraph and make it a heading, so they stay.
  for (const i of [...moved].sort((a, b) => a - b)) {
    let from = i, to = i;
    while (moved.has(from - 1)) from--;
    while (moved.has(to + 1)) to++;
    if (from > 0 && !blank(lines[from - 1]) && /^ {0,3}(?:-+|=+)\s*$/.test(lines[to + 1] || "")) for (let k = from; k <= to; k++) moved.delete(k);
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
    }, masked[i]));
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
  const text = bom + (head || `---${eol}`) + added + (close ? close.replace(/^---$/, `---${eol}`) : `---${eol}`) + out.join("");
  problem ||= checkText(file, text, [...moved], values);
  return { text, status, statusFrom, blockers, openBlockers, guesses, deadLinks, moved: [...moved], values, problem };
}

// Compares the original with the result line by line, apart from the closed list of changes: the frontmatter gains the
// fields it lacked, the moved lines (by index) leave, the back line arrives, and links are written as wikilinks to the same
// note. Paragraphs stay apart and code stays as it is. Returns what is wrong, or "".
function checkText(file, result, moved, values) {
  const before = split(file.text), after = split(result);
  const had = (before.head && frontmatter(plainText(file.text))) || new Map();
  const added = file.fields.filter((f) => !had.has(f)).map((f) => `${f}: ${values[f]}`);
  const head = [...(before.head ? linesOf(before.head) : ["---"]).map(bare), ...added].join("\n");
  if (after.bom !== before.bom || linesOf(after.head).map(bare).join("\n") !== head) return "its frontmatter would change";
  const target = (dest) => { const t = file.link(dest); return t && t !== "stays" ? t.name : ""; };
  const linked = (name, text) => `[[${name.trim()}|${text}]]`;
  const kept = (body, leaves) => {
    const lines = linesOf(body);
    const code = fenced(lines), masked = maskLines(lines, code);
    const out = [];
    lines.forEach((l, i) => {
      if (leaves(l, i)) return;
      if (code[i]) out.push(l);
      // Blank lines only separate: how many there are, and one below a heading, says nothing.
      else if (!blank(l)) out.push(mapLinks(l, (m) => (m.image || !target(m.dest) ? m.raw : linked(target(m.dest), m.text)), masked[i]).replace(WIKILINK, (m, name, text) => linked(name, text ?? name)));
      else if (out.length && out.at(-1) !== "" && !/^#{1,6}\s/.test(out.at(-1))) out.push("");
    });
    while (out.at(-1) === "") out.pop();
    return out.join("\n").replace(/\r?\n$/, "");
  };
  const gone = new Set(moved);
  let back = !hasBackLine(plainText(before.body));
  const old = kept(before.body, (l, i) => gone.has(i));
  const now = kept(after.body, (l) => back && bare(l) === `Back to ${file.back}` && !(back = false));
  return old === now ? "" : "its text would change in some other way";
}

module.exports = { convertText, checkText, yaml, blockerLinks, linesOf, bare, blank, fenced, maskLines };
