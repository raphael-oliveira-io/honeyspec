// Reads what blocks a ticket from the text of its blocker line. Only plain numbers of the ticket's own feature are
// certain. Any other part is an open item with an id, and it becomes a link only when an answer names its ticket.
//
// A ticket here is { to, match: { feature, number } }: to is the note's path after the conversion.

const path = require("path");

const noteName = (rel) => path.posix.basename(rel).replace(/\.md$/i, "");
const words = (text) => (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).map((w) => w.replace(/^0+(?=\d)/, ""));

// "<item>=<ticket>[, <ticket>...]; <item>=none" as { answers: Map of item id to ticket texts, wrong: [reason] }.
// "none" gives an empty list: the text names no ticket.
function parseAnswers(text = "") {
  const answers = new Map(), wrong = [];
  for (const entry of text.split(";").map((e) => e.trim()).filter(Boolean)) {
    const at = entry.lastIndexOf("=");
    const names = entry.slice(at + 1).split(",").map((n) => n.trim()).filter(Boolean);
    if (at < 1 || !names.length) wrong.push(`${entry}: not written as <item>=<ticket>`);
    else answers.set(entry.slice(0, at).trim(), names.length === 1 && names[0].toLowerCase() === "none" ? [] : names);
  }
  return { answers, wrong };
}

// The tickets a text names: by the note's name, or by feature and number, as in "login-01".
function findTickets(text, tickets) {
  const exact = tickets.filter((t) => noteName(t.to).toLowerCase() === text.toLowerCase());
  if (exact.length) return exact;
  const m = text.match(/^(.+)-(\d+)$/);
  return m ? tickets.filter((t) => t.match.feature === m[1] && Number(t.match.number) === Number(m[2])) : [];
}

// Why some answers cannot be used: items is every item of the plan, open or answered.
function wrongAnswers(answers, items, tickets) {
  const wrong = [];
  for (const [id, names] of answers) {
    if (!items.has(id)) { wrong.push(`${id}: there is no open item with this id`); continue; }
    for (const name of names) {
      const found = findTickets(name, tickets);
      if (!found.length) wrong.push(`${id}: there is no ticket ${name}`);
      else if (found.length > 1) wrong.push(`${id}: ${name} fits more than one ticket: ${found.map((t) => noteName(t.to)).join(", ")}`);
      else if (noteName(found[0].to) === id.replace(/\.\d+$/, "")) wrong.push(`${id}: a ticket cannot block itself`);
    }
  }
  return wrong;
}

// value: the text after the label, or a whole blocker section's heading (section: true). note: the ticket's new name.
// Returns { links: [note name], stays, open: [{ id, text }], guesses: [{ id, text, blockers }] }, where stays says that
// the text holds something the links do not, so it must be kept.
function readBlockers(value, { section, note, feature, tickets, none, answers }) {
  const text = value.replace(/\.$/, "");
  const links = [], open = [], guesses = [];
  if (!section && none.some((n) => n.toLowerCase() === text.toLowerCase())) return { links, stays: false, open, guesses };
  let stays = Boolean(section);
  // Commas inside parentheses belong to an explanation.
  (section ? [value] : text.split(/[,;](?![^(]*\))/)).map((p) => p.trim()).forEach((part, i) => {
    const number = !section && part.match(/^#?(\d+)$/)?.[1];
    const same = number ? tickets.filter((t) => t.match.feature === feature && Number(t.match.number) === Number(number)) : [];
    if (same.length === 1 && noteName(same[0].to) !== note) { links.push(noteName(same[0].to)); return; }

    const id = `${note}.${i + 1}`;
    const found = answers.get(id)?.map((name) => findTickets(name, tickets));
    if (!found || found.some((f) => f.length !== 1)) { open.push({ id, text: part }); stays = true; return; }
    const blockers = found.map(([t]) => noteName(t.to));
    links.push(...blockers);
    guesses.push({ id, text: part, blockers });
    const named = new Set(words(blockers.join(" ")));
    if (!blockers.length || words(part).some((w) => !named.has(w))) stays = true;
  });
  return { links: [...new Set(links)], stays, open, guesses };
}

module.exports = { noteName, parseAnswers, wrongAnswers, readBlockers };
