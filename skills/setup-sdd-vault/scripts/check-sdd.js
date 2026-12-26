#!/usr/bin/env node
// Step 2 of /setup-sdd-vault: is the SDD configured in this repo, as its profile's `validation` describes?
// Checks file existence only, never versions, and runs nothing: it prints the missing steps.
//
// Usage: node check-sdd.js --sdd <profile id> --repo <dir>
// Exit 0 = configured (prints the glossary file name the skills use); exit 1 = something is missing.

const fs = require("fs");
const os = require("os");
const path = require("path");
const { loadProfile } = require("./profile");
const { detectGlossary } = require("./vault");

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? undefined : process.argv[i + 1];
}

// The SDD check for one repo: { ok, steps, found, glossary }. Reads files only.
function checkSdd(profile, repo) {
  const v = profile.validation;
  const skills = v.skills;
  const hasAll = (dir) => skills.required.every((s) => fs.existsSync(path.join(dir, s, "SKILL.md")));

  // The skills may also ship as a Claude Code plugin; an enabled one counts as installed.
  function pluginEnabled() {
    if (!skills.plugin) return false;
    const files = [path.join(os.homedir(), ".claude", "settings.json"), path.join(repo, ".claude", "settings.json"), path.join(repo, ".claude", "settings.local.json")];
    return files.some((f) => {
      try {
        const enabled = JSON.parse(fs.readFileSync(f, "utf8")).enabledPlugins || {};
        return Object.entries(enabled).some(([k, on]) => k.startsWith(`${skills.plugin}@`) && on);
      } catch { return false; }
    });
  }

  const steps = [];
  const found = [];

  if (hasAll(path.join(repo, skills.dir))) found.push(`skills in ${skills.dir}/`);
  else if (pluginEnabled()) found.push(`skills from the ${skills.plugin} plugin`);
  else if (skills.installDir && hasAll(path.join(repo, skills.installDir))) steps.push(v.steps.copy);
  else steps.push(v.steps.install);

  const missingFiles = v.files.filter((f) => !fs.existsSync(path.join(repo, f)));
  const block = v.configBlock;
  const hasBlock = !block || block.files.some((f) => {
    try { return fs.readFileSync(path.join(repo, f), "utf8").split(/\r?\n/).some((l) => l.trim() === block.heading); } catch { return false; }
  });
  if (missingFiles.length || !hasBlock) {
    const what = [...missingFiles, ...(hasBlock ? [] : [`the '${block.heading}' block in ${block.files.join(" or ")}`])];
    steps.push(`${v.steps.configure} (missing: ${what.join(", ")}).`);
  } else found.push(`${v.files.join(", ")} and the config block`);

  if (steps.length) return { ok: false, steps, found };
  return { ok: true, steps, found, glossary: detectGlossary(repo, v.glossary) };
}

function main() {
  if (!arg("sdd") || !arg("repo")) { console.error("Usage: check-sdd.js --sdd <profile id> --repo <dir>"); return 1; }
  const profile = loadProfile(arg("sdd"));
  if (!profile) { console.error(`No profile '${arg("sdd")}'. Run profile.js to list them.`); return 1; }
  const repo = path.resolve(arg("repo"));
  const r = checkSdd(profile, repo);
  if (!r.ok) {
    console.log(`${profile.name} is not configured in ${repo}. Do these steps, then run /setup-sdd-vault again:`);
    r.steps.forEach((s, n) => console.log(`  ${n + 1}. ${s}`));
    return 1;
  }
  console.log(`${profile.name} is configured in ${repo} (${r.found.join("; ")}).`);
  console.log(`glossary: ${r.glossary}`);
  return 0;
}

if (require.main === module) process.exit(main());

module.exports = { checkSdd };
