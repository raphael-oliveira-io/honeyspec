// The Bases views, graph colours and epic files a vault set up before they existed is missing. planViews only looks;
// applyViews writes what the plan lists. Both only add: what the vault already has is the user's.

const fs = require("fs");
const path = require("path");
const { walk, entryNote } = require("./vault");
const { vaultRepos, projectNote } = require("./vault-status");
const { planGraph, writeGraph } = require("./graph");
const { vaultViews, planEpics, applyEpics } = require("./epics");
const { withoutFences } = require("./check-obsidian-note");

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

// The note with the embeds added at the end of its "## Views" section, or in a new one at the end of the note. The
// text already there keeps its bytes, line endings included.
function withEmbeds(text, embeds) {
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const lines = text.split("\n");
  // Blanked code blocks keep their lines, so a heading in an example is not taken for the note's own.
  const plain = lf(text).replace(/^(`{3,}|~{3,})[\s\S]*?^\1[`~]*[ \t]*$/gm, (block) => block.replace(/[^\n]+/g, "")).split("\n");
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

// { bases: [{ from, to }], epics, graph, notes: [{ file, embeds }], list, graphList, manual }: list has one line per view, epic part and embed,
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
  const notes = [];
  for (const { file, embeds } of wanted) {
    const has = embeddedBases(fs.readFileSync(file, "utf8"));
    const missing = embeds.filter((e) => !has.has(e.base.toLowerCase()));
    if (missing.length) notes.push({ file, embeds: missing });
    for (const e of missing) list.push(`${rel(file)}: embed ![[${e.link}]]`);
  }
  if (!entry) manual.push("No entry note found in _Hub/, so the vault-wide views cannot be embedded.");
  return { bases, epics, graph, notes, list, graphList, manual };
}

// withGraph false leaves the graph as it is.
function applyViews(plan, withGraph) {
  for (const b of plan.bases) fs.writeFileSync(b.to, fs.readFileSync(b.from, "utf8"));
  applyEpics(plan.epics);
  if (withGraph && plan.graphList.length) writeGraph(plan.graph);
  for (const n of plan.notes) fs.writeFileSync(n.file, withEmbeds(fs.readFileSync(n.file, "utf8"), n.embeds));
}

module.exports = { planViews, applyViews };
