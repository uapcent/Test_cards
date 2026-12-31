// Collects what a 3D figure is made from: its part list from BrickLink, each part's model
// from ldraw.org, and a photo of the prints LDraw does not have. scripts/buildFigures3d.py
// turns all of it into the models in assets/figures_3d/. What is collected lands in
// figures-3d/, which git ignores; see docs/figures-3d.md.
//
//   npm run figures-3d                    every figure that has a card
//   npm run figures-3d -- njo0009         only these
//   npm run figures-3d -- --theme marvel  only a theme, by its key in data/themes.yaml
//   npm run figures-3d -- "C:/Users/me/Downloads/sw1380.io"   a figure built from bricks in
//                                         Stud.io: keeps its part list and builds it
//   npm run figures-3d -- --fetch         only collect, and build nothing
//   npm run figures-3d -- --textures njo0009   only write its prints to figures-3d/textures/
//   npm run figures-3d -- --parts         only list their parts for the creator, and build nothing
//   npm run held-items                    what they have in their hands, from scripts/held-items.yaml
//   npm run held-items -- katana          only these items
//   npm run held-items -- --icons         only draw their icons again, and build nothing
//   npm run minikits -- "C:/Users/me/Downloads/delorean.io"   a minikit drawn in Stud.io: keeps its part
//                                         list, and builds its model in ten groups and its icon
//   npm run minikits                      all of them again, from the lists it kept; or by name
//   npm run canisters                     the canisters the packs throw out, from scripts/canister-builds/; by name, or
//                                         a Stud.io file of one, as for a minikit
//   npm run scenery                       what stands on the board of the arena, from scripts/scenery-builds/; the same way
//
// Whatever is already there is not asked for again, so a stopped run carries on. Delete a
// file to fetch it anew.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { load } from "js-yaml";
import { ID_PATTERN, fetchFigureParts } from "./lib/bricklink.js";
import { cards } from "./lib/cards.js";
import { DATA_DIR, ROOT } from "./lib/collection.js";
import { correctionOf, isHead, isLegs, isTorso, numberOf, wholeNotes } from "./lib/corrections.js";
import { itemsOf, withHints } from "./lib/items.js";
import { groupsOf, hasMinifigure, layersOf, partsOf, readBuild } from "./lib/studio.js";
import { STYLES } from "../src/lib/three/weapons.js";

const OUT = path.join(ROOT, "figures-3d");
const LIBRARY = "https://library.ldraw.org";
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; personal figure viewer)" };
const pause = ms => new Promise(done => setTimeout(done, ms));

const readYaml = file => load(fs.readFileSync(path.join(DATA_DIR, file), "utf8"));
const readJson = (file, fallback) => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : fallback);
const writeJson = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 1));
};

// One request at a time, spaced as each site asks: ldraw.org allows 60 a minute. A site
// that says it has had enough ends the run; what was fetched stays.
const SPACING = { "library.ldraw.org": 1050, "www.bricklink.com": 1800, "img.bricklink.com": 400 };
const lastAsked = {};
async function takeTurn(host) {
  const due = (lastAsked[host] ?? 0) + SPACING[host];
  if (due > Date.now()) await pause(due - Date.now());
  lastAsked[host] = Date.now();
}
async function get(url) {
  const { host } = new URL(url);
  await takeTurn(host);
  const response = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(20000) });
  if ([403, 429, 503].includes(response.status)) throw new Error(`${host} said ${response.status}; try again in a few minutes`);
  return response;
}

// ---------- which LDraw file is which part ----------

const { colours, looks = {}, visors = {}, propellers = [], parts: corrections = {}, figures: givenNotes = {} } = load(fs.readFileSync(path.join(ROOT, "scripts", "figures3d.yaml"), "utf8"));
const { parts: hints = {}, items: givenItems } = load(fs.readFileSync(path.join(ROOT, "scripts", "held-items.yaml"), "utf8"));
const items = itemsOf(givenItems);
// as they are written; once their parts are known, what the rules add to them too (see lib/corrections.js)
const figureNotes = { ...givenNotes };

