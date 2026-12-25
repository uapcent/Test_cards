// What is needed to register figures, without the questions `npm run register` asks. Writes
// nothing, except with --picture: the full-size pictures that source_images/ does not have.
//   node .claude/skills/minifigures/scripts/lookup.mjs sw0812 [more IDs or catalog URLs] [--picture]
//   node .claude/skills/minifigures/scripts/lookup.mjs --set 76026-1
import fs from "node:fs";
import path from "node:path";
import { extractId, extractSetId, fetchCatalogPage, fetchSet, matchTheme, parseCatalogPage, pictureUrl } from "../../../../scripts/lib/bricklink.js";
import { ROOT, allVariants, loadThemes } from "../../../../scripts/lib/collection.js";

const args = process.argv.slice(2);
const picture = args.includes("--picture");
const set = args.includes("--set");
const asked = args.filter(each => !each.startsWith("--"));
if (!asked.length) {
  console.error("Give a figure's BrickLink ID or URL, or --set and a set's.");
  process.exit(1);
}

const themes = loadThemes();
const known = allVariants();
const sources = fs.readdirSync(path.join(ROOT, "source_images"));
const pause = () => new Promise(done => setTimeout(done, 1500));
const inWords = ({ theme, character, variant }) =>
  `${character.name}${variant.label ? ` / ${variant.label}` : ""} [${variant.image ?? "no picture"}] in data/${theme.key}.yaml, ${variant.owned ? "owned" : "not owned"}`;
const themeOf = guess => {
  const theme = matchTheme(themes, guess);
  return theme ? `data/${theme.key}.yaml` : `none of ours fits "${guess}"`;
};

async function savePicture(id) {
  const there = sources.find(file => file.replace(/\.original/, "").replace(/\.[^.]+$/, "") === id);
  if (there) return `source_images/${there} was already there`;
  const answer = await fetch(pictureUrl(id));
  if (!answer.ok) return `BrickLink has none (${answer.status}); one has to be found by hand`;
  fs.writeFileSync(path.join(ROOT, "source_images", `${id}.png`), Buffer.from(await answer.arrayBuffer()));
  return `saved as source_images/${id}.png`;
}

let failed = false;
for (const [at, text] of asked.entries()) {
  if (at) await pause();
  try {
    if (set) {
      const id = extractSetId(text);
      if (!id) throw new Error("not a set number");
      const found = await fetchSet(id);
      console.log(`${id}: ${found.name}, ${found.year}, theme ${themeOf(found.themeGuess)}`);
      for (const figure of found.figures) {
        const ours = known.find(({ variant }) => variant.image === figure.id);
        console.log(`  ${figure.quantity} x ${figure.id} ${figure.name}\n      ${ours ? `have it: ${inWords(ours)}` : "not in the collection"}`);
      }
      continue;
    }
    const id = extractId(text);
    if (!id) throw new Error("not a BrickLink figure ID");
    const ours = known.filter(({ variant }) => variant.image === id);
    if (ours.length) console.log(`${id}: ALREADY REGISTERED: ${ours.map(inWords).join("; ")}`);
    const { url, html } = await fetchCatalogPage(id);
    const facts = parseCatalogPage(html, id);
    if (!facts.nameGuess) throw new Error("BrickLink's page has no name in it");
    console.log(`${id}: name "${facts.nameGuess}", label "${facts.labelGuess}", year ${facts.yearGuess || "unknown"}, theme ${themeOf(facts.themeGuess)}`);
    console.log(`  ${url}`);
    // names differ in small ways, so half a name counts: "Batman" for "Batman - Rebirth"
    const first = facts.nameGuess.toLowerCase().split(/ - |, /)[0];
    const alike = known.filter(({ character, variant }) => variant.image !== id && (character.name.toLowerCase().includes(first) || first.includes(character.name.toLowerCase())));
    for (const each of alike) console.log(`  like it: ${inWords(each)}`);
    if (picture) console.log(`  picture: ${await savePicture(id)}`);
  } catch (error) {
    failed = true;
    console.error(`${text}: ${error.message}`);
  }
}
if (failed) process.exitCode = 1;
