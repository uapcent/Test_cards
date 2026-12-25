// Reading a BrickLink minifigure catalog page. Shared by `npm run register` and by the
// dev server's register page (vite.config.js), so both guess the same things.

// A minifigure ID as BrickLink writes it: sw0812, sh0585a, col25-5, TP285, 80564
export const ID_PATTERN = /^[a-z0-9]+(-[0-9]+)?$/i;

export const catalogUrl = id => `https://www.bricklink.com/v2/catalog/catalogitem.page?M=${id}`;
export const pictureUrl = id => `https://img.bricklink.com/ItemImage/MN/0/${id}.png`;

// The ID from a catalog URL, or from a bare ID. The case is kept, because the ID names the
// image files and the deployed site is case-sensitive (TP285 is written in capitals).
export function extractId(input) {
  const text = input.trim();
  const fromUrl = text.match(/[?&]M=([a-z0-9-]+)/i);
  if (fromUrl) return fromUrl[1];
  return ID_PATTERN.test(text) ? text : null;
}

export async function fetchCatalogPage(id) {
  const url = catalogUrl(id);
  const res = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"
    }
  });
  if (!res.ok) throw new Error(`BrickLink returned ${res.status} for ${url}`);
  return { url, html: await res.text() };
}

export function parseCatalogPage(html, id) {
  const titleMatch = html.match(/<title>([^<]*)<\/title>/i);
  let fullName = titleMatch ? titleMatch[1] : "";
  fullName = fullName.replace(/\s*:\s*Minifigure\s+\S+\s*\|\s*BrickLink\s*$/i, "").trim();

  // "Base name (variant detail)" -> split into a name and a label guess.
  const parenMatch = fullName.match(/^(.*?)\s*\(([^)]*)\)\s*$/);
  const nameGuess = parenMatch ? parenMatch[1].trim() : fullName;
  const labelGuess = parenMatch ? parenMatch[2].trim() : "";

  const yearMatch = html.match(/id="yearReleasedSec">(\d{4})</);
  const yearGuess = yearMatch ? yearMatch[1] : "";

  // Breadcrumb: Catalog: Minifigures: <theme>: <sub-theme>: sw0812
  const crumbMatch = html.match(/catalogTree\.asp\?itemType=M">Minifigures<\/A>:\s*<A[^>]*>([^<]+)<\/A>/i);
  const themeGuess = crumbMatch ? crumbMatch[1].trim() : "";

  const hasLargeImage = html.includes(`ItemImage/MN/0/${id}.png`);

  return { nameGuess, labelGuess, yearGuess, themeGuess, hasLargeImage };
}

// ---------- sets ----------
// A set number as BrickLink writes it: 76026-1, 6864-1, SDCC2015-1. A bare number gets
// its "-1", the first (and usually only) edition.
export const SET_ID_PATTERN = /^[a-z0-9]+-[0-9]+$/i;

export const setCatalogUrl = id => `https://www.bricklink.com/v2/catalog/catalogitem.page?S=${id}`;

export function extractSetId(input) {
  const text = input.trim();
  const fromUrl = text.match(/[?&]S=([a-z0-9-]+)/i);
  const id = fromUrl ? fromUrl[1] : text;
  if (SET_ID_PATTERN.test(id)) return id;
  return /^[a-z0-9]+$/i.test(id) ? `${id}-1` : null;
}

const BROWSER = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"
};

const decode = text =>
  text
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();

