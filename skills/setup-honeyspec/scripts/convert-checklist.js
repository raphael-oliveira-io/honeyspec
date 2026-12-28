// The `## Tickets` section of a converted spec, brought in line with its tickets: one checklist line per ticket with its
// link, status and checkbox, and the status line above them. Text the lines hold besides that stays.
//
// A ticket here is { name, stem, number, status, blockers: [note name], waits }: name is the note's new name, stem the
// old file name without .md, number as written in it. waits says that something outside this spec blocks it, or may.
// Tickets come in order.
//
// statuses is { known, done, closed } from the profile: every status with a meaning, the ones whose item is ticked, and
// the ones that end a ticket without being done.

const { linesOf, bare, blank, fenced } = require("./convert-text");
const { statusWord } = require("./check-obsidian-note");

const isDone = (status, statuses) => statuses.done.includes(statusWord(status || ""));
const isClosed = (status, statuses) => isDone(status, statuses) || statuses.closed.includes(statusWord(status || ""));
const lineEnd = (line) => line.slice(bare(line).length);

// Where the section is, as { lines, start, end }: start is the heading's line, end the first line after the section.
function findSection(text) {
  const lines = linesOf(text);
  const code = fenced(lines);
  const start = lines.findIndex((l, i) => !code[i] && /^## Tickets\s*$/.test(l));
  if (start === -1) return { lines, code, start: -1, end: -1 };
  const after = lines.findIndex((l, i) => i > start && !code[i] && /^##?\s/.test(l));
  return { lines, code, start, end: after === -1 ? lines.length : after };
}

// A checklist line as { ticket, bullet, checked, box, before, link, after, sure, shown, statusAt }, or null when it is about
// no ticket. sure is 2 with a checkbox, 1 when only a separator or nothing follows the ticket, and 0 when words do, which
// may be prose. shown is the status it gives, and statusAt where that is in `after`.
function readItem(line, tickets, statuses) {
  const m = line.match(/^(\s*(?:[-*+]|\d+[.)])\s+)(?:\[([ xX])\]\s+)?(.*)$/);
  if (!m) return null;
  const [, bullet, box, rest] = m;
  let ticket, before = "", link, after;

  // "01-form", "01" or either in backticks, not a link yet. Without a checkbox, a number followed by more words may be
  // prose: "- 02 and 03 can run in parallel".
  const plain = rest.match(/^(`?)([\w-]+(?:\.[\w-]+)*)\1(?![\w-])/);
  const alone = plain && (box !== undefined || /^\s*(?:$|[·:–—(]|-\s|\.\s)/.test(rest.slice(plain[0].length)));
  ticket = plain && (tickets.find((t) => t.stem === plain[2]) || (alone && one(tickets.filter((t) => t.number === plain[2]))));
  // A markdown link, as in a spec that was not converted.
  const linked = rest.match(/^\[([^[\]|]*)\]\(<?([^()<>\s#]+)[^()]*\)/);
  if (ticket) {
    link = `[[${ticket.name}|${plain[0]}]]`;
    after = rest.slice(plain[0].length);
  } else if (linked && (ticket = tickets.find((t) => [t.stem, t.name].includes(linked[2].replace(/^.*\//, "").replace(/\.md$/i, ""))))) {
    link = `[[${ticket.name}|${linked[1]}]]`;
    after = rest.slice(linked[0].length);
  } else {
    for (const w of rest.matchAll(/\[\[([^\]|#\\]+)([^\]]*)\]\]/g)) {
      ticket = tickets.find((t) => t.name === w[1] || t.stem === w[1]);
      if (!ticket) continue;
      before = rest.slice(0, w.index);
      link = w[1] === ticket.name ? w[0] : `[[${ticket.name}${w[2] || `|${w[1]}`}]]`;
      after = rest.slice(w.index + w[0].length);
      break;
    }
    // Without a checkbox, a line that only mentions a ticket further on is not that ticket's line.
    if (!ticket || (box === undefined && before)) return null;
  }

  const sure = box !== undefined ? 2 : /^\**\s*(?:$|[·:–—(`]|-\s|\.\s)/.test(after) ? 1 : 0;
  // "- 01 and 02 can run in parallel" is about neither.
  if (!sure && tickets.some((t) => t !== ticket && mentions(after, t))) return null;

  // Any other code span is text of the line's own, not a status.
  const isStatus = (s) => statuses.known.includes(s.toLowerCase()) || s === ticket.status;
  const quoted = after.match(/^(\**\s*(?:[·:,–—-]\s*)?)`([^`]+)`/);
  const word = after.match(/^(\**\s*[·:,–—-]\s*)([A-Za-z][\w-]*)(?=\s*(?:[·(,]|$))/);
  const found = [quoted, word].find((f) => f && isStatus(f[2]));
  return {
    ticket, bullet, sure, checked: /x/i.test(box || ""), box, before, link, after,
    shown: found && (found[2] === ticket.status ? found[2] : found[2].toLowerCase()), statusAt: found && { start: found[1].length, end: found[0].length },
  };
}
const one = (list) => (list.length === 1 ? list[0] : undefined);
const mentions = (text, t) => [t.name, t.stem, t.number].some((n) => new RegExp(`(?<![\\w-])${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w-])`).test(text));

// The section's checklist lines, by line index. A ticket's lines are the ones that look most like it: with "- [x] 01"
// there, "- 01 comes first" is prose.
function readItems({ lines, code, start, end }, tickets, statuses) {
  const items = new Map();
  for (let i = start + 1; i < end; i++) {
    const item = !code[i] && readItem(bare(lines[i]), tickets, statuses);
    if (item) items.set(i, item);
  }
  const best = new Map();
  for (const { ticket, sure } of items.values()) best.set(ticket, Math.max(sure, best.get(ticket) || 0));
  for (const [i, { ticket, sure }] of items) if (sure < best.get(ticket)) items.delete(i);
  return items;
}

// What a spec's checklist says of each ticket, by ticket name: { status, text }. A ticked line with no status means done.
function checklistStatuses(text, tickets, statuses) {
  const section = findSection(text);
  const out = new Map();
  if (section.start === -1) return out;
  for (const item of readItems(section, tickets, statuses).values()) {
    if (out.has(item.ticket.name)) continue;
    out.set(item.ticket.name, {
      status: item.shown || (item.checked ? "done" : undefined),
      checked: item.checked,
      text: `[${item.checked ? "x" : " "}]${item.shown ? ` ${item.shown}` : ""}`,
    });
  }
  return out;
}

// Whether a checklist entry says something else than the ticket's own status.
function disagrees(entry, status, statuses) {
  if (entry.status && statusWord(entry.status) !== statusWord(status || "")) return true;
  return isDone(status, statuses) ? !entry.checked : entry.checked && !isClosed(status, statuses);
}

function alignItem(item, statuses) {
  const { status } = item.ticket;
  const box = isDone(status, statuses) ? (item.checked ? item.box : "x") : isClosed(status, statuses) ? item.box || " " : " ";
  let after = item.after;
  if (status && after.slice(item.statusAt?.start, item.statusAt?.end) !== `\`${status}\``) {
    const stars = after.match(/^\**/)[0];
    after = item.statusAt
      ? `${after.slice(0, item.statusAt.start)}\`${status}\`${after.slice(item.statusAt.end)}`
      : `${stars} · \`${status}\`${after.slice(stars.length)}`;
  }
  return `${item.bullet}[${box}] ${item.before}${item.link}${after}`;
}

