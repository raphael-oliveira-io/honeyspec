#!/usr/bin/env node
// Step 2 of /setup-honeyspec: is the SDD configured in this repo, as its profile's `validation` describes?
// Checks file existence only, never versions, and runs nothing: it prints the missing steps. It reads only the repo.
//
// Usage: node check-sdd.js --sdd <profile id> --repo <dir> [--agent claude|other] [--skills-loaded yes|no]
// --agent says which agent runs the setup (default claude). Claude Code reads skills only from .claude/skills/;
// any other agent counts the skills in any folder the profile lists under anyAgentDirs.
// Exit 0 = configured (prints the glossary file name the skills use); exit 1 = something is missing;
// exit 2 = the skills are not in the repo, so Claude has to say whether they come from a plugin (--skills-loaded).

const fs = require("fs");
const path = require("path");
const { loadProfile } = require("./profile");
const { detectGlossary } = require("./vault");

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? undefined : process.argv[i + 1];
}

// The SDD check for one repo: { ok, steps, found, glossary }. Reads files only. The skills may also ship as a Claude
// Code plugin, which the repo does not show: skillsLoaded says so ("yes" or "no"), and without it `ask` is set.
// agent is "claude" (the default) or "other".
function checkSdd(profile, repo, skillsLoaded, agent = "claude") {
  const v = profile.validation;
  const skills = v.skills;
  const hasAll = (dir) => skills.required.every((s) => fs.existsSync(path.join(dir, s, "SKILL.md")));

  const steps = [];
  const found = [];
  let ask = false;

  const claude = agent !== "other";
  const dirs = claude ? [skills.dir] : (skills.anyAgentDirs || [skills.dir]);
  const dir = dirs.find((d) => hasAll(path.join(repo, d)));
  if (dir) found.push(`skills in ${dir}/`);
  else if (skills.plugin && skillsLoaded === "yes") found.push(`skills from the ${skills.plugin} plugin`);
  else if (claude && skills.installDir && hasAll(path.join(repo, skills.installDir))) steps.push(v.steps.copy);
  else {
    ask = Boolean(skills.plugin) && !skillsLoaded;
    steps.push(claude ? v.steps.install : (v.steps.installAnyAgent || v.steps.install));
  }

  const missingFiles = v.files.filter((f) => !fs.existsSync(path.join(repo, f)));
  const block = v.configBlock;
  const hasBlock = !block || block.files.some((f) => {
    try { return fs.readFileSync(path.join(repo, f), "utf8").split(/\r?\n/).some((l) => l.trim() === block.heading); } catch { return false; }
  });
  if (missingFiles.length || !hasBlock) {
    const what = [...missingFiles, ...(hasBlock ? [] : [`the '${block.heading}' block in ${block.files.join(" or ")}`])];
    steps.push(`${v.steps.configure} (missing: ${what.join(", ")}).`);
  } else found.push(`${v.files.join(", ")} and the config block`);

  if (steps.length) return { ok: false, ask, steps, found };
  return { ok: true, steps, found, glossary: detectGlossary(repo, v.glossary) };
}

function main() {
  if (!arg("sdd") || !arg("repo")) { console.error("Usage: check-sdd.js --sdd <profile id> --repo <dir> [--agent claude|other] [--skills-loaded yes|no]"); return 1; }
  const profile = loadProfile(arg("sdd"));
  if (!profile) { console.error(`No profile '${arg("sdd")}'. Run profile.js to list them.`); return 1; }
  const repo = path.resolve(arg("repo"));
  const r = checkSdd(profile, repo, arg("skills-loaded"), arg("agent"));
  if (r.ask) {
    const prefix = `${profile.validation.skills.plugin}:`;
    console.log(`The ${profile.name} skills are not in ${repo}, so they may come from a plugin. Look at the skills available in this ` +
      `session and run this again, with the same arguments plus --skills-loaded yes if any name starts with "${prefix}", or --skills-loaded no if none does.`);
    return 2;
  }
  if (!r.ok) {
    console.log(`${profile.name} is not configured in ${repo}. Do these steps, then run /setup-honeyspec again:`);
    r.steps.forEach((s, n) => console.log(`  ${n + 1}. ${s}`));
    return 1;
  }
  console.log(`${profile.name} is configured in ${repo} (${r.found.join("; ")}).`);
  console.log(`glossary: ${r.glossary}`);
  return 0;
}

if (require.main === module) process.exit(main());

module.exports = { checkSdd };
