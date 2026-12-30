// Runs the note hook on tickets whose status changed, in repos with git history.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { SCRIPTS, node, makeVault, commitAll } = require("./vault-helpers");

const DAY = "2026-12-01";
const HOOK = path.join(SCRIPTS, "check-obsidian-note.js");
let sessions = 0;

// What the hook tells the agent after a write, without the done review.
function afterWrite(file) {
  const r = spawnSync(process.execPath, [HOOK], { encoding: "utf8",
    input: JSON.stringify({ session_id: `history-${process.pid}-${Date.now()}-${++sessions}`, tool_input: { file_path: file } }) });
  const context = r.stdout ? JSON.parse(r.stdout).hookSpecificOutput.additionalContext : "";
  return { context: context.split("Done review:")[0].trim(), stderr: r.stderr, status: r.status };
}

// Writes the ticket pay-01-card of api, and its line in the spec. history is the text after "status-history:", or null for no field.
function ticket(vault, status, history, { type = "ticket", name = "pay-01-card" } = {}) {
  const dir = path.join(vault, "api", "docs", "specs", "pay");
  fs.mkdirSync(path.join(dir, "issues"), { recursive: true });
  fs.writeFileSync(path.join(dir, "pay - spec.md"),
    `---\nnote-type: spec\nproject: api\ntags: [spec, api]\ncreated: ${DAY}\nfeature: pay\nstatus: ready-for-agent\n---\n# pay\n\nBack to [[api]]\n\n## Tickets\n\n- [${/^done/.test(status) ? "x" : " "}] [[${name}]] · \`${status}\`\n`);
  const file = path.join(dir, "issues", `${name}.md`);
  fs.writeFileSync(file, `---\nnote-type: ${type}\nproject: api\ntags: [${type}, api]\ncreated: ${DAY}\nfeature: pay\nstatus: ${status}\nblocked-by: []\n` +
    `${history === null ? "" : `status-history:${history}\n`}---\n# Card\n\nBack to [[pay - spec]]\n`);
  return file;
}

// A vault whose last commit has the ticket as ready-for-agent, with no history.
function payVault() {
  const vault = makeVault("api");
  ticket(vault, "ready-for-agent", null);
  commitAll(path.join(vault, "api"), "2026-12-01T00:00:00Z");
  return vault;
}

const edit = (file, change) => fs.writeFileSync(file, change(fs.readFileSync(file, "utf8")));
const localDay = () => new Date().toLocaleDateString("sv-SE");

test("a status change without a history gets a warning with the field to add", () => {
  const vault = payVault();
  const before = localDay();
  const { context, status } = afterWrite(ticket(vault, "claimed", null));
  assert.strictEqual(status, 0);
  assert.match(context, /\(warning\) \[\[pay-01-card\]\] changed to status: claimed/);
  assert.ok([before, localDay()].some((d) => context.includes(`Add \`status-history: ["claimed ${d}"]\` to the frontmatter`)), context);
});

test("a history that ends with another status, or with no date, gets a warning with the item to add", () => {
  const vault = payVault();
  for (const history of [` ["ready-for-agent ${DAY}"]`, ` ["ready-for-agent ${DAY}", "done"]`, ` ["done ${DAY}", "claimed ${DAY}"]`, `\n  - ready-for-agent ${DAY}`])
    assert.match(afterWrite(ticket(vault, "done", history)).context, /Add "done \d{4}-\d{2}-\d{2}" at the end of the list/, history);
});

test("a history that ends with the status passes in silence, however the list is written", () => {
  const vault = payVault();
  for (const history of [` ["ready-for-agent ${DAY}", "done ${DAY}"]`, ` [ready-for-agent ${DAY}, done ${DAY}]`, ` ['done ${DAY}']  # newest last`,
    `\n  - ready-for-agent ${DAY}\n  - done ${DAY}`, `\n- "done ${DAY}"`, ` ["done 2001-01-01"]`])
    assert.strictEqual(afterWrite(ticket(vault, "done", history)).context, "", history);
});

