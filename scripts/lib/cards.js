// Every variant with a card. The site's own code knows which those are, so Vite loads it here.
import path from "node:path";
import { ROOT } from "./collection.js";

export async function cards() {
  const { createServer } = await import("vite");
  // a cache of its own, or it would clear the one of a running `npm run dev`
  const server = await createServer({ root: ROOT, cacheDir: path.join(ROOT, "figures-3d", "vite"), appType: "custom", logLevel: "error", server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true } });
  const { cardPool } = await server.ssrLoadModule("/src/data/cardPool.js");
  await server.close();
  return cardPool;
}
