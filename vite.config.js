import { execFile } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import yaml from "@rollup/plugin-yaml";
import { parseDocument } from "yaml";
import { withFaces } from "./scripts/lib/faces.js";
import { withHands } from "./scripts/lib/heldItems.js";
import { commitOf, modelChanges, readModel } from "./scripts/lib/modelChanges.js";
import { fingerprint, modelFile, packModels } from "./scripts/lib/models.js";
import { ID_PATTERN, SET_ID_PATTERN, fetchCatalogPage, fetchSet, parseCatalogPage, pictureUrl } from "./scripts/lib/bricklink.js";

// The image files in a folder, or none if it does not exist
const listImages = (folder, pattern = /\.(png|webp|jpe?g|avif)$/i) => {
  try {
    return readdirSync(folder).filter(file => pattern.test(file));
  } catch {
    return [];
  }
};

// Pictures are named after a BrickLink ID or set number like every other image, but the
// page has to know which ones exist, so these folders are listed once at start-up. A new
// file needs the dev server restarted to be noticed.
//   full arts: which figures have one
//   theme backdrops: for the dev-only card editor's picker
//   set pictures: made by `npm run set-images`
const fullArts = listImages("assets/full_arts", /\.(png|webp|jpe?g)$/i);
const themeArt = listImages("assets/theme_backgrounds", /\.(png|webp|jpe?g)$/i);
const setImages = listImages("assets/set_images", /\.webp$/i);

// Runs a script from the project folder and gives back what it printed
const runScript = (program, script, args = []) =>
  new Promise(done => {
    execFile(program, [script, ...args], { timeout: 5 * 60 * 1000, maxBuffer: 10 * 1024 * 1024 }, (error, stdout, stderr) => {
      const output = `${stdout}${stderr}`.trim();
      done({ ok: !error, output: error && !output ? error.message : output });
    });
  });

// Several Pythons can be installed: the first that has what the picture scripts need
let python = null;
async function runPython(script, args) {
  python ??= (async () => {
    for (const name of ["python", "py", "python3"]) {
      if ((await runScript(name, "-c", ["import numpy, PIL, yaml"])).ok) return name;
    }
    python = null;
    throw new Error("No Python with numpy, Pillow and PyYAML: pip install numpy pillow pyyaml");
  })();
  return runScript(await python, script, args);
}

// Some things write the same files, so they wait for each other
let running = Promise.resolve();
const inTurn = job => (running = running.then(job, job));

// What was marked by hand as wrong with the pictures and the 3D models
const MARKS = "scripts/figure-marks.json";
const WRONG = { picture: ["cropped", "blurry", "figure", "other"], model: ["missing", "print", "offset", "colour", "part", "place", "other"] };
const readMarks = () => (existsSync(MARKS) ? JSON.parse(readFileSync(MARKS, "utf8")) : {});

// Which 3D figures were looked at and are right, apart from the marks since those are a list of what
// to correct. Each has the day and what its model was: once that is another, it is to be looked at again
const CHECKS = "scripts/figure-checks.json";
const readChecks = () => (existsSync(CHECKS) ? JSON.parse(readFileSync(CHECKS, "utf8")) : {});
const modelOf = id => fingerprint(`assets/figures_3d/${id}`);
const statesOf = checks => Object.fromEntries(Object.entries(checks).map(([id, { model }]) => [id, model === modelOf(id) ? "same" : "changed"]));
function saveCheck(id, right) {
  const checks = readChecks();
  if (!right && !checks[id]) return checks;
  delete checks[id];
  if (right) {
    const model = modelOf(id);
    if (!model) throw new Error(`${id} has no 3D model.`);
    checks[id] = { on: new Date().toLocaleDateString("sv"), model };
  }
  const sorted = Object.fromEntries(Object.entries(checks).sort(([a], [b]) => a.localeCompare(b)));
  // a line for each
  writeFileSync(CHECKS, `{\n${Object.entries(sorted).map(([key, entry]) => `  ${JSON.stringify(key)}: ${JSON.stringify(entry)}`).join(",\n")}\n}\n`);
  return sorted;
}