test("a list written over several lines is not judged", () => {
  const vault = payVault();
  for (const history of [` [\n  "ready-for-agent ${DAY}",\n  "done ${DAY}"\n]`, ` ["ready-for-agent ${DAY}",\n  "done ${DAY}"]`])
    assert.strictEqual(afterWrite(ticket(vault, "done", history)).context, "", history);
});

test("without git, the warning does not claim that the status changed", () => {
  const vault = makeVault("api");
  fs.rmSync(path.join(vault, "api", ".git"), { recursive: true });
  const { context } = afterWrite(ticket(vault, "done", null));
  assert.doesNotMatch(context, /changed to status/);
  assert.match(context, /If the ticket already had it, leave the history as it is/);
});

test("a status with a comment counts by its word", () => {
  const vault = payVault();
  assert.strictEqual(afterWrite(ticket(vault, "done (PR 12)", ` ["done ${DAY}"]`)).context, "");
  assert.match(afterWrite(ticket(vault, "done (PR 12)", null)).context, /Add `status-history: \["done \d/);
  commitAll(path.join(vault, "api"), "2026-12-02T00:00:00Z");
  assert.strictEqual(afterWrite(ticket(vault, "done", null)).context, "");
});

test("an edit with no status change gets no warning, even with no history", () => {
  const vault = payVault();
  const file = ticket(vault, "ready-for-agent", null);
  edit(file, (t) => `${t}\nMore text.\n`);
  assert.strictEqual(afterWrite(file).context, "");
});

test("a new ticket counts as a change, also in a repo with no commits", () => {
  const vault = payVault();
  assert.match(afterWrite(ticket(vault, "ready-for-agent", null, { name: "pay-02-new" })).context, /\[\[pay-02-new\]\] has status: ready-for-agent, but .* If this change set that status, add `status-history: \["ready-for-agent \d.* leave the history as it is/);
  assert.strictEqual(afterWrite(ticket(vault, "ready-for-agent", ` ["ready-for-agent ${DAY}"]`, { name: "pay-02-new" })).context, "");
  const bare = makeVault("api");
  assert.match(afterWrite(ticket(bare, "ready-for-agent", null)).context, /status-history/);
});

test("other note types and profiles without the rule are not checked", () => {
  const vault = payVault();
  assert.doesNotMatch(afterWrite(ticket(vault, "done", null, { type: "map" })).context, /status-history/);
  edit(path.join(vault, "_Hub", "Note-Conventions.md"), (t) => t.replace(/^sdd:.*$/m, "sdd: none-such"));
  assert.doesNotMatch(afterWrite(ticket(vault, "done", null)).context, /status-history/);
});

test("hook-mode: block does not block on the history", () => {
  const vault = payVault();
  edit(path.join(vault, "_Hub", "Note-Conventions.md"), (t) => t.replace(/^sdd:/m, "hook-mode: block\nsdd:"));
  const r = afterWrite(ticket(vault, "done", null));
  assert.deepStrictEqual([r.status, r.stderr], [0, ""]);
  assert.match(r.context, /status-history/);
});

test("a check by hand does not look at the history", () => {
  const r = node(process.cwd(), "check-obsidian-note.js", ticket(payVault(), "done", null));
  assert.deepStrictEqual([r.status, r.stdout], [0, ""]);
});

test("the block and Note-Conventions carry the rule, and a block without it is outdated", () => {
  const vault = makeVault("api");
  const file = path.join(vault, "api", "docs", "agents", "issue-tracker.md");
  assert.match(fs.readFileSync(file, "utf8"), /status-history: \["<status> YYYY-MM-DD"\][\s\S]*- \*\*Status history:\*\*/);
  assert.match(fs.readFileSync(path.join(vault, "_Hub", "Note-Conventions.md"), "utf8"), /- ticket: .*`status-history: /);
  edit(file, (t) => t.replace(/- \*\*Status history:\*\*.*\r?\n/, ""));
  const [api] = JSON.parse(node(vault, "vault-status.js", "--vault", ".", "--json").stdout);
  assert.deepStrictEqual([api.states, api.blocks], [["outdated-blocks"], ["docs/agents/issue-tracker.md"]]);
});
