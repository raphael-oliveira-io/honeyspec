// Loads SDD profiles from the setup skill's profiles/<id>/ folders (inside the skill, so `npx skills` copies them).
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

module.exports = { listProfiles, loadProfile, vaultSdd };
