// Epics: a goal that spans two or more projects has a note in _Hub/epics/, written from the Hub's epic template and listed
// in the entry note's "## Epics" (ADR 0004). A single-repo vault cannot have one: its "## Epics" only says why.

const path = require("path");
const { walk } = require("./vault");

const TEMPLATE = path.join("_Hub", "templates", "Epic template.md");

// The line under "## Epics" in the entry note.
const epicsIntro = (single) => (single
  ? "An epic is a goal that spans two or more projects, so a vault with one repo has none."
  : "Goals that span two or more projects. Each epic links the specs that serve it.");

// The part of the epic template that shows the profile's epic view, or "" when the profile has none.
function epicProgress(profile) {
  const v = profile["epic-view"];
  return v ? `\n## Progress\n\n![[${v.file}#${v.view}]]` : "";
}

// The profile's views that this vault gets, as paths under the profile's views/. The epic view is only for several repos.
const vaultViews = (profile, single) => walk(path.join(profile.dir, "views")).filter((f) => !single || f !== profile["epic-view"]?.file);

module.exports = { TEMPLATE, epicsIntro, epicProgress, vaultViews };
