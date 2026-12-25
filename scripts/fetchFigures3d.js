// Collects what a 3D figure is made from: its part list from BrickLink, each part's model
// from ldraw.org, and a photo of the prints LDraw does not have. scripts/buildFigures3d.py
// turns all of it into the models in assets/figures_3d/. What is collected lands in
// figures-3d/, which git ignores; see docs/figures-3d.md.
//
//   npm run figures-3d                 the figures of the battle, data/battle.yaml
//   npm run figures-3d -- njo0009      only these
//
// Whatever is already there is not asked for again, so a stopped run carries on. Delete a
// file to fetch it anew.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { load } from "js-yaml";
import { ID_PATTERN, fetchFigureParts } from "./lib/bricklink.js";
import { DATA_DIR, ROOT } from "./lib/collection.js";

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
const SPACING = { "library.ldraw.org": 1050, "www.bricklink.com": 700, "img.bricklink.com": 400 };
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

const { colours, parts: corrections = {}, figures: figureNotes = {} } = load(fs.readFileSync(path.join(ROOT, "scripts", "figures3d.yaml"), "utf8"));

export const isTorso = id => /^973(pb|c|p)/.test(id);
export const isHead = id => /^3626/.test(id);
export const isLegs = id => /^970/.test(id);

// ldraw.org knows the BrickLink numbers, but its search also finds parts that only mention
// one, so a result counts only if its name belongs to the same kind of part
function matching(id, found) {
  if (isTorso(id)) return found.filter(file => /^973p/.test(file));
  if (isHead(id)) return found.filter(file => /^3626[bc]p/.test(file)).sort((a, b) => b.localeCompare(a));
  if (isLegs(id)) return found.filter(file => /^381[567][bc]p/.test(file));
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
const localLDraw = file => ["parts", "p"].map(folder => path.join(LDRAW, folder, file)).find(fs.existsSync);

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

async function fetchPhotos(parts) {
  fs.mkdirSync(path.join(OUT, "photos"), { recursive: true });
  for (const { id, colour } of parts) {
    const file = path.join(OUT, "photos", `${id}.png`);
    if (fs.existsSync(file)) continue;
    const response = await get(`https://img.bricklink.com/ItemImage/PN/${colour}/${id}.png`);
    if (response.ok) fs.writeFileSync(file, Buffer.from(await response.arrayBuffer()));
  }
}

// ---------- the run ----------

const battleIds = () => [...new Set(Object.values(readYaml("battle.yaml").characters).flatMap(character => Object.keys(character.looks)))];
const asked = process.argv.slice(2);
const wrong = asked.find(id => !ID_PATTERN.test(id));
if (wrong) {
  console.error(`"${wrong}" is not a BrickLink ID.`);
  process.exit(1);
}
const ids = asked.length > 0 ? asked : battleIds();

console.log(`${ids.length} figures: part lists from BrickLink`);
const figures = {};
for (const id of ids) {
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

const parts = [...new Map(Object.values(figures).flat().map(part => [part.id, part])).values()];
const plain = id => /^970c\d+$/.test(id);
console.log(`${parts.length} different parts: looking them up on ldraw.org`);
const found = await search(parts.map(part => part.id).filter(id => !plain(id) && !corrections[id]?.file && !corrections[id]?.skip));

const chosen = {};
for (const { id } of parts) {
  const fix = corrections[id] ?? {};
  const files = fix.file ? [fix.file] : fix.skip ? [] : matching(id, found[id] ?? []);
  chosen[id] = { files: isLegs(id) ? files : files.slice(0, 1), ...fix };
}

// the plain body, under every print that has to come from a photo
const BODY = ["973.dat", "3818.dat", "3819.dat", "3820.dat", "3626c.dat", "3815.dat", "3816.dat", "3817.dat"];
console.log("Models from ldraw.org");
const missing = await fetchLDraw([...BODY, ...Object.values(chosen).flatMap(part => part.files)]);
if (missing.length > 0) console.log(`  not there: ${missing.join(", ")}`);
const config = path.join(LDRAW, "LDConfig.ldr");
if (!fs.existsSync(config)) {
  const response = await get(`${LIBRARY}/library/official/LDConfig.ldr`);
  if (!response.ok) throw new Error(`ldraw.org said ${response.status} to its colour list`);
  fs.writeFileSync(config, await response.text());
}

const printed = parts.filter(({ id }) => /pb\d+/.test(id) && (isTorso(id) || isHead(id) || isLegs(id)) && chosen[id].files.length === 0);
console.log(`${printed.length} prints LDraw does not have: photos from BrickLink`);
const photographed = parts.filter(({ id }) => chosen[id].photo).map(part => ({ ...part, id: chosen[part.id].photo }));
await fetchPhotos([...printed, ...photographed]);

writeJson(path.join(OUT, "plan.json"), { colours, parts: chosen, figures, notes: figureNotes });
console.log("Building the models");
// the first Python that has what the script needs; several can be installed
const python = ["python", "py", "python3"].find(name => spawnSync(name, ["-W", "ignore", "-c", "import numpy, scipy, PIL"]).status === 0);
if (!python) {
  console.error("No Python with numpy, scipy and Pillow: pip install numpy scipy pillow");
  process.exit(1);
}
const built = spawnSync(python, ["-W", "ignore", path.join(ROOT, "scripts", "buildFigures3d.py"), ...Object.keys(figures)], { stdio: "inherit" });
process.exit(built.status ?? 1);
