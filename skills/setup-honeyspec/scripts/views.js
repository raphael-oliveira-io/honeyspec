// The Bases views, graph colours, epic files and project-note sections a vault set up before they existed is missing. planViews only looks;
// applyViews writes what the plan lists. Both only add: what the vault already has is the user's.

const fs = require("fs");
const path = require("path");
const { walk, entryNote } = require("./vault");
const { vaultRepos, projectNote } = require("./vault-status");
const { planGraph, writeGraph } = require("./graph");
const { vaultViews, planEpics, applyEpics } = require("./epics");
const { withoutFences } = require("./check-obsidian-note");
const { readNote, frontmatter } = require("./notes");

// What a project note needs for module and research notes: the sections that list them, and the field that records the
// folders the user does not want documented.
const PROJECT_SECTIONS = ["Modules", "Research"];
const PROJECT_FIELD = "no-module-note";

const lf = (text) => text.replace(/\r\n/g, "\n");

// The embeds in a template's "## Views" section, each with the label above it: [{ base, link, text }].
function templateEmbeds(text) {
  const section = lf(text).split(/^## Views[ \t]*$/m)[1]?.split(/^## /m)[0] || "";
  return [...section.matchAll(/(?:^[^\n]+:\n\n)?^!\[\[(([^\]#|]+)\.base[^\]]*)\]\]$/gm)].map((m) => ({ base: m[2], link: m[1], text: m[0] }));
}

// The names of the .base files a note embeds, in lower case, wherever the link says they are. Code does not embed.
function embeddedBases(text) {
  const prose = withoutFences(lf(text)).replace(/`[^`\n]*`/g, "");
  return new Set([...prose.matchAll(/!\[\[(?:[^\]#|]*\/)?([^\]#|/]+)\.base(?:[#|][^\]]*)?\]\]/gi)].map((m) => m[1].trim().toLowerCase()));
}

// The note's lines with code blocks and comments blanked, so a heading in an example is not taken for the note's own.
const plainLines = (text) => lf(text).replace(/^(`{3,}|~{3,})[\s\S]*?^\1[`~]*[ \t]*$|<!--[\s\S]*?-->/gm, (block) => block.replace(/[^\n]+/g, "")).split("\n");
const hasSection = (text, heading) => plainLines(text).some((l) => l.trimEnd().toLowerCase() === `## ${heading.toLowerCase()}`);

// The note with the field at the end of its frontmatter and the empty sections before "## Views", or at its end. The
// text already there keeps its bytes, line endings included.
function withProjectParts(text, { field, sections }) {
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const lines = text.split("\n");
  if (field) lines.splice(lines.findIndex((l, i) => i > 0 && l.trimEnd() === "---"), 0, `${field}: []${eol.slice(0, -1)}`);
  const whole = lines.join("\n");
  if (!sections.length) return whole;
  const added = sections.map((s) => `## ${s}`).join(eol + eol);
  const views = plainLines(whole).findIndex((l) => /^## Views\s*$/.test(l));
  if (views === -1) return whole.replace(/\s*$/, "") + eol + eol + added + eol;
  const before = lines.slice(0, views).join("\n").replace(/\s*$/, "");
  return [before, added, lines.slice(views).join("\n")].join(eol + eol);
}

// The note with the embeds added at the end of its "## Views" section, or in a new one at the end of the note. The
// text already there keeps its bytes, line endings included.
function withEmbeds(text, embeds) {
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const lines = text.split("\n");
  const plain = plainLines(text);
  const start = plain.findIndex((l) => /^## Views\s*$/.test(l));
  const next = start === -1 ? -1 : plain.findIndex((l, i) => i > start && /^##? /.test(l));
  let end = next === -1 ? lines.length : next;
  while (end > 0 && !lines[end - 1].trim()) end--;
  const parts = [
    lines.slice(0, end).join("\n").replace(/\r$/, ""),
    ...(start === -1 ? ["## Views"] : []),
    ...embeds.map((e) => e.text.replace(/\n/g, eol)),
    ...(next === -1 ? [] : [lines.slice(next).join("\n")]),
  ];
  return parts.join(eol + eol) + (next === -1 ? eol : "");
}

// { bases: [{ from, to }], epics, graph, parts: [{ file, field, sections }], notes: [{ file, embeds }], list, graphList, manual }:
// list has one line per view, epic part, embed, section and field,
// and graphList one per addition to the graph.
function planViews(vault, profile) {
  const rel = (f) => path.relative(vault, f).split(path.sep).join("/");
  const single = fs.existsSync(path.join(vault, ".git"));
  const entry = entryNote(vault);
  const list = [], graphList = [], manual = [];

  const viewsDir = path.join(profile.dir, "views");
  const bases = vaultViews(profile, single).map((f) => ({ from: path.join(viewsDir, f), to: path.join(vault, "_Hub", f) })).filter((b) => !fs.existsSync(b.to));
  for (const b of bases) list.push(`${rel(b.to)} (view)`);
  const epics = single ? {} : planEpics(vault, profile, entry);
  if (epics.template) list.push(`${rel(epics.template.file)} (epic template)`);
  if (epics.section) list.push(`${rel(epics.section.file)}: section "## Epics"`);

  const projects = vaultRepos(vault, entry)
    .map((folder) => ({ folder, note: projectNote(path.join(vault, folder)) })).filter((p) => p.note);
  const graph = planGraph(vault, profile, { single, hub: true, folders: projects.map((p) => p.folder) });
  if (graph.unreadable) manual.push(`${graph.file} is not valid JSON, so the graph colours cannot be added.`);
  else {
    if (graph.isNew) graphList.push(`${rel(graph.file)} (graph look: arrows, sizes and distances, no orphans)`);
    for (const g of graph.added) graphList.push(`${rel(graph.file)}: colour ${g.hex} for ${g.query}`);
  }

  const projectTemplate = walk(path.join(profile.dir, "templates", "project")).find((f) => path.basename(f) === "{{REPO}}.md");
  const read = (...p) => fs.readFileSync(path.join(profile.dir, ...p), "utf8");
  const wanted = [
    ...(entry ? [{ file: path.join(vault, "_Hub", entry), embeds: templateEmbeds(read("views.md")) }] : []),
    ...projects.map((p) => ({ file: path.join(vault, p.folder, "docs", `${p.note.name}.md`),
      embeds: projectTemplate ? templateEmbeds(read("templates", "project", projectTemplate)) : [] })),
  ];
  // Only a profile whose own project note has these parts uses them: nothing writes module notes in observe mode.
  const templateText = projectTemplate ? lf(read("templates", "project", projectTemplate)) : "";
  const profileSections = PROJECT_SECTIONS.filter((s) => hasSection(templateText, s));
  const profileField = frontmatter(templateText)?.has(PROJECT_FIELD);
  const parts = [];
  for (const p of projects) {
    const file = path.join(vault, p.folder, "docs", `${p.note.name}.md`);
    const text = readNote(file), props = frontmatter(text);
    const field = profileField && props && !props.has(PROJECT_FIELD) ? PROJECT_FIELD : "";
    const sections = profileSections.filter((s) => !hasSection(text, s));
    if (field || sections.length) parts.push({ file, field, sections });
    for (const s of sections) list.push(`${rel(file)}: section "## ${s}"`);
    if (field) list.push(`${rel(file)}: field ${field}, for the folders you do not want documented`);
  }
  const notes = [];
  for (const { file, embeds } of wanted) {
    const has = embeddedBases(fs.readFileSync(file, "utf8"));
    const missing = embeds.filter((e) => !has.has(e.base.toLowerCase()));
    if (missing.length) notes.push({ file, embeds: missing });
    for (const e of missing) list.push(`${rel(file)}: embed ![[${e.link}]]`);
  }
  if (!entry) manual.push("No entry note found in _Hub/, so the vault-wide views cannot be embedded.");
  return { bases, epics, graph, parts, notes, list, graphList, manual };
}

// withGraph false leaves the graph as it is.
function applyViews(plan, withGraph) {
  for (const b of plan.bases) fs.writeFileSync(b.to, fs.readFileSync(b.from, "utf8"));
  applyEpics(plan.epics);
  if (withGraph && plan.graphList.length) writeGraph(plan.graph);
  for (const p of plan.parts) fs.writeFileSync(p.file, withProjectParts(fs.readFileSync(p.file, "utf8"), p));
  for (const n of plan.notes) fs.writeFileSync(n.file, withEmbeds(fs.readFileSync(n.file, "utf8"), n.embeds));
}

module.exports = { planViews, applyViews };
