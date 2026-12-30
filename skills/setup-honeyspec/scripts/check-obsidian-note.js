#!/usr/bin/env node
// Claude Code PostToolUse hook (Write|Edit): checks a note against the vault's Note-Conventions.
//
// Only acts inside an opt-in vault: an ancestor folder with `.obsidian/` AND `_Hub/Note-Conventions.md`.
// Anywhere else it exits 0 and prints nothing.
//
// Core rules hold for every SDD. The SDD's profile (named by `sdd:` in Note-Conventions' frontmatter)
// adds required fields per note type, folders to ignore, glossary names exempt from unique names, and
// the ticket-progress check. A missing or unknown `sdd:` means core rules only, with one notice.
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
const { IGNORED_DIRS, readNote, frontmatter } = require("./notes");
const { driftWarning } = require("./vault-status");
const { readHides } = require("./hide");
const { linesOf, fenced, labelLine } = require("./lines");

const IGNORED_NAMES = new Set(["readme.md", "claude.md", "agents.md", "changelog.md", "license.md", "skill.md"]);
const REQUIRED = ["note-type", "project", "tags", "created"];

// What a status means, in lower case: "done" for "**done**", "Done." and "done (PR 12)". With more words it is the whole text.
const statusWord = (status) => (status.match(/^[*_`]*([A-Za-z][\w-]*?)[*_`]*(?=[.!]?[*_`]*$|\s*\()/)?.[1] || status).toLowerCase();

const unquote = (v) => (v || "").replace(/^["']|["']$/g, "").trim();

// The frontmatter fields a note of this type needs: the core ones and the profile's.
const requiredFields = (profile, noteType) => [...REQUIRED, ...((profile?.fields || {})[noteType] || [])];
// An example in a code block is not the note's own line.
const hasBackLine = (text) => /^Back to \[\[.+?\]\]/m.test(withoutFences(text));

// The text without its fenced code blocks. A block ends at a line with only its own fence, at least as long.
const withoutFences = (text) => text.replace(/^(`{3,}|~{3,})[\s\S]*?^\1[`~]*[ \t]*$/gm, "");

// Vault-relative, lower-case, forward-slash paths that the checks skip.
function makeIgnored(vault, profileIgnore) {
  let filters = [];
  try {
    const app = JSON.parse(fs.readFileSync(path.join(vault, ".obsidian", "app.json"), "utf8"));
    filters = (app.userIgnoreFilters || []).map((f) => f.replace(/\\/g, "/").toLowerCase());
  } catch {}
  // The entries that hiding a repo's non-note files added are full paths from the vault's root. The user's own folder
  // entries, such as data/, match at any depth.
  const fromRoot = new Set([...readHides(vault).values()].flatMap((h) => h?.excluded || []).map((f) => f.toLowerCase()));
  const subpaths = profileIgnore.map((p) => p.toLowerCase());
  return (relLower) => {
    if (IGNORED_NAMES.has(path.posix.basename(relLower))) return true;
    if (relLower.split("/").slice(0, -1).some((s) => IGNORED_DIRS.has(s))) return true;
    if (subpaths.some((p) => relLower.includes(p))) return true;
    return filters.some((f) => (f.endsWith("/") ? relLower.startsWith(f) || (!fromRoot.has(f) && relLower.includes("/" + f)) : relLower === f));
  };
}

// Every checked note in the vault, as vault-relative paths.
function vaultNotes(vault, ignored) {
  const out = [];
  (function walk(rel) {
    for (const e of fs.readdirSync(path.join(vault, rel), { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) { if (!IGNORED_DIRS.has(e.name.toLowerCase())) walk(r); }
      else if (e.name.toLowerCase().endsWith(".md") && !ignored(r.toLowerCase())) out.push(r);
    }
  })("");
  return out;
}

// Wikilink targets in a note, without alias, heading or .md: `[[a/b#c|d]]` → `a/b`. In a table the bar is written `\|`.
// A link in code is only an example: Obsidian does not follow it, and Note-Conventions has some.
function wikilinkTargets(text) {
  return [...withoutFences(text).replace(/`[^`\n]*`/g, "").matchAll(/\[\[([^\]|#]+)(?:[#|][^\]]*)?\]\]/g)].map((m) => m[1].replace(/\\$/, "").trim().replace(/\.md$/i, "").toLowerCase());
}

// Returns { vault, rel, problems: [{ level: "error" | "warning", text }], block } or null when out of scope.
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
    const relNoExt = rel.replace(/\.md$/i, "").toLowerCase();
    // Several repos' glossaries can share a name, so a plain name only counts for the one at the vault's root,
    // where the plain name is also its full path.
    const plainNameCounts = !exempt.has(nameLower) || !rel.includes("/");
    const linked = notes.some((n) => {
      if (n === rel) return false;
      let other;
      try { other = readNote(path.join(vault, n)); } catch { return false; }
      return wikilinkTargets(other).some((t) => (t.includes("/") ? relNoExt.endsWith(t) : plainNameCounts && t === nameLower));
    });
    if (!linked) warning(`No note links to [[${name}]]. Link it from its parent note (for example its row or list item there) in this same change.`);
  }

  // Profile rule: a ticket's `status:` matches its line in the spec's "## Tickets" checklist.
  const tp = rules["ticket-progress"];
  if (tp && noteType === "ticket" && props?.get("status")) {
    for (const t of ticketProgress(filePath, props, tp)) warning(t);
  }

  // Profile rule: fields the SDD's skills know as body lines (`Status: claimed`) are kept in the frontmatter only.
  if (props && (rules["frontmatter-only"] || []).includes(noteType)) {
    for (const t of bodyFields(text, props, noteType, profile)) warning(t);
  }

  return { vault, rel, problems, block: conventions.get("hook-mode") === "block" };
}

// Whether a body line holds nothing but a value the frontmatter can hold. A line with a remark stays: the conversion of
// existing files leaves those on purpose.
const PLAIN_VALUE = {
  status: (value) => /^[\w-]+$/.test(statusWord(value)),
  "blocked-by": (value) => /^none\b(\s*[-–—(].*)?\.?$/i.test(value) ||
    value.replace(/\.$/, "").split(/\s*,\s*|\s+and\s+/).every((v) => /^(\[\[[^\]]+\]\]|`?#?\d+`?|`?[\w-]*\d+-[\w-]+(\.md)?`?)$/.test(v)),
};

// The body lines, above the first section, that repeat a field this note type has in its frontmatter. The profile's
// `existing.lines` says how the SDD writes each one. Lower down, such a line may be about anything.
function bodyFields(text, props, noteType, profile) {
  const lines = linesOf(text.replace(/^---\n[\s\S]*?\n---(?:\n|$)/, ""));
  const code = fenced(lines);
  const section = lines.findIndex((l, i) => !code[i] && /^#{2,6}\s/.test(l));
  const out = [];
  for (const [field, { label }] of Object.entries(profile.existing?.lines || {})) {
    if (!(profile.fields?.[noteType] || []).includes(field)) continue;
    const line = labelLine(lines, code, section === -1 ? lines.length : section, label);
    // "**Status: claimed**" leaves the closing stars in the value.
    const value = line?.value.replace(/^\*\*|\*\*$/g, "");
    if (!value || !PLAIN_VALUE[field]?.(value)) continue;
    const now = props.has(field) ? `${field}: ${props.get(field)}` : `it has no ${field}: yet`;
    out.push(`The body has "${label}: ${value}", but only the frontmatter counts (${now}). If you just set that line, put its value in the frontmatter first; then remove the line.` +
      (field === "status" && noteType === "ticket" ? " If the status changes, update the spec's checklist too." : ""));
  }
  return out;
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

// What a note check tells the agent about one written file: { msg, title, hasError, block, drift }, or null
// when there is nothing to say. Used by the Claude hook below and by hook.js for the other agents.
function review(filePath, sessionId, byHand = false) {
  const result = check(filePath);
  const drift = byHand ? "" : driftOnce(filePath, sessionId);
  if ((!result || !result.problems.length) && !drift) return null;

  let msg = "", hasError = false, title = "honeyspec: this repo is out of the vault format";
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
  return { msg, title, hasError, block: Boolean(result?.block), drift };
}

const texts = (reviews) => ({
  msg: reviews.map((r) => r.msg).filter(Boolean).join("\n"),
  drift: reviews.map((r) => r.drift).filter(Boolean).join("\n"),
});

// Everything the reviews of one tool call tell the agent, as one text, or "" when there is nothing to say.
function contextText(reviews) {
  const { msg, drift } = texts(reviews.filter(Boolean));
  return msg + (drift ? `${msg ? "\n" : ""}${drift}\n` : "");
}

// The hook's answer for the reviews of the files one tool call wrote: { code, stdout, stderr }. A format error in a
// vault with `hook-mode: block` exits 2 with the problems on stderr; anything else goes back as context with exit 0.
// eventName is the agent's name for the event (PostToolUse in Claude Code and Codex).
function hookReply(reviews, eventName) {
  const all = reviews.filter(Boolean);
  if (!all.length) return { code: 0, stdout: "", stderr: "" };
  const { msg, drift } = texts(all);
  // Drift is never an error: it only rides along when a format error blocks.
  if (all.some((r) => r.block && r.hasError)) return { code: 2, stdout: "", stderr: msg + (drift ? `\n(not blocking) ${drift}\n` : "") };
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

// The vault-format warning for the repo that holds file, once per repo per session (a marker in the temp folder),
// or "". Never throws: a hook that fails here must not hide the note check.
function driftOnce(file, session) {
  try {
    const warning = driftWarning(path.dirname(path.resolve(file)));
    if (!warning) return "";
    const id = crypto.createHash("sha1").update(`${session || "no-session"}\n${warning}`).digest("hex").slice(0, 16);
    const marker = path.join(os.tmpdir(), `honeyspec-drift-${id}`);
    if (fs.existsSync(marker)) return "";
    fs.writeFileSync(marker, "");
    return warning;
  } catch { return ""; }
}

if (require.main === module) process.exit(main());

module.exports = { check, makeIgnored, vaultNotes, frontmatter, readNote, requiredFields, hasBackLine, statusWord, withoutFences, review, hookReply, contextText };
