// Epics: a goal that spans two or more projects has a note in _Hub/epics/, written from the Hub's epic template and listed
// in the entry note's "## Epics" (ADR 0004). A single-repo vault cannot have one: its "## Epics" only says why.

const path = require("path");

const TEMPLATE = path.join("_Hub", "templates", "Epic template.md");

// The line under "## Epics" in the entry note.
const epicsIntro = (single) => (single
  ? "An epic is a goal that spans two or more projects, so a vault with one repo has none."
  : "Goals that span two or more projects. Each epic links the specs that serve it.");

module.exports = { TEMPLATE, epicsIntro };