// ldraw.org knows the BrickLink numbers, but its search also finds parts that only mention
// one, so a result counts only if its name belongs to the same kind of part
function matching(id, found) {
  if (isTorso(id)) return found.filter(file => /^973p/.test(file));
  if (/^3626[abc]?$/.test(id)) return ["3626c.dat"];
  if (isHead(id)) return found.filter(file => /^3626[bc]p/.test(file)).sort((a, b) => b.localeCompare(a));
  if (isLegs(id)) return !/p[bx]?\d/.test(id) ? [] : found.filter(file => /^381[567][bc]p/.test(file));
  const base = id.replace(/(pb|c)\d+$/, "").toLowerCase();
  const exact = `${id.toLowerCase()}.dat`;
  return found.includes(exact) ? [exact] : found.filter(file => new RegExp(`^${base}p\\w+\\.dat$`).test(file));
}

const searchName = id => (isTorso(id) ? id.replace(/c\d+$/, "") : id);

async function search(ids) {
  const file = path.join(OUT, "ldraw-search.json");
  const known = readJson(file, {});
  for (const id of ids.filter(id => !known[id])) {
    const response = await get(`${LIBRARY}/parts/list?tableSearch=${encodeURIComponent(searchName(id))}`);
    if (!response.ok) throw new Error(`ldraw.org said ${response.status} to a search for ${id}`);
    const text = (await response.text()).replace(/<[^>]*>/g, " ");
    known[id] = [...new Set([...text.matchAll(/parts\/([\w-]+\.dat)/g)].map(match => match[1]))];
    writeJson(file, known);
  }
  return known;
}

// ---------- fetching ----------

const LDRAW = path.join(OUT, "ldraw");
const cleanName = name => name.replaceAll("\\", "/").toLowerCase();
// the few that LDraw lacks and we drew ourselves
const DRAWN = path.join(ROOT, "scripts", "figures3d-parts");
const localLDraw = file => [DRAWN, path.join(LDRAW, "parts"), path.join(LDRAW, "p")].map(folder => path.join(folder, file)).find(fs.existsSync);

// Official files are preferred, but new parts wait for months as unofficial ones. Shared
// shapes ("4-4cyli.dat", "48/1-4edge.dat", "stud.dat") are in p/, and looking there first
// for those saves a request.
const isShape = file => /^(48|8)\/|^\d+-\d+|^(stud|box|rect|tri|empty|axle|clip|t\d\d|r\d\d|logo|ring)/.test(file) && !/^\d+-\d+\w*p\d/.test(file);

async function readLDraw(file) {
  const local = localLDraw(file);
  if (local) return fs.readFileSync(local, "utf8");
  const folders = isShape(file) ? ["p", "parts"] : ["parts", "p"];
  for (const place of ["official", "unofficial"]) {
    for (const folder of folders) {
      const response = await get(`${LIBRARY}/library/${place}/${folder}/${file}`);
      const text = response.ok ? await response.text() : "";
      if (!text.startsWith("0 ")) continue;
      const target = path.join(LDRAW, folder, file);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, text);
      return text;
    }
  }
  return null;
}

// Parts and every file they are built from
async function fetchLDraw(names) {
  const queue = new Set(names.map(cleanName));
  const missing = [];
  for (const file of queue) {
    const text = await readLDraw(file);
    if (text === null) missing.push(file);
    for (const line of (text ?? "").split(/\r?\n/)) {
      const fields = line.trim().split(/\s+/);
      // a Set hands out what is added to it while it is being walked
      if (fields[0] === "1") queue.add(cleanName(fields.slice(14).join(" ")));
    }
  }
  return missing;
}

// A search for 973px11 also finds 973px113, so of several prints the right one is the one whose
// keywords have BrickLink's number, whole
async function rightPrint(id, files) {
  const own = await sameNumber(id, files);
  return own ? [own] : files;
}

