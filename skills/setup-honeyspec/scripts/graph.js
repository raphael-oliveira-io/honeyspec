// The vault's graph settings, .obsidian/graph.json: its look in a vault that has none yet, and the colour groups.
// Everything here only adds. A setting or a group that is already there is the user's.

const fs = require("fs");
const path = require("path");

// The look of the honeyspec-example vault, without its search filter, zoom and panel state.
const LOOK = {
  search: "",
  showTags: false,
  showAttachments: false,
  hideUnresolved: true,
  showOrphans: false,
  showArrow: true,
  textFadeMultiplier: -1.5,
  nodeSizeMultiplier: 1.3,
  lineSizeMultiplier: 1.2,
  centerStrength: 0.518713248970312,
  repelStrength: 14,
  linkStrength: 1,
  linkDistance: 160,
};
const HUB_COLOR = "#A78BFA";
// The projects' colours, in the order they are given out.
const PALETTE = ["#3B9EFF", "#FF9A3C", "#4ADE80", "#F472B6", "#FACC15", "#22D3EE", "#F87171", "#A3E635"];
// The core note types' colours in a single-repo vault. The profile has its own types' in `graph-colors`.
const TYPE_COLORS = { hub: HUB_COLOR, project: "#3B9EFF", adr: "#F87171", glossary: "#22D3EE" };

const graphFile = (vault) => path.join(vault, ".obsidian", "graph.json");
const toRgb = (hex) => parseInt(hex.slice(1), 16);

// What a group's query targets, so two spellings of it compare equal: "path prices" for path:prices, path:"prices"
// and path:"prices/", "type spec" for ["note-type":spec]. Any other query gives null.
function target(query) {
  const text = String(query || "").trim();
  const folder = text.match(/^path:\s*(?:"([^"]+)"|([^\s"()]+))$/i);
  if (folder) return `path ${(folder[1] || folder[2]).replace(/\/+$/, "").toLowerCase()}`;
  const type = text.match(/^\[\s*"?note-type"?\s*:\s*"?([\w-]+)"?\s*\]$/i);
  return type ? `type ${type[1].toLowerCase()}` : null;
}

// The first colour of the palette that the fewest groups use: a free one, or the palette from its start again.
function nextColor(groups) {
  const uses = PALETTE.map((hex) => groups.filter((g) => g?.color?.rgb === toRgb(hex)).length);
  return PALETTE[uses.indexOf(Math.min(...uses))];
}

// What the vault's graph is missing: { file, graph, isNew, added: [{ query, hex }] }, where graph is the settings with
// the missing groups after the user's own. Nothing is written. In a vault of several repos the groups are _Hub (with
// hub) and the given project folders; in a single-repo vault, one per note type.
// { file, unreadable: true } when the file is not valid JSON.
function planGraph(vault, profile, { single, hub, folders = [] }) {
  const file = graphFile(vault);
  const isNew = !fs.existsSync(file);
  let graph = { ...LOOK };
  if (!isNew) {
    try { graph = JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); } catch { graph = null; }
    if (!graph || typeof graph !== "object" || Array.isArray(graph)) return { file, unreadable: true };
  }
  const groups = Array.isArray(graph.colorGroups) ? [...graph.colorGroups] : [];
  const added = [];
  const add = (query, hex) => {
    if (groups.some((g) => target(g?.query) === target(query))) return;
    const color = hex || nextColor(groups);
    groups.push({ query, color: { a: 1, rgb: toRgb(color) } });
    added.push({ query, hex: color });
  };
  if (single) {
    for (const [type, hex] of Object.entries({ ...TYPE_COLORS, ...profile["graph-colors"] })) add(`["note-type":${type}]`, hex);
  } else {
    if (hub) add('path:"_Hub/"', HUB_COLOR);
    for (const folder of folders) add(`path:"${folder}/"`);
  }
  return { file, graph: { ...graph, colorGroups: groups }, isNew, added };
}

// Whether the vault has a graph tab open in Obsidian, by the tabs Obsidian keeps in workspace.json. An open graph tab
// holds the old settings, and the next zoom or change in it writes them over graph.json. The file stays the same after
// Obsidian closes, so a tab can be listed there with Obsidian not running.
function graphTabOpen(vault) {
  const lists = (node) => Boolean(node) && typeof node === "object" && (node.type === "graph" || Object.values(node).some(lists));
  try { return lists(JSON.parse(fs.readFileSync(path.join(vault, ".obsidian", "workspace.json"), "utf8"))); } catch { return false; }
}

const GRAPH_TAB_ADVICE = "The graph tab is open in Obsidian, which would write its old settings over these colours. " +
  "Close the graph tab and run the same command again. If Obsidian is not running, run it with --graph-closed.";

const GRAPH_TAB_DRY_RUN = "The graph tab is open in Obsidian, so the graph's additions would not be written. " +
  "Close the graph tab before running this without --dry-run. If Obsidian is not running, add --graph-closed to that run.";

function writeGraph(plan) {
  fs.mkdirSync(path.dirname(plan.file), { recursive: true });
  fs.writeFileSync(plan.file, JSON.stringify(plan.graph, null, 2) + "\n");
}

module.exports = { planGraph, writeGraph, graphTabOpen, GRAPH_TAB_ADVICE, GRAPH_TAB_DRY_RUN };
