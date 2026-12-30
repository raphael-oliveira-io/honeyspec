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
// In observe mode the SDD's own files are not notes, so nothing is asked of them: markdown in the SDD's folder (see
// sddFolder in profile.js) without `note-type`. What has a `note-type` there is a note like any other.
//
// Mode: `hook-mode: block` in Note-Conventions' frontmatter turns problems into exit 2 (stderr goes back to
// the agent as a blocking error). Otherwise, the default, problems go back as context and the exit is 0.
// By hand: `node check-obsidian-note.js <note.md>` prints the same and exits 1 when there is a problem.

const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { loadProfile, vaultSdd, observes, sddFolder, CUSTOM } = require("./profile");
const { findVault, entryNote } = require("./vault");
const { readNote, frontmatter, listOf, statusWord, unquote } = require("./notes");
const { withoutFences, makeIgnored, vaultNotes, wikilinkTargets, pointsTo } = require("./links");
const { driftWarning, vaultRepos, projectNote, indexCommand } = require("./vault-status");
const { deriveIndexes } = require("./indexes");
const { ticketProgress } = require("./progress");
const { doneReview, sweepText } = require("./done-review");
const { historyWarning } = require("./status-history");
const { proposalText } = require("./modules");
const { linesOf, fenced, labelLine } = require("./lines");

const REQUIRED = ["note-type", "project", "tags", "created"];
// What the core note types need besides that. An epic lists the features that serve it, and a module note the folders it covers.
const REQUIRED_BY_TYPE = { epic: ["features"], module: ["code"] };

// The frontmatter fields a note of this type needs: the core ones and the profile's.
const requiredFields = (profile, noteType) => [...REQUIRED, ...(REQUIRED_BY_TYPE[noteType] || []), ...((profile?.fields || {})[noteType] || [])];
// An example in a code block is not the note's own line.
const hasBackLine = (text) => /^Back to \[\[.+?\]\]/m.test(withoutFences(text));

// Whether a vault-relative path is in this folder of one of the vault's repos, in observe mode.
function inRepoFolder(vault, profile, folder) {
  if (!observes(profile)) return () => false;
  const roots = vaultRepos(vault, entryNote(vault)).map((r) => `${r === "." ? "" : `${r}/`}${folder(profile)}/`.toLowerCase());
  return (rel) => roots.some((r) => rel.toLowerCase().startsWith(r));
}

// Where the check reads notes from: the disk, or what a commit will hold (see validation.js). Settings always come from disk.
const DISK = { has: () => true, read: readNote };

