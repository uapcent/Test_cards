import { execFile } from "node:child_process";
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import yaml from "@rollup/plugin-yaml";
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

// Runs a Python script from the project folder and gives back what it printed
const runPython = (script, args = []) =>
  new Promise(done => {
    execFile("python", [script, ...args], { timeout: 5 * 60 * 1000, maxBuffer: 10 * 1024 * 1024 }, (error, stdout, stderr) => {
      const output = `${stdout}${stderr}`.trim();
      done({ ok: !error, output: error && !output ? error.message : output });
    });
  });

// Endpoints for the dev-only register and check pages, under /__dev/. They exist only
// while `npm run dev` runs (apply: "serve"), so a build has none of this. The browser
// cannot read BrickLink itself (no CORS), nor see which files are in the folders.
//   GET  /__dev/files              the image files in each folder, read fresh every time
//   GET  /__dev/bricklink?id=      what a catalog page says: name, label, year, theme
//   GET  /__dev/bricklink-set?id=  a set's name, year, theme and minifigures (id 76026-1)
//   POST /__dev/picture?id=        saves BrickLink's picture into source_images/
//   POST /__dev/make-images        runs the cutout and thumbnail scripts, as npm run does
function devTools() {
  const json = (res, status, body) => {
    res.statusCode = status;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(body));
  };

  return {
    name: "dev-tools",
    apply: "serve",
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
          if (url.pathname === "/bricklink-set") {
            if (!SET_ID_PATTERN.test(id)) return json(res, 400, { error: "That is not a BrickLink set number like 76026-1." });
            return json(res, 200, await fetchSet(id));
          }
          if (!ID_PATTERN.test(id)) return json(res, 400, { error: "That is not a BrickLink ID." });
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

// The 3D figures are for this computer only. App.jsx and BattlePage.jsx leave them out of a
// build; this stops the build if one ever gets in, as code, as a model or as an LDraw part.
function no3dInBuild() {
  let folder = "dist";
  return {
    name: "no-3d-in-build",
    apply: "build",
    configResolved(config) {
      folder = path.resolve(config.root, config.build.outDir);
    },
    generateBundle(options, bundle) {
      for (const file of Object.values(bundle)) {
        const found = Object.keys(file.modules ?? {}).find(id => /figures-?3d|\/battle\/three\/|\/node_modules\/three\//.test(id.replaceAll("\\", "/")));
        if (found) this.error(`${found} is for this computer only and must not be in a build (docs/figures-3d.md)`);
      }
    },
    closeBundle(error) {
      if (error) return;
      const found = readdirSync(folder, { recursive: true }).find(file => /\.(glb|gltf|dat|ldr|mpd|io)$|figures-3d/i.test(file));
      if (found) this.error(`${found} is a 3D file and must not be in a build (docs/figures-3d.md)`);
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
  plugins: [react(), yaml(), devTools(), no3dInBuild()]
});
