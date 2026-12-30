#!/usr/bin/env node
// Step 2 of /setup-honeyspec: is the SDD configured in this repo, as its profile's `validation` describes?
// Checks file existence only, never versions, and runs nothing: it prints the missing steps. It reads only the repo.
//
// Usage: node check-sdd.js --sdd <profile id> --repo <dir> [--agent claude|other] [--skills-loaded yes|no]
// --agent says which agent runs the setup (default claude). Claude Code reads skills only from .claude/skills/;
// any other agent counts the skills in any folder the profile lists under anyAgentDirs.
// Exit 0 = configured (prints the glossary file name the skills use); exit 1 = something is missing;
// exit 2 = the skills are not in the repo, so the agent has to say whether its session has them (--skills-loaded): from
// the plugin in Claude Code, or installed for the user or by a plugin in any other agent.

const fs = require("fs");
const path = require("path");
const { loadProfile, CUSTOM } = require("./profile");
const { detectGlossary, enclosingRepo, findVault, realPath } = require("./vault");

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? undefined : process.argv[i + 1];
}

// The SDD check for one repo: { ok, steps, found, glossary }, or with steps to do, hasSkills: whether only the SDD's own setup is missing. Reads files only. The skills may also come from a plugin
// or, outside Claude Code, be installed for the user, which the repo does not show: skillsLoaded says so ("yes" or
// "no"), and without it `ask` is set.
// agent is "claude" (the default) or "other". A profile without `skills`, as in observe mode, is checked by its files only.
function checkSdd(profile, repo, skillsLoaded, agent = "claude") {
  const v = profile.validation;
  const skills = v.skills;
  const hasAll = (dir) => skills.required.every((s) => fs.existsSync(path.join(dir, s, "SKILL.md")));

  const steps = [];
  const found = [];
  let ask = false;

  const claude = agent !== "other";
  const dirs = !skills ? [] : claude ? [skills.dir] : (skills.anyAgentDirs || [skills.dir]);
  const dir = dirs.find((d) => hasAll(path.join(repo, d)));
  if (!skills) { /* nothing to look for */ }
  else if (dir) found.push(`skills in ${dir}/`);
  else if (!claude && skillsLoaded === "yes") found.push("skills available in the session");
  else if (skills.plugin && skillsLoaded === "yes") found.push(`skills from the ${skills.plugin} plugin`);
  else if (claude && skills.installDir && hasAll(path.join(repo, skills.installDir))) {
    // The plugin may be on as well, and then nothing has to be copied.
    ask = Boolean(skills.plugin) && !skillsLoaded;
    steps.push(v.steps.copy);
  } else {
    ask = (!claude || Boolean(skills.plugin)) && !skillsLoaded;
    steps.push(claude ? v.steps.install : (v.steps.installAnyAgent || v.steps.install));
  }

  const hasSkills = !steps.length;
  const missingFiles = v.files.filter((f) => !fs.existsSync(path.join(repo, f)));
  const block = v.configBlock;
  const hasBlock = !block || block.files.some((f) => {
    try { return fs.readFileSync(path.join(repo, f), "utf8").split(/\r?\n/).some((l) => l.trim() === block.heading); } catch { return false; }
  });
  if (missingFiles.length || !hasBlock) {
    const what = [...missingFiles, ...(hasBlock ? [] : [`the '${block.heading}' block in ${block.files.join(" or ")}`])];
    steps.push(`${v.steps.configure} (missing: ${what.join(", ")}).`);
  } else found.push(v.files.join(", ") + (block ? " and the config block" : ""));

  if (steps.length) return { ok: false, ask, hasSkills, steps, found };
  return { ok: true, steps, found, glossary: detectGlossary(repo, v.glossary) };
}