async function sameNumber(id, files) {
  const number = searchName(id).toLowerCase();
  const own = new RegExp(`bricklink ${number}(c\\d+)?(?!\\w)`, "i");
  for (const file of files) if (own.test((await readLDraw(file)) ?? "")) return file;
  return null;
}

async function fetchPhotos(parts) {
  fs.mkdirSync(path.join(OUT, "photos"), { recursive: true });
  for (const { id, colour } of parts) {
    const file = path.join(OUT, "photos", `${id}.png`);
    if (fs.existsSync(file)) continue;
    const response = await get(`https://img.bricklink.com/ItemImage/PN/${colour}/${id}.png`);
    if (response.ok) fs.writeFileSync(file, Buffer.from(await response.arrayBuffer()));
  }
}

async function fetchColours() {
  const config = path.join(LDRAW, "LDConfig.ldr");
  if (fs.existsSync(config)) return;
  const response = await get(`${LIBRARY}/library/official/LDConfig.ldr`);
  if (!response.ok) throw new Error(`ldraw.org said ${response.status} to its colour list`);
  fs.mkdirSync(LDRAW, { recursive: true });
  fs.writeFileSync(config, await response.text());
}

function runPython(script, ...args) {
  // the first Python that has what the script needs; several can be installed
  const python = ["python", "py", "python3"].find(name => spawnSync(name, ["-W", "ignore", "-c", "import numpy, scipy, PIL"]).status === 0);
  if (!python) {
    console.error("No Python with numpy, scipy and Pillow: pip install numpy scipy pillow");
    process.exit(1);
  }
  return spawnSync(python, ["-W", "ignore", path.join(ROOT, "scripts", script), ...args], { stdio: "inherit" });
}
const runBuilder = (...args) => runPython("buildFigures3d.py", ...args);

// Stud.io gives a print BrickLink's number, 3070bpb174, and ldraw.org one of its own, 3070bpc4,
// which its search finds by the number without the shape's letter. Each brick gets the file with its print,
// or without one the plain file, and then says in `plain` which it was. One drawn by us goes before what ldraw.org has
async function findPrints(bricks) {
  const printOf = file => (fs.existsSync(path.join(DRAWN, file)) ? null : file.match(/^(\w*?\d+)([a-z]?)(pb\d+\w*)\.dat$/));
  const prints = await search([...new Set(bricks.map(part => printOf(part.file)).filter(Boolean).map(([, number, , print]) => number + print))]);
  for (const part of bricks) {
    const print = printOf(part.file);
    if (!print) continue;
    const [, number, letter, code] = print;
    const file = prints[number + code].find(each => new RegExp(`^${number}[a-z]?p\\w+\\.dat$`).test(each));
    if (!file) part.plain = part.file;
    part.file = file ?? `${number}${letter}.dat`;
  }
}

// ---------- what they hold ----------

