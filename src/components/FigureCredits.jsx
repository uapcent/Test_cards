import { useEffect, useState } from "react";
import { minikits } from "../data/minikits.js";
import { loadCanisterIndex, loadFigureIndex, loadItemIndex, loadMinikitIndex, loadSceneryIndex } from "../lib/figureIndex.js";
import styles from "./figureCredits.module.css";

// Who drew the parts of the 3D figures. Their licence (CC BY) asks for the authors, the
// licence and what was changed, so this goes wherever the figures are shown. With `scenery` also of what stands around them in the arena.
export default function FigureCredits({ scenery = false }) {
  const [authors, setAuthors] = useState([]);
  useEffect(() => {
    let left = false;
    Promise.all([loadFigureIndex(), loadItemIndex(), ...(minikits.length > 0 ? [loadMinikitIndex(), loadCanisterIndex()] : []), ...(scenery ? [loadSceneryIndex()] : [])]).then(
      indexes => !left && setAuthors([...new Set(indexes.flatMap(index => Object.values(index).flatMap(({ authors }) => authors ?? [])))].sort())
    );
    return () => {
      left = true;
    };
  }, [scenery]);
  if (authors.length === 0) return null;
  return (
    <details className={styles.credits}>
      <summary>About the 3D figures</summary>
      <p>
        Built from parts of the <a href="https://library.ldraw.org">LDraw Parts Library</a>, used under{" "}
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. The parts were coloured, put together and given joints here, and some
        carry a print taken from a photo. Part authors: {authors.join(", ")}. LDraw is a trademark of the Estate of James Jessiman.
      </p>
    </details>
  );
}
