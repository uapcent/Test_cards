// Lays the characters of a theme out by season, as data/seasons.yaml says: a row for each
// season, in it a cell for each main character, and beside them everyone else of that season.
//
//   { columns, seasons }  the theme's entry in seasons.yaml
//   characters            all or some of the theme's, in order
//   empty                 whether to keep a season with nobody in it
//
// Whoever has no season, or one that is not in the list, comes last in a row of their own, so
// that nobody goes missing from the page.
const UNSETTLED = { key: "unsettled", name: "Season not settled" };

export function seasonGrid({ columns, seasons }, characters, { empty = true } = {}) {
  const columnOf = new Map(columns.flatMap(({ name, names = [name] }, index) => names.map(each => [each, index])));
  const rows = [...seasons, UNSETTLED].map(season => ({ season, cells: columns.map(() => []), others: [], count: 0 }));
  const rowOf = new Map(rows.map(row => [row.season.key, row]));

  for (const character of characters) {
    const row = rowOf.get(character.season) ?? rows.at(-1);
    (row.cells[columnOf.get(character.name)] ?? row.others).push(character);
    row.count++;
  }
  return rows.filter(row => row.count || (empty && row.season !== UNSETTLED));
}