const options = process.argv.slice(2);
if (options.includes("--items")) {
  const names = options.filter(option => !option.startsWith("--"));
  const unknown = names.find(name => !items[name]);
  if (unknown) {
    console.error(`There is no item "${unknown}" in scripts/held-items.yaml.`);
    process.exit(1);
  }
  if (options.includes("--icons")) process.exit(runPython("itemIcons.py", ...names).status ?? 1);
  // how it is used, so that nobody is left without a stance by an oversight
  const uses = [...Object.keys(STYLES), "none"];
  for (const [name, { use }] of Object.entries(items)) {
    if (uses.includes(use)) continue;
    console.error(`scripts/held-items.yaml: ${name} ${use ? `cannot have "use: ${use}"` : "does not say its use"}. It is one of: ${uses.join(", ")}.`);
    process.exit(1);
  }
  const handless = Object.entries(items).find(([, { hands }]) => ![undefined, 1, 2].includes(hands));
  if (handless) {
    console.error(`scripts/held-items.yaml: ${handless[0]} cannot have "hands: ${handless[1].hands}". It is 1 or 2.`);
    process.exit(1);
  }
  const chosenItems = Object.fromEntries((names.length > 0 ? names : Object.keys(items)).map(name => [name, { ...items[name], parts: items[name].parts.map(entry => withHints(hints, entry)) }]));
  for (const [name, item] of Object.entries(chosenItems)) {
    const strange = [...item.parts, ...(item.hose ? [item.hose] : [])].find(({ colour }) => !colours[colour]);
    if (strange) throw new Error(`scripts/held-items.yaml: ${name} has the colour "${strange.colour}", which is not in scripts/figures3d.yaml`);
  }
  // named in the file, or found by its number, or without its print, or else a similar one. LDraw can
  // have it under another number altogether, and then only the keywords say that it is the same
  const fileOf = async id => {
    const { file, or = [] } = hints[id] ?? {};
    if (file) return file;
    for (const number of [id, ...or.map(String)]) {
      const base = numberOf(number);
      const known = await search([...new Set([number, base])]);
      const shapes = [base, base.replace(/[a-z]$/, ""), `${base}a`, `${base}b`, `${base}c`].map(shape => `${shape}.dat`);
      const best = matching(number, known[number])[0] ?? shapes.find(shape => known[base].includes(shape));
      if (best) return best;
      const renamed = await sameNumber(number, known[number].slice(0, 12));
      if (renamed) return renamed;
    }
    return null;
  };
  const wanted = [...new Set(Object.values(chosenItems).flatMap(item => [...item.parts, ...(item.hose ? [item.hose] : [])].map(entry => entry.part)))];
  console.log(`${Object.keys(chosenItems).length} items of ${wanted.length} different parts: looking them up on ldraw.org`);
  const files = {};
  for (const id of wanted) files[id] = await fileOf(id);
  console.log("Models from ldraw.org");
  const absent = await fetchLDraw(Object.values(files).filter(Boolean));
  if (absent.length > 0) console.log(`  not there: ${absent.join(", ")}`);
  await fetchColours();
  writeJson(path.join(OUT, "held-plan.json"), { colours, looks, items: chosenItems, files, all: Object.keys(items) });
  console.log("Building the items");
  const { status } = runBuilder("--items");
  if (status !== 0) process.exit(status ?? 1);
  // for the pickers on #/figures-3d and #/creator
  console.log("Drawing their icons");
  process.exit(runPython("itemIcons.py", ...names).status ?? 1);
}

// ---------- minikits, the canisters their pieces come in, and the scenery of the arena ----------

