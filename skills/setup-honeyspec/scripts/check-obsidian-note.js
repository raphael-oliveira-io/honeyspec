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
const { IGNORED_DIRS, readNote, frontmatter, withoutFences } = require("./notes");
const { driftWarning, vaultRepos, projectNote, indexCommand } = require("./vault-status");
const { deriveIndexes } = require("./indexes");
const { readHides } = require("./hide");

const IGNORED_NAMES = new Set(["readme.md", "claude.md", "agents.md", "changelog.md", "license.md", "skill.md"]);
const REQUIRED = ["note-type", "project", "tags", "created"];

// What a status means, in lower case: "done" for "**done**", "Done." and "done (PR 12)". With more words it is the whole text.
const statusWord = (status) => (status.match(/^[*_`]*([A-Za-z][\w-]*?)[*_`]*(?=[.!]?[*_`]*$|\s*\()/)?.[1] || status).toLowerCase();

const unquote = (v) => (v || "").replace(/^["']|["']$/g, "").trim();

// The frontmatter fields a note of this type needs: the core ones and the profile's.
const requiredFields = (profile, noteType) => [...REQUIRED, ...((profile?.fields || {})[noteType] || [])];
// An example in a code block is not the note's own line.
const hasBackLine = (text) => /^Back to \[\[.+?\]\]/m.test(withoutFences(text));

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

// Whether a vault-relative path is in this folder of one of the vault's repos, in observe mode.
function inRepoFolder(vault, profile, folder) {
  if (!observes(profile)) return () => false;
  const roots = vaultRepos(vault, entryNote(vault)).map((r) => `${r === "." ? "" : `${r}/`}${folder(profile)}/`.toLowerCase());
  return (rel) => roots.some((r) => rel.toLowerCase().startsWith(r));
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
  const profile = sdd ? loadProfile(sdd, vault) : null;
  const rules = profile?.rules || {};
  const ignored = makeIgnored(vault, rules.ignore || []);

  const rel = path.relative(vault, path.resolve(filePath)).replace(/\\/g, "/");
  if (ignored(rel.toLowerCase())) return null;

  let text;
  try { text = readNote(filePath); } catch { return null; }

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
    const sddTwin = twins.some((n) => {
      // One that cannot be read, such as a broken link, is not a note.
      try { return isSddFile(n, frontmatter(readNote(path.join(vault, n)))); } catch { return inSddFolder(n); }
    });
    if (twins.length) error(`Another ${sddTwin ? "file" : "note"} has the same file name, so [[${name}]] is ambiguous: ${twins.slice(0, 3).join(", ")}. Rename this note.` +
      (sddTwin ? ` Never rename the files of ${profile.name}: it finds them by name.` : ""));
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
      return wikilinkTargets(other).some((t) => (/^\.\.?\//.test(t) ? path.posix.join(path.posix.dirname(n.toLowerCase()), t) === relNoExt : t.includes("/") ? relNoExt.endsWith(t) : plainNameCounts && t === nameLower));
    });
    if (!linked) warning(`No note links to [[${name}]]. Link it from its parent note (for example its row or list item there) in this same change.`);
  }

  // Profile rule: a ticket's `status:` matches its line in the spec's "## Tickets" checklist.
  const tp = rules["ticket-progress"];
  if (tp && noteType === "ticket" && props?.get("status")) {
    for (const t of ticketProgress(filePath, props, tp)) warning(t);
  }

  return { vault, rel, problems, block: conventions.get("hook-mode") === "block" };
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
  const repoDrift = byHand ? "" : driftOnce(filePath, sessionId), index = byHand ? "" : indexOnce(filePath, sessionId);
  const drift = [repoDrift, index].filter(Boolean).join("\n");
  if ((!result || !result.problems.length) && !drift) return null;

  let msg = "", hasError = false, title = repoDrift || !index ? "honeyspec: this repo is out of the vault format" : "honeyspec: an index note is out of date";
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
    const warning = driftWarning(path.dirname(path.resolve(file)), false);
    return warning && firstTime(`${session || "no-session"}\n${warning}`) ? warning : "";
  } catch { return ""; }
}

// Whether this key comes up for the first time, by a marker in the temp folder.
function firstTime(key) {
  const marker = path.join(os.tmpdir(), `honeyspec-drift-${crypto.createHash("sha1").update(key).digest("hex").slice(0, 16)}`);
  if (fs.existsSync(marker)) return false;
  fs.writeFileSync(marker, "");
  return true;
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
    if (!firstTime(`${session || "no-session"}\nindex\n${now}`)) return "";
    return `honeyspec: ${old.map((x) => `[[${path.basename(x.file, ".md")}]]`).join(" and ")} ${old.length > 1 ? "are" : "is"} out of date. ` +
      `When you finish the current ${profile.name} command, not after each edit, run: ${indexCommand(repoDir)}`;
  } catch { return ""; }
}

if (require.main === module) process.exit(main());

module.exports = { check, makeIgnored, vaultNotes, frontmatter, readNote, requiredFields, hasBackLine, statusWord, withoutFences, review, hookReply, contextText };
