// Where a Star Wars character appears, as the character encyclopedia marks it: `appears` in
// data/star-wars.yaml. In the order they are shown. The sequels are not in the book, which is
// older, so they are only shown for whoever is in one.
export const APPEARANCES = [
  { mark: "I", name: "Episode I" },
  { mark: "II", name: "Episode II" },
  { mark: "III", name: "Episode III" },
  { mark: "IV", name: "Episode IV" },
  { mark: "V", name: "Episode V" },
  { mark: "VI", name: "Episode VI" },
  { mark: "VII", name: "Episode VII", sequel: true },
  { mark: "VIII", name: "Episode VIII", sequel: true },
  { mark: "IX", name: "Episode IX", sequel: true },
  { mark: "CW", name: "The Clone Wars" },
  { mark: "EU", name: "Expanded Universe" }
];

// The marks to show for someone, each lit (`on`) or not
export const marksOf = appears =>
  APPEARANCES.map(each => ({ ...each, on: appears.includes(each.mark) })).filter(each => each.on || !each.sequel);
