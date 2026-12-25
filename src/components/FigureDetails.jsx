import { themesByKey } from "../data/collection.js";
import { setsByFigure } from "../data/sets.js";
import { Icon, ThemeIcon } from "./icons.jsx";
import { Backdrop } from "./ui/ui.jsx";
import styles from "./figureDetails.module.css";

const Fact = ({ name, children }) => (
  <div>
    <dt>{name}</dt>
    <dd>{children}</dd>
  </div>
);

const Out = ({ href, children }) => (
  <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
);

// Everything about one character: the figure standing large in front of its theme, its
// variants to choose between, and the facts of the chosen one. The Collection has it beside
// the grid on a wide screen; everywhere else it comes up in a Sheet.
export default function FigureDetails({ character, variantIndex, onVariant, level: Title = "h2" }) {
  const variant = character.variants[variantIndex] ?? character.displayVariant;
  const theme = themesByKey.get(character.themeKey);
  const inSets = (variant.brickLinkId && setsByFigure.get(variant.brickLinkId)) || [];
  const several = character.variants.length > 1;

  return (
    <article className={styles.details} aria-label={character.name}>
      <Backdrop theme={theme} />

      <header className={styles.head} key={character.id}>
        <span className={styles.theme}>
          <ThemeIcon name={theme.icon} size={18} />
          {theme.name}
        </span>
        <Title className={character.name.length > 18 ? styles.long : undefined}>{character.name}</Title>
        <span className={styles.owned}>
          <span className={styles.bars} aria-hidden="true">
            {character.variants.map(each => <i key={each.id} className={each.owned ? styles.have : undefined} />)}
          </span>
          {several ? `${character.ownedCount} of ${character.variants.length} owned` : variant.owned ? "Owned" : "Not owned"}
        </span>
      </header>

      <div className={`${styles.stage}${variant.owned ? "" : ` ${styles.missing}`}${variant.hasCutout ? "" : ` ${styles.photo}`}`}>
        {variant.hasImage ? (
          <span key={variant.id} className={styles.figure} style={{ "--figure-scale": variant.scale }}>
            <img src={variant.cutout} alt={`${character.name}, ${variant.label || "standard"}`} />
            <span className={styles.reflection} aria-hidden="true"><img src={variant.cutout} alt="" /></span>
          </span>
        ) : (
          <p className={styles.none}>No picture yet</p>
        )}
      </div>

      <div className={styles.side}>
        {several && (
          <ul className={styles.variants} aria-label="Variants">
            {character.variants.map((each, index) => (
              <li key={each.id}>
                <button type="button" aria-pressed={index === variantIndex} data-tick data-sound="none" onClick={() => onVariant(index)}>
                  <span>{each.label || "Standard"}</span>
                  {each.wishlist && <Icon name="star" size={15} title="On the wishlist" />}
                  {!each.owned && <Icon name="lock" size={16} title="Not owned" />}
                </button>
              </li>
            ))}
          </ul>
        )}

        {variant.description && <p className={styles.about}>{variant.description}</p>}

        <dl className={styles.facts}>
          {!several && variant.label && <Fact name="Version">{variant.label}</Fact>}
          <Fact name="Status">
            {variant.owned ? "Owned" : "Not owned"}
            {variant.wishlist && ", on the wishlist"}
          </Fact>
          {variant.replica && <Fact name="Kind">Replica, not official LEGO</Fact>}
          {variant.source && <Fact name="Inspired by">{variant.source}</Fact>}
          {variant.year && <Fact name="Released">{variant.year}</Fact>}
          {variant.set && <Fact name="Appears in"><Out href={variant.set}>Set page</Out></Fact>}
          {inSets.length > 0 && (
            <Fact name="In your sets">
              {inSets.map((set, index) => (
                <span key={set.id}>
                  {index > 0 && ", "}
                  <a href={`#/sets?set=${encodeURIComponent(set.id)}`}>{set.number} {set.name}</a>
                </span>
              ))}
            </Fact>
          )}
          {variant.catalogUrl && <Fact name="BrickLink"><Out href={variant.catalogUrl}>{variant.brickLinkId}</Out></Fact>}
        </dl>
      </div>
    </article>
  );
}
