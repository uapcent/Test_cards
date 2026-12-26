import { useMemo } from "react";
import { seasonGrid } from "../../lib/seasonGrid.js";
import styles from "./seasonGrid.module.css";

const OTHERS = "others";

// Of a season's figures, how many you have. It counts every look, as the theme's own number does,
// and also those the filter hides.
const ownedOf = ({ cells, others }) => {
  const variants = [...cells.flat(), ...others].flatMap(character => character.variants);
  return `${variants.filter(variant => variant.owned).length} / ${variants.length} owned`;
};

// A theme by its seasons: one row each, the main characters in columns and the rest of the
// season beside them. An empty place in a column is somebody you have nothing of from that
// season. `draw` makes the token or the tile of a character.
//
// data-column is what the arrow keys go by (gridNav.js): up and down stay with one character.
export default function SeasonGrid({ theme, characters, everything, tiles, draw }) {
  const layout = theme.seasons;
  const rows = useMemo(() => seasonGrid(layout, characters, { empty: everything }), [layout, characters, everything]);
  const owned = useMemo(() => new Map(seasonGrid(layout, theme.characters, { empty: false }).map(row => [row.season.key, ownedOf(row)])), [layout, theme]);
  return (
    <div className={`${styles.seasons} ${tiles ? styles.asTiles : ""}`} style={{ "--columns": layout.columns.length }}>
      <div className={`${styles.row} ${styles.names}`} aria-hidden="true">
        <div className={styles.cast}>
          {layout.columns.map(({ name }) => <span key={name}>{name}</span>)}
        </div>
        <span className={styles.othersName}>Others</span>
      </div>
      {rows.map(row => (
        <section key={row.season.key} aria-label={[row.season.name, row.season.about].filter(Boolean).join(", ")}>
          <h3>
            {row.season.name}
            <small>{[row.season.about, row.season.year, owned.get(row.season.key)].filter(Boolean).join(" · ")}</small>
          </h3>
          <div className={styles.row}>
            <div className={styles.cast}>
              {row.cells.map((cell, i) => (
                <div key={layout.columns[i].name} data-column={layout.columns[i].name}>
                  {cell.length ? cell.map(draw) : <span className={styles.gap} />}
                </div>
              ))}
            </div>
            {row.others.length > 0 && <div className={styles.others} data-column={OTHERS}>{row.others.map(draw)}</div>}
          </div>
        </section>
      ))}
    </div>
  );
}
