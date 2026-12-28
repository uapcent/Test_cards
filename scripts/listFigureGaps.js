// Writes docs/figures-3d-gaps.md: which 3D figures lack a piece or have another one in its
// place, and which have no model. It only reads what the last `npm run figures-3d` noted down,
// which runs it at the end; `npm run figures-3d:gaps` writes the list by itself.
import fs from "node:fs";
import path from "node:path";
import { load } from "js-yaml";
import { cards } from "./lib/cards.js";
import { ROOT, loadThemes } from "./lib/collection.js";
import { correctionOf } from "./lib/corrections.js";

const { figures } = JSON.parse(fs.readFileSync(path.join(ROOT, "assets", "figures_3d", "index.json"), "utf8"));
const { parts: corrections, figures: ownCorrections } = load(fs.readFileSync(path.join(ROOT, "scripts", "figures3d.yaml"), "utf8"));
const drawn = new Set(fs.readdirSync(path.join(ROOT, "scripts", "figures3d-parts")).map(file => path.basename(file, ".dat")));

// marked by hand, in the details of a figure or on #/figures-3d
const marksFile = path.join(ROOT, "scripts", "figure-marks.json");
const marks = fs.existsSync(marksFile) ? JSON.parse(fs.readFileSync(marksFile, "utf8")) : {};
const WRONG = {
  picture: { cropped: "picture badly cropped", blurry: "picture blurry", figure: "wrong picture", other: "something else in the picture" },
  model: { missing: "texture missing", print: "texture wrong", offset: "texture out of place", colour: "colour", part: "wrong part", place: "part out of place", other: "something else in 3D" }
};
const wrongWith = ({ picture, model }) => capital([...picture.map(each => WRONG.picture[each]), ...model.map(each => WRONG.model[each])].join(", ") || "–");

const themes = loadThemes().map(theme => theme.key);
const pool = [...new Map((await cards()).map(card => [card.id, card])).values()].sort(
  (a, b) => themes.indexOf(a.themeKey) - themes.indexOf(b.themeKey) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id)
);

const cell = text => text.replaceAll("|", "\\|");
const table = (head, rows) => [`| ${head.join(" | ")} |`, `| ${head.map(() => "---").join(" | ")} |`, ...rows.map(row => `| ${row.map(cell).join(" | ")} |`)].join("\n");
const link = part => `[${part}](https://www.bricklink.com/v2/catalog/catalogitem.page?P=${part})`;
const capital = text => text[0].toUpperCase() + text.slice(1);
// "White Minifigure, Hair Long ..." without what every name repeats, and not too long
const partName = name => {
  const short = capital(name.replace(/\b(Mini)?figure,? /i, "").replace(/ Pattern\b.*/, ""));
  return short.length > 90 ? `${short.slice(0, 88).trimEnd()}…` : short;
};
const notesOf = (card, kind) => (figures[card.id]?.notes ?? []).filter(note => note.kind === kind);

// a row for each reason a figure has, with the parts it covers
function missingRows(waiting) {
  return pool.flatMap(card => {
    const reasons = Map.groupBy(notesOf(card, "missing").filter(note => note.text.includes("LDraw") === waiting), note => note.text);
    return [...reasons].map(([reason, notes]) => [
      card.name,
      card.id,
      card.themeName,
      waiting ? notes.map(note => partName(note.name)).join(", ") : capital(reason),
      [...new Set(notes.map(note => note.part))].map(link).join(", ")
    ]);
  });
}

// by part, since one new LDraw part puts all of its figures right
function partRows(kind) {
  const uses = Map.groupBy(
    pool.flatMap(card => notesOf(card, kind).map(note => ({ card, note }))),
    ({ note }) => note.part
  );
  return [...uses]
    .sort((a, b) => b[1].length - a[1].length)
    .map(([part, all]) => {
      const { card, note } = all[0];
      const file = ownCorrections[card.id]?.parts?.[part]?.file ?? correctionOf(corrections, part, drawn).fix.file;
      return [
        link(part),
        partName(note.name),
        capital(note.text) + (kind === "standIn" && file ? ` (\`${file}\`)` : ""),
        [...new Set(all.map(use => `${use.card.name} ${use.card.id}`))].join(", ")
      ];
    });
}

