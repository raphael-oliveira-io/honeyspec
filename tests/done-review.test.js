// Runs the note hook as the agents do after a write that moves a ticket to done, in vaults whose repos have git history.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { SCRIPTS, makeVault, commitAll } = require("./vault-helpers");

let sessions = 0;
const newSession = () => `done-review-${process.pid}-${Date.now()}-${++sessions}`;
const DAY = "2026-12-30";

function run(script, args, input) {
  return spawnSync(process.execPath, [path.join(SCRIPTS, script), ...args], { input: input && JSON.stringify(input), encoding: "utf8" });
}

// What the hook tells the agent after a write ("" when nothing), and its exit code.
function afterWrite(file, session = newSession()) {
  const r = run("check-obsidian-note.js", [], { session_id: session, hook_event_name: "PostToolUse", tool_input: { file_path: file } });
  const out = r.stdout ? JSON.parse(r.stdout) : null;
  return { context: out?.hookSpecificOutput.additionalContext || "", title: out?.systemMessage, stderr: r.stderr, status: r.status };
}

function write(vault, rel, text) {
  const file = path.join(vault, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return file;
}

function edit(vault, rel, change) {
  const file = path.join(vault, rel);
  fs.writeFileSync(file, change(fs.readFileSync(file, "utf8")));
  return file;
}

const ticketRel = (repo, name) => `${repo}/docs/specs/${name.replace(/-\d+-.*/, "")}/issues/${name}.md`;

// Writes a ticket and returns its path.
function ticket(vault, repo, name, status, { blockedBy = "[]", body = "" } = {}) {
  const feature = name.replace(/-\d+-.*/, "");
  return write(vault, ticketRel(repo, name),
    `---\nnote-type: ticket\nproject: ${repo}\ntags: [ticket, ${repo}]\ncreated: ${DAY}\nfeature: ${feature}\nstatus: ${status}\nstatus-history: ["${status.replace(/ .*/, "")} ${DAY}"]\nblocked-by: ${blockedBy}\n---\n# ${name}\n\nBack to [[${feature} - spec]]\n${body}`);
}

// Writes the spec of a feature, whose checklist has the given tickets: { name: status }.
function spec(vault, repo, feature, tickets) {
  const items = Object.entries(tickets).map(([n, s]) => `- [${s === "done" ? "x" : " "}] [[${n}]] · \`${s}\``);
  return write(vault, `${repo}/docs/specs/${feature}/${feature} - spec.md`,
    `---\nnote-type: spec\nproject: ${repo}\ntags: [spec, ${repo}]\ncreated: ${DAY}\nfeature: ${feature}\nstatus: ready-for-agent\n---\n# ${feature}\n\nBack to [[${repo}]]\n\n## Tickets\n\n**Status:** x\n\n${items.join("\n")}\n`);
}

// A valid vault with the repos api and web. api has the feature pay with one ticket, committed with the given status.
function payVault(status = "ready-for-agent") {
  const vault = makeVault("api", "web");
  spec(vault, "api", "pay", { "pay-01-card": status });
  ticket(vault, "api", "pay-01-card", status);
  edit(vault, "api/docs/api.md", (t) => `${t}\n- [[pay - spec]]\n`);
  commitAll(path.join(vault, "api"), "2026-12-01T00:00:00Z");
  return vault;
}

// Moves api's ticket and its line in the spec to the given status, and returns the ticket's path.
function move(vault, status) {
  spec(vault, "api", "pay", { "pay-01-card": status });
  return ticket(vault, "api", "pay-01-card", status);
}

test("a ticket that moves to done gets a review that names the notes to check", () => {
  const vault = payVault();
  const { context, title, status } = afterWrite(move(vault, "done"));
  assert.strictEqual(status, 0);
  assert.match(context, /Done review: \[\[pay-01-card\]\] is now done/);
  assert.match(context, /- \[\[api\]\]/);
  assert.match(context, /- \[\[Architecture\]\]/);
  assert.match(context, /- \[\[System Glossary\]\]/);
  assert.match(context, /- \[\[pay - spec\]\]/);
  assert.match(context, /Nothing to change is a normal outcome/);
  assert.match(title, /Done review/);
});

test("the review leaves out the entry note, Note-Conventions, Hub ADRs and notes that do not exist", () => {
  const vault = payVault();
  write(vault, "_Hub/adr/system-0001-x.md", `---\nnote-type: adr\nproject: system\ntags: [adr]\ncreated: ${DAY}\nstatus: accepted\n---\n# x\n\nBack to [[Sys]]\n`);
  edit(vault, "api/docs/api.md", (t) => `${t}\n[[Note-Conventions]] [[system-0001-x]] [[Local Setup]]\n`);
  fs.rmSync(path.join(vault, "_Hub", "Architecture.md"));
  const list = afterWrite(move(vault, "done")).context.match(/^- \[\[.*$/gm).join("\n");
  assert.doesNotMatch(list, /Sys\]\]|Note-Conventions|system-0001|Architecture/);
  assert.match(list, /\[\[Local Setup\]\]/);
});

test("no review when the last commit already has the ticket as done, however it is written", () => {
  const vault = payVault("done");
  assert.strictEqual(afterWrite(move(vault, "done")).context, "");
  assert.doesNotMatch(afterWrite(ticket(vault, "api", "pay-01-card", "done (PR 12)")).context, /Done review/);
});

test("no review for wontfix, resolved or a status that is not done", () => {
  const vault = payVault("needs-info");
  for (const status of ["wontfix", "resolved", "ready-for-agent"])
    assert.doesNotMatch(afterWrite(move(vault, status)).context, /Done review/, status);
});

test("a committed ticket with CRLF line endings is read the same", () => {
  const vault = payVault();
  const crlf = (t) => t.replace(/\r?\n/g, "\r\n");
  move(vault, "done");
  edit(vault, ticketRel("api", "pay-01-card"), crlf);
  const git = (...argv) => spawnSync("git", ["-c", "core.autocrlf=false", ...argv], { cwd: path.join(vault, "api") });
  git("add", "-A");
  git("-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", "commit", "-qm", "done");
  assert.strictEqual(afterWrite(path.join(vault, ticketRel("api", "pay-01-card"))).context, "");
});

test("a new ticket file written as done gets the review, in a repo with commits, without commits and with no git repo", () => {
  const vault = payVault();
  spec(vault, "api", "pay", { "pay-01-card": "ready-for-agent", "pay-02-new": "done" });
  assert.match(afterWrite(ticket(vault, "api", "pay-02-new", "done")).context, /Done review: \[\[pay-02-new\]\]/);
  // web only has an empty .git folder, so git finds no repo there.
  spec(vault, "web", "cart", { "cart-01-a": "done" });
  const file = ticket(vault, "web", "cart-01-a", "done");
  assert.match(afterWrite(file).context, /Done review: \[\[cart-01-a\]\]/);
  fs.rmSync(path.join(vault, "web", ".git"), { recursive: true });
  spawnSync("git", ["init", "-q"], { cwd: path.join(vault, "web") });
  assert.match(afterWrite(file).context, /Done review: \[\[cart-01-a\]\]/);
});

test("the review comes once per ticket per session, and again in a new session", () => {
  const vault = payVault();
  const file = move(vault, "done");
  const session = newSession();
  assert.match(afterWrite(file, session).context, /Done review/);
  assert.strictEqual(afterWrite(file, session).context, "");
  assert.match(afterWrite(file).context, /Done review/);
});

test("with hook-mode: block, the review does not block, and rides along with a format error", () => {
  const vault = payVault();
  edit(vault, "_Hub/Note-Conventions.md", (t) => t.replace(/^sdd:/m, "hook-mode: block\nsdd:"));
  const file = move(vault, "done");
  const alone = afterWrite(file);
  assert.strictEqual(alone.status, 0);
  assert.match(alone.context, /Done review/);
  edit(vault, ticketRel("api", "pay-01-card"), (t) => t.replace(/^created: .*\n/m, ""));
  const both = afterWrite(file);
  assert.strictEqual(both.status, 2);
  assert.match(both.stderr, /Frontmatter is missing: created[\s\S]*\(not blocking\) Done review/);
});

test("a format error and the review come together in one message", () => {
  const vault = payVault();
  move(vault, "done");
  const file = edit(vault, ticketRel("api", "pay-01-card"), (t) => t.replace(/^created: .*\n/m, ""));
  assert.match(afterWrite(file).context, /Frontmatter is missing: created[\s\S]*Done review/);
});

test("the profile switches the review on and names the status that means done", () => {
  // A copy of the plugin's scripts and profiles, to change the profile's rule.
  const copy = fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-profile-"));
  for (const dir of ["scripts", "profiles", "templates"]) fs.cpSync(path.join(SCRIPTS, "..", dir), path.join(copy, dir), { recursive: true });
  const profileFile = path.join(copy, "profiles", "mattpocock", "profile.json");
  const profile = JSON.parse(fs.readFileSync(profileFile, "utf8"));
  const after = (rule, status) => {
    profile.rules["done-review"] = rule;
    fs.writeFileSync(profileFile, JSON.stringify(profile));
    const r = spawnSync(process.execPath, [path.join(copy, "scripts", "check-obsidian-note.js")],
      { input: JSON.stringify({ session_id: newSession(), tool_input: { file_path: move(vault, status) } }), encoding: "utf8" });
    return r.stdout;
  };
  const vault = payVault();
  assert.match(after({ status: "done" }, "done"), /is now done/);
  assert.doesNotMatch(after(undefined, "done"), /Done review/);
  assert.doesNotMatch(after({ status: "shipped" }, "done"), /Done review/);
  assert.match(after({ status: "shipped" }, "shipped"), /is now shipped/);
});

test("by hand there is no review", () => {
  const vault = payVault();
  const r = run("check-obsidian-note.js", [move(vault, "done")]);
  assert.deepStrictEqual([r.status, r.stdout], [0, ""]);
});

test("Codex and Antigravity get the review too", () => {
  const vault = payVault();
  const file = move(vault, "done");
  const codex = run("hook.js", ["PostToolUse"], { session_id: newSession(), cwd: vault, tool_input: { command: `*** Begin Patch\n*** Update File: ${ticketRel("api", "pay-01-card")}\n*** End Patch` } });
  assert.match(JSON.parse(codex.stdout).hookSpecificOutput.additionalContext, /Done review/);
  const agy = run("hook.js", ["antigravity"], { conversationId: newSession(), error: "", result: "Saved.", toolCall: { name: "write_file", args: { Path: file } } });
  assert.match(JSON.parse(agy.stdout).overwriteResult, /^Saved\.\n\nDone review/);
});

// The lines of the sweep in what the hook said, without the notes to check.
const sweepLines = (context) => (context.split("Done review: these problems")[1] || "").split("\n").filter((l) => l.startsWith("- "));

test("a clean repo adds no sweep to the review", () => {
  const { context } = afterWrite(move(payVault(), "done"));
  assert.match(context, /Done review/);
  assert.deepStrictEqual(sweepLines(context), []);
});

test("the sweep reports a broken link, a missing blocker and a checklist that disagrees in another spec of the repo", () => {
  const vault = payVault();
  spec(vault, "api", "ship", { "ship-01-a": "ready-for-agent", "ship-02-b": "ready-for-agent" });
  ticket(vault, "api", "ship-01-a", "done");
  ticket(vault, "api", "ship-02-b", "ready-for-agent", { blockedBy: '["[[ship-01-a]]", "[[Ship-09-Gone]]"]', body: "\nSee [[Nowhere#Part|this]] and [[docs/none/ship-01-a]].\n" });
  const lines = sweepLines(afterWrite(move(vault, "done")).context);
  assert.deepStrictEqual(lines, [
    `- \`${ticketRel("api", "ship-02-b")}\` is blocked by [[Ship-09-Gone]], but the vault has no such note.`,
    "- [[ship - spec]]: [[ship-01-a]] has status: done, but its item in the spec is [ ] (should be [x]). [[ship-01-a]] has status: done, but the spec shows `ready-for-agent`.",
    `- \`${ticketRel("api", "ship-02-b")}\` links to [[Nowhere]], [[docs/none/ship-01-a]], which no file in the vault matches.`,
  ]);
});

test("the sweep accepts links to views, images, excluded files, glossaries and relative paths, and skips links in code", () => {
  const vault = payVault();
  write(vault, "api/assets/flow.png", "");
  write(vault, "api/templates/Form.md", "# Form\n");
  write(vault, "api/docs/plain.md", "# No frontmatter, so not a note: [[nothing here]]\n");
  ticket(vault, "api", "pay-01-card", "done", { body: [
    "", "![[Tickets.base#This project]] ![[flow.png]] [[Form]] [[README]] [[GLOSSARY]] [[../pay - spec]] [[#Here]]",
    "", "- An example:", "", "  ```markdown", "  [[in a list]]", "  ```", "", "And ``[[in `two` ticks]]`` and `[[in one]]`.", ""].join("\n") });
  write(vault, "api/README.md", "# api\n");
  write(vault, "api/GLOSSARY.md", `---\nnote-type: glossary\nproject: api\ntags: [glossary]\ncreated: ${DAY}\n---\n# api\n\nBack to [[api]]\n`);
  assert.deepStrictEqual(sweepLines(afterWrite(path.join(vault, ticketRel("api", "pay-01-card"))).context), []);
});

test("the sweep leaves out other repos, the Hub and specs without a ticket list", () => {
  const vault = payVault();
  edit(vault, "web/docs/web.md", (t) => `${t}\n[[web gone]]\n`);
  edit(vault, "_Hub/Architecture.md", (t) => `${t}\n[[hub gone]]\n`);
  spec(vault, "api", "old", {});
  edit(vault, "api/docs/specs/old/old - spec.md", (t) => t.replace("## Tickets", "## Work"));
  ticket(vault, "api", "old-01-a", "done");
  assert.deepStrictEqual(sweepLines(afterWrite(move(vault, "done")).context), []);
});

test("in a single-repo vault the sweep covers the Hub too", () => {
  const vault = payVault();
  for (const dir of ["docs", ".git"]) fs.renameSync(path.join(vault, "api", dir), path.join(vault, dir));
  edit(vault, "_Hub/Architecture.md", (t) => `${t}\n[[hub gone]]\n`);
  const file = edit(vault, ticketRel("api", "pay-01-card").replace("api/", ""), (t) => t.replace("status: ready-for-agent", "status: done"));
  assert.match(sweepLines(afterWrite(file).context).join("\n"), /`_Hub\/Architecture\.md` links to \[\[hub gone\]\]/);
});

test("the checklist problem of the ticket just written comes once, from the note check", () => {
  const vault = payVault();
  const { context } = afterWrite(ticket(vault, "api", "pay-01-card", "done"));
  assert.strictEqual(context.split("should be [x]").length, 2);
  assert.deepStrictEqual(sweepLines(context), []);
});

test("two tickets done in one Codex patch get a reminder each and one sweep, cut at 20 problems", () => {
  const vault = payVault();
  spec(vault, "api", "pay", { "pay-01-card": "done", "pay-02-new": "done" });
  ticket(vault, "api", "pay-01-card", "done");
  ticket(vault, "api", "pay-02-new", "done");
  for (let i = 10; i < 33; i++) write(vault, `api/docs/n${i}.md`, `---\nnote-type: note\nproject: api\ntags: [note]\ncreated: ${DAY}\n---\n# n${i}\n\nBack to [[api]]\n\n[[gone${i}]]\n`);
  const command = ["pay-01-card", "pay-02-new"].map((n) => `*** Update File: ${ticketRel("api", n)}`).join("\n");
  const r = run("hook.js", ["PostToolUse"], { session_id: newSession(), cwd: vault, tool_input: { command } });
  const context = JSON.parse(r.stdout).hookSpecificOutput.additionalContext;
  assert.strictEqual(context.match(/is now done/g).length, 2);
  const lines = sweepLines(context);
  assert.strictEqual(lines.length, 21);
  assert.strictEqual(lines[20], "- and 3 more");
});

test("the sweep reports blockers that cross the repo's border and name a missing ticket, and nothing else of the other repo", () => {
  const vault = payVault();
  spec(vault, "web", "cart", { "cart-01-a": "ready-for-agent", "cart-02-b": "ready-for-agent", "cart-03-c": "ready-for-agent" });
  // Of api: by the feature in its name, and by its path. Of web itself, of nobody known, and a feature that only starts alike.
  ticket(vault, "web", "cart-01-a", "ready-for-agent", { blockedBy: '["[[pay-07-gone]]", "[[pay-01-card]]"]', body: "\n[[web gone]]\n" });
  ticket(vault, "web", "cart-02-b", "ready-for-agent", { blockedBy: '["[[api/docs/specs/old/issues/old-01-x]]"]' });
  ticket(vault, "web", "cart-03-c", "ready-for-agent", { blockedBy: '["[[cart-09-gone]]", "[[other-01-x]]", "[[pay-later-01-x]]"]' });
  // Of api, pointing out.
  spec(vault, "api", "ship", { "ship-01-a": "ready-for-agent" });
  ticket(vault, "api", "ship-01-a", "ready-for-agent", { blockedBy: '["[[cart-08-gone]]", "[[cart-01-a]]"]' });
  const lines = sweepLines(afterWrite(move(vault, "done")).context);
  assert.strictEqual(lines.length, 3, lines.join("\n"));
  assert.strictEqual(lines[0], `- \`${ticketRel("api", "ship-01-a")}\` is blocked by [[cart-08-gone]], but the vault has no such note.`);
  assert.match(lines[1], /cart-01-a\.md`, in another repo, is blocked by \[\[pay-07-gone\]\] of this repo.*otherwise tell the user/);
  assert.match(lines[2], /cart-02-b\.md`, in another repo, is blocked by \[\[api\/docs\/specs\/old\/issues\/old-01-x\]\]/);
});

test("a single-repo vault without git gets its project note, and the sweep covers its Hub", () => {
  const vault = payVault();
  fs.renameSync(path.join(vault, "api", "docs"), path.join(vault, "docs"));
  for (const repo of ["api", "web"]) fs.rmSync(path.join(vault, repo), { recursive: true, maxRetries: 5 });
  edit(vault, "_Hub/Architecture.md", (t) => `${t}\n[[hub gone]]\n`);
  const { context } = afterWrite(edit(vault, ticketRel("api", "pay-01-card").replace("api/", ""), (t) => t.replace("status: ready-for-agent", "status: done")));
  assert.match(context, /- \[\[api\]\]/);
  assert.match(context, /Architecture\.md` links to .*\[\[hub gone\]\]/);
});

test("the sweep skips code in lists and callouts, comments and math, and reads accents in either form", () => {
  const vault = payVault();
  const noteText = (name) => `---\nnote-type: note\nproject: api\ntags: [note]\ncreated: ${DAY}\n---\n# ${name}\n\nBack to [[api]]\n`;
  write(vault, "api/docs/decisão.md".normalize("NFD"), noteText("d"));
  ticket(vault, "api", "pay-01-card", "done", { body: [
    "", "- ```sh", "  [[in a list]]", "  ```", "", "[[really gone]]", "", "> [!note]", "> ```md", "> [[in a callout]]", "> ```", "",
    "<!-- [[in a comment]] --> %% [[in another]] %%", "$$ [[1, 2]] $$ and $a[[3, 4]]$ and \\[[escaped]]", "`code that", "[[goes on]]`", "", `[[${"decisão".normalize("NFC")}]]`, "", "```js", "x", "```", ""].join("\n") });
  const lines = sweepLines(afterWrite(path.join(vault, ticketRel("api", "pay-01-card"))).context);
  assert.strictEqual(lines.length, 1, lines.join("\n"));
  assert.match(lines[0], /links to \[\[really gone\]\], which/);
});

test("a link after a code block that starts on a list item still counts as a link to the note", () => {
  const vault = payVault();
  edit(vault, "api/docs/api.md", (t) => `${t}\n- \`\`\`sh\n  ls\n  \`\`\`\n\n[[lonely]]\n\n\`\`\`js\nx\n\`\`\`\n`);
  const file = write(vault, "api/docs/lonely.md", `---\nnote-type: note\nproject: api\ntags: [note]\ncreated: ${DAY}\n---\n# lonely\n\nBack to [[api]]\n`);
  assert.strictEqual(afterWrite(file).context, "");
});

test("a path in a link has to name whole folders", () => {
  const vault = payVault();
  const file = ticket(vault, "api", "pay-01-card", "done", { body: "\n[[pi/docs/api]] [[api/docs/api]] [[docs/api]]\n" });
  const lines = sweepLines(afterWrite(file).context);
  assert.strictEqual(lines.length, 1);
  assert.match(lines[0], /links to \[\[pi\/docs\/api\]\], which/);
});

test("a file in docs that cannot be read does not turn the review off", () => {
  const vault = payVault();
  // Reading a folder fails on every system, and Windows needs no permission to make one.
  fs.mkdirSync(path.join(vault, "api", "docs", "aaa.md"));
  assert.match(afterWrite(move(vault, "done")).context, /Done review[\s\S]*- \[\[api\]\]/);
});
