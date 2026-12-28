import { Fragment, memo, useCallback, useMemo, useRef, useState } from "react";
import FigureDetails from "../../components/FigureDetails.jsx";
import FigureSheet from "../../components/FigureSheet.jsx";
import FigureToken from "../../components/FigureToken.jsx";
import { Icon } from "../../components/icons.jsx";
import { FilterBar, KeyHints, PageHeader, ThemeTabs } from "../../components/ui/ui.jsx";
import { charactersById, collection, sectionsOf, themes, themesByKey } from "../../data/collection.js";
import { picked } from "../../lib/figureSound.js";
import { moveFocus } from "../../lib/gridNav.js";
import { useMediaQuery } from "../../lib/hooks.js";
import { FILTERS, show, showTheme, showVariant, useCollection, variantOf } from "./collectionStore.js";
import styles from "./collection.module.css";

const VIEWS = [
  { key: "tokens", label: "Tokens", icon: "heads" },
  { key: "showcase", label: "Showcase", icon: "tiles" }
];

const Token = memo(FigureToken);

// The Showcase way of drawing a character: the whole figure on a slanted tile, or its
// silhouette if you do not have it
const Tile = memo(function Tile({ character, selected, tabIndex, index, onPreview, onOpen }) {
  const variant = character.displayVariant;
  const classes = [styles.tile];
  if (selected) classes.push(styles.current);
  if (character.state === "missing") classes.push(styles.missing);
  if (character.state === "unknown") classes.push(styles.unknown);
  if (variant.hasImage && !variant.hasCutout) classes.push(styles.photo);
  return (
    <button
      type="button"
      className={classes.join(" ")}
      style={{ "--i": Math.min(index, 40) }}
      tabIndex={tabIndex}
      data-token={character.id}
      data-tick
      data-sound="none"
      aria-pressed={selected}
      aria-label={`${character.name}, ${haveOf(character)}${character.replica ? ", replica" : ""}`}
      onFocus={() => onPreview(character.id)}
      onBlur={() => onPreview(null)}
      onClick={() => onOpen(character.id)}
    >
      <span className={styles.tileInner}>
        {variant.hasImage ? <img src={variant.cutout} alt="" loading="lazy" /> : <span aria-hidden="true">?</span>}
      </span>
      {character.wishlist && <span className={`${styles.mark} ${styles.star}`}><Icon name="star" size={15} /></span>}
      {character.replica && <span className={`${styles.mark} ${styles.replica}`} title="Replica, not official LEGO"><Icon name="warning" size={15} /></span>}
    </button>
  );
});

// How many of someone's figures you have, in words
const haveOf = character => (character.digital ? "only in the video games" : `${character.ownedCount} of ${character.ownable} owned`);

const countOf = key => {
  const { ownedVariants, totalVariants } = themesByKey.get(key) ?? {
    ownedVariants: collection.owned,
    totalVariants: collection.total
  };
  return `${ownedVariants} / ${totalVariants}`;
};

