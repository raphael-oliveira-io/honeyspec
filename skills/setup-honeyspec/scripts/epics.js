// Epics: a goal that spans two or more projects has a note in _Hub/epics/, written from the Hub's epic template and listed
// in the entry note's "## Epics" (ADR 0004). A single-repo vault cannot have one: its "## Epics" only says why.

const fs = require("fs");
const path = require("path");
const { fill, walk } = require("./vault");
const { withoutFences } = require("./links");
const { observes } = require("./profile");

const HUB_TEMPLATES = path.join(__dirname, "..", "templates", "hub");
const TEMPLATE = path.join("_Hub", "templates", "Epic template.md");

// The line under "## Epics" in the entry note.
const epicsIntro = (single) => (single
  ? "An epic is a goal that spans two or more projects, so a vault with one repo has none."
  : "Goals that span two or more projects. Each epic links the specs that serve it.");

// What the epic template says for this profile: how to name a feature in `features`, what to link under "## Specs", and the
// part that shows the profile's epic view, "" when it has none. In observe mode a feature goes by its index note, which
// has the project in its name, because two repos can both have a feature 001-login.
function epicVars(profile) {
  const v = profile["epic-view"], observed = observes(profile);
  return {
    EPIC_FEATURE: observed ? "<project> - <feature>" : "<feature-slug>",
    EPIC_SPEC: observed ? "<project> - <feature>" : "<feature-slug> - spec",
    EPIC_PROGRESS: v ? `\n## Progress\n\n![[${v.file}#${v.view}]]` : "",
  };
}

// The profile's views that this vault gets, as paths under the profile's views/. The epic view is only for several repos.
const vaultViews = (profile, single) => walk(path.join(profile.dir, "views")).filter((f) => !single || f !== profile["epic-view"]?.file);

// What a vault of several repos is missing for epics: { template: { file, text } } for the epic template and
// { section: { file } } for "## Epics" in the entry note, each only when it is missing. Nothing is written.
function planEpics(vault, profile, entry) {
  if (!entry) return {};
  const out = {};
  const file = path.join(vault, TEMPLATE);
  if (!fs.existsSync(file)) {
    const vars = { SYSTEM: entry.replace(/\.md$/, ""), ...epicVars(profile) };
    out.template = { file, text: fill(fs.readFileSync(path.join(HUB_TEMPLATES, TEMPLATE), "utf8"), vars) };
  }
  const note = path.join(vault, "_Hub", entry);
  if (!/^#{1,6}[ \t]+Epics[ \t]*$/im.test(withoutFences(fs.readFileSync(note, "utf8").replace(/\r\n/g, "\n")))) out.section = { file: note };
  return out;
}

function applyEpics({ template, section }) {
  if (template) {
    fs.mkdirSync(path.dirname(template.file), { recursive: true });
    fs.writeFileSync(template.file, template.text);
  }
  if (!section) return;
  // At the end of the note, keeping the text already there and its line endings.
  const text = fs.readFileSync(section.file, "utf8");
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  fs.writeFileSync(section.file, [text.trimEnd(), "## Epics", epicsIntro(false)].join(eol + eol) + eol);
}

module.exports = { planEpics, applyEpics, TEMPLATE, epicsIntro, epicVars, vaultViews };
