// Groups the characters of a theme by season, as data/seasons.yaml says. In every season the
// main characters come first, always in the same order, and then everyone else as in the file.
//
//   { first, seasons }  the theme's entry in seasons.yaml
//   characters          all or some of the theme's, in order
//
// A season with nobody is left out. Whoever has no season, or one that is not in the list,
// comes last in a row of their own, so that nobody goes missing from the page.
const UNSETTLED = { key: "unsettled", name: "Season not settled" };

export function seasonRows({ first, seasons }, characters) {
  const rows = [...seasons, UNSETTLED].map(season => ({ season, characters: [] }));
  const rowOf = new Map(rows.map(row => [row.season.key, row]));
  for (const character of characters) (rowOf.get(character.season) ?? rows.at(-1)).characters.push(character);

  const place = new Map(first.map((name, index) => [name, index]));
  const placeOf = ({ name }) => place.get(name) ?? first.length;
  for (const row of rows) row.characters.sort((a, b) => placeOf(a) - placeOf(b));
  return rows.filter(row => row.characters.length);
}