// What to tell the user about a folder that is not the root of a git repo.
function gitAdvice(repo, configured) {
  const outer = enclosingRepo(repo);
  if (outer) return `${repo} is a subfolder of the git repo ${outer}, not a repo of its own. Do not create a git repo inside it. ` +
    `If this folder is part of that project, open the session in ${outer} and run the setup there.`;
  if (!configured) return `${repo} is also not a git repo. If this folder is one project, run \`git init -b main\` in it before you run ` +
    `setup-honeyspec again. If it only holds the repos of several projects, leave it as it is and do the steps above inside each repo.`;
  // The vault is the session's folder, so a configured repo there is a vault of its own.
  if (realPath(repo) === realPath(process.cwd())) return `${repo} is not a git repo. Run \`git init -b main\` in it before going on: ` +
    `a vault made of one repo is only recognized in a git repo.`;
  return `${repo} is not a git repo yet. The setup works without it, but each project of the vault is meant to be a repo: run \`git init -b main\` in it.`;
}

function main() {
  if (!arg("sdd") || !arg("repo")) { console.error("Usage: check-sdd.js --sdd <profile id> --repo <dir> [--agent claude|other] [--skills-loaded yes|no]"); return 1; }
  // The custom profile is the vault's.
  const vault = arg("sdd") === CUSTOM ? findVault(arg("repo")) : null;
  const profile = loadProfile(arg("sdd"), vault || path.resolve(arg("repo")));
  if (!profile && arg("sdd") === CUSTOM) { console.error("No usable _Hub/profile.json in this vault. On the first setup of a vault the hub scaffold writes it, and checks the repo itself."); return 1; }
  if (!profile) { console.error(`No profile '${arg("sdd")}'. Run profile.js to list them.`); return 1; }
  const repo = path.resolve(arg("repo"));
  if (!fs.existsSync(repo)) { console.error(`${repo} does not exist. Check the --repo path.`); return 1; }
  const isRepo = fs.existsSync(path.join(repo, ".git"));
  const r = checkSdd(profile, repo, arg("skills-loaded"), arg("agent"));
  if (r.ask) {
    const { plugin, required } = profile.validation.skills;
    if (arg("agent") === "other") {
      console.log(`The ${profile.name} skills are not in ${repo}, so they may be installed for the user or come from a plugin. Look for these: ` +
        `${required.join(", ")}. Each one counts, with or without a prefix such as "${plugin}:", if this session lists it or if ` +
        `<name>/SKILL.md is in one of your user-level or plugin skill folders (such as ~/.agents/skills/). Check the folders before ` +
        `you say one is missing: many agents do not list the skills that only the user can call. Then run this again, with the same ` +
        `arguments plus --skills-loaded yes if all of them are there, or --skills-loaded no if any is not.`);
      return 2;
    }
    const prefix = `${plugin}:`;
    console.log(`The ${profile.name} skills are not where Claude Code reads them in ${repo}, so they may come from a plugin. Look at the skills available in this ` +
      `session and run this again, with the same arguments plus --skills-loaded yes if any name starts with "${prefix}", or --skills-loaded no if none does.`);
    return 2;
  }
  if (!r.ok) {
    // An SDD without `skills` in its profile is only looked for by its files, so nothing says that it is installed.
    console.log(!profile.validation.skills
      ? `${profile.name} is not set up in ${repo}. Do this, then run the setup-honeyspec skill again:`
      : r.hasSkills
      ? `The ${profile.name} skills are installed: do not install them again. What is missing is their own setup, which has not been finished in ${repo}. Do this, then run the setup-honeyspec skill again:`
      : `The ${profile.name} skills are not installed where this agent reads them in ${repo}. Do these steps, then run the setup-honeyspec skill again:`);
    r.steps.forEach((s, n) => console.log(`  ${n + 1}. ${s}`));
    if (!isRepo) console.log(gitAdvice(repo, false));
    return 1;
  }
  console.log(`${profile.name} is configured in ${repo} (${r.found.join("; ")}).`);
  if (r.glossary) console.log(`glossary: ${r.glossary}`);
  if (!isRepo) console.log(gitAdvice(repo, true));
  return 0;
}

if (require.main === module) process.exit(main());

module.exports = { checkSdd };
