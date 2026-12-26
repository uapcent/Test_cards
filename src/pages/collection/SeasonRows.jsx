import { useMemo } from "react";
import { seasonRows } from "../../lib/seasonRows.js";
import styles from "./collection.module.css";

// Of a season's figures, how many you have. It counts every look, as the theme's own number does,
// and also those the filter hides.
const ownedOf = characters => {
  const variants = characters.flatMap(character => character.variants);
  return `${variants.filter(variant => variant.owned).length} / ${variants.length} owned`;
};

// A theme by its seasons, each with its name small above it and its figures in a grid like any
// other (`className`). `draw` makes the token or the tile of a character.
export default function SeasonRows({ theme, characters, className, draw }) {
  const rows = useMemo(() => seasonRows(theme.seasons, characters), [theme, characters]);
  const owned = useMemo(() => new Map(seasonRows(theme.seasons, theme.characters).map(row => [row.season.key, ownedOf(row.characters)])), [theme]);
  // the first one on the page is where Tab lands
  const start = rows[0]?.characters[0];
  return rows.map(({ season, characters: present }) => (
    <section key={season.key} className={styles.season}>
      <h3>
        {season.name}
        <small>{[season.about, season.year, owned.get(season.key)].filter(Boolean).join(" · ")}</small>
      </h3>
      <div className={className}>{present.map(character => draw(character, character === start))}</div>
    </section>
  ));
}
