// Runs the hook as Claude Code does (JSON on stdin) against a throwaway vault.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const HOOK = path.join(__dirname, "..", "skills", "setup-honeyspec", "scripts", "check-obsidian-note.js");
const DAY = "2026-10-27";

function note(type, extra, body) {
  return `---\nnote-type: ${type}\nproject: p\n${extra}tags: [${type}]\ncreated: ${DAY}\n---\n${body}\n`;
}

// A small valid vault: entry note → project note → spec → one ticket, plus a glossary per repo.
function makeVault(conventionsExtra = "sdd: mattpocock\n") {
  const vault = fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-test-"));
  const files = {
    ".obsidian/app.json": "{}",
    "_Hub/Note-Conventions.md": `---\nnote-type: hub\nproject: system\n${conventionsExtra}tags: [hub]\ncreated: ${DAY}\n---\n# Note-Conventions\n\nBack to [[Sys]]\n`,
    "_Hub/Sys.md": `---\nnote-type: hub\nproject: system\ntags: [hub, moc]\ncreated: ${DAY}\n---\n# Sys\n\n- [[Note-Conventions]]\n- [[repo-a]]\n- [[repo-b]]\n`,
    "repo-a/docs/repo-a.md": note("project", "", "# repo-a\n\nBack to [[Sys]]\n\n- [[feat - spec]]\n- [[repo-a/GLOSSARY|glossary]]"),
    "repo-a/GLOSSARY.md": note("glossary", "", "# repo-a\n\nBack to [[repo-a]]"),
    "repo-a/docs/specs/feat/feat - spec.md": note("spec", "feature: feat\nstatus: ready-for-agent\n",
      "# feat - spec\n\nBack to [[repo-a]]\n\n## Tickets\n\n**Status:** none done → **next: 01**\n\n- [ ] [[feat-01-one]] · `ready-for-agent`\n"),
    "repo-a/docs/specs/feat/issues/feat-01-one.md": note("ticket", "feature: feat\nstatus: ready-for-agent\nblocked-by: []\nstatus-history: [\"ready-for-agent 2026-10-27\"]\n", "# 01\n\nBack to [[feat - spec]]"),
    "repo-a/docs/agents/issue-tracker.md": "# no frontmatter, ignored by the profile\n",
    "repo-b/docs/repo-b.md": note("project", "", "# repo-b\n\nBack to [[Sys]]\n\n- [[repo-b/GLOSSARY|glossary]]"),
    "repo-b/GLOSSARY.md": note("glossary", "", "# repo-b\n\nBack to [[repo-b]]"),
  };
  for (const [rel, text] of Object.entries(files)) write(vault, rel, text);
  return vault;
}

function write(vault, rel, text) {
  const file = path.join(vault, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return file;
}

function hook(file) {
  const r = spawnSync(process.execPath, [HOOK], { input: JSON.stringify({ tool_input: { file_path: file } }), encoding: "utf8" });
  const context = r.stdout ? JSON.parse(r.stdout).hookSpecificOutput.additionalContext : "";
  return { code: r.status, context, stderr: r.stderr };
}

test("every note of a valid vault passes in silence", () => {
  const vault = makeVault();
  for (const rel of ["_Hub/Sys.md", "_Hub/Note-Conventions.md", "repo-a/docs/repo-a.md", "repo-a/GLOSSARY.md", "repo-b/GLOSSARY.md",
    "repo-a/docs/specs/feat/feat - spec.md", "repo-a/docs/specs/feat/issues/feat-01-one.md", "repo-a/docs/agents/issue-tracker.md"]) {
    assert.deepStrictEqual(hook(path.join(vault, rel)), { code: 0, context: "", stderr: "" }, rel);
  }
});

test("a note outside an opt-in vault is ignored", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-out-"));
  assert.deepStrictEqual(hook(write(dir, "x.md", "no frontmatter")), { code: 0, context: "", stderr: "" });
});

