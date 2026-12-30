// The status history: a ticket's `status-history` lists its status changes as "<status> <YYYY-MM-DD>" items (ADR 0004).
// The agent writes it and the note hook only checks its last item. The profile's `status-history` rule switches the
// check on and names the note types that keep a history.

const path = require("path");
const { statusWord, unquote } = require("./notes");
const { statusAtHead } = require("./done-review");

// The status in the last item of a history, as statusWord gives it, or null when that item is not "<status> <date>".
function lastStatus(history) {
  const m = (history || "").match(/(?:^|[,[])\s*["']?([^"',[\]]+?)\s+\d{4}-\d{2}-\d{2}["']?\s*,?\s*\]?\s*(?:#.*)?$/);
  return m && statusWord(m[1]);
}

// Today on this machine's clock. toISOString gives the UTC day, which can already be tomorrow.
function today() {
  const d = new Date();
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
}

// The warning for a write that changed the note's status since the last commit without adding it to the history, or "".
// checked is what check() in check-obsidian-note.js returned for the note.
function historyWarning(file, { props, profile }) {
  const types = profile?.rules?.["status-history"]?.types || [];
  if (!types.includes((props?.get("note-type") || "").split(/\s/)[0])) return "";
  const status = statusWord(unquote(props.get("status")));
  // Git is asked last: a history that is right needs no comparison.
  if (!status || lastStatus(props.get("status-history")) === status || statusAtHead(file) === status) return "";
  const item = `"${status} ${today()}"`;
  const fix = props.get("status-history") ? `Add ${item} at the end of the list` : `Add \`status-history: [${item}]\` to the frontmatter`;
  return `[[${path.basename(file).replace(/\.md$/i, "")}]] changed to status: ${status}, but its status-history does not end with it. ${fix}. ` +
    "If the status did not change (the ticket was only renamed or converted), leave it.";
}

module.exports = { historyWarning };