// Returns { vault, rel, problems: [{ level: "error" | "warning", text }], block } or null when out of scope, and what
// the done review needs: the note's props, the profile, and every checked note in the vault.
function check(filePath, source = DISK) {
  if (!filePath || !filePath.toLowerCase().endsWith(".md")) return null;
  const vault = findVault(path.dirname(path.resolve(filePath)));
  if (!vault) return null;

  const conventions = frontmatter(readNote(path.join(vault, "_Hub", "Note-Conventions.md"))) || new Map();
  const sdd = conventions.get("sdd");
  const profile = sdd ? loadProfile(sdd, vault) : null;
  const rules = profile?.rules || {};
  const ignored = makeIgnored(vault, rules.ignore || []);

  const rel = path.relative(vault, path.resolve(filePath)).replace(/\\/g, "/");
  if (ignored(rel.toLowerCase())) return null;

  let text;
  try { text = source.read(path.resolve(filePath)); } catch { return null; }

  const inSddFolder = inRepoFolder(vault, profile, sddFolder);
  const props = frontmatter(text);
  const isSddFile = (r, p) => inSddFolder(r) && !p?.has("note-type");
  if (isSddFile(rel, props)) return null;
  // Without the vault's own profile nobody knows which files are the SDD's.
  if (sdd === CUSTOM && !profile && !props?.has("note-type")) return null;

  const problems = [];
  const error = (t) => problems.push({ level: "error", text: t });
  const warning = (t) => problems.push({ level: "warning", text: t });

  if (!profile) {
    const marker = path.join(os.tmpdir(), `honeyspec-${Buffer.from(vault).toString("hex").slice(-40)}.notice`);
    if (!fs.existsSync(marker)) {
      try { fs.writeFileSync(marker, ""); } catch {}
      warning(sdd === CUSTOM ? "_Hub/profile.json is missing or cannot be used, so only files with note-type are checked. Tell the user."
        : sdd ? `Note-Conventions names sdd: ${sdd}, but no such profile exists; only core rules are checked.`
        : "Note-Conventions has no sdd: field; only core rules are checked.");
    }
  }

  // 1. Frontmatter
  let noteType = "";
  let tags = "";
  if (!props) {
    error("Missing YAML frontmatter at the top of the file (between '---' lines).");
  } else {
    noteType = (props.get("note-type") || "").split(/\s/)[0];
    tags = props.get("tags") || "";
    const missing = requiredFields(profile, noteType).filter((k) => !props.has(k) || (k === "code" && !listOf(props.get(k)).length));
    if (missing.length) error(`Frontmatter is missing: ${missing.join(", ")}${noteType ? ` (note-type: ${noteType})` : ""}.`);
    if (noteType === "epic" && /^(\[\s*\])?$/.test(props.get("features") ?? "-")) warning(observes(profile)
      ? "'features' is empty, so the epic shows no progress. List the name of the index note of each feature that serves it, <project> - <feature>."
      : "'features' is empty, so the epic shows no tickets. List the feature slug of each spec that serves it.");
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
  const notes = vaultNotes(vault, ignored).filter((n) => source.has(path.join(vault, n)));
  if (!exempt.has(nameLower)) {
    const twins = notes.filter((n) => n !== rel && path.posix.basename(n).replace(/\.md$/i, "").toLowerCase() === nameLower);
    const sddTwin = twins.some((n) => {
      // One that cannot be read, such as a broken link, is not a note.
      try { return isSddFile(n, frontmatter(source.read(path.join(vault, n)))); } catch { return inSddFolder(n); }
    });
    if (twins.length) error(`Another ${sddTwin ? "file" : "note"} has the same file name, so [[${name}]] is ambiguous: ${twins.slice(0, 3).join(", ")}. Rename this note.` +
      (sddTwin ? ` Never rename the files of ${profile.name}: it finds them by name.` : ""));
  }
  if (!isRootMoc) {
    // Several repos' glossaries can share a name, so a plain name only counts for the one at the vault's root,
    // where the plain name is also its full path.
    const plainNameCounts = !exempt.has(nameLower) || !rel.includes("/");
    const linked = notes.some((n) => {
      if (n === rel) return false;
      let other;
      try { other = source.read(path.join(vault, n)); } catch { return false; }
      return wikilinkTargets(other, n).some((t) => (plainNameCounts || t.includes("/")) && pointsTo(t, rel));
    });
    if (!linked) warning(`No note links to [[${name}]]. Link it from its parent note (for example its row or list item there) in this same change.`);
  }

  // In observe mode an epic's view finds each feature by the exact name of its index note.
  if (noteType === "epic" && observes(profile)) {
    const listed = ((props.get("features") || "").replace(/^\[(.*)\]$/, "$1").match(/"[^"]*"|'[^']*'|[^,]+/g) || []).map(unquote).filter(Boolean);
    const isIndex = (n) => { try { return frontmatter(source.read(path.join(vault, n)))?.get("note-type") === "index"; } catch { return false; } };
    const unknown = listed.filter((f) => !notes.some((n) => path.posix.basename(n) === `${f}.md` && isIndex(n)));
    if (unknown.length) warning(`'features' lists ${unknown.map((f) => `"${f}"`).join(", ")}, and no index note has exactly that name, so the epic does not show it. ` +
      "Use the index's name, <project> - <feature>, with the same capitals.");
  }

  // Profile rule: a ticket's `status:` matches its line in the spec's "## Tickets" checklist.
  const tp = rules["ticket-progress"];
  if (tp && noteType === "ticket" && props?.get("status")) {
    const progress = ticketProgress(filePath, props, tp, source);
    for (const t of progress?.problems || []) warning(t);
    if (progress?.problems.length) warning(`Update the checklist in [[${progress.spec}]] in the same change (and the "**Status:** … → **next: NN**" line).`);
  }

  // Profile rule: fields the SDD's skills know as body lines (`Status: claimed`) are kept in the frontmatter only.
  if (props && (rules["frontmatter-only"] || []).includes(noteType)) {
    for (const t of bodyFields(text, props, noteType, profile)) warning(t);
  }

  return { vault, rel, problems, block: conventions.get("hook-mode") === "block", props, profile, notes };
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

// What a note check tells the agent about one written file: { file, msg, title, hasError, block, drift, done },
// or null when there is nothing to say. done is what doneReview returns with the module proposal, or "". Used by the Claude hook below, by hook.js for the other agents and by validation.js at commit.
function review(filePath, sessionId, byHand = false, source = DISK) {
  const result = check(filePath, source);
  // Not part of check(), which also runs on files that were only converted.
  const history = byHand || !result ? "" : historyWarning(filePath, result);
  if (history) result.problems.push({ level: "warning", text: history });
  const repoDrift = byHand ? "" : driftOnce(filePath, sessionId), index = byHand ? "" : indexOnce(filePath, sessionId);
  const drift = [repoDrift, index].filter(Boolean).join("\n");
  const done = byHand || !result ? "" : doneOnce(filePath, result, sessionId);
  if (!result?.problems.length && !drift && !done) return null;

  let msg = "", hasError = false;
  let title = repoDrift ? "honeyspec: this repo is out of the vault format"
    : index ? "honeyspec: an index note is out of date" : `Done review: ${path.basename(filePath)}`;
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
  return { file: path.resolve(filePath), msg, title, hasError, block: Boolean(result?.block), drift, done };
}

const texts = (reviews) => ({
  msg: reviews.map((r) => r.msg).filter(Boolean).join("\n"),
  // What the agent should know but never blocks: the drift warning and the done review.
  // Reviews of the same repo share one sweep.
  notes: [...reviews.flatMap((r) => [r.drift, r.done && r.done.text, r.done && r.done.proposal]), sweepText(reviews)].filter(Boolean),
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

const markerFile = (prefix, session, key) => path.join(os.tmpdir(),
  `honeyspec-${prefix}-${crypto.createHash("sha1").update(`${session || "no-session"}\n${key}`).digest("hex").slice(0, 16)}`);

// What make returns, once per key per session (a marker in the temp folder), or "" when it was already said. Never
// throws: a hook that fails here must not hide the note check.
function once(prefix, session, key, make) {
  try {
    const marker = markerFile(prefix, session, key);
    if (fs.existsSync(marker)) return "";
    const text = make();
    if (text) fs.writeFileSync(marker, "");
    return text;
  } catch { return ""; }
}

// The vault-format warning for the repo that holds file, once per repo per session.
function driftOnce(file, session) {
  let warning = "";
  try { warning = driftWarning(path.dirname(path.resolve(file)), false); } catch {}
  return warning && once("drift", session, warning, () => warning);
}

// The warning that the write of file left its feature's index note, or the project's, out of date, in observe mode, or "".
// An SDD ticks its tasks one by one, so it comes once per session until the index is written again. Never throws.
function indexOnce(file, session) {
  try {
    file = path.resolve(file);
    const vault = findVault(path.dirname(file));
    const profile = vault && loadProfile(vaultSdd(vault) || "", vault);
    if (!observes(profile)) return "";
    const rel = path.relative(vault, file).split(path.sep).join("/");
    if (!inRepoFolder(vault, profile, (p) => p.features.folder)(rel)) return "";
    const inRepo = (r) => r === "." || rel.toLowerCase().startsWith(`${r}/`.toLowerCase());
    const repoDir = path.join(vault, vaultRepos(vault, entryNote(vault)).filter(inRepo).sort((a, b) => b.length - a.length)[0]);
    const note = projectNote(repoDir);
    if (!note?.project) return "";
    const feature = path.relative(path.join(repoDir, profile.features.folder), file).split(path.sep)[0];
    const old = deriveIndexes(repoDir, profile, { project: note.project, note: note.name })
      .filter((x) => (x.state === "missing" || x.state === "stale") && (!x.feature || x.feature === feature));
    if (!old.length) return "";
    const now = old.map((x) => `${x.file}\n${x.state === "missing" ? "" : fs.statSync(x.from).mtimeMs}`).join("\n");
    return once("index", session, now, () => `honeyspec: ${old.map((x) => `[[${path.basename(x.file, ".md")}]]`).join(" and ")} ${old.length > 1 ? "are" : "is"} out of date. ` +
      `When you finish the current ${profile.name} command, not after each edit, run: ${indexCommand(repoDir)}`);
  } catch { return ""; }
}

// The done review of the ticket in file (see done-review.js), once per ticket per session. It proposes a module note for
// each folder only once per session.
const doneOnce = (file, result, session) => once("done", session, path.resolve(file), () => {
  const done = doneReview(file, result);
  // A folder from a merge can be another ticket's work, so it counts as proposed for that merge only.
  const marker = (folder, merge) => markerFile("module", session, path.join(result.vault, done.modules.repo, folder) + (merge && `\n${merge}`));
  const proposed = (f) => ["", done.modules.merge].some((m) => fs.existsSync(marker(f, m)));
  return done && { ...done, proposal: done.modules ? proposalText(done.modules, proposed, (f) => fs.writeFileSync(marker(f, done.modules.merge), "")) : "" };
});

if (require.main === module) process.exit(main());

module.exports = { check, makeIgnored, vaultNotes, frontmatter, readNote, requiredFields, hasBackLine, statusWord, withoutFences, review, hookReply, contextText };