test("missing frontmatter and back-link are reported, as a warning by default", () => {
  const vault = makeVault();
  const r = hook(write(vault, "repo-a/docs/bad.md", "# Bad\n"));
  assert.strictEqual(r.code, 0);
  assert.match(r.context, /Missing YAML frontmatter/);
  assert.match(r.context, /Back to \[\[Parent Note\]\]/);
  assert.match(r.context, /Fix the note now/);
});

test("a back-link inside a code block is not the note's own", () => {
  const vault = makeVault();
  const example = "```markdown\nBack to [[repo-a]]\n```";
  const r = hook(write(vault, "repo-a/docs/example.md", note("note", "", `# example\n\nSee [[example]].\n\n${example}`)));
  assert.match(r.context, /Back to \[\[Parent Note\]\]/);
  const own = hook(write(vault, "repo-a/docs/example.md", note("note", "", `# example\n\nBack to [[repo-a]]\n\n${example}`)));
  assert.doesNotMatch(own.context, /Back to \[\[Parent Note\]\]/);
});

test("a code block inside another one ends with the outer one", () => {
  const vault = makeVault();
  const r = hook(write(vault, "repo-a/docs/example.md", note("note", "",
    "# example\n\nSee [[example]].\n\n````markdown\n# Inner\n\n```markdown\nBack to [[repo-a]]\n```\n````")));
  assert.match(r.context, /Back to \[\[Parent Note\]\]/);
});

test("a relative markdown link between notes is reported", () => {
  const vault = makeVault();
  const r = hook(write(vault, "repo-a/docs/rel.md", note("note", "", "# rel\n\nBack to [[repo-a]]\n\nSee [spec](specs/feat/feat%20-%20spec.md) and [[rel]].")));
  assert.match(r.context, /Relative markdown links/);
});

test("a second note with the same file name is reported", () => {
  const vault = makeVault();
  const r = hook(write(vault, "repo-b/docs/repo-a.md", note("note", "", "# dup\n\nBack to [[repo-b]]")));
  assert.match(r.context, /same file name.*repo-a\/docs\/repo-a\.md/s);
});

test("glossary names are exempt from unique names when linked by path", () => {
  const vault = makeVault();
  assert.strictEqual(hook(path.join(vault, "repo-b/GLOSSARY.md")).context, "");
});

// A single-repo vault: the repo is the vault's root, so the glossary sits there. Returns the glossary's path.
function makeRootGlossary(projectBody) {
  const vault = makeVault();
  for (const repo of ["repo-a", "repo-b"]) fs.rmSync(path.join(vault, repo), { recursive: true });
  write(vault, "docs/repo-a.md", note("project", "", `# repo-a\n\nBack to [[Sys]]\n\n${projectBody}`));
  // The rest of the vault's root is as the setup leaves it, so only the glossary can give a warning.
  spawnSync(process.execPath, [path.join(path.dirname(HOOK), "scaffold.js"), "rules", "--vault", "."], { cwd: vault });
  return write(vault, "GLOSSARY.md", note("glossary", "", "# repo-a\n\nBack to [[repo-a]]"));
}

test("a glossary at the vault's root passes when linked by its plain name", () => {
  for (const link of ["[[GLOSSARY]]", "[[GLOSSARY|repo-a glossary]]"]) {
    const glossary = makeRootGlossary(`- ${link}`);
    assert.deepStrictEqual(hook(glossary), { code: 0, context: "", stderr: "" }, link);
  }
});

test("a glossary at the vault's root that nothing links to gets a warning", () => {
  const glossary = makeRootGlossary("No link here.");
  assert.match(hook(glossary).context, /\(warning\) No note links to \[\[GLOSSARY\]\]/);
});

test("a repo's glossary linked only by its plain name gets a warning", () => {
  const vault = makeVault();
  write(vault, "repo-a/docs/repo-a.md", note("project", "", "# repo-a\n\nBack to [[Sys]]\n\n- [[feat - spec]]\n- [[GLOSSARY]]"));
  assert.match(hook(path.join(vault, "repo-a/GLOSSARY.md")).context, /\(warning\) No note links to \[\[GLOSSARY\]\]/);
});

