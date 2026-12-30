// Loads SDD profiles from the setup skill's profiles/<id>/ folders (inside the skill, so `npx skills` copies them).
// A profile's `mode` says how the plugin adapts the SDD. "steer", also the meaning of no mode, appends blocks to the SDD's
// config so that it writes in the vault format. "observe" never touches the SDD's files: `features` says where they are,
// and index notes connect them to the vault (see index-notes.js).
// An SDD with no profile here uses `custom`: the vault holds its own profile in _Hub/profile.json, in observe mode, written
// by the hub scaffold from the user's answers. profiles/custom/ has the texts for it.
// Run directly, it lists the available profiles: `node profile.js`.

const fs = require("fs");
const path = require("path");
const { IGNORED_DIRS } = require("./notes");

const PROFILES = path.join(__dirname, "..", "profiles");

function listProfiles() {
  if (!fs.existsSync(PROFILES)) return [];
  return fs.readdirSync(PROFILES, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(PROFILES, d.name, "profile.json")))
    .map((d) => loadProfile(d.name));
}

const CUSTOM = "custom";
const customFile = (vault) => path.join(vault, "_Hub", "profile.json");

// The profile with this id, or null when there is none. The custom one is the vault's, and null when it cannot be used.
function loadProfile(id, vault) {
  const dir = path.join(PROFILES, id);
  if (id === CUSTOM) {
    try {
      const own = JSON.parse(fs.readFileSync(customFile(vault), "utf8").replace(/^\uFEFF/, ""));
      // The user may have edited it by hand, so everything that follows from the answers is worked out again.
      const { folder, files, tasks } = own.features;
      const profile = customProfile({ name: String(own.name || "this SDD"), folder, specs: files, tasks });
      return customProblem(profile.features) ? null : { ...profile, dir, "epic-view": { file: "Epic.base", view: "Progress" }, "graph-colors": own["graph-colors"] || profile["graph-colors"] };
    } catch { return null; }
  }
  const file = path.join(dir, "profile.json");
  if (!fs.existsSync(file)) return null;
  return { dir, ...JSON.parse(fs.readFileSync(file, "utf8")) };
}

// A path in a repo, as the profile keeps it: forward slashes, with no ./ before it or / after it.
const cleanPath = (p) => String(p || "").trim().replace(/\\/g, "/").replace(/^(\.\/+)+/, "").replace(/\/+$/, "");

// Why a custom profile cannot use this features folder and these files, or "".
function customProblem({ folder, files, tasks }) {
  const all = [folder, ...(Array.isArray(files) ? files : []), ...(tasks ? [tasks] : [])];
  if (!folder || folder === "." || !Array.isArray(files) || !files.length) return "A custom profile needs the folder that holds one folder per feature, and the name of at least one file in them.";
  if (all.some((p) => typeof p !== "string" || path.posix.isAbsolute(p) || /^[A-Za-z]:|\\/.test(p) || p.split("/").includes(".."))) return "The folder and the files must be paths inside the repo.";
  const parts = folder.split("/");
  const hidden = parts.find((s) => s.startsWith("."));
  if (hidden) return `Obsidian never shows a folder whose name starts with a dot, such as ${hidden}, so its files cannot be part of a vault.`;
  const skipped = parts.find((s) => IGNORED_DIRS.has(s.toLowerCase()) || s.toLowerCase() === "_hub");
  return skipped ? `Honeyspec never looks inside folders named ${skipped}, so this SDD's files cannot be part of a vault.` : "";
}

// The custom profile for the user's answers, as _Hub/profile.json holds it.
function customProfile({ name, folder, specs, tasks }) {
  folder = cleanPath(folder);
  tasks = cleanPath(tasks) || undefined;
  const files = [...new Set([...specs.map(cleanPath), tasks].filter(Boolean))];
  return {
    id: CUSTOM, name, custom: true, mode: "observe",
    validation: { files: [folder], steps: { configure: `Create the first feature with ${name} in this repo` } },
    features: { folder, files, tasks },
    "graph-colors": { index: "#FF9A3C" },
  };
}

const observes = (profile) => profile?.mode === "observe";

// The folder of a repo that holds the SDD's own files, in observe mode: the top folder of the features folder, because an
// SDD such as OpenSpec keeps other files beside it. docs/ has the project's notes too, so there it is the features folder.
function sddFolder({ features }) {
  const top = features.folder.split("/")[0];
  return top.toLowerCase() === "docs" ? features.folder : top;
}

// The SDD's name and features folder, for the texts of an observe-mode profile.
const sddVars = (profile) => (observes(profile) ? { SDD_NAME: profile.name, SDD_FOLDER: profile.features.folder, SDD_ROOT: sddFolder(profile) } : {});

// The `sdd:` value in the frontmatter of <vault>/_Hub/Note-Conventions.md, or null.
function vaultSdd(vault) {
  try {
    const text = fs.readFileSync(path.join(vault, "_Hub", "Note-Conventions.md"), "utf8").replace(/\r\n/g, "\n");
    const fm = text.match(/^---\n([\s\S]*?)\n---\n/);
    const m = fm && fm[1].match(/^sdd:\s*(\S+)/m);
    return m ? m[1] : null;
  } catch {
    return null;
  }
}

if (require.main === module) {
  for (const p of listProfiles()) console.log(`${p.id}\t${p.name}`);
  console.log(`${CUSTOM}\tAnother SDD (untested; Honeyspec only links its files)`);
}

module.exports = { listProfiles, loadProfile, vaultSdd, observes, sddFolder, sddVars, CUSTOM, customFile, customProfile, customProblem };