function newItem(ticket, tickets, statuses) {
  const blockers = ticket.blockers.map((b) => tickets.find((t) => t.name === b)?.number || `[[${b}]]`);
  return `- [${isDone(ticket.status, statuses) ? "x" : " "}] [[${ticket.name}]]${ticket.status ? ` · \`${ticket.status}\`` : ""}${blockers.length ? ` · blocked by ${blockers.join(", ")}` : ""}`;
}

// "**Status:** 01–02, 04 done → **next: 03**". Next is the first open ticket that nothing blocks.
function statusLine(tickets, statuses) {
  const runs = [];
  let last = -2;
  tickets.forEach((t, i) => {
    if (!isDone(t.status, statuses)) return;
    if (last === i - 1) runs.at(-1)[1] = t.number;
    else runs.push([t.number]);
    last = i;
  });
  const done = runs.length ? runs.map((r) => r.join("–")).join(", ") : "none";
  const open = tickets.filter((t) => !isClosed(t.status, statuses));
  const next = open.find((t) => !t.waits && !t.blockers.some((b) => open.some((o) => o.name === b))) || open[0];
  return `**Status:** ${done} done${next ? ` → **next: ${next.number}**` : ""}`;
}

const STATUS_LINE = /^\*\*Status:\*\*\s*(?:(?:none|all|[\d–, -]+) done(?:\s*→\s*(?:\*\*next:[^*]*\*\*|next:\s*\d+))?)?\s*(.*)$/;

// The spec's text with its section created or brought in line.
function alignChecklist(text, tickets, statuses) {
  if (!tickets.length) return text;
  const eol = /^[^\n]*\r\n/.test(text) ? "\r\n" : "\n";
  const at = findSection(text);
  const { lines, code, start, end } = at;
  if (start === -1) {
    const gap = text.endsWith("\n") ? eol : eol + eol;
    return `${text}${gap}${["## Tickets", "", statusLine(tickets, statuses), "", ...tickets.map((t) => newItem(t, tickets, statuses))].join(eol)}${eol}`;
  }

  // The section as blocks: each checklist line about a ticket with the lines that belong to it, and every other line.
  const body = [], items = readItems(at, tickets, statuses);
  let hasStatus = false;
  for (let i = start + 1; i < end; i++) {
    const line = bare(lines[i]);
    const lineBreak = lineEnd(lines[i]);
    const item = items.get(i);
    const status = !code[i] && !hasStatus && line.match(STATUS_LINE);
    if (item) body.push({ text: alignItem(item, statuses), lineBreak, index: tickets.indexOf(item.ticket) });
    else if (status) {
      hasStatus = true;
      const rest = status[1];
      body.push({ lineBreak, text: statusLine(tickets, statuses) + (rest ? (/^[(,.;·]/.test(rest) ? " " : " · ") + rest : "") });
    } else body.push({ text: line, lineBreak, index: /^\s+\S/.test(line) ? body.at(-1)?.index : undefined });
  }
  tickets.forEach((ticket, index) => {
    if (body.some((b) => b.index === index)) return;
    const added = { text: newItem(ticket, tickets, statuses), index };
    const previous = body.findLastIndex((b) => b.index < index);
    const next = body.findIndex((b) => b.index > index);
    if (previous !== -1) body.splice(previous + 1, 0, added);
    else if (next !== -1) body.splice(next, 0, added);
    else {
      // No ticket is listed yet: after what the section says, before the blank lines that end it.
      let at = body.length;
      while (at && blank(body[at - 1].text)) at--;
      body.splice(at, 0, { text: "" }, added);
    }
  });
  if (!hasStatus) body.unshift({ text: "" }, { text: statusLine(tickets, statuses) }, ...(body.length && blank(body[0].text) ? [] : [{ text: "" }]));

  // Each line keeps its own ending, and a last line of the text that had none still has none.
  const heading = lines[start].endsWith("\n") ? lines[start] : lines[start] + eol;
  const noBreak = end === lines.length && !lines.at(-1).endsWith("\n");
  const section = body.map((b, i) => b.text + (noBreak && i === body.length - 1 ? "" : b.lineBreak || eol)).join("");
  return lines.slice(0, start).join("") + heading + section + lines.slice(end).join("");
}

// Compares the spec before and after alignChecklist without the functions above that read and write its lines: outside the
// section nothing changes, inside it every line is still there, in order, and one about a ticket differs only in its
// checkbox, link and status, which are the ticket's. Returns what is wrong, or "".
function checkChecklist(before, after, tickets, statuses) {
  if (!tickets.length) return before === after ? "" : "its text would change";
  const old = findSection(before), now = findSection(after);
  const outside = (s) => s.lines.slice(0, s.start).join("") + "\0" + s.lines.slice(s.end).join("");
  if (old.start === -1 ? !after.startsWith(before) : outside(old) !== outside(now)) return "its text would change outside the checklist";
  const isTicket = (t) => (name) => t.name === name || t.stem === name;
  // The ticket a line links first, with its box and what it says after the link.
  const linked = (line) => {
    const [, box, rest] = line.match(/^\s*(?:[-*+]|\d+[.)])\s+\[([ xX])\]\s+(.*)$/) || [];
    for (const m of (rest || "").matchAll(/\[\[([^\]|#\\]+)(?:[^\]|]*\|([^\]]*))?\]\]/g)) {
      const ticket = tickets.find((t) => t.name === m[1]);
      if (ticket) return { ticket, box, shown: (m[2] || "").replace(/`/g, "") };
    }
    return null;
  };
  const wrong = (line) => {
    const item = linked(line);
    if (!item) return false;
    const { ticket, box, shown } = item, done = isDone(ticket.status, statuses);
    return (done || !isClosed(ticket.status, statuses) ? done !== /x/i.test(box) : false) || (ticket.status && !line.includes(`\`${ticket.status}\``))
      || tickets.some((t) => t !== ticket && isTicket(t)(shown));
  };
  // What a line says, with each ticket under its old name and without spaces and "·".
  const says = (line) => line.replace(/\[\[([^\]|#\\]+)(?:[^\]|]*\|([^\]]*))?\]\]/g, (m, name, text) => text ?? (tickets.find(isTicketNamed(name))?.stem || name))
    .replace(/\[([^[\]]*)\]\([^()]*\)/g, "$1").replace(/^(\s*(?:[-*+]|\d+[.)])\s+)\[[ xX]\]\s+/, "$1").replace(/[\s·]/g, "");
  const isTicketNamed = (name) => (t) => isTicket(t)(name);
  const without = (text, at, length) => text.slice(0, at) + text.slice(at + length);
  const same = (o, n) => {
    if (o === n) return true;
    const item = linked(n);
    if (!item) return /^\*\*Status:\*\*/.test(o) && /^\*\*Status:\*\*/.test(n) && says(n).endsWith(says(o.match(STATUS_LINE)?.[1] ?? o));
    const { ticket } = item, hadBox = /^\s*\S+\s+\[[ xX]\]\s/.test(o);
    if (!hadBox && tickets.some((t) => t !== ticket && mentions(o.replace(/blocked by.*$/i, ""), t))) return false;
    const status = `\`${ticket.status}\``, at = n.indexOf(status, n.indexOf("[["));
    const wanted = says(ticket.status ? without(n, at, status.length) : n);
    const spans = [...o.matchAll(/`([^`]+)`|[A-Za-z][\w-]*/g)].filter((m) => [m[0], m[1]].some((s) => s && (s === ticket.status || statuses.known.includes(s.toLowerCase()))));
    return says(o) === wanted || spans.some((m) => says(o.slice(0, m.index)) === says(n.slice(0, at)) && says(without(o, m.index, m[0].length)) === wanted);
  };
  const oldLines = old.start === -1 ? [] : old.lines.slice(old.start + 1, old.end).filter((l) => !blank(l));
  const nowLines = now.lines.map((l, i) => ({ line: bare(l), end: lineEnd(l), code: now.code[i] })).slice(now.start + 1, now.end).filter((l) => !blank(l.line));
  // A line of its own: a ticket that was not listed, or the status line.
  const isNew = ({ line, code }) => !code && (STATUS_LINE.test(line) || (linked(line) && /^- \[[ x]\] \[\[[^\]|]+\]\](?: · `[^`]+`)?(?: · blocked by (?:\d+|\[\[[^\]]+\]\])(?:, (?:\d+|\[\[[^\]]+\]\]))*)?$/.test(line)));
  for (const line of oldLines) {
    let next;
    do next = nowLines.shift(); while (next && !(same(bare(line), next.line) && (!lineEnd(line) || lineEnd(line) === next.end)) && isNew(next));
    if (!next || !same(bare(line), next.line)) return `its checklist cannot be corrected without changing the line "${bare(line).trim()}"`;
  }
  if (!nowLines.every(isNew)) return "its checklist would gain other text";
  const lines = now.lines.slice(now.start + 1, now.end).map(bare).filter((l, i) => !now.code[now.start + 1 + i]);
  const bad = lines.find(wrong);
  if (bad) return `its checklist would not match the tickets in the line "${bad.trim()}"`;
  return progressIsRight(lines.find((l) => STATUS_LINE.test(l)) || "", tickets, statuses) ? "" : "the status line of its checklist would not match the tickets";
}

// Whether a status line names exactly the finished tickets and, as next, an open one: one that nothing holds, if any.
function progressIsRight(line, tickets, statuses) {
  const [, runs, next] = line.match(/^\*\*Status:\*\* (none|[\d–, ]+) done(?: → \*\*next: (\d+)\*\*)?/) || [];
  if (!runs) return false;
  const numbers = tickets.map((t) => t.number);
  const named = new Set(runs === "none" ? [] : runs.split(", ").flatMap((r) => numbers.slice(numbers.indexOf(r.split("–")[0]), numbers.lastIndexOf(r.split("–").at(-1)) + 1)));
  const open = tickets.filter((t) => !isClosed(t.status, statuses));
  const free = open.filter((t) => !t.waits && !open.some((o) => t.blockers.includes(o.name)));
  return tickets.every((t) => named.has(t.number) || !isDone(t.status, statuses)) && [...named].every((n) => tickets.some((t) => t.number === n && isDone(t.status, statuses)))
    && next === (free[0] || open[0])?.number;
}

module.exports = { isClosed, checklistStatuses, disagrees, alignChecklist, checkChecklist };