test("a note that nothing links to gets a warning", () => {
  const vault = makeVault();
  const r = hook(write(vault, "repo-a/docs/orphan.md", note("note", "", "# orphan\n\nBack to [[repo-a]]")));
  assert.match(r.context, /\(warning\) No note links to \[\[orphan\]\]/);
  assert.doesNotMatch(r.context, /Fix the note now/);
});

test("a link in a table, with its bar escaped, counts as a link", () => {
  const vault = makeVault();
  write(vault, "repo-a/docs/table.md", note("note", "", "# table\n\nBack to [[repo-a]]\n\n| a |\n|---|\n| [[listed\\|here]] |"));
  assert.strictEqual(hook(write(vault, "repo-a/docs/listed.md", note("note", "", "# listed\n\nBack to [[repo-a]]"))).context, "");
});

test("the profile's extra fields are required", () => {
  const vault = makeVault();
  const file = write(vault, "repo-a/docs/specs/feat/issues/feat-01-one.md", note("ticket", "feature: feat\nstatus: ready-for-agent\n", "# 01\n\nBack to [[feat - spec]]"));
  assert.match(hook(file).context, /missing: blocked-by \(note-type: ticket\)/);
});

test("a ticket whose status disagrees with the spec checklist gets a warning", () => {
  const vault = makeVault();
  const file = write(vault, "repo-a/docs/specs/feat/issues/feat-01-one.md", note("ticket", "feature: feat\nstatus: done\nblocked-by: []\n", "# 01\n\nBack to [[feat - spec]]"));
  const r = hook(file);
  assert.match(r.context, /has status: done, but its item in the spec is \[ \]/);
  assert.match(r.context, /spec shows `ready-for-agent`/);
});

const TICKET = "repo-a/docs/specs/feat/issues/feat-01-one.md";
const ticketWith = (vault, body) => write(vault, TICKET, note("ticket", "feature: feat\nstatus: ready-for-agent\nblocked-by: []\nstatus-history: [\"ready-for-agent 2026-10-27\"]\n", `# 01\n\nBack to [[feat - spec]]\n\n${body}`));

