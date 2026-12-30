#!/usr/bin/env node
// Claude Code PostToolUse hook (Write|Edit): checks a note against the vault's Note-Conventions.
//
// Only acts inside an opt-in vault: an ancestor folder with `.obsidian/` AND `_Hub/Note-Conventions.md`.
// Anywhere else it exits 0 and prints nothing.
//
// Core rules hold for every SDD. The SDD's profile (named by `sdd:` in Note-Conventions' frontmatter)
// adds required fields per note type, folders to ignore, glossary names exempt from unique names, and
// the ticket-progress and status-history checks. A missing or unknown `sdd:` means core rules only, with one notice.
//
// Mode: `hook-mode: block` in Note-Conventions' frontmatter turns problems into exit 2 (stderr goes back to
// the agent as a blocking error). Otherwise, the default, problems go back as context and the exit is 0.
// By hand: `node check-obsidian-note.js <note.md>` prints the same and exits 1 when there is a problem.

const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { loadProfile } = require("./profile");
const { findVault } = require("./vault");
const { readNote, frontmatter, statusWord, unquote } = require("./notes");
const { withoutFences, makeIgnored, vaultNotes, wikilinkTargets, pointsTo } = require("./links");
const { driftWarning } = require("./vault-status");
const { doneReview } = require("./done-review");
const { historyWarning } = require("./status-history");

const REQUIRED = ["note-type", "project", "tags", "created"];
// The core note types that need more.
const TYPE_FIELDS = { epic: ["features"] };

// The frontmatter fields a note of this type needs: the core ones and the profile's.
const requiredFields = (profile, noteType) => [...REQUIRED, ...(TYPE_FIELDS[noteType] || []), ...((profile?.fields || {})[noteType] || [])];
// An example in a code block is not the note's own line.
const hasBackLine = (text) => /^Back to \[\[.+?\]\]/m.test(withoutFences(text));

