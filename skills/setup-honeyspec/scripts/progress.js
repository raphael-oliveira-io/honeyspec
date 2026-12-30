// The profile rule `ticket-progress`: a ticket's `status:` matches its line in the spec's "## Tickets" checklist. Shared by
// the note check, for the ticket just written, and the done review, for every ticket of the repo.

const path = require("path");
const { readNote, statusWord, unquote } = require("./notes");
const { withoutFences } = require("./links");

// Compares a ticket with its line in the spec's checklist: { spec, problems } with the spec's name and the problems, or
// null without a spec to compare with. noSection: the spec has no "## Tickets" section, which is then the only problem.
// rule.done are the statuses whose item is ticked, and rule.closed those whose item may be ticked or not.
// source says where the spec is read from (see DISK in check-obsidian-note.js).
function ticketProgress(filePath, props, rule, source = { read: readNote }) {
  const ticketsDirName = rule.ticketsDir || "issues";
  const ticketsDir = path.dirname(path.resolve(filePath));
  if (path.basename(ticketsDir).toLowerCase() !== ticketsDirName.toLowerCase()) return null;
  const featureDir = path.dirname(ticketsDir);
  const feature = unquote(props.get("feature")) || path.basename(featureDir);
  const specName = `${feature} - spec`;
  let spec;
  try { spec = source.read(path.join(featureDir, `${specName}.md`)); } catch { return null; }

  const status = unquote(props.get("status"));
  const name = path.basename(filePath).replace(/\.md$/i, "");

  const section = withoutFences(spec).match(/^## Tickets[ \t]*\n([\s\S]*?)(?=^## |(?![\s\S]))/m);
  if (!section) return { spec: specName, problems: [`The spec [[${specName}]] has no "## Tickets" section with the ticket checklist.`], noSection: true };

  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const line = section[1].split("\n").find((l) => new RegExp(`^\\s*(?:[-*+]|\\d+[.)]) \\[[ xX]\\].*\\[\\[${esc}(\\]\\]|[|#])`).test(l));
  if (!line) return { spec: specName, problems: [`The ticket [[${name}]] is not in the "## Tickets" checklist of [[${specName}]].`] };

  const out = [];
  const checked = /^\s*(?:[-*+]|\d+[.)]) \[[xX]\]/.test(line);
  const done = (rule.done || []).includes(statusWord(status)), closed = (rule.closed || []).includes(statusWord(status));
  if (done && !checked) out.push(`[[${name}]] has status: ${status}, but its item in the spec is [ ] (should be [x]).`);
  if (!done && !closed && checked) out.push(`[[${name}]] has status: ${status}, but its item in the spec is [x] (should be [ ]).`);
  const shown = (line.match(/\]\][^`\n]*`([^`]+)`/) || [])[1];
  if (shown !== status) out.push(`[[${name}]] has status: ${status}, but the spec shows ${shown ? `\`${shown}\`` : "no status"}.`);
  return { spec: specName, problems: out };
}

module.exports = { ticketProgress };