const KINDS = { "--minikits": "minikit", "--canisters": "canister", "--scenery": "scenery" };
const kind = options.find(option => option in KINDS);
if (kind) {
  // a canister is a model like a minikit, but in one piece, and scenery has as many as there are submodels
  const one = KINDS[kind];
  const several = kind.slice(2);
  const LISTS = path.join(ROOT, "scripts", `${one}-builds`);
  const wanted = options.filter(option => !option.startsWith("--"));
  const inGroups = text => (one === "scenery" ? layersOf(text) : (one === "minikit" && groupsOf(text)) || [{ side: null, parts: partsOf(text) }]);
  for (const [at, file] of wanted.entries()) {
    if (!/\.(io|ldr)$/i.test(file)) continue;
    const id = path.basename(file, path.extname(file)).toLowerCase();
    try {
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) throw new Error(`name it after the ${one}, in letters, numbers and hyphens, like x-wing.io`);
      const text = readBuild(file);
      // refused here, before it takes the place of the list there is
      inGroups(text);
      fs.mkdirSync(LISTS, { recursive: true });
      fs.writeFileSync(path.join(LISTS, `${id}.ldr`), text);
      wanted[at] = id;
    } catch (error) {
      console.error(`${file}: ${error.message}`);
      process.exit(1);
    }
  }
  const all = fs.existsSync(LISTS) ? fs.readdirSync(LISTS).map(file => path.basename(file, ".ldr")) : [];
  const unknown = wanted.find(id => !all.includes(id));
  if (unknown || all.length === 0) {
    console.error(unknown ? `There is no ${one} "${unknown}". Give its Stud.io file first.` : `There are no ${several} yet. Give a Stud.io file.`);
    process.exit(1);
  }
  const names = wanted.length > 0 ? [...new Set(wanted)] : all;
  const minikits = {};
  for (const id of names) {
    const text = fs.readFileSync(path.join(LISTS, `${id}.ldr`), "utf8");
    // without groups of its own, the builder makes them: it knows how high each brick is
    minikits[id] = { groups: inGroups(text) };
  }
  const bricks = Object.values(minikits).flatMap(kit => kit.groups.flatMap(group => group.parts));
  await findPrints(bricks);
  console.log(`${names.length} ${names.length === 1 ? one : several}: models from ldraw.org`);
  const absent = await fetchLDraw(bricks.map(part => part.file));
  if (absent.length > 0) console.log(`  not there: ${absent.join(", ")}`);
  await fetchColours();
  writeJson(path.join(OUT, `${one}-plan.json`), { colours, looks, minikits, all });
  const { status } = runBuilder(kind);
  if (status !== 0) process.exit(status ?? 1);
  // scenery is never chosen from a list
  if (one === "scenery") process.exit(0);
  const icons = runPython("itemIcons.py", kind, ...names);
  const listed = (readYaml("minikits.yaml") ?? []).map(kit => kit.id);
  const unlisted = one === "minikit" ? names.filter(id => !listed.includes(id)) : [];
  if (unlisted.length > 0) console.log(`Not on the site yet: add ${unlisted.join(", ")} to data/minikits.yaml`);
  process.exit(icons.status ?? 1);
}

// ---------- the run ----------

if (options.includes("--parts")) process.exit(runPython("figureParts.py").status ?? 1);
const fetchOnly = options.includes("--fetch");
const texturesOnly = options.includes("--textures");
const themeAt = options.indexOf("--theme");
const theme = themeAt < 0 ? null : options[themeAt + 1];
const asked = options.filter((option, index) => !option.startsWith("--") && (themeAt < 0 || index !== themeAt + 1));
// A .io or .ldr file, named after the figure: its list of parts goes to BUILDS
const BUILDS = path.join(ROOT, "scripts", "figures3d-builds");
for (const [at, file] of asked.entries()) {
  if (!/\.(io|ldr)$/i.test(file)) continue;
  const id = path.basename(file, path.extname(file));
  if (!ID_PATTERN.test(id)) {
    console.error(`${file}: name it after the figure's BrickLink ID, like sw1380.io.`);
    process.exit(1);
  }
  try {
    const text = readBuild(file);
    // it would take the place of the figure we have, prints, joints and all, unless the notes
    // say which submodels hang from that figure
    if (!figureNotes[id]?.limbs && hasMinifigure(partsOf(text))) throw new Error("it has a minifigure's torso or head in it; say in scripts/figures3d.yaml which submodels are its limbs (see docs/figures-3d.md)");
    fs.mkdirSync(BUILDS, { recursive: true });
    fs.writeFileSync(path.join(BUILDS, `${id}.ldr`), text);
    console.log(`${id}: ${partsOf(text).length} parts from ${path.basename(file)}`);
  } catch (error) {
    console.error(`${file}: ${error.message}`);
    process.exit(1);
  }
  asked[at] = id;
}
const builds = {};
for (const file of fs.existsSync(BUILDS) ? fs.readdirSync(BUILDS) : []) builds[path.basename(file, ".ldr")] = partsOf(fs.readFileSync(path.join(BUILDS, file), "utf8"));

const wrong = asked.find(id => !ID_PATTERN.test(id));
if (wrong) {
  console.error(`"${wrong}" is not a BrickLink ID.`);
  process.exit(1);
}
const pool = asked.length > 0 ? [] : (await cards()).filter(card => !theme || card.themeKey === theme);
const ids = asked.length > 0 ? asked : [...new Set(pool.map(card => card.id))].filter(id => ID_PATTERN.test(id));
if (ids.length === 0) {
  console.error(theme ? `No cards in a theme called "${theme}".` : "Nothing to do.");
  process.exit(1);
}

