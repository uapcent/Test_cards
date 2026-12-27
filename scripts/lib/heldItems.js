// Changes who holds what in the text of data/held-items.yaml, and nothing else in it. Every
// figure is one line, `sh0011: { right: black-staff } # Robin`, under a heading with its theme.

const LINE = /^("?)([^\s"#:]+)\1: \{.*?\}(.*)$/;
const byId = (a, b) => a.localeCompare(b, "en", { numeric: true });
const oneLine = text => String(text ?? "").replace(/\s+/g, " ").trim();

//   right, left   the names of items; with neither, the figure's line goes
//   idle          "weapon" or "personality", if it is not to stand as it would by itself
//   name, theme   for a figure that had no line yet: what is said after it, and its heading
export function withHands(text, { id, right, left, idle, name, theme }) {
  const says = right || left ? [right && `right: ${right}`, left && `left: ${left}`, idle && `idle: ${idle}`].filter(Boolean).join(", ") : "";
  return withLine(text, { id, says, name, theme });
}

// The same for any file of such lines (see faces.js): `says` is what is between the braces, and with nothing the line goes
export function withLine(text, { id, says, name, theme }) {
  const lines = text.replace(/\r\n/g, "\n").replace(/\n*$/, "").split("\n");
  const at = lines.findIndex(line => LINE.exec(line)?.[2] === id);
  // a number of a figure alone would be read as a number
  const entry = `${/^\d+$/.test(id) ? `"${id}"` : id}: { ${says} }`;

  if (at >= 0) {
    if (says) lines[at] = entry + LINE.exec(lines[at])[3];
    else lines.splice(at, 1);
  } else if (says) {
    const heading = `# ${oneLine(theme) || "Miscellaneous"}`;
    let start = lines.indexOf(heading);
    if (start < 0) start = lines.push("", heading) - 1;
    let place = start + 1;
    // after the last one of its theme that comes before it
    for (let next = place; LINE.test(lines[next] ?? ""); next++) if (byId(LINE.exec(lines[next])[2], id) < 0) place = next + 1;
    lines.splice(place, 0, entry + (oneLine(name) ? ` # ${oneLine(name)}` : ""));
  }
  const done = `${lines.join("\n")}\n`;
  return text.includes("\r\n") ? done.replace(/\n/g, "\r\n") : done;
}
