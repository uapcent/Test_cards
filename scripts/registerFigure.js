// Interactive helper for adding a minifigure from a BrickLink catalog page.
//   npm run register
//
// Give it a BrickLink minifigure URL (or bare ID like sw0812) and it fetches
// the catalog page, guesses the name/year/theme, downloads the picture into
// source_images/, and appends the entry to the right file in data/. Every
// guess can be overridden or left blank; nothing is written until the final
// confirmation.
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { load } from "js-yaml";
import { extractId, fetchCatalogPage, parseCatalogPage, pictureUrl } from "./lib/bricklink.js";
import { ROOT, allVariants, loadThemes, themeFile } from "./lib/collection.js";

const SOURCE_DIR = path.join(ROOT, "source_images");

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = async (question, fallback = "") => {
  const answer = (await rl.question(fallback ? `${question} [${fallback}] ` : `${question} `)).trim();
  return answer || fallback;
};
// Spells out exactly what pressing Enter does, instead of leaning on the y/N
// capitalization convention: "Owned? Empty for no, otherwise write Y."
const askYesNo = async (question, fallback) => {
  const defaultWord = fallback ? "yes" : "no";
  const otherLetter = fallback ? "N" : "Y";
  const answer = (await rl.question(`${question} Empty for ${defaultWord}, otherwise write ${otherLetter}. `))
    .trim()
    .toLowerCase();
  if (!answer) return fallback;
  return answer.startsWith("y");
};

function fail(message) {
  console.error(`\n${message}`);
  rl.close();
  process.exit(1);
}

// Looks across every theme file, not just the one the user is about to pick,
// since a BrickLink ID can only be one specific casting of one figure — it
// should never legitimately appear as two different variants.
function findExistingVariantById(id) {
  return allVariants().find(({ variant }) => variant.image === id) ?? null;
}

function pickTheme(themes, guess) {
  if (guess) {
    const normalized = guess.toLowerCase();
    const exact = themes.find(t => t.name.toLowerCase() === normalized);
    if (exact) return exact;
    const partial = themes.find(
      t => t.name.toLowerCase().includes(normalized) || normalized.includes(t.name.toLowerCase())
    );
    if (partial) return partial;
  }
  return null;
}