console.log(`${ids.length} figures: part lists from BrickLink`);
const figures = {};
for (const id of ids) {
  // these need no part list from BrickLink
  if (figureNotes[id]?.flat || (builds[id] && !figureNotes[id]?.limbs)) {
    figures[id] = [];
    continue;
  }
  if (figureNotes[id]?.partList) {
    figures[id] = figureNotes[id].partList.map(({ id: part, colour, name }) => {
      if (!colours[colour]) throw new Error(`${id}: no colour "${colour}" in scripts/figures3d.yaml`);
      return { id: part, colour: colours[colour][0], quantity: 1, name: `${colour} ${name}` };
    });
    continue;
  }
  const file = path.join(OUT, "part-lists", `${id}.json`);
  if (!fs.existsSync(file)) {
    await takeTurn("www.bricklink.com");
    try {
      writeJson(file, await fetchFigureParts(id));
    } catch (error) {
      console.log(`  ${id}: ${error.message}`);
      if (/403|429|503/.test(error.message)) process.exit(1);
      continue;
    }
  }
  figures[id] = readJson(file);
}

// Of a build with a minifigure in it only the limbs are used; the minifigure is made like all others
const bricksOf = id => (builds[id] ?? []).filter(part => !figureNotes[id]?.limbs || figureNotes[id].limbs[part.group]);
const hands = readYaml("held-items.yaml") ?? {};
for (const id of ids) {
  if (!givenNotes[id]) continue;
  const held = [hands[id]?.right, hands[id]?.left].flatMap(name => (items[name] ? [...items[name].parts, items[name].hose].filter(Boolean).map(entry => entry.part) : []));
  const { notes, skipped } = wholeNotes(givenNotes[id], { parts: figures[id], bricks: bricksOf(id), held });
  figureNotes[id] = notes;
  if (skipped.length > 0) console.log(`  ${id}: ${skipped.join(", ")} not from its list, but from its build or what it holds`);
}

const parts = [...new Map(Object.values(figures).flat().map(part => [part.id, part])).values()];
const plain = id => /^970c\d+$/.test(id);
const drawn = new Set(fs.readdirSync(DRAWN).map(file => path.basename(file, ".dat")));
const fixes = new Map(parts.map(({ id }) => [id, correctionOf(corrections, id, drawn)]));
// LDraw can have the print itself, unless it lacks the mould
const isSettled = ({ fix, from }) => (from ? fix.standIn || fix.skip : fix.file || fix.skip);
console.log(`${parts.length} different parts: looking them up on ldraw.org`);
const found = await search(parts.map(part => part.id).filter(id => !plain(id) && !isSettled(fixes.get(id))));

const chosen = {};
for (const { id } of parts) {
  const { fix, from } = fixes.get(id);
  let files = isSettled(fixes.get(id)) ? [fix.file].filter(Boolean) : matching(id, found[id] ?? []);
  if (files.length > 1 && (isTorso(id) || isHead(id))) files = await rightPrint(id, files);
  chosen[id] = { ...fix, files: isLegs(id) ? files : files.slice(0, 1) };
  if (from) console.log(`  ${id}: corrected like ${from}`);
}

// A hat or a cape LDraw does not have with this print it may have without: the shape, then,
// and the print from a photo if there is a usable one. Cloth is photographed flat.
const lacking = parts.filter(({ id }) => !isTorso(id) && !isHead(id) && !isLegs(id) && chosen[id].files.length === 0 && !chosen[id].skip);
console.log(`${lacking.length} parts not found: looking for them without their print`);
const bases = await search([...new Set(lacking.filter(({ id }) => !chosen[id].file).map(part => numberOf(part.id)))]);
for (const { id, name } of lacking) {
  const number = numberOf(id);
  const shapes = [number, number.replace(/[a-z]$/, ""), `${number}a`, `${number}b`, `${number}c`].map(shape => `${shape}.dat`);
  const file = chosen[id].file ?? shapes.find(shape => bases[number].includes(shape));
  if (!file) continue;
  chosen[id].files = [file];
  if (number === id) continue;
  chosen[id].plainShape = true;
  if (!/Cloth/.test(name)) chosen[id].photo ??= id;
}

