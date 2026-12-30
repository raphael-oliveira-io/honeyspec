// Loads SDD profiles from the setup skill's profiles/<id>/ folders (inside the skill, so `npx skills` copies them).
// A profile's `mode` says how the plugin adapts the SDD. "steer", also the meaning of no mode, appends blocks to the SDD's
// config so that it writes in the vault format. "observe" never touches the SDD's files: `features` says where they are,
// and index notes connect them to the vault (see index-notes.js).
// Run directly, it lists the available profiles: `node profile.js`.

const fs = require("fs");
const path = require("path");

const PROFILES = path.join(__dirname, "..", "profiles");

function listProfiles() {
  if (!fs.existsSync(PROFILES)) return [];
  return fs.readdirSync(PROFILES, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(PROFILES, d.name, "profile.json")))
    .map((d) => loadProfile(d.name));
}

function loadProfile(id) {
  const dir = path.join(PROFILES, id);
  const file = path.join(dir, "profile.json");
  if (!fs.existsSync(file)) return null;
  return { dir, ...JSON.parse(fs.readFileSync(file, "utf8")) };
}

const observes = (profile) => profile?.mode === "observe";

// The SDD's name and features folder, for the texts of an observe-mode profile.
const sddVars = (profile) => (observes(profile) ? { SDD_NAME: profile.name, SDD_FOLDER: profile.features.folder } : {});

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
}

module.exports = { listProfiles, loadProfile, vaultSdd, observes, sddVars };
