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

const isDone = (status, statuses) => statuses.done.includes((status || "").toLowerCase());
const isClosed = (status, statuses) => isDone(status, statuses) || statuses.closed.includes((status || "").toLowerCase());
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

// A checklist line as { ticket, bullet, checked, box, before, link, after, shown, statusAt }, or null when it is about no
// ticket. shown is the status it gives, and statusAt where that is in `after`.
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

  // Any other code span is text of the line's own, not a status.
  const isStatus = (s) => statuses.known.includes(s.toLowerCase()) || s === ticket.status;
  const quoted = after.match(/^(\**\s*(?:[·:,–—-]\s*)?)`([^`]+)`/);
  const word = after.match(/^(\**\s*[·:,–—-]\s*)([A-Za-z][\w-]*)(?=\s*(?:[·(,]|$))/);
  const found = [quoted, word].find((f) => f && isStatus(f[2]));
  return {
    ticket, bullet, checked: /x/i.test(box || ""), box, before, link, after,
    shown: found && (found[2] === ticket.status ? found[2] : found[2].toLowerCase()), statusAt: found && { start: found[1].length, end: found[0].length },
  };
}
const one = (list) => (list.length === 1 ? list[0] : undefined);

// What a spec's checklist says of each ticket, by ticket name: { status, text }. A ticked line with no status means done.
function checklistStatuses(text, tickets, statuses) {
  const { lines, code, start, end } = findSection(text);
  const out = new Map();
  for (let i = start + 1; i < end; i++) {
    const item = !code[i] && readItem(bare(lines[i]), tickets, statuses);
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
function disagrees(entry, status, statuses) {
  if (entry.status && entry.status !== status) return true;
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
  const { lines, code, start, end } = findSection(text);
  if (start === -1) {
    const gap = text.endsWith("\n") ? eol : eol + eol;
    return `${text}${gap}${["## Tickets", "", statusLine(tickets, statuses), "", ...tickets.map((t) => newItem(t, tickets, statuses))].join(eol)}${eol}`;
  }

  // The section as blocks: each checklist line about a ticket with the lines that belong to it, and every other line.
  const body = [];
  let hasStatus = false;
  for (let i = start + 1; i < end; i++) {
    const line = bare(lines[i]);
    const lineBreak = lineEnd(lines[i]);
    const item = !code[i] && readItem(line, tickets, statuses);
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

// Compares the spec before and after alignChecklist without relying on it: outside the section nothing changes, inside it
// every line that is about no ticket is still there, in order and with its ending, and the only words that may leave are
// statuses and the status line's own. Returns what is wrong, or "".
function checkChecklist(before, after, tickets, statuses) {
  const old = findSection(before), now = findSection(after);
  if (old.start === -1) return after.startsWith(before) ? "" : "its text would change outside the checklist";
  const outside = (s) => s.lines.slice(0, s.start).join("") + "\0" + s.lines.slice(s.end).join("");
  if (outside(old) !== outside(now)) return "its text would change outside the checklist";
  const others = (s) => s.lines.slice(s.start + 1, s.end).filter((l, i) => s.code[s.start + 1 + i] || !(readItem(bare(l), tickets, statuses) || STATUS_LINE.test(bare(l))));
  const stillThere = others(now).map((l) => l.trimEnd() + lineEnd(l));
  for (const line of others(old)) {
    if (blank(line)) continue;
    const at = stillThere.findIndex((l) => bare(l) === bare(line).trimEnd() && (lineEnd(l) === lineEnd(line) || !lineEnd(line)));
    if (at === -1) return `its checklist cannot be corrected without changing the line "${bare(line).trim()}"`;
    stillThere.splice(0, at + 1);
  }
  const words = (text) => text.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").match(/[\p{L}\p{N}]+/gu) || [];
  const section = (s) => s.lines.slice(s.start, s.end).join("");
  const left = words(section(now));
  const said = [...checklistStatuses(before, tickets, statuses).values()].map((e) => e.text).join(" ");
  const mayLeave = new Set(words(`none all done next ${said} ${statuses.known.join(" ")} ${tickets.map((t) => t.number).join(" ")}`));
  for (const word of words(section(old))) {
    const at = left.indexOf(word);
    if (at !== -1) left.splice(at, 1);
    else if (!mayLeave.has(word.toLowerCase())) return `its checklist cannot be corrected without losing text ("${word}")`;
  }
  return "";
}

module.exports = { isClosed, checklistStatuses, disagrees, alignChecklist, checkChecklist };
