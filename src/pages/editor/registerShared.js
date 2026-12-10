import { themes } from "../../data/collection.js";

// What the figure and set tabs of the Register page both need.

// The theme BrickLink files a figure under, matched to one of ours by name
export function guessTheme(name) {
  const wanted = (name ?? "").toLowerCase();
  if (!wanted) return themes[0].key;
  const match =
    themes.find(theme => theme.name.toLowerCase() === wanted) ??
    themes.find(theme => theme.name.toLowerCase().includes(wanted) || wanted.includes(theme.name.toLowerCase()));
  return match?.key ?? themes[0].key;
}

// BrickLink writes "Iron Man - Mark 1 Armor, Trans-Clear Head" with no brackets, three
// names in one. Without a bracketed detail, the first " - " ends the character's name,
// the next part is the label and anything after goes to the description. Only a guess,
// every field is editable.
export function splitTitle(found) {
  if (found.labelGuess || !found.nameGuess.includes(" - ")) return { name: found.nameGuess, label: found.labelGuess, description: "" };
  const [name, label, ...rest] = found.nameGuess.split(" - ").map(part => part.trim());
  return { name, label, description: rest.join(" - ") };
}

// A name from a set's inventory. "Batman - Black Suit with Yellow Belt (Type 1 Cowl)": the
// first " - " still ends the character's name, so it can be matched against the ones
// already in the theme, and a bracket is a label only when there is no " - " to give one.
export function splitBrickLinkName(fullName) {
  const bracket = fullName.match(/^(.*?)\s*\(([^)]*)\)\s*$/);
  const base = bracket ? bracket[1].trim() : fullName.trim();
  const detail = bracket ? bracket[2].trim() : "";
  if (!base.includes(" - ")) return { name: base, label: detail, description: "" };
  const [name, label, ...rest] = base.split(" - ").map(part => part.trim());
  return { name, label, description: [...rest, detail].filter(Boolean).join(" - ") };
}

export async function callDevServer(path, options) {
  let response;
  try {
    response = await fetch(`/__dev/${path}`, options);
  } catch {
    throw new Error("The dev server did not answer. This page only works under npm run dev.");
  }
  const body = await response.json().catch(() => ({ error: "The dev server sent something unreadable." }));
  if (!response.ok) throw new Error(body.error ?? `Error ${response.status}`);
  return body;
}

// Saves a figure's full-size picture into source_images/, and says how that went
export async function savePicture(id) {
  try {
    const picture = await callDevServer(`picture?id=${encodeURIComponent(id)}`, { method: "POST" });
    return picture.error ?? (picture.saved ? "picture saved to source_images/" : `source_images/${picture.file} was already there`);
  } catch (problem) {
    return problem.message;
  }
}

// An existing character's variants as the same-name choice shows them: the code first, since
// it says which figure it is (dim015 is Lego Dimensions, sc139 Speed Champions), and the label
// after it in brackets. "dim015 (Back to the Future), sc139"
export const describeVariants = character =>
  character.variants
    .map(variant => {
      const code = variant.image ?? "no code";
      return variant.label ? `${code} (${variant.label})` : code;
    })
    .join(", ");