// The figure's notes can put another brick or colour in the place of one in the file, or a print on it
const corrected = (part, { file = part.file, colour, print, second } = {}) => {
  if (colour && !colours[colour]) throw new Error(`${part.id}: no colour "${colour}" in scripts/figures3d.yaml`);
  return { ...part, file, colour: colour ? colours[colour][1] : part.colour, print, second };
};
const built = ids.flatMap(id => bricksOf(id).map(part => corrected({ ...part, id }, figureNotes[id]?.bricks?.[part.file])));
for (const id of ids) {
  const unknown = Object.keys(figureNotes[id]?.bricks ?? {}).filter(file => builds[id] && !bricksOf(id).some(part => part.file === file));
  for (const limb of Object.keys(figureNotes[id]?.limbs ?? {})) if (!builds[id]?.some(part => part.group === limb)) console.log(`  ${id}: there is no submodel "${limb}" in its build`);
  if (unknown.length > 0) console.log(`  ${id}: there is no ${unknown.join(" or ")} in its build to correct`);
}
await findPrints(built);

// the plain body, under every print that has to come from a photo
const BODY = ["973.dat", "3818.dat", "3819.dat", "3820.dat", "3626c.dat", "3815.dat", "3816.dat", "3817.dat"];
// and the other legs there are, chosen by name in buildFigures3d.py
const LEGS = ["37365.dat", "37366.dat", "24082.dat", "24083.dat", "2532.dat", "10177b.dat"];
console.log("Models from ldraw.org");
const missing = await fetchLDraw([...BODY, ...LEGS, ...Object.values(figureNotes).flatMap(note => [...(note.add ?? []), ...Object.values(note.parts ?? {}).flatMap(fix => [fix, ...(fix.also ?? [])])].map(extra => extra.file).filter(Boolean)), ...built.map(part => part.file), ...Object.values(chosen).flatMap(part => [...part.files, ...[part, part.armR ?? {}, part.armL ?? {}].flatMap(each => [each.file, ...(each.also ?? []).map(extra => extra.file)])]).filter(Boolean)]);
if (missing.length > 0) console.log(`  not there: ${missing.join(", ")}`);
await fetchColours();

const printed = parts.filter(({ id }) => /p[bx]\d+/.test(id) && (isTorso(id) || isHead(id) || isLegs(id)) && chosen[id].files.length === 0);
console.log(`${printed.length} prints LDraw does not have: photos from BrickLink`);
const photographed = parts.filter(({ id }) => chosen[id].photo).map(part => ({ ...part, id: chosen[part.id].photo }));
await fetchPhotos([...printed, ...photographed]);

writeJson(path.join(OUT, "plan.json"), { colours, looks, visors, propellers, parts: chosen, figures, notes: figureNotes, builds: Object.groupBy(built, part => part.id) });
if (fetchOnly) process.exit(0);
console.log(texturesOnly ? "Writing the prints" : "Building the models");
const run = runBuilder(...(texturesOnly ? ["--textures"] : []), ...Object.keys(figures));
// what is still wrong with them, for people: docs/figures-3d-gaps.md
if (run.status === 0 && !texturesOnly) spawnSync(process.execPath, [path.join(ROOT, "scripts", "listFigureGaps.js")], { stdio: "inherit" });
if (run.status !== 0 || texturesOnly) process.exit(run.status ?? 1);
console.log("Listing their parts for the creator");
process.exit(runPython("figureParts.py").status ?? 1);