// A page of another site cannot send any of these types without asking first, which it may not
async function readBody(req, type, most) {
  if (!(req.headers["content-type"] ?? "").startsWith(type)) throw new Error(`Send ${type}.`);
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    chunks.push(chunk);
    size += chunk.length;
    if (size > most) throw new Error("That is too long.");
  }
  return Buffer.concat(chunks);
}
const readJson = async (req, most = 20000) => JSON.parse((await readBody(req, "application/json", most)).toString("utf8"));

// Writes files in data/, all or none. `before` is what the page started from: if the file is
// no longer that, somebody else changed it, and writing would undo their work
function saveData(files) {
  const plain = text => text.replace(/\r\n/g, "\n");
  const ready = files.map(({ name, before, text }) => {
    const file = `data/${name}.yaml`;
    if (!/^[a-z][a-z-]*$/.test(name) || !existsSync(file)) throw new Error(`There is no ${name}.yaml.`);
    const now = readFileSync(file, "utf8");
    if (plain(now) !== plain(before)) throw new Error(`${name}.yaml was changed elsewhere since this page was opened. Nothing was saved: reload the page and do it again.`);
    const [problem] = parseDocument(text).errors;
    if (problem || !text.trim()) throw new Error(`${name}.yaml would not be valid. Nothing was saved. ${problem?.message ?? ""}`);
    // with the line ends it had
    return [file, now.includes("\r\n") ? plain(text).replace(/\n/g, "\r\n") : plain(text)];
  });
  for (const [file, text] of ready) writeFileSync(file, text);
}

// Who holds what, one figure at a time: the rest of the file stays as it is now
const HELD = "data/held-items.yaml";
function saveHands({ id, right, left, idle, name, theme }) {
  const items = JSON.parse(readFileSync("assets/figures_3d/items/index.json", "utf8"));
  const strange = [right, left].find(item => item && !Object.hasOwn(items, item));
  if (strange) throw new Error(`There is no item "${strange}".`);
  if (idle && !["weapon", "personality"].includes(idle)) throw new Error("It stands with its weapon, or by its personality.");
  const text = withHands(readFileSync(HELD, "utf8"), { id, right, left, idle, name, theme });
  const document = parseDocument(text);
  const saved = document.errors.length ? null : (document.toJS()[id] ?? {});
  if (!saved || (saved.right ?? null) !== (right || null) || (saved.left ?? null) !== (left || null)) throw new Error("held-items.yaml would not be right. Nothing was saved.");
  writeFileSync(HELD, text);
}

// The same for the two faces of a figure
const FACES = "data/faces.yaml";
function saveFaces({ id, front, fight, name, theme }) {
  if (![front, fight].every(face => face === 1 || face === 2)) throw new Error("A face is 1 or 2.");
  const text = withFaces(readFileSync(FACES, "utf8"), { id, front, fight, name, theme });
  const document = parseDocument(text);
  const saved = document.errors.length ? null : { front: 1, fight: 2, ...document.toJS()?.[id] };
  if (saved?.front !== front || saved.fight !== fight) throw new Error("faces.yaml would not be right. Nothing was saved.");
  writeFileSync(FACES, text);
}

// The prints of the 3D figures: as they are now in SHEETS, and the ones corrected by hand
const SHEETS = "figures-3d/textures";
const FIXED = "source_images/figures_3d";
const SHEET_NAME = /^[A-Za-z0-9]+-[1-5]$/;
async function buildFigures(...args) {
  const { ok, output } = await runScript(process.execPath, "scripts/fetchFigures3d.js", args);
  if (!ok) throw new Error(output.split("\n").slice(-3).join(" "));
}
async function sheetsOf(id) {
  await buildFigures("--textures", id);
  return JSON.parse(readFileSync(`${SHEETS}/${id}.json`, "utf8"));
}
// builds every figure that has this part, and says which
async function rebuildWith(id, name) {
  const part = name.slice(0, -2);
  const { figures } = JSON.parse(readFileSync("assets/figures_3d/index.json", "utf8"));
  const rebuilt = [...new Set([id, ...Object.keys(figures).filter(key => figures[key].notes?.some(note => note.part === part))])];
  await buildFigures(...rebuilt);
  return { rebuilt, sheets: await sheetsOf(id) };
}