test("a Status or Blocked by line in a ticket's body gets a warning that names both values", () => {
  const vault = makeVault();
  const r = hook(ticketWith(vault, "Status: claimed\nBlocked by: 02, 03\n\n**What to build:** x"));
  assert.match(r.context, /The body has "Status: claimed", but only the frontmatter counts \(status: ready-for-agent\)/);
  assert.match(r.context, /put its value in the frontmatter first; then remove the line\. If the status changes, update the spec's checklist too/);
  assert.match(r.context, /The body has "Blocked by: 02, 03", but only the frontmatter counts \(blocked-by: \[\]\)/);
  assert.strictEqual(hook(ticketWith(vault, "**What to build:** x")).context, "");
});

test("a status word, and blockers given as numbers, ticket names, links or None, are seen in every form", () => {
  const vault = makeVault();
  for (const line of ["**Status:** done", "**Status**: `resolved`", "status: done (PR 12)", "**Blocked by:** None - can start immediately", "Blocked by: None (can start immediately)",
    "Blocked by: [[feat-02-two]] and #3", "Blocked by: feat-02-two, 03-three.md", "Blocked by: 01."]) {
    assert.match(hook(ticketWith(vault, line)).context, /The body has/, line);
  }
});

test("a bold line is quoted without its stars", () => {
  assert.match(hook(ticketWith(makeVault(), "**Status: claimed**")).context, /The body has "Status: claimed", but/);
});

test("prose, remarks, code, list items and lines below a section are not body fields", () => {
  const vault = makeVault();
  for (const body of ["**Blocked by:** 03; status-history-and-epics 03 (the Epic view)", "Blocked by: 02 until the API ships", "Blocked by: 01 (Totals page)", "Blocked by: Totals page", "Status: waiting for the reporter's answer", "Status:",
    "- **Status:** done", "```\nStatus: claimed\n```", "Set `Status: claimed` first.", "## Comments\n\nStatus: done", "None of it is blocked by: 02"]) {
    assert.strictEqual(hook(ticketWith(vault, body)).context, "", body);
  }
});

test("body fields: specs, briefs and maps are checked for the fields they have, other notes are not", () => {
  const vault = makeVault();
  const spec = path.join(vault, "repo-a/docs/specs/feat/feat - spec.md");
  const text = fs.readFileSync(spec, "utf8");
  // Its own "**Status:** none done → **next: 01**" line stays out of it, also with one ticket's status word.
  fs.writeFileSync(spec, text.replace("none done", "01 done"));
  assert.strictEqual(hook(spec).context, "");
  fs.writeFileSync(spec, text.replace("## Tickets", "Status: done\nBlocked by: 01\n\n## Tickets"));
  const r = hook(spec);
  assert.match(r.context, /"Status: done"/);
  assert.doesNotMatch(r.context, /Blocked by|update the spec's checklist/);
  for (const type of ["brief", "map"]) {
    const file = write(vault, `repo-a/docs/specs/feat/feat - ${type}.md`, note(type, "feature: feat\nstatus: done\n", `# ${type}\n\nBack to [[repo-a]]\n\nStatus: done`));
    assert.match(hook(file).context, /"Status: done"/, type);
  }
  const adr = write(vault, "repo-a/docs/adr/p-0001-x.md", note("adr", "status: accepted\n", "# x\n\nBack to [[repo-a]]\n\nStatus: accepted"));
  assert.doesNotMatch(hook(adr).context, /The body has/);
});

test("body fields never block, also with hook-mode: block, and need a profile", () => {
  const strict = hook(ticketWith(makeVault("sdd: mattpocock\nhook-mode: block\n"), "Status: claimed"));
  assert.strictEqual(strict.code, 0);
  assert.match(strict.context, /The body has "Status: claimed"/);
  assert.doesNotMatch(hook(ticketWith(makeVault("sdd: nope\n"), "Status: claimed")).context, /The body has/);
});

test("an unknown sdd falls back to core rules, with one notice", () => {
  const vault = makeVault("sdd: nope\n");
  const ticket = write(vault, "repo-a/docs/specs/feat/issues/feat-01-one.md", note("ticket", "feature: feat\nstatus: done\n", "# 01\n\nBack to [[feat - spec]]"));
  const first = hook(ticket);
  assert.match(first.context, /sdd: nope, but no such profile exists/);
  assert.doesNotMatch(first.context, /blocked-by|checklist/);
  assert.strictEqual(hook(ticket).context, "");
});

test("hook-mode: block turns errors into exit 2", () => {
  const vault = makeVault("sdd: mattpocock\nhook-mode: block\n");
  const r = hook(write(vault, "repo-a/docs/bad.md", "# Bad\n"));
  assert.strictEqual(r.code, 2);
  assert.match(r.stderr, /Missing YAML frontmatter/);
});

test("by hand it takes a path and exits 1 on a problem", () => {
  const vault = makeVault();
  const file = write(vault, "repo-a/docs/bad.md", "# Bad\n");
  const r = spawnSync(process.execPath, [HOOK, file], { encoding: "utf8" });
  assert.strictEqual(r.status, 1);
  assert.match(r.stdout, /Missing YAML frontmatter/);
});

// hook.js: the same check for Codex (apply_patch, paths in the patch) and Antigravity.
const AGENT_HOOK = path.join(__dirname, "..", "skills", "setup-honeyspec", "scripts", "hook.js");

function agentHook(event, input) {
  const r = spawnSync(process.execPath, [AGENT_HOOK, event], { input: JSON.stringify(input), encoding: "utf8" });
  const out = r.stdout ? JSON.parse(r.stdout).hookSpecificOutput : {};
  return { code: r.status, event: out.hookEventName, context: out.additionalContext || "", stderr: r.stderr };
}

test("Codex: every note in an apply_patch is checked, with paths relative to the session folder", () => {
  const vault = makeVault();
  write(vault, "repo-a/docs/bad.md", "# Bad\n");
  write(vault, "repo-a/docs/worse.md", "# Worse\n");
  const patch = "*** Begin Patch\n*** Add File: repo-a/docs/bad.md\n+# Bad\n*** Update File: repo-a/docs/worse.md\n@@\n-x\n+# Worse\n" +
    "*** Update File: repo-a/GLOSSARY.md\n@@\n-a\n+a\n*** End Patch\n";
  const r = agentHook("PostToolUse", { hook_event_name: "PostToolUse", tool_name: "apply_patch", cwd: vault, tool_input: { command: patch } });
  assert.strictEqual(r.code, 0);
  assert.strictEqual(r.event, "PostToolUse");
  assert.match(r.context, /bad\.md/);
  assert.match(r.context, /worse\.md/);
  assert.doesNotMatch(r.context, /GLOSSARY/);
});

test("Codex: a valid patch, a deleted note or a file outside a vault says nothing", () => {
  const vault = makeVault();
  const ok = "*** Begin Patch\n*** Update File: repo-a/GLOSSARY.md\n@@\n-a\n+a\n*** Delete File: repo-a/docs/gone.md\n*** End Patch\n";
  assert.deepStrictEqual(agentHook("PostToolUse", { cwd: vault, tool_input: { command: ok } }), { code: 0, event: undefined, context: "", stderr: "" });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-out-"));
  write(dir, "x.md", "no frontmatter");
  const out = "*** Begin Patch\n*** Add File: x.md\n+no frontmatter\n*** End Patch\n";
  assert.strictEqual(agentHook("PostToolUse", { cwd: dir, tool_input: { command: out } }).context, "");
});

test("a moved note is checked at its new path", () => {
  const vault = makeVault();
  write(vault, "repo-a/docs/new.md", "# New\n");
  const patch = "*** Begin Patch\n*** Update File: repo-a/docs/old.md\n*** Move to: repo-a/docs/new.md\n@@\n-a\n+# New\n*** End Patch\n";
  const r = agentHook("PostToolUse", { cwd: vault, tool_input: { command: patch } });
  assert.match(r.context, /new\.md/);
});

test("Codex: hook-mode: block exits 2 with the problems on stderr", () => {
  const vault = makeVault("sdd: mattpocock\nhook-mode: block\n");
  write(vault, "repo-a/docs/bad.md", "# Bad\n");
  const r = agentHook("PostToolUse", { cwd: vault, tool_input: { command: "*** Begin Patch\n*** Add File: repo-a/docs/bad.md\n+# Bad\n*** End Patch\n" } });
  assert.strictEqual(r.code, 2);
  assert.match(r.stderr, /Missing YAML frontmatter/);
});

// Antigravity's input and answer, as captured from a real session of its CLI.
function antigravity(tool, file, extra = {}) {
  const input = { conversationId: `c-${file}`, stepIdx: 3, error: "", result: "File written.", toolCall: { name: tool, args: { Path: file } }, ...extra };
  const r = spawnSync(process.execPath, [AGENT_HOOK, "antigravity"], { input: JSON.stringify(input), encoding: "utf8" });
  assert.strictEqual(r.status, 0);
  assert.strictEqual(r.stderr, "");
  return JSON.parse(r.stdout);
}

test("Antigravity: a bad note gets the tool's own result followed by the problems Claude Code gets", () => {
  for (const extra of ["sdd: mattpocock\n", "sdd: mattpocock\nhook-mode: block\n"]) {
    const vault = makeVault(extra);
    const file = write(vault, "repo-a/docs/bad.md", "# Bad\n");
    const byHand = spawnSync(process.execPath, [HOOK, file], { encoding: "utf8" }).stdout;
    for (const tool of ["write_file", "edit_file"])
      assert.deepStrictEqual(antigravity(tool, file), { overwriteResult: `File written.\n\n${byHand}` });
  }
});

test("Antigravity: a good note, a file that is no note, a file outside a vault and a failed write get {}", () => {
  const vault = makeVault();
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-out-"));
  const bad = write(vault, "repo-a/docs/bad.md", "# Bad\n");
  assert.deepStrictEqual(antigravity("write_file", path.join(vault, "repo-a/GLOSSARY.md")), {});
  assert.deepStrictEqual(antigravity("write_file", write(vault, "repo-a/src/a.js", "1\n")), {});
  assert.deepStrictEqual(antigravity("write_file", write(outside, "x.md", "no frontmatter")), {});
  assert.deepStrictEqual(antigravity("edit_file", bad, { error: "Target not found" }), {});
});

// Copilot's inputs: the CLI's as captured from a session of 1.0.129, VS Code's from its SDK's types.
function copilot(input) {
  const r = spawnSync(process.execPath, [AGENT_HOOK, "copilot"], { input: JSON.stringify(input), encoding: "utf8" });
  assert.strictEqual(r.status, 0);
  assert.strictEqual(r.stderr, "");
  return JSON.parse(r.stdout);
}

test("Copilot: a bad note gets the problems Claude Code gets, in every shape its tools send", () => {
  for (const extra of ["sdd: mattpocock\n", "sdd: mattpocock\nhook-mode: block\n"]) {
    const vault = makeVault(extra);
    const rel = "repo-a/docs/bad.md";
    const file = write(vault, rel, "# Bad\n");
    const expected = { additionalContext: spawnSync(process.execPath, [HOOK, file], { encoding: "utf8" }).stdout };
    const patch = `*** Begin Patch\n*** Add File: ${rel}\n+# Bad\n*** End Patch\n`;
    const cli = { hook_event_name: "PostToolUse", session_id: "s", cwd: vault };
    assert.deepStrictEqual(copilot({ ...cli, tool_name: "Write", tool_input: { path: rel, file_text: "# Bad\n" } }), expected);
    assert.deepStrictEqual(copilot({ ...cli, tool_name: "Edit", tool_input: { path: file, old_str: "a", new_str: "b" } }), expected);
    assert.deepStrictEqual(copilot({ ...cli, tool_name: "Edit", tool_input: patch }), expected);
    const vscode = { sessionId: "s", workingDirectory: vault };
    assert.deepStrictEqual(copilot({ ...vscode, toolName: "create", toolArgs: { path: rel } }), expected);
    assert.deepStrictEqual(copilot({ ...vscode, toolName: "edit", toolArgs: JSON.stringify({ path: file }) }), expected);
    assert.deepStrictEqual(copilot({ ...vscode, toolName: "apply_patch", toolArgs: patch }), expected);
  }
});

test("Copilot: a good note, a file that is no note, a file outside a vault and a file only read get {}", () => {
  const vault = makeVault();
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), "honeyspec-out-"));
  const bad = write(vault, "repo-a/docs/bad.md", "# Bad\n");
  const send = (tool, file) => copilot({ session_id: "s", cwd: vault, tool_name: tool, tool_input: { path: file } });
  assert.deepStrictEqual(send("Edit", "repo-a/GLOSSARY.md"), {});
  assert.deepStrictEqual(send("Write", write(vault, "repo-a/src/a.js", "1\n")), {});
  assert.deepStrictEqual(send("Write", write(outside, "x.md", "no frontmatter")), {});
  assert.deepStrictEqual(copilot({ sessionId: "s", workingDirectory: vault, toolName: "view", toolArgs: { path: bad } }), {});
  assert.deepStrictEqual(copilot({}), {});
});

test("a module note needs the folders it covers and a link from another note, and then passes in silence", () => {
  const vault = makeVault();
  const module = (code) => write(vault, "repo-a/docs/modules/p - auth.md", note("module", code, "# p - auth\n\nBack to [[repo-a]]"));
  for (const code of ["", "code: []\n", "code:\n"]) assert.match(hook(module(code)).context, /Frontmatter is missing: code \(note-type: module\)/, code);
  const unlinked = hook(module("code: [src/auth]\n")).context;
  assert.match(unlinked, /No note links to \[\[p - auth\]\]/);
  assert.doesNotMatch(unlinked, /Frontmatter is missing/);
  const project = path.join(vault, "repo-a/docs/repo-a.md");
  fs.appendFileSync(project, "\n## Modules\n\n- [[p - auth]]\n");
  for (const code of ["code: [src/auth, src/login]\n", "code: src/auth\n", "code:\n  - src/auth\n"]) assert.strictEqual(hook(module(code)).context, "", code);
});
