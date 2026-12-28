// The `## Tickets` section of a converted spec, brought in line with its tickets: one checklist line per ticket with its
// link, status and checkbox, and the status line above them. Text the lines hold besides that stays.
//
// A ticket here is { name, stem, number, status, blockers: [note name], waits }: name is the note's new name, stem the
// old file name without .md, number as written in it. waits says that something outside this spec blocks it, or may.
// Tickets come in order.

const { linesOf, bare, blank, fenced } = require("./convert-text");

const CLOSED = new Set(["done", "wontfix"]);
const isClosed = (status) => CLOSED.has(status);

// Where the section is, as { lines, start, end }: start is the heading's line, end the first line after the section.
function findSection(text) {
  const lines = linesOf(text);
  const code = fenced(lines);
  const start = lines.findIndex((l, i) => !code[i] && /^## Tickets\s*$/.test(l));
  if (start === -1) return { lines, code, start: -1, end: -1 };
  const after = lines.findIndex((l, i) => i > start && !code[i] && /^##?\s/.test(l));
  return { lines, code, start, end: after === -1 ? lines.length : after };
}

// A checklist line as { ticket, bullet, checked, box, before, link, after, shown, statusAt }, or null when it is about no
// ticket. shown is the status it gives, and statusAt where that is in `after`.
function readItem(line, tickets, known) {
  const m = line.match(/^(\s*[-*]\s+)(?:\[([ xX])\]\s+)?(.*)$/);
  if (!m) return null;
  const [, bullet, box, rest] = m;
  let ticket, before = "", link, after;

  // "01-form", "01" or either in backticks, not a link yet.
  const plain = rest.match(/^(`?)([\w.-]+)\1(?![\w-])/);
  ticket = plain && (tickets.find((t) => t.stem === plain[2]) || one(tickets.filter((t) => t.number === plain[2])));
  if (ticket) {
    link = `[[${ticket.name}|${plain[0]}]]`;
    after = rest.slice(plain[0].length);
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

  const quoted = after.match(/^(\**\s*(?:[·:,–—-]\s*)?)`([^`]+)`/);
  const word = after.match(/^(\**\s*[·:,–—-]\s*)([A-Za-z][\w-]*)(?=\s*(?:[·(,]|$))/);
  const found = quoted || (word && known.includes(word[2]) ? word : null);
  return {
    ticket, bullet, checked: /x/i.test(box || ""), box, before, link, after,
    shown: found?.[2], statusAt: found && { start: found[1].length, end: found[0].length },
  };
}
const one = (list) => (list.length === 1 ? list[0] : undefined);

// What a spec's checklist says of each ticket, by ticket name: { status, text }. A ticked line with no status means done.
function checklistStatuses(text, tickets, known) {
  const { lines, code, start, end } = findSection(text);
  const out = new Map();
  for (let i = start + 1; i < end; i++) {
    const item = !code[i] && readItem(bare(lines[i]), tickets, known);
    if (!item || out.has(item.ticket.name)) continue;
    out.set(item.ticket.name, {
      status: item.shown || (item.checked ? "done" : undefined),
      checked: item.checked,
      text: `[${item.checked ? "x" : " "}]${item.shown ? ` ${item.shown}` : ""}`,
    });
  }
  return out;
}

// Whether a checklist entry says something else than the ticket's own status.
function disagrees(entry, status) {
  if (entry.status && entry.status !== status) return true;
  return status === "done" ? !entry.checked : entry.checked && !CLOSED.has(status);
}

function alignItem(item) {
  const { status } = item.ticket;
  const box = status === "done" ? (item.checked ? item.box : "x") : status === "wontfix" ? item.box || " " : " ";
  let after = item.after;
  if (item.shown !== status || after[item.statusAt.end - 1] !== "`") {
    const stars = after.match(/^\**/)[0];
    after = item.statusAt
      ? `${after.slice(0, item.statusAt.start)}\`${status}\`${after.slice(item.statusAt.end)}`
      : `${stars} · \`${status}\`${after.slice(stars.length)}`;
  }
  return `${item.bullet}[${box}] ${item.before}${item.link}${after}`;
}

function newItem(ticket, tickets) {
  const blockers = ticket.blockers.map((b) => tickets.find((t) => t.name === b)?.number || `[[${b}]]`);
  return `- [${ticket.status === "done" ? "x" : " "}] [[${ticket.name}]] · \`${ticket.status}\`${blockers.length ? ` · blocked by ${blockers.join(", ")}` : ""}`;
}

// "**Status:** 01–02, 04 done → **next: 03**". Next is the first open ticket that nothing blocks.
function statusLine(tickets) {
  const runs = [];
  let last = -2;
  tickets.forEach((t, i) => {
    if (t.status !== "done") return;
    if (last === i - 1) runs.at(-1)[1] = t.number;
    else runs.push([t.number]);
    last = i;
  });
  const done = runs.length ? runs.map((r) => r.join("–")).join(", ") : "none";
  const open = tickets.filter((t) => !CLOSED.has(t.status));
  const next = open.find((t) => !t.waits && !t.blockers.some((b) => open.some((o) => o.name === b))) || open[0];
  return `**Status:** ${done} done${next ? ` → **next: ${next.number}**` : ""}`;
}

// The spec's text with its section created or brought in line.
function alignChecklist(text, tickets, known) {
  if (!tickets.length) return text;
  const eol = /^[^\n]*\r\n/.test(text) ? "\r\n" : "\n";
  const { lines, code, start, end } = findSection(text);
  if (start === -1) {
    const gap = text.endsWith("\n") ? eol : eol + eol;
    return `${text}${gap}${["## Tickets", "", statusLine(tickets), "", ...tickets.map((t) => newItem(t, tickets))].join(eol)}${eol}`;
  }

  // The section as blocks: each checklist line about a ticket with the lines that belong to it, and every other line.
  const body = [];
  let hasStatus = false;
  for (let i = start + 1; i < end; i++) {
    const line = bare(lines[i]);
    const item = !code[i] && readItem(line, tickets, known);
    const status = !code[i] && !hasStatus && line.match(/^\*\*Status:\*\*\s*(?:(?:none|all|[\d–, -]+) done(?:\s*→\s*\*\*next:[^*]*\*\*)?)?\s*(.*)$/);
    if (item) body.push({ text: alignItem(item), index: tickets.indexOf(item.ticket) });
    else if (status) {
      hasStatus = true;
      const rest = status[1];
      body.push({ text: statusLine(tickets) + (rest ? (/^[(,.;·]/.test(rest) ? " " : " · ") + rest : "") });
    } else body.push({ text: line, index: /^\s+\S/.test(line) ? body.at(-1)?.index : undefined });
  }
  tickets.forEach((ticket, index) => {
    if (body.some((b) => b.index === index)) return;
    const added = { text: newItem(ticket, tickets), index };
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
  if (!hasStatus) body.unshift({ text: "" }, { text: statusLine(tickets) }, ...(body.length && blank(body[0].text) ? [] : [{ text: "" }]));

  // Where the section was the end of the text, the last line keeps ending as it did.
  const heading = lines[start].endsWith("\n") ? lines[start] : lines[start] + eol;
  const section = body.map((b) => b.text + eol).join("");
  const noBreak = end === lines.length && !lines.at(-1).endsWith("\n");
  return lines.slice(0, start).join("") + heading + (noBreak ? section.slice(0, -eol.length) : section) + lines.slice(end).join("");
}

// Compares the spec before and after alignChecklist without relying on it: outside the section nothing changes, and the
// only words that may leave the section are statuses and the status line's own. Returns what is wrong, or "".
function checkChecklist(before, after, tickets, known) {
  const old = findSection(before), now = findSection(after);
  if (old.start === -1) return after.startsWith(before) ? "" : "its text would change outside the checklist";
  const outside = (s) => s.lines.slice(0, s.start).join("") + "\0" + s.lines.slice(s.end).join("");
  if (outside(old) !== outside(now)) return "its text would change outside the checklist";
  const words = (text) => text.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").match(/[\p{L}\p{N}]+/gu) || [];
  const section = (s) => s.lines.slice(s.start, s.end).join("");
  const left = words(section(now));
  const statuses = [...checklistStatuses(before, tickets, known).values()].map((e) => e.text).join(" ");
  const mayLeave = new Set(words(`none all done next ${statuses} ${known.join(" ")} ${tickets.map((t) => t.number).join(" ")}`));
  for (const word of words(section(old))) {
    const at = left.indexOf(word);
    if (at !== -1) left.splice(at, 1);
    else if (!mayLeave.has(word)) return `its checklist cannot be corrected without losing text ("${word}")`;
  }
  return "";
}

module.exports = { isClosed, checklistStatuses, disagrees, alignChecklist, checkChecklist };
