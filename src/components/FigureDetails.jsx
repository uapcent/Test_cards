import { Suspense, lazy, useRef, useState } from "react";
import { themesByKey } from "../data/collection.js";
import { setsByFigure } from "../data/sets.js";
import { hasModel, useFigureIndex } from "../lib/figureIndex.js";
import { figureView } from "../lib/figureView.js";
import { mayDraw3D } from "../lib/webgl.js";
import Appearances from "./Appearances.jsx";
import FigureCredits from "./FigureCredits.jsx";
import { Icon, ThemeIcon } from "./icons.jsx";
import PauseButton from "./PauseButton.jsx";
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

// It comes with the 3D library, so only when there is a model to show
const FigureModel = lazy(() => import("./FigureModel.jsx"));

// Under `npm run dev` only: to mark what is wrong with the picture or the model
const FigureMarks = import.meta.env.DEV ? lazy(() => import("../pages/editor/FigureMarks.jsx")) : null;

// Whether this variant has a 3D model that this browser can show
function useHasModel(id) {
  const index = useFigureIndex();
  return !!id && hasModel(index?.[id]) && mayDraw3D();
}

// Everything about one character: the figure standing large in front of its theme, its
// variants to choose between, and the facts of the chosen one. The Collection has it beside
// the grid on a wide screen; everywhere else it comes up in a Sheet.
export default function FigureDetails({ character, variantIndex, onVariant, level: Title = "h2" }) {
  const variant = character.variants[variantIndex] ?? character.displayVariant;
  const theme = themesByKey.get(character.themeKey);
  const inSets = (variant.brickLinkId && setsByFigure.get(variant.brickLinkId)) || [];
  const room = useRef(null);
  const several = character.variants.length > 1;
  const { solid } = figureView.use();
  // no 3D after all, for this one or for "all": the picture it is
  const [failed, setFailed] = useState(null);
  const available = useHasModel(variant.brickLinkId) && failed !== "all" && failed !== variant.brickLinkId;
  // whose model is on the stage; the picture stands there until it is
  const [modelOf, setModelOf] = useState(null);
  const inside = available && solid;
  const standing = inside && modelOf === variant.brickLinkId;

  return (
    <article ref={room} className={styles.details} aria-label={character.name}>
      <Backdrop theme={theme} />

      <header className={styles.head} key={character.id}>
        <span className={styles.theme}>
          <ThemeIcon name={theme.icon} size={18} />
          {theme.name}
          {character.section && ` · ${character.section}`}
        </span>
        <Title className={character.name.length > 18 ? styles.long : undefined}>{character.name}</Title>
        <span className={styles.owned}>
          {!character.digital && (
            <span className={styles.bars} aria-hidden="true">
              {character.variants.filter(each => !each.digital).map(each => <i key={each.id} className={each.owned ? styles.have : undefined} />)}
            </span>
          )}
          {character.digital ? "Only in the video games" : several ? `${character.ownedCount} of ${character.ownable} owned` : variant.owned ? "Owned" : "Not owned"}
        </span>
        {character.appears && <Appearances appears={character.appears} />}
      </header>

      <div className={`${styles.stage}${variant.owned || variant.digital ? "" : ` ${styles.missing}`}${variant.hasCutout ? "" : ` ${styles.photo}`}`}>
        {variant.hasImage ? (
          <span key={variant.id} className={`${styles.figure}${standing ? ` ${styles.away}` : ""}`} style={{ "--figure-scale": variant.scale }}>
            <img src={variant.cutout} alt={`${character.name}, ${variant.label || "standard"}`} />
            <span className={styles.reflection} aria-hidden="true"><img src={variant.cutout} alt="" /></span>
          </span>
        ) : (
          <p className={styles.none}>No picture yet</p>
        )}
        {inside && (
          <Suspense fallback={null}>
            <FigureModel id={variant.brickLinkId} name={character.name} room={room} onReady={setModelOf} onFail={id => setFailed(id ?? "all")} />
          </Suspense>
        )}
        {available && (
          <div className={styles.views}>
            <button
              type="button"
              className={styles.solid}
              aria-pressed={solid}
              aria-label="Show in 3D"
              title={solid ? "Show the picture" : "Show in 3D"}
              onClick={() => {
                setModelOf(null);
                figureView.set({ solid: !solid });
              }}
            >
              <Icon name="solid" size={17} />
              3D
            </button>
            {solid && <PauseButton className={styles.solid} />}
          </div>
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
                  {!each.owned && !each.digital && <Icon name="lock" size={16} title="Not owned" />}
                </button>
              </li>
            ))}
          </ul>
        )}

        {variant.description && <p className={styles.about}>{variant.description}</p>}

        <dl className={styles.facts}>
          {!several && variant.label && <Fact name="Version">{variant.label}</Fact>}
          <Fact name="Status">
            {variant.digital ? "Never made as a figure" : variant.owned ? "Owned" : "Not owned"}
            {variant.wishlist && ", on the wishlist"}
          </Fact>
          {variant.replica && <Fact name="Kind">Replica, not official LEGO</Fact>}
          {variant.source && <Fact name="Inspired by">{variant.source}</Fact>}
          {variant.year && <Fact name="Released">{variant.year}</Fact>}
          {variant.set && <Fact name="Comes in"><Out href={variant.set}>Set page</Out></Fact>}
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
        {available && <FigureCredits />}
        {FigureMarks && variant.brickLinkId && (
          <Suspense fallback={null}>
            <FigureMarks key={variant.id} variant={variant} solid={available} />
          </Suspense>
        )}
      </div>
    </article>
  );
}