// The character-select screen: themes and filters over a grid, and the chosen figure standing
// beside it. Moving over someone names them at the bottom; choosing puts them on the stage.
// Tokens and Showcase are two ways of drawing the same grid, so nothing else changes between
// them. On a phone there is no room for the stage, and it comes up as a sheet instead.
export default function CollectionPage() {
  const { view, theme, filter: filterKey, figure, variants } = useCollection();
  const wide = useMediaQuery("(min-width: 1101px)");
  const [preview, setPreview] = useState(null);
  const [sheet, setSheet] = useState(false);
  const grid = useRef(null);

  const filter = FILTERS.find(entry => entry.key === filterKey);
  const inTheme = useMemo(() => themes.filter(entry => theme === "all" || entry.key === theme), [theme]);
  const groups = useMemo(
    () => inTheme.map(entry => ({ theme: entry, sections: sectionsOf(entry.characters.filter(filter.matches)) })).filter(group => group.sections.length),
    [inTheme, filter]
  );
  const filters = useMemo(
    () => FILTERS.map(({ key, label, matches }) => ({ key, label, count: inTheme.reduce((sum, entry) => sum + entry.characters.filter(matches).length, 0) })),
    [inTheme]
  );

  const character = charactersById.get(figure) ?? themes[0].characters[0];
  const variantIndex = variants[character.id] ?? character.displayIndex;
  const named = charactersById.get(preview);

  const open = useCallback(
    id => {
      const chosen = charactersById.get(id);
      show({ figure: id });
      // the sheet makes the same sound itself, when it comes up
      if (wide) picked({ id: variantOf(chosen).brickLinkId, name: chosen.name }, chosen.ownedCount || chosen.digital);
      else setSheet(true);
    },
    [wide]
  );

  const changeVariant = useCallback(
    index => {
      const variant = character.variants[index];
      if (wide) picked({ id: variant.brickLinkId, name: character.name }, variant.owned || variant.digital);
      showVariant(character.id, index);
    },
    [character, wide]
  );
  const closeSheet = useCallback(() => setSheet(false), []);

  const Figure = view === "tokens" ? Token : Tile;
  let index = 0;

  return (
    <main className={`page page--screen ${styles.page}`}>
      <PageHeader route="collection">
        <FilterBar label="Show" options={filters} value={filterKey} onChange={key => show({ filter: key })} />
        <FilterBar icons label="View as" options={VIEWS} value={view} onChange={key => show({ view: key })} />
      </PageHeader>
      <ThemeTabs value={theme} onChange={showTheme} countOf={countOf} />

      <div className={styles.body}>
        <div
          key={`${theme}-${filterKey}-${view}`}
          ref={grid}
          className={styles.picker}
          onKeyDown={event => moveFocus(grid.current, event)}
          onMouseOver={event => {
            const token = event.target.closest("[data-token]");
            if (token) setPreview(token.dataset.token);
          }}
          onMouseLeave={() => setPreview(null)}
        >
          {groups.map(group => (
            <section key={group.theme.key} className={styles.group}>
              {theme === "all" && (
                <h2>
                  <button type="button" data-sound="slide" onClick={() => showTheme(group.theme.key)}>
                    {group.theme.name}
                    <small>{group.theme.ownedVariants} / {group.theme.totalVariants} owned</small>
                    <Icon name="chevron" size={16} />
                  </button>
                </h2>
              )}
              {group.sections.map(({ name, characters }) => (
                <Fragment key={name ?? ""}>
                  {name && (
                    <h3>
                      {name}
                      <small>
                        {characters.reduce((sum, entry) => sum + entry.ownedCount, 0)} / {characters.reduce((sum, entry) => sum + entry.ownable, 0)} owned
                      </small>
                    </h3>
                  )}
                  <div className={view === "tokens" ? styles.tokens : styles.tiles}>
                    {characters.map((entry, i) => (
                      <Figure
                        key={entry.id}
                        character={entry}
                        index={index++}
                        selected={entry.id === character.id}
                        tabIndex={i === 0 ? 0 : -1}
                        onPreview={setPreview}
                        onOpen={open}
                      />
                    ))}
                  </div>
                </Fragment>
              ))}
            </section>
          ))}
          {groups.length === 0 && <p className={styles.none}>No one here matches “{filter.label}”.</p>}
        </div>

        {wide && (
          <aside className={styles.stage} aria-label="Chosen figure">
            <FigureDetails character={character} variantIndex={variantIndex} onVariant={changeVariant} />
          </aside>
        )}
      </div>

      <KeyHints hints={[["Arrows", "Move"], ["Enter", "Choose"], ["Q E", "Theme"]]}>
        {named && (
          <>
            <b>{named.name}</b>{named.variants.length === 1 && named.variants[0].label && `, ${named.variants[0].label}`} · {named.themeName}{named.section && `, ${named.section}`} · {haveOf(named)}
          </>
        )}
      </KeyHints>

      {sheet && !wide && <FigureSheet character={character} variantIndex={variantIndex} onVariant={changeVariant} onClose={closeSheet} />}
    </main>
  );
}