function yamlString(value) {
  // Only quote when the plain form would be ambiguous YAML.
  if (/^$|[:#{}\[\],&*!|>'"%@`]|^[\s-]|\s$/.test(value)) {
    return JSON.stringify(value);
  }
  return value;
}

// Names repeat on purpose (Obi-Wan Kenobi appears four times, once per era),
// so this returns every match rather than assuming the first is right.
function findExistingCharacters(fileText, name) {
  const characters = load(fileText) ?? [];
  const normalized = name.trim().toLowerCase();
  return characters.filter(c => c.name.trim().toLowerCase() === normalized);
}

async function downloadImage(id, destExt = "png") {
  const existing = fs
    .readdirSync(SOURCE_DIR)
    .find(f => f.replace(/\.original/, "").replace(/\.[^.]+$/, "") === id);
  if (existing) {
    console.log(`source_images/${existing} already exists, leaving it alone.`);
    return;
  }
  const url = pictureUrl(id);
  const res = await fetch(url);
  if (!res.ok) {
    console.log(`Could not download the picture (HTTP ${res.status}). Add it by hand later.`);
    return;
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  const dest = path.join(SOURCE_DIR, `${id}.${destExt}`);
  fs.writeFileSync(dest, buffer);
  console.log(`Saved source_images/${id}.${destExt} (${(buffer.length / 1024).toFixed(0)} KB).`);
}

function buildVariantLines(indent, fields) {
  const lines = [];
  lines.push(`${indent}- ${fields.label ? `label: ${yamlString(fields.label)}` : `image: ${fields.image}`}`);
  if (fields.label) lines.push(`${indent}  image: ${fields.image}`);
  lines.push(`${indent}  owned: ${fields.owned}`);
  if (fields.wishlist) lines.push(`${indent}  wishlist: true`);
  if (fields.replica) lines.push(`${indent}  replica: true`);
  if (fields.year) lines.push(`${indent}  year: ${fields.year}`);
  if (fields.set) lines.push(`${indent}  set: ${fields.set}`);
  return lines;
}

async function main() {
  console.log("Register a minifigure from BrickLink.\n");

  const input = await ask("BrickLink minifigure URL or ID (e.g. sw0812):");
  if (!input) fail("Nothing entered.");
  const id = extractId(input);
  if (!id) fail(`Could not find a minifigure ID in "${input}".`);

  const themes = loadThemes();
  const duplicate = findExistingVariantById(id);
  if (duplicate) {
    console.log(
      `\n${id} is already registered: "${duplicate.character.name}"` +
        `${duplicate.variant.label ? ` (${duplicate.variant.label})` : ""} in ${duplicate.theme.name}` +
        ` (owned=${!!duplicate.variant.owned}).`
    );
    const proceedAnyway = await askYesNo("Register it again anyway?", false);
    if (!proceedAnyway) fail("Stopped: this figure is already in the collection.");
  }

  console.log(`\nFetching catalog page for ${id}...`);
  let page;
  try {
    page = await fetchCatalogPage(id);
  } catch (err) {
    fail(err.message);
  }
  const { url: catalogUrl, html } = page;
  const parsed = parseCatalogPage(html, id);

  if (!parsed.nameGuess) {
    console.log("Could not read the page's title. You'll need to fill in everything by hand.");
  } else {
    console.log(`Found: ${parsed.nameGuess}${parsed.labelGuess ? ` (${parsed.labelGuess})` : ""}`);
    if (parsed.yearGuess) console.log(`Year released: ${parsed.yearGuess}`);
    if (parsed.themeGuess) console.log(`BrickLink theme: ${parsed.themeGuess}`);
  }

  const themeGuessMatch = pickTheme(themes, parsed.themeGuess);

  console.log("\nThemes:");
  themes.forEach((t, i) => console.log(`  ${i + 1}. ${t.name}${themeGuessMatch === t ? "  <- guessed" : ""}`));
  const themeIndexGuess = themeGuessMatch ? String(themes.indexOf(themeGuessMatch) + 1) : "";
  const themeAnswer = await ask(
    themeIndexGuess
      ? "Theme number. Empty keeps the guessed theme above, otherwise type a different number."
      : "Theme number. There's no guess for this one — type the number.",
    themeIndexGuess
  );
  const theme = themes[Number(themeAnswer) - 1];
  if (!theme) fail(`No theme numbered ${themeAnswer}.`);

  const themePath = themeFile(theme);
  const fileText = fs.readFileSync(themePath, "utf8");

  const name = await ask(
    parsed.nameGuess
      ? "Character name. Empty keeps the name read from BrickLink, otherwise type to replace it."
      : "Character name. BrickLink gave no name to guess from — type one.",
    parsed.nameGuess
  );
  if (!name) fail("A character name is required.");

  const matches = findExistingCharacters(fileText, name);
  let addAsNewVariant = false;
  let occurrence = 0; // which of the (possibly several) same-named entries, in file order
  if (matches.length) {
    console.log(`\n"${name}" already appears ${matches.length} time(s) in ${theme.key}.yaml:`);
    matches.forEach((c, i) => {
      const variantList = c.variants.map(v => `${v.label || "(no label)"} [${v.image ?? "no image"}]`).join(", ");
      console.log(`  ${i + 1}. ${variantList}`);
    });
    const occurrenceDefault = matches.length === 1 ? "1" : "0";
    const answer = await ask(
      `Add this as a variant of one of those (1-${matches.length}), or 0 for a new, separate character. ` +
        `Empty picks the number shown, otherwise type a different one.`,
      occurrenceDefault
    );
    const num = Number(answer);
    if (num >= 1 && num <= matches.length) {
      addAsNewVariant = true;
      occurrence = num - 1;
    }
  }

  const label = await ask(
    parsed.labelGuess
      ? "Variant label — only needed if this character has more than one version. Empty keeps the guessed label, otherwise type to replace it."
      : "Variant label — only needed if this character has more than one version. Empty leaves it unlabeled, otherwise type one.",
    parsed.labelGuess
  );
  const owned = await askYesNo("Owned?", false);
  const wishlist = owned ? false : await askYesNo("On the wishlist?", false);
  const replica = await askYesNo("Replica, not official LEGO?", false);
  const year = await ask(
    parsed.yearGuess
      ? "Year released. Empty keeps the year read from BrickLink, otherwise type a year to override it."
      : "Year released. BrickLink didn't list one. Empty leaves it blank, otherwise type the year.",
    parsed.yearGuess
  );
  const set = await ask(
    "Link to BrickLink. Empty keeps its own catalog page, otherwise type a set link to replace it.",
    catalogUrl
  );

  console.log("\nAbout to write:");
  console.log(`  Theme:     ${theme.name} (${theme.key}.yaml)`);
  console.log(`  Character: ${name}${addAsNewVariant ? " (existing, new variant)" : " (new)"}`);
  console.log(`  Variant:   ${label || "(unlabelled)"} — image: ${id}`);
  console.log(`  owned=${owned} wishlist=${wishlist} replica=${replica} year=${year || "-"} set=${set || "-"}`);
  const confirmed = await askYesNo("\nWrite this to the YAML and download the picture?", true);
  if (!confirmed) fail("Cancelled. Nothing was written.");

  if (!fs.existsSync(SOURCE_DIR)) fs.mkdirSync(SOURCE_DIR, { recursive: true });
  await downloadImage(id);

  const fields = { label, image: id, owned, wishlist, replica, year, set };

  let newText;
  if (addAsNewVariant) {
    // Insert right after the character's last existing variant line, matched by
    // re-scanning the raw text for that character's block. Names can repeat
    // (see findExistingCharacters), so walk to the chosen occurrence rather
    // than assuming the first "- name: X" line is the right one.
    const charLine = new RegExp(`^- name: ["']?${escapeRegExp(name)}["']?\\s*$`, "gm");
    const allMatches = [...fileText.matchAll(charLine)];
    const startMatch = allMatches[occurrence];
    if (!startMatch) fail(`Could not locate occurrence ${occurrence + 1} of "${name}" in the file text to insert into.`);
    const startIndex = startMatch.index;
    const restText = fileText.slice(startIndex + startMatch[0].length);
    const nextCharMatch = restText.match(/^\n- name: /m);
    const blockEnd = nextCharMatch ? startIndex + startMatch[0].length + nextCharMatch.index + 1 : fileText.length;
    const before = fileText.slice(0, blockEnd);
    const after = fileText.slice(blockEnd);
    const variantLines = buildVariantLines("    ", fields).join("\n");
    newText = `${before.replace(/\n?$/, "\n")}${variantLines}\n${after}`;
  } else {
    const variantLines = buildVariantLines("    ", fields).join("\n");
    const block = `- name: ${yamlString(name)}\n  variants:\n${variantLines}\n`;
    newText = fileText.endsWith("\n") ? `${fileText}${block}` : `${fileText}\n${block}`;
  }

  // Sanity check: the result must still parse and contain one more variant than before.
  const before = load(fileText) ?? [];
  const beforeVariants = before.reduce((n, c) => n + c.variants.length, 0);
  let after;
  try {
    after = load(newText);
  } catch (err) {
    fail(`Refusing to write: the generated YAML doesn't parse (${err.message}).`);
  }
  const afterVariants = after.reduce((n, c) => n + c.variants.length, 0);
  if (afterVariants !== beforeVariants + 1) {
    fail(`Refusing to write: expected ${beforeVariants + 1} variants after the change, got ${afterVariants}.`);
  }

  fs.writeFileSync(themePath, newText);
  console.log(`\nUpdated ${path.relative(ROOT, themePath)}.`);
  console.log("Next: npm run thumbnails && npm run cutouts");

  rl.close();
}

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

main().catch(err => fail(err.stack ?? String(err)));