const pictures = pool.filter(card => !figures[card.id] || figures[card.id].flat || figures[card.id].error);
const models = pool.filter(card => !pictures.includes(card));
const lacking = models.filter(card => ["missing", "standIn", "plain"].some(kind => notesOf(card, kind).length > 0));
const figureTable = rows => table(["Figure", "BrickLink", "Theme", "Missing", "Parts"], rows);
const marked = pool.filter(card => marks[card.id]);
const [waiting, unplaced, standIns, plain] = [missingRows(true), missingRows(false), partRows("standIn"), partRows("plain")];
const figuresIn = rows => new Set(rows.map(row => row[1])).size;
const figuresWith = kind => models.filter(card => notesOf(card, kind).length > 0).length;

fs.writeFileSync(
  path.join(ROOT, "docs", "figures-3d-gaps.md"),
  `# What the 3D figures lack

<!-- Written by scripts/listFigureGaps.js. Do not edit it here: correct scripts/figures3d.yaml instead. -->

Of the ${pool.length} figures with a card, ${models.length - lacking.length} have a complete 3D model, ${lacking.length} have one with something missing or
replaced, and ${pictures.length} have none and keep their picture. A figure can be in more than one list.

| | Figures | What would solve it |
| --- | --- | --- |
| [No model](#no-model) | ${pictures.length} | A new LDraw part, or a part list |
| [A piece LDraw lacks](#a-piece-ldraw-lacks) | ${figuresIn(waiting)} | A new LDraw part |
| [A piece nobody has placed](#a-piece-nobody-has-placed) | ${figuresIn(unplaced)} | Working out where it goes |
| [Another piece in its place](#another-piece-in-its-place) | ${figuresWith("standIn")} | A new LDraw part |
| [A piece without its print](#a-piece-without-its-print) | ${figuresWith("plain")} | A usable photo, or a new LDraw part |
${marked.length === 0 ? "" : `| [Marked by hand](#marked-by-hand) | ${marked.length} | Correcting it |\n`}
## When there is a solution

1. Look for the part at [library.ldraw.org](https://library.ldraw.org/parts/list), by its BrickLink number
   or by name. New parts appear every month. Do not take it from Stud.io; see
   [figures-3d.md](figures-3d.md#what-may-be-shown).
2. Name the LDraw file for it in \`scripts/figures3d.yaml\`, in place of the \`skip\`, \`standIn\` or \`flat\`
   that is there. The comments in that file explain every field.
3. Run \`npm run figures-3d -- <figure ID>\` with the figures from the list, and look at them on
   \`#/figures-3d\`. This page is written again by the same command.
${
    marked.length === 0
      ? ""
      : `
## Marked by hand

Marked by hand in the details of a figure or on \`#/figures-3d\` (only under \`npm run dev\`), and kept in
\`scripts/figure-marks.json\`. Take the mark off there once it is right.

${table(["Figure", "BrickLink", "Theme", "Wrong", "Should hold", "Note"], marked.map(card => [card.name, card.id, card.themeName, wrongWith(marks[card.id]), marks[card.id].holds, marks[card.id].note]))}
`
  }
## No model

${table(["Figure", "BrickLink", "Theme", "Why"], pictures.map(card => [card.name, card.id, card.themeName, capital(figures[card.id]?.flat ?? figures[card.id]?.error ?? "BrickLink has no part list of it")]))}

## A piece LDraw lacks

These figures are shown without the piece.

${figureTable(waiting)}

## A piece nobody has placed

Mostly things on the back, made of small bricks. LDraw has most of these parts, but a part list
does not say where they go, so each one has to be placed by hand (\`on\`, \`move\` and \`turn\`).

${figureTable(unplaced)}

## Another piece in its place

LDraw lacks the shape, so a similar one stands in. Sorted by how many figures the real part would
put right.

${table(["Part", "What it should be", "What is there now", "Figures"], standIns)}

## A piece without its print

${table(["Part", "What it should be", "What is there now", "Figures"], plain)}
`
);
console.log(`docs/figures-3d-gaps.md: ${lacking.length} figures with something missing or replaced, ${pictures.length} without a model`);
process.exit(0);
