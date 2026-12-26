// The things a figure can hold, as the pickers of #/figures-3d and #/creator list them. Only functions, for tests/.

export const nameOfUse = use => (use === "none" ? "no weapon" : use);

// Several items have the same name in another colour, and only the one they have in the files tells them
// apart: "pearl-gold-katana" is "Katana, pearl gold"
function labelsOf(items) {
  const often = new Map();
  for (const { name } of Object.values(items)) often.set(name, (often.get(name) ?? 0) + 1);
  const labels = new Map();
  for (const [slug, { name }] of Object.entries(items)) {
    const said = name.toLowerCase().split(/[^a-z0-9]+/);
    const differs = often.get(name) > 1 ? slug.split("-").filter(word => !said.includes(word)).join(" ") : "";
    labels.set(slug, differs ? `${name}, ${differs}` : name);
  }
  // still the same as another: with its whole name in the files
  const taken = new Map();
  for (const label of labels.values()) taken.set(label.toLowerCase(), (taken.get(label.toLowerCase()) ?? 0) + 1);
  for (const [slug, label] of labels) if (taken.get(label.toLowerCase()) > 1 && slug !== label.toLowerCase().replace(/[^a-z0-9]+/g, "-")) labels.set(slug, `${label} (${slug})`);
  return labels;
}

// Everything there is to hold, what most figures hold first
//   items   assets/figures_3d/items/index.json
//   hands   what each figure holds, [{ right, left }]
export function shelve(items, hands) {
  const used = new Map();
  for (const { right, left } of hands) for (const slug of new Set([right, left].filter(Boolean))) used.set(slug, (used.get(slug) ?? 0) + 1);
  const labels = labelsOf(items);
  return Object.entries(items)
    .filter(([, item]) => !item.error)
    .map(([slug, { name, use }]) => ({ slug, use, label: labels.get(slug), used: used.get(slug) ?? 0, text: `${name} ${slug} ${slug.replaceAll("-", " ")} ${nameOfUse(use)}`.toLowerCase() }))
    .sort((a, b) => b.used - a.used || a.label.localeCompare(b.label));
}

export function searchShelf(shelf, { query, use }) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return shelf.filter(item => (use === "all" || item.use === use) && words.every(word => item.text.includes(word)));
}

// The last ones chosen, the newest first
export const RECENT = 6;
export const remember = (recent, slug) => [slug, ...recent.filter(each => each !== slug)].slice(0, RECENT);
