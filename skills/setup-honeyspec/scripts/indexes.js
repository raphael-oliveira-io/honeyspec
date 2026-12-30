// The index notes of a repo whose SDD is in observe mode: one per feature, beside the SDD's files, and one per project.
// They connect the SDD's files to the vault without touching them. deriveIndexes says what each one should hold and
// writeIndexes writes it, so index-notes.js, the note hook and the vault status always agree.
//
// The generated part sits between two markers. Outside them everything is the user's, except the frontmatter keys below,
// the title of a renamed feature and the note that the "Back to" line names.
//
// What the script knows about the SDD is the profile's `features`:
//   folder    the folder, relative to the repo, that holds one folder per feature
//   files     the names that make a folder a feature, in the order the index lists them
//   tasks     the file with the feature's tasks
//   progress  true when its checkboxes can be counted; without it the index says only whether the file is there

const fs = require("fs");
const path = require("path");
const { IGNORED_DIRS, readNote, frontmatter, withoutFences } = require("./notes");

const BEGIN = "<!-- honeyspec:index-begin -->";
const END = "<!-- honeyspec:index-end -->";

const isMarkdown = (name) => /\.md$/i.test(name);
const byName = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const entries = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }) : [])
  .filter((e) => !e.name.startsWith(".") && !(e.isDirectory() && IGNORED_DIRS.has(e.name.toLowerCase())));

// A value as YAML reads it back: a plain number, date or anything with other characters needs quotes.
const yaml = (v) => (/^[A-Za-z0-9_][\w ./-]*$/.test(v) && !/^[\d.:-]+$/.test(v) ? v : JSON.stringify(v));

const projectIndexName = (project) => `${project} - specs`;
// A feature's folder may itself be called specs, which is the project index's name.
const featureIndexName = (project, feature) => (feature.toLowerCase() === "specs" ? `${project} - ${feature} (feature)` : `${project} - ${feature}`);

// Whether the file is an index note, by its frontmatter.
function isIndex(file) {
  try { return isMarkdown(file) && frontmatter(readNote(file))?.get("note-type") === "index"; } catch { return false; }
}

// The names of the repo's feature folders, in order.
function featureFolders(repoDir, { folder, files }) {
  const root = path.join(repoDir, folder);
  return entries(root).filter((e) => e.isDirectory() && files.some((f) => fs.existsSync(path.join(root, e.name, f)))).map((e) => e.name).sort(byName);
}

// Every file of a feature except its index, as paths in its folder: the ones the profile names first, in its order.
function featureFiles(dir, known) {
  const walk = (rel) => entries(path.join(dir, rel)).flatMap((e) => {
    const r = rel ? `${rel}/${e.name}` : e.name;
    return e.isDirectory() ? walk(r) : isIndex(path.join(dir, r)) ? [] : [r];
  });
  const order = (f) => (known.includes(f) ? known.indexOf(f) : known.length);
  return walk("").sort((a, b) => order(a) - order(b) || byName(a, b));
}

