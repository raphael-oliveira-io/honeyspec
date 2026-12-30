// Reading a note line by line, for the note hook and for the conversion of existing files.

const linesOf = (text) => text.match(/[^\n]*\n|[^\n]+$/g) || [];
const bare = (line) => line.replace(/\r?\n$/, "");
const blank = (line) => !line.trim();
const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// For each line, whether it is part of a code block (fenced, also inside a list item or a quote, or indented) or of a
// comment over several lines.
function fenced(lines) {
  // lists: where the text of each list item the line is in starts, from the outer one in.
  let fence = null, comment = false, lists = [], before = "blank";
  return lines.map((line, i) => {
    if (comment) { comment = !line.includes("-->"); return true; }
    const mark = line.match(/^(?:[\s>]|[-*+]\s|\d+[.)]\s)*(`{3,}|~{3,})(.*)/);
    if (fence) {
      if (mark && mark[1][0] === fence[0] && mark[1].length >= fence.length && blank(mark[2])) fence = null;
      return true;
    }
    if (mark && !(mark[1][0] === "`" && mark[2].includes("`"))) {
      fence = mark[1];
      before = "text";
      return true;
    }
    if (/^ {0,3}<!--/.test(line) && !line.includes("-->") && lines.slice(i + 1).some((l) => l.includes("-->"))) return (comment = true);
    if (blank(line)) { before = before === "code" ? "code" : "blank"; return false; }
    const indent = line.match(/^[ \t]*/)[0].replace(/\t/g, "    ").length;
    const item = line.match(/^\s*((?:[-*+]|\d+[.)])\s+)/);
    if (before !== "text" || item) lists = lists.filter((at) => at <= indent);
    if (before !== "text" && !(item && lists.length) && indent >= (lists.at(-1) || 0) + 4) { before = "code"; return true; }
    if (item) lists.push(indent + item[1].length);
    before = "text";
    return false;
  });
}

// The first line above the sections that is written `Label: value`, bold or not, as { index, value }.
function labelLine(lines, code, end, label) {
  const re = new RegExp(`^(?:\\*\\*)?${escapeRegExp(label)}(?:\\*\\*)?:(?:\\*\\*)?[ \\t]*(.*?)[ \\t]*$`, "i");
  for (let i = 0; i < end; i++) {
    const m = !code[i] && bare(lines[i]).match(re);
    if (m) return { index: i, value: m[1] };
  }
  return null;
}

module.exports = { linesOf, bare, blank, escapeRegExp, fenced, labelLine };