// Endpoints for the dev-only register and check pages, under /__dev/. They exist only
// while `npm run dev` runs (apply: "serve"), so a build has none of this. The browser
// cannot read BrickLink itself (no CORS), nor see which files are in the folders.
//   GET  /__dev/files              the image files in each folder, read fresh every time
//   GET  /__dev/bricklink?id=      what a catalog page says: name, label, year, theme
//   GET  /__dev/bricklink-set?id=  a set's name, year, theme and minifigures (id 76026-1)
//   POST /__dev/picture?id=        saves BrickLink's picture into source_images/
//   POST /__dev/save               { files: [{ name, before, text }] }: writes files in data/
//   GET  /__dev/rarity             data/rarity.yaml as it is now, { text }
//   GET  /__dev/figure-marks       what was marked as wrong with the figures
//   POST /__dev/figure-marks       { id, entry }: changes one, or without entry removes it
//   GET  /__dev/figure-checks      which 3D figures were looked at: "same", or "changed" since
//   POST /__dev/figure-checks      { id, right }: looks right, or takes that back
//   GET  /__dev/model-changes?base=  the figures whose model differs from that commit, for #/compare-3d
//   GET  /__dev/model?id=&base=    a model unpacked, as it was in that commit or, without base, as it is
//   POST /__dev/figure?id=         builds the model of one figure again
//   POST /__dev/held-items         { id, right, left, idle, name, theme }: what a figure holds
//   POST /__dev/faces              { id, front, fight, name, theme }: which of its two faces is where
//   GET  /__dev/original?id=       the full-size picture from source_images/
//   POST /__dev/cutout?id=         a cutout corrected by hand (WebP); makes its thumbnail too
//   GET  /__dev/textures?id=       the prints of a 3D figure: name, side, size
//   GET  /__dev/texture?name=      one of them
//   POST /__dev/texture?id=&name=  one corrected by hand (PNG); builds the models with it
//   DELETE /__dev/texture?id=&name=   takes the corrected one away and builds them again
//   POST /__dev/make-images        runs the cutout and thumbnail scripts, as npm run does
function devTools() {
  const json = (res, status, body) => {
    res.statusCode = status;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(body));
  };

  const picture = (res, file) => {
    res.setHeader("Content-Type", `image/${file.split(".").pop().toLowerCase().replace("jpg", "jpeg")}`);
    res.setHeader("Cache-Control", "no-store");
    res.end(readFileSync(file));
  };

  return {
    name: "dev-tools",
    apply: "serve",
    // The cards read rarity.yaml, and #/rarity saves it after every answer: without this each one
    // would load the page again, and what can be undone would be lost. The cards follow on a reload.
    handleHotUpdate({ file }) {
      if (file.endsWith("/data/rarity.yaml")) return [];
    },
    configureServer(server) {
      server.middlewares.use("/__dev", async (req, res) => {
        const url = new URL(req.url, "http://localhost");
        const id = url.searchParams.get("id") ?? "";
        try {
          if (url.pathname === "/files") {
            return json(res, 200, {
              source: listImages("source_images"),
              cutouts: listImages("assets/minifigures_images/cutouts"),
              thumbnails: listImages("assets/minifigures_images/thumbnails"),
              fullArts: listImages("assets/full_arts")
            });
          }
          if (url.pathname === "/rarity") return json(res, 200, { text: readFileSync("data/rarity.yaml", "utf8") });
          if (url.pathname === "/figure-marks") {
            if (req.method !== "POST") return json(res, 200, readMarks());
            const { id: figure, entry } = await readJson(req);
            if (!ID_PATTERN.test(figure)) return json(res, 400, { error: "That is not a BrickLink ID." });
            const marks = readMarks();
            delete marks[figure];
            if (entry) {
              marks[figure] = {
                picture: WRONG.picture.filter(each => entry.picture?.includes(each)),
                model: WRONG.model.filter(each => entry.model?.includes(each)),
                holds: String(entry.holds ?? "").trim(),
                note: String(entry.note ?? "").trim()
              };
            }
            const sorted = Object.fromEntries(Object.entries(marks).sort(([a], [b]) => a.localeCompare(b)));
            writeFileSync(MARKS, `${JSON.stringify(sorted, null, 2)}\n`);
            if (entry) saveCheck(figure, false);
            return json(res, 200, sorted);
          }
          if (url.pathname === "/figure-checks") {
            if (req.method !== "POST") return json(res, 200, statesOf(readChecks()));
            const { id: figure, right } = await readJson(req);
            if (!ID_PATTERN.test(figure)) return json(res, 400, { error: "That is not a BrickLink ID." });
            return json(res, 200, statesOf(saveCheck(figure, !!right)));
          }
          if (url.pathname === "/held-items" && req.method === "POST") {
            const hands = await readJson(req);
            if (!ID_PATTERN.test(hands.id)) return json(res, 400, { error: "That is not a BrickLink ID." });
            saveHands(hands);
            return json(res, 200, { ok: true });
          }
          if (url.pathname === "/faces" && req.method === "POST") {
            const faces = await readJson(req);
            if (!ID_PATTERN.test(faces.id)) return json(res, 400, { error: "That is not a BrickLink ID." });
            saveFaces(faces);
            return json(res, 200, { ok: true });
          }
          if (url.pathname === "/save" && req.method === "POST") {
            saveData((await readJson(req, 4000000)).files);
            return json(res, 200, { ok: true });
          }
          if (url.pathname === "/texture") {
            const name = url.searchParams.get("name") ?? "";
            if (!SHEET_NAME.test(name)) return json(res, 400, { error: "That is not the name of a print." });
            if (req.method === "GET") {
              if (!existsSync(`${SHEETS}/${name}.png`)) return json(res, 404, { error: "Show the textures first." });
              return picture(res, `${SHEETS}/${name}.png`);
            }
            if (!ID_PATTERN.test(id)) return json(res, 400, { error: "That is not a BrickLink ID." });
            const file = `${FIXED}/${name}.png`;
            if (req.method === "DELETE") {
              rmSync(file, { force: true });
            } else {
              const body = await readBody(req, "image/png", 20000000);
              if (body.toString("latin1", 1, 4) !== "PNG") return json(res, 400, { error: "That is not a PNG." });
              mkdirSync(FIXED, { recursive: true });
              writeFileSync(file, body);
            }
            return json(res, 200, await inTurn(() => rebuildWith(id, name)));
          }
          if (url.pathname === "/make-images" && req.method === "POST") {
            // in this order, since thumbnails are made from the cutouts. Cutouts skips the
            // ones that exist; thumbnails is asked for only the figures that have none, since
            // redoing all of them takes minutes
            let log = "";
            for (const [script, args] of [["makeCutouts.py", []], ["optimizeImages.py", ["--missing"]]]) {
              const result = await runPython(`scripts/${script}`, args);
              log += `$ python scripts/${script} ${args.join(" ")}
${result.output}
`;
              if (!result.ok) return json(res, 200, { ok: false, output: log });
            }
            return json(res, 200, { ok: true, output: log });
          }
          if (url.pathname === "/model-changes") return json(res, 200, modelChanges(".", url.searchParams.get("base") ?? ""));
          if (url.pathname === "/model") {
            const base = url.searchParams.get("base");
            const model = readModel(".", id, base && commitOf(".", base).commit);
            if (!model) return json(res, 404, { error: "There is no model of it." });
            res.setHeader("Content-Type", "model/gltf-binary");
            res.setHeader("Cache-Control", "no-store");
            return res.end(model);
          }
          if (url.pathname === "/bricklink-set") {
            if (!SET_ID_PATTERN.test(id)) return json(res, 400, { error: "That is not a BrickLink set number like 76026-1." });
            return json(res, 200, await fetchSet(id));
          }
          if (!ID_PATTERN.test(id)) return json(res, 400, { error: "That is not a BrickLink ID." });
          if (url.pathname === "/figure" && req.method === "POST") {
            // nothing in it is used, but a page of another site cannot send it
            await readJson(req);
            await inTurn(() => buildFigures(id));
            return json(res, 200, { rebuilt: [id] });
          }
          if (url.pathname === "/textures") return json(res, 200, { sheets: await inTurn(() => sheetsOf(id)) });
          if (url.pathname === "/original") {
            const file = listImages("source_images").find(each => each.replace(/\.original/, "").replace(/\.[^.]+$/, "") === id);
            return file ? picture(res, `source_images/${file}`) : json(res, 404, { error: "There is no original of it." });
          }
          if (url.pathname === "/cutout" && req.method === "POST") {
            const body = await readBody(req, "image/webp", 10000000);
            if (body.toString("latin1", 8, 12) !== "WEBP") return json(res, 400, { error: "That is not a WebP." });
            writeFileSync(`assets/minifigures_images/cutouts/${id}.webp`, body);
            // so that making all cutouts again leaves it alone
            const manual = "scripts/manual_cutouts.txt";
            const listed = readFileSync(manual, "utf8");
            if (!listed.split(/\r?\n/).includes(id)) appendFileSync(manual, `${/\n$/.test(listed) ? "" : "\n"}${id}\n`);
            const { ok, output } = await inTurn(() => runPython("scripts/optimizeImages.py", [id]));
            return json(res, 200, ok ? {} : { warning: `Saved, but its thumbnail was not made: ${output.split("\n").at(-1)}` });
          }
          if (url.pathname === "/bricklink") {
            const { html } = await fetchCatalogPage(id);
            return json(res, 200, { id, ...parseCatalogPage(html, id) });
          }
          if (url.pathname === "/picture" && req.method === "POST") {
            mkdirSync("source_images", { recursive: true });
            const existing = readdirSync("source_images").find(file => file.replace(/\.original/, "").replace(/\.[^.]+$/, "") === id);
            if (existing) return json(res, 200, { saved: false, file: existing });
            const picture = await fetch(pictureUrl(id));
            if (!picture.ok) return json(res, 200, { saved: false, error: `BrickLink has no picture (HTTP ${picture.status}).` });
            writeFileSync(`source_images/${id}.png`, Buffer.from(await picture.arrayBuffer()));
            return json(res, 200, { saved: true, file: `${id}.png` });
          }
          json(res, 404, { error: "Unknown endpoint." });
        } catch (error) {
          json(res, 502, { error: error.message });
        }
      });
    }
  };
}