// The task file's checkboxes, counted per `## ` heading: [{ name, done, total }]. Tasks before any heading have no name.
// An example in a code block, indented or not, or in a comment is not a task.
function phases(text) {
  const out = [];
  let name = "";
  for (const line of withoutFences(text.replace(/^[ \t]+(?=`{3,}|~{3,})/gm, "")).replace(/<!--[\s\S]*?-->/g, "").split("\n")) {
    const heading = line.match(/^## +(.+?)[ \t#]*$/);
    if (heading) name = heading[1];
    const task = line.match(/^\s*(?:[-*+]|\d+[.)])\s+\[([ xX])\]\s/);
    if (!task) continue;
    if (out.at(-1)?.name !== name) out.push({ name, done: 0, total: 0 });
    out.at(-1).total++;
    if (task[1] !== " ") out.at(-1).done++;
  }
  return out;
}

// One feature: { feature, status, progress, files, phases }, where progress and phases are only for a task file that can be counted.
function readFeature(repoDir, features, feature) {
  const dir = path.join(repoDir, features.folder, feature);
  const files = featureFiles(dir, features.files);
  const out = { feature, files, phases: [] };
  if (!features.tasks) return out;
  const hasTasks = files.includes(features.tasks);
  if (!features.progress) return { ...out, status: hasTasks ? "has tasks" : "no tasks" };
  if (hasTasks) out.phases = phases(readNote(path.join(dir, features.tasks)));
  const sum = (k) => out.phases.reduce((n, p) => n + p[k], 0);
  if (!sum("total")) return { ...out, status: "specifying" };
  return { ...out, status: sum("done") === sum("total") ? "done" : "in-progress", progress: `${sum("done")}/${sum("total")}` };
}

const cell = (text) => text.replace(/\|/g, "\\|");

// A file in a feature's index: a link relative to the index, so that it does not depend on the repo's folder name.
// Obsidian cannot link a file that is not a note, or a name with its own link characters.
const linkable = (name) => !/[[\]|#^]/.test(name);
const fileLine = (f) => (isMarkdown(f) && linkable(f) ? `- [[./${f.replace(/\.md$/i, "")}|${f}]]` : `- \`${f}\``);

function featureRegion(f) {
  const lines = ["## Files", "", ...f.files.map(fileLine)];
  if (f.phases.length) lines.push("", "## Progress", "", "| Phase | Done |", "|---|---|", ...f.phases.map((p) => `| ${cell(p.name) || "(no phase)"} | ${p.done}/${p.total} |`));
  return lines.join("\n");
}

// The table of a project's features, with only the columns the profile can fill.
function projectRegion(project, list, features) {
  if (!list.length) return "No features yet.";
  const columns = [["Feature", (f) => (linkable(f.feature) ? `[[${featureIndexName(project, f.feature)}\\|${f.feature}]]` : `\`${cell(f.feature)}\``)],
    ...(features.tasks ? [["Status", (f) => f.status]] : []), ...(features.progress ? [["Progress", (f) => f.progress || ""]] : [])];
  const row = (cells) => `| ${cells.join(" | ")} |`;
  return [row(columns.map((c) => c[0])), `|${"---|".repeat(columns.length)}`, ...list.map((f) => row(columns.map((c) => c[1](f))))].join("\n");
}

// The frontmatter lines with the script's own keys set, or taken out when undefined. The user's keys stay as they are.
// What git leaves after a merge conflict goes: its marker lines, and one of the script's keys given twice. Returns null
// when a key of the user's is there twice, because only they know which one is right.
function mergeFrontmatter(lines, own) {
  const out = [], seen = new Set();
  let skipping = false;
  for (const line of lines) {
    if (/^(<{7}|={7}|>{7}|\|{7})( |$)/.test(line)) continue;
    const key = line.match(/^([A-Za-z][\w-]*):/)?.[1];
    // A value can go on in indented lines and list items. Any other line without a plain key is the user's.
    if (!key) {
      if (!/^\s|^- |^$/.test(line)) skipping = false;
      if (!skipping) out.push(line);
      continue;
    }
    if (seen.has(key) && !(key in own) && !["tags", "created"].includes(key)) return null;
    skipping = key in own || seen.has(key);
    if (!skipping) out.push(line);
    if (!seen.has(key) && key in own && own[key] !== undefined) out.push(`${key}: ${yaml(own[key])}`);
    seen.add(key);
  }
  for (const [key, value] of Object.entries(own)) if (!seen.has(key) && value !== undefined) out.push(`${key}: ${yaml(value)}`);
  return out;
}

const matches = (text, part) => text.split(part).length - 1;

// The text an index should have. old is its text now, or null for a new one, and oldName its name now. Returns null when old cannot be updated,
// because it has no frontmatter, a key of the user's twice in it, or not exactly one pair of markers.
function indexText(old, oldName, { title, parent, own, region }) {
  const generated = `${BEGIN}\n${region}\n${END}`;
  if (old === null) {
    const created = new Date().toISOString().slice(0, 10);
    const fm = [...mergeFrontmatter([], own), `tags: [index, ${yaml(own.project)}]`, `created: ${created}`];
    return `---\n${fm.join("\n")}\n---\n# ${title}\n\nBack to [[${parent}]]\n\n${generated}\n`;
  }
  const fm = old.match(/^---\n([\s\S]*?)\n---(?=\n|$)/);
  const start = old.indexOf(BEGIN), end = old.indexOf(END);
  if (!fm || start < fm[0].length || end < start || matches(old, BEGIN) !== 1 || matches(old, END) !== 1) return null;
  // After a rename the title is still the feature's old name, or the project index's.
  const oldTitles = [frontmatter(old).get("feature")?.replace(/^"|"$/g, ""), oldName].map((t) => `# ${t}`);
  const keys = mergeFrontmatter(fm[1].split("\n"), own);
  if (!keys) return null;
  const head = old.slice(fm[0].length, start).split("\n")
    .map((l) => (oldTitles.includes(l) ? `# ${title}` : l)).join("\n")
    .replace(/^Back to \[\[[^\]|#]+/m, () => `Back to [[${parent}`);
  return `---\n${keys.join("\n")}\n---${head}${generated}${old.slice(end + END.length)}`;
}

const DAMAGED = `it needs frontmatter with no key twice, and exactly one pair of the markers ${BEGIN} and ${END}. ` +
  "Repair them, or move your own text out, delete the file and run this again.";
const STRAY = "it belongs to no feature any more, and you changed its title, frontmatter or text. Move what you want to keep out and delete the file.";

// One index: { file, from, state, text, extra, why }. state is up-to-date, missing, stale or damaged. from is the index's
// file now, when its feature or project was renamed, and extra lists other index notes in the same folder. why says what
// the user has to do about a damaged one.
function planIndex(dir, name, wanted) {
  const file = path.join(dir, `${name}.md`);
  const names = entries(dir).filter((e) => e.isFile()).map((e) => e.name);
  // Where names ignore case, as on Windows, the file of a feature renamed only in case is there under its old name.
  const there = !names.includes(`${name}.md`) && fs.existsSync(file) && names.find((n) => n.toLowerCase() === `${name}.md`.toLowerCase());
  const others = names.filter((n) => n !== `${name}.md` && n !== there).map((n) => path.join(dir, n)).filter(isIndex);
  const from = there ? path.join(dir, there) : !fs.existsSync(file) && others.length === 1 ? others[0] : file;
  const extra = from === file ? others : [];
  const old = fs.existsSync(from) ? readNote(from) : null;
  const text = indexText(old, path.basename(from, ".md"), wanted);
  const state = old === null ? "missing" : text === null ? "damaged" : text !== old || from !== file ? "stale" : "up-to-date";
  return { file, from, state, text, extra, why: DAMAGED };
}

// Whether an index note holds nothing but what the script writes in a new one: its keys, its tags, its title and the
// "Back to" line, with no comment in the frontmatter.
function onlyGenerated(text) {
  const parts = text.split(BEGIN), head = parts[0].match(/^---\n([\s\S]*?)\n---\n# ([^\n]*)\n\nBack to \[\[[^\]\n]*\]\]\n\n$/);
  if (!head || parts.length !== 2 || matches(text, END) !== 1 || parts[1].split(END)[1].trim() !== "") return false;
  const props = frontmatter(text), project = props.get("project"), feature = props.get("feature");
  if (!project || /(^|\s)#/m.test(head[1].replace(/"[^"\n]*"/g, ""))) return false;
  if (![...props.keys()].every((k) => ["note-type", "project", "feature", "status", "progress", "tags", "created"].includes(k))) return false;
  const plain = (v) => v.replace(/^"(.*)"$/, "$1");
  // Obsidian writes the tags as a list with one per line.
  const tags = (props.get("tags") || "").replace(/^\[(.*)\]$/, "$1").split(",").map((t) => plain(t.trim()));
  return tags.join("\n") === `index\n${plain(project)}` && plain(yaml(head[2])) === plain(feature || yaml(projectIndexName(plain(project))));
}

// The indexes that belong to no feature: its folder was moved deeper, as when an SDD archives it, or lost its files, or
// the features folder is another one now. One with only generated text can go; the user decides about any other.
function strayIndexes(repoDir, root, list) {
  const walk = (dir) => entries(dir).flatMap((e) => {
    const p = path.join(dir, e.name);
    return !e.isDirectory() ? [p] : fs.existsSync(path.join(p, ".git")) ? [] : walk(p);
  });
  // planIndex answers for what sits beside the project's index and each feature's.
  const planned = new Set([root, ...list.map((name) => path.join(root, name))]);
  const ours = (file) => !planned.has(path.dirname(file)) && isIndex(file) && readNote(file).includes(BEGIN);
  return walk(repoDir).filter(ours).map((file) => ({ file, from: file, text: null, extra: [], ...(onlyGenerated(readNote(file)) ? { state: "stray" } : { state: "damaged", why: STRAY }) }));
}

// What every index of the repo should hold: the features', the stray ones and then the project's, each as planIndex gives
// it, with the name of its feature. A stray one has state "stray" and goes. project is the project's slug and note the name of its project note. Writes nothing.
function deriveIndexes(repoDir, profile, { project, note }) {
  project = project.replace(/^(["'])(.*)\1$/, "$2");
  const { features } = profile;
  const root = path.join(repoDir, features.folder);
  const list = featureFolders(repoDir, features).map((f) => readFeature(repoDir, features, f));
  return [
    ...list.map((f) => ({ feature: f.feature, ...planIndex(path.join(root, f.feature), featureIndexName(project, f.feature), {
      title: f.feature, parent: projectIndexName(project), region: featureRegion(f),
      own: { "note-type": "index", project, feature: f.feature, status: f.status, progress: f.progress },
    }) })),
    ...strayIndexes(repoDir, root, list.map((f) => f.feature)),
    planIndex(root, projectIndexName(project), {
      title: projectIndexName(project), parent: note, region: projectRegion(project, list, features), own: { "note-type": "index", project },
    }),
  ];
}

// Writes the indexes that are missing or stale, each with the line endings it had, and deletes the stray ones. A damaged
// one is left alone.
function writeIndexes(indexes) {
  for (const { file, from, state, text } of indexes) {
    if (state === "stray") fs.unlinkSync(file);
    if (state !== "missing" && state !== "stale") continue;
    const crlf = state === "stale" && fs.readFileSync(from, "utf8").includes("\r\n");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    // First the name: where names ignore case, both can be the same file.
    if (from !== file) fs.renameSync(from, file);
    fs.writeFileSync(file, crlf ? text.replace(/\n/g, "\r\n") : text);
  }
}

module.exports = { BEGIN, END, deriveIndexes, writeIndexes, projectIndexName, featureFolders };