// What a set's catalog page says: its name, year, BrickLink theme, and the internal item
// number its inventory is listed under
export function parseSetPage(html) {
  const title = html.match(/<title>([^<]*)<\/title>/i)?.[1] ?? "";
  const name = decode(title.replace(/\s*:\s*Set\s+\S+\s*\|\s*BrickLink\s*$/i, ""));
  const year = html.match(/Year Released:\s*<a[^>]*>(\d{4})/i)?.[1] ?? "";
  const themeGuess = decode(html.match(/catalogTree\.asp\?itemType=S">Sets<\/A>:\s*<A[^>]*>([^<]+)<\/A>/i)?.[1] ?? "");
  const itemId = html.match(/idItem:\s*(\d+)/)?.[1] ?? null;
  return { name, year, themeGuess, itemId };
}

// The minifigures of a set, from the inventory tab of its catalog page. Only the regular
// items count: extras, counterparts and alternates are not what comes in the box. The old
// catalogItemInv.asp page would be simpler but turns scripts away.
export function parseSetInventory(html) {
  const regular = html.split(/<TR class="pciinvExtraHeader">/i).find(part => /^\s*<TD[^>]*>\s*Regular Items/i.test(part)) ?? html;
  const figures = [];
  for (const row of regular.split(/<TR class="pciinvItemRow/i).slice(1)) {
    const id = row.match(/inventory_add\.asp\?a=M&(?:amp;)?itemId=([a-z0-9-]+)/i)?.[1];
    if (!id) continue;
    const quantity = Number(row.match(/<TD>\s*(\d+)\s*<\/TD>/i)?.[1] ?? 1);
    const name = decode(row.match(/<b>([^<]*)<\/b>/i)?.[1] ?? "");
    const known = figures.find(figure => figure.id === id);
    if (known) known.quantity += quantity;
    else figures.push({ id, name, quantity });
  }
  return figures;
}

// The inventory tab of an item's catalog page, a set's or a minifigure's
const inventoryUrl = itemId =>
  `https://www.bricklink.com/v2/catalog/catalogitem_invtab.page?idItem=${itemId}&st=1&show_invid=0&show_matchcolor=1&show_pglink=0&show_pcc=0&show_missingpcc=0`;

export async function fetchSet(id) {
  const url = setCatalogUrl(id);
  const page = await fetch(url, { headers: BROWSER });
  if (!page.ok) throw new Error(`BrickLink returned ${page.status} for ${url}`);
  const facts = parseSetPage(await page.text());
  if (!facts.itemId) throw new Error(`BrickLink has no set ${id}.`);
  const inventory = await fetch(inventoryUrl(facts.itemId), { headers: BROWSER });
  if (!inventory.ok) throw new Error(`BrickLink returned ${inventory.status} for the inventory of ${id}`);
  return { id, url, name: facts.name, year: facts.year, themeGuess: facts.themeGuess, figures: parseSetInventory(await inventory.text()) };
}

// The theme BrickLink files an item under ("Super Heroes", "Ninjago"), matched to one of
// ours by name: the same name first, then one name inside the other. Null if none fits.
export function matchTheme(themes, brickLinkTheme) {
  const wanted = (brickLinkTheme ?? "").toLowerCase();
  if (!wanted) return null;
  return (
    themes.find(theme => theme.name.toLowerCase() === wanted) ??
    themes.find(theme => theme.name.toLowerCase().includes(wanted) || wanted.includes(theme.name.toLowerCase())) ??
    null
  );
}

// ---------- parts ----------
// The parts a minifigure is built from, for the 3D models: { id, colour, quantity, name }
export function parseFigureInventory(html) {
  const regular = html.split(/<TR class="pciinvExtraHeader">/i).find(part => /^\s*<TD[^>]*>\s*Regular Items/i.test(part)) ?? html;
  return [...regular.matchAll(/itemId=([\w.-]+)&(?:amp;)?itemColor=(\d+)[\s\S]*?<TD>\s*(\d+)\s*<\/TD>[\s\S]*?<b>([^<]*)<\/b>/gi)].map(
    ([, id, colour, quantity, name]) => ({ id, colour: Number(colour), quantity: Number(quantity), name: decode(name) })
  );
}

export async function fetchFigureParts(id) {
  const { html } = await fetchCatalogPage(id);
  const itemId = html.match(/idItem:\s*(\d+)/)?.[1];
  if (!itemId) throw new Error(`BrickLink has no figure ${id}`);
  const inventory = await fetch(inventoryUrl(itemId), { headers: BROWSER });
  if (!inventory.ok) throw new Error(`BrickLink returned ${inventory.status} for the parts of ${id}`);
  const parts = parseFigureInventory(await inventory.text());
  if (parts.length === 0) throw new Error(`BrickLink lists no parts for ${id}`);
  return parts;
}