// Returns { vault, rel, problems: [{ level: "error" | "warning", text }], block } or null when out of scope, and what
// the done review needs: the note's props, the profile, and every checked note in the vault.
function check(filePath) {
  if (!filePath || !filePath.toLowerCase().endsWith(".md")) return null;
  const vault = findVault(path.dirname(path.resolve(filePath)));
  if (!vault) return null;

  const conventions = frontmatter(readNote(path.join(vault, "_Hub", "Note-Conventions.md"))) || new Map();
  const sdd = conventions.get("sdd");
  const profile = sdd ? loadProfile(sdd) : null;
  const rules = profile?.rules || {};
  const ignored = makeIgnored(vault, rules.ignore || []);

  const rel = path.relative(vault, path.resolve(filePath)).replace(/\\/g, "/");
  if (ignored(rel.toLowerCase())) return null;

  let text;
  try { text = readNote(filePath); } catch { return null; }

  const problems = [];
  const error = (t) => problems.push({ level: "error", text: t });
  const warning = (t) => problems.push({ level: "warning", text: t });

  if (!profile) {
    const marker = path.join(os.tmpdir(), `honeyspec-${Buffer.from(vault).toString("hex").slice(-40)}.notice`);
    if (!fs.existsSync(marker)) {
      try { fs.writeFileSync(marker, ""); } catch {}
      warning(sdd ? `Note-Conventions names sdd: ${sdd}, but no such profile exists; only core rules are checked.`
        : "Note-Conventions has no sdd: field; only core rules are checked.");
    }
  }

  // 1. Frontmatter
  const props = frontmatter(text);
  let noteType = "";
  let tags = "";
  if (!props) {
    error("Missing YAML frontmatter at the top of the file (between '---' lines).");
  } else {
    noteType = (props.get("note-type") || "").split(/\s/)[0];
    tags = props.get("tags") || "";
    const missing = requiredFields(profile, noteType).filter((k) => !props.has(k));
    if (missing.length) error(`Frontmatter is missing: ${missing.join(", ")}${noteType ? ` (note-type: ${noteType})` : ""}.`);
    if (noteType === "epic" && /^(\[\s*\])?$/.test(props.get("features") ?? "-")) warning("'features' is empty, so the epic shows no tickets. List the feature slug of each spec that serves it.");
    const created = props.get("created");
    if (created && !/^\d{4}-\d{2}-\d{2}$/.test(created)) error(`'created' must be YYYY-MM-DD (it is '${created}').`);
  }

  // 2. Links. The entry note (note-type hub + tag moc) is the root and goes back to nothing.
  const isRootMoc = noteType === "hub" && /\bmoc\b/.test(tags);
  if (!isRootMoc && !hasBackLine(text)) error("Missing the navigation line 'Back to [[Parent Note]]' right below the title.");
  const prose = withoutFences(text).replace(/`[^`\n]*`/g, "");
  const relMdLinks = [...prose.matchAll(/\]\((?!https?:)([^)]+\.md)(#[^)]*)?\)/g)].map((m) => m[1]);
  if (relMdLinks.length) error(`Relative markdown links between notes (use wikilinks [[...]]): ${relMdLinks.slice(0, 5).join(", ")}.`);

  // 3. Unique names, and 4. linked from somewhere. Both read the whole vault.
  const name = path.posix.basename(rel).replace(/\.md$/i, "");
  const nameLower = name.toLowerCase();
  const exempt = new Set((rules["unique-name-exceptions"] || []).map((n) => n.toLowerCase()));
  const notes = vaultNotes(vault, ignored);
  if (!exempt.has(nameLower)) {
    const twins = notes.filter((n) => n !== rel && path.posix.basename(n).replace(/\.md$/i, "").toLowerCase() === nameLower);
    if (twins.length) error(`Another note has the same file name, so [[${name}]] is ambiguous: ${twins.slice(0, 3).join(", ")}. Rename this note.`);
  }
  if (!isRootMoc) {
    // Several repos' glossaries can share a name, so a plain name only counts for the one at the vault's root,
    // where the plain name is also its full path.
    const plainNameCounts = !exempt.has(nameLower) || !rel.includes("/");
    const linked = notes.some((n) => {
      if (n === rel) return false;
      let other;
      try { other = readNote(path.join(vault, n)); } catch { return false; }
      return wikilinkTargets(other).some((t) => (plainNameCounts || t.includes("/")) && pointsTo(t, rel));
    });
    if (!linked) warning(`No note links to [[${name}]]. Link it from its parent note (for example its row or list item there) in this same change.`);
  }

  // Profile rule: a ticket's `status:` matches its line in the spec's "## Tickets" checklist.
  const tp = rules["ticket-progress"];
  if (tp && noteType === "ticket" && props?.get("status")) {
    for (const t of ticketProgress(filePath, props, tp)) warning(t);
  }

  return { vault, rel, problems, block: conventions.get("hook-mode") === "block", props, profile, notes };
}

// rule.done are the statuses whose item is ticked, and rule.closed those whose item may be ticked or not.
function ticketProgress(filePath, props, rule) {
  const ticketsDirName = rule.ticketsDir || "issues";
  const ticketsDir = path.dirname(path.resolve(filePath));
  if (path.basename(ticketsDir).toLowerCase() !== ticketsDirName.toLowerCase()) return [];
  const featureDir = path.dirname(ticketsDir);
  const feature = unquote(props.get("feature")) || path.basename(featureDir);
  const specName = `${feature} - spec`;
  let spec;
  try { spec = readNote(path.join(featureDir, `${specName}.md`)); } catch { return []; }

  const status = unquote(props.get("status"));
  const name = path.basename(filePath).replace(/\.md$/i, "");
  const fix = `Update the checklist in [[${specName}]] in the same change (and the "**Status:** … → **next: NN**" line).`;

  const section = withoutFences(spec).match(/^## Tickets[ \t]*\n([\s\S]*?)(?=^## |(?![\s\S]))/m);
  if (!section) return [`The spec [[${specName}]] has no "## Tickets" section with the ticket checklist. ${fix}`];

  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const line = section[1].split("\n").find((l) => new RegExp(`^\\s*(?:[-*+]|\\d+[.)]) \\[[ xX]\\].*\\[\\[${esc}(\\]\\]|[|#])`).test(l));
  if (!line) return [`The ticket [[${name}]] is not in the "## Tickets" checklist of [[${specName}]]. ${fix}`];

  const out = [];
  const checked = /^\s*(?:[-*+]|\d+[.)]) \[[xX]\]/.test(line);
  const done = (rule.done || []).includes(statusWord(status)), closed = (rule.closed || []).includes(statusWord(status));
  if (done && !checked) out.push(`[[${name}]] has status: ${status}, but its item in the spec is [ ] (should be [x]).`);
  if (!done && !closed && checked) out.push(`[[${name}]] has status: ${status}, but its item in the spec is [x] (should be [ ]).`);
  const shown = (line.match(/\]\][^`\n]*`([^`]+)`/) || [])[1];
  if (shown !== status) out.push(`[[${name}]] has status: ${status}, but the spec shows ${shown ? `\`${shown}\`` : "no status"}.`);
  return out.length ? [...out, fix] : [];
}

// What a note check tells the agent about one written file: { msg, title, hasError, block, drift, done }, or null
// when there is nothing to say. Used by the Claude hook below and by hook.js for the other agents.
function review(filePath, sessionId, byHand = false) {
  const result = check(filePath);
  // Not part of check(), which also runs on files that were only converted.
  const history = byHand || !result ? "" : historyWarning(filePath, result);
  if (history) result.problems.push({ level: "warning", text: history });
  const drift = byHand ? "" : driftOnce(filePath, sessionId);
  const done = byHand || !result ? "" : doneOnce(filePath, result, sessionId);
  if (!result?.problems.length && !drift && !done) return null;

  let msg = "", hasError = false;
  let title = drift ? "honeyspec: this repo is out of the vault format" : `Done review: ${path.basename(filePath)}`;
  if (result && result.problems.length) {
    const { vault, rel, problems } = result;
    hasError = problems.some((p) => p.level === "error");
    const lines = problems.map((p) => `- ${p.level === "error" ? "" : "(warning) "}${p.text}`).join("\n");
    const head = hasError
      ? `Note does not follow ${path.join(vault, "_Hub", "Note-Conventions.md")}: ${rel}`
      : `Note check (${rel}):`;
    msg = `${head}\n${lines}${hasError ? "\nFix the note now." : ""}\n`;
    title = hasError ? `Note ${path.basename(rel)} does not follow the vault conventions` : `Note check: ${path.basename(rel)}`;
  }
  return { msg, title, hasError, block: Boolean(result?.block), drift, done };
}

const texts = (reviews) => ({
  msg: reviews.map((r) => r.msg).filter(Boolean).join("\n"),
  // What the agent should know but never blocks: the drift warning and the done review.
  notes: reviews.flatMap((r) => [r.drift, r.done]).filter(Boolean),
});

// Everything the reviews of one tool call tell the agent, as one text, or "" when there is nothing to say.
function contextText(reviews) {
  const { msg, notes } = texts(reviews.filter(Boolean));
  return [msg, ...notes.map((n) => `${n}\n`)].filter(Boolean).join("\n");
}

// The hook's answer for the reviews of the files one tool call wrote: { code, stdout, stderr }. A format error in a
// vault with `hook-mode: block` exits 2 with the problems on stderr; anything else goes back as context with exit 0.
// eventName is the agent's name for the event (PostToolUse in Claude Code and Codex).
function hookReply(reviews, eventName) {
  const all = reviews.filter(Boolean);
  if (!all.length) return { code: 0, stdout: "", stderr: "" };
  const { msg, notes } = texts(all);
  // Drift and the done review are never errors: they only ride along when a format error blocks.
  if (all.some((r) => r.block && r.hasError)) return { code: 2, stdout: "", stderr: msg + notes.map((n) => `\n(not blocking) ${n}\n`).join("") };
  const title = all.length === 1 ? all[0].title : `Note check: ${all.length} notes`;
  const stdout = JSON.stringify({
    systemMessage: title,
    hookSpecificOutput: { hookEventName: eventName, additionalContext: contextText(all) },
  });
  return { code: 0, stdout, stderr: "" };
}

function main() {
  const byHand = Boolean(process.argv[2]);
  let filePath = process.argv[2], sessionId;
  if (!byHand) {
    try {
      const input = JSON.parse(fs.readFileSync(0, "utf8") || "{}");
      filePath = input?.tool_input?.file_path || input?.tool_response?.filePath;
      sessionId = input?.session_id;
    } catch { return 0; }
  }
  if (!filePath) return 0;
  const r = review(filePath, sessionId, byHand);
  if (!r) return 0;
  if (byHand) { process.stdout.write(r.msg); return 1; }
  const reply = hookReply([r], "PostToolUse");
  if (reply.stderr) process.stderr.write(reply.stderr);
  if (reply.stdout) process.stdout.write(reply.stdout);
  return reply.code;
}

// What make returns, once per key per session (a marker in the temp folder), or "" when it was already said. Never
// throws: a hook that fails here must not hide the note check.
function once(prefix, session, key, make) {
  try {
    const id = crypto.createHash("sha1").update(`${session || "no-session"}\n${key}`).digest("hex").slice(0, 16);
    const marker = path.join(os.tmpdir(), `honeyspec-${prefix}-${id}`);
    if (fs.existsSync(marker)) return "";
    const text = make();
    if (text) fs.writeFileSync(marker, "");
    return text;
  } catch { return ""; }
}

// The vault-format warning for the repo that holds file, once per repo per session.
function driftOnce(file, session) {
  let warning = "";
  try { warning = driftWarning(path.dirname(path.resolve(file))); } catch {}
  return warning && once("drift", session, warning, () => warning);
}

// The done review of the ticket in file (see done-review.js), once per ticket per session.
const doneOnce = (file, result, session) => once("done", session, path.resolve(file), () => doneReview(file, result));

if (require.main === module) process.exit(main());

module.exports = { check, makeIgnored, vaultNotes, frontmatter, readNote, requiredFields, hasBackLine, statusWord, withoutFences, review, hookReply, contextText };
