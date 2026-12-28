// How scripts/held-items.yaml is read. Only functions, for tests/.

// Every item by its name. One with `colours` is several, the same but for that: each has a colour, or a list with one for
// each part, or { name, colour } if it is called otherwise too
export function itemsOf(items) {
  const all = {};
  const put = (slug, item) => {
    if (Object.hasOwn(all, slug)) throw new Error(`scripts/held-items.yaml: there are two items "${slug}"`);
    all[slug] = item;
  };
  for (const [slug, { colours = {}, ...item }] of Object.entries(items)) {
    put(slug, item);
    for (const [other, said] of Object.entries(colours)) {
      const { name = item.name, colour } = typeof said === "string" || Array.isArray(said) ? { colour: said } : said;
      const each = [colour].flat();
      if (each.length !== item.parts.length || !each.every(Boolean)) throw new Error(`scripts/held-items.yaml: ${other} needs ${item.parts.length} colours, one for each part of ${slug}`);
      put(other, { ...item, name, parts: item.parts.map((part, at) => ({ ...part, colour: each[at] })) });
    }
  }
  return all;
}

// What is said of a part goes for every item with it, but where one is on another only that counts
export function withHints(hints, entry) {
  const { file, or, turn, move, ...rest } = hints[entry.part] ?? {};
  return { ...rest, ...(entry.goes ? {} : { ...(turn && { turn }), ...(move && { move }) }), ...entry };
}