// The site asks for every 3D model as .glb.gz, but in assets/ most are plain .glb files (scripts/lib/models.js says why)
function models() {
  let folder;
  return {
    name: "models",
    configResolved(config) {
      folder = `${config.build.outDir}/figures_3d`;
    },
    // a build compresses them
    closeBundle() {
      if (this.environment.mode !== "build") return;
      // only the arena shows it, and that is not in a build
      rmSync(`${folder}/scenery`, { recursive: true, force: true });
      packModels(folder);
    },
    // the dev server sends the plain one as it is: the site looks at the first bytes
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const [, base] = /\/figures_3d\/((?:(?:items|minikits|canisters|scenery)\/)?[\w-]+)\.glb\.gz(?:\?|$)/.exec(req.url) ?? [];
        const file = base && modelFile(`assets/figures_3d/${base}`);
        if (!file?.endsWith(".glb")) return next();
        res.setHeader("Content-Type", "model/gltf-binary");
        res.setHeader("Cache-Control", "no-cache");
        res.end(readFileSync(file));
      });
    }
  };
}

export default defineConfig({
  // The site is served from https://uapcent.github.io/Test_cards/
  base: "/Test_cards/",
  // Images are served as they are, under their own names
  publicDir: "assets",
  // stale files from an earlier build must not ship
  build: { emptyOutDir: true },
  define: { __FULL_ARTS__: JSON.stringify(fullArts), __THEME_ART__: JSON.stringify(themeArt), __SET_IMAGES__: JSON.stringify(setImages) },
  plugins: [react(), yaml(), models(), devTools()]
});
