import { marksOf } from "../data/appearances.js";
import styles from "./figureDetails.module.css";

// The row of marks from the character encyclopedia, with the ones where they appear lit
export default function Appearances({ appears }) {
  const marks = marksOf(appears);
  const names = marks.filter(each => each.on).map(each => each.name).join(", ");
  return (
    <span className={styles.appears} role="img" aria-label={`Appears in ${names}`}>
      {marks.map(({ mark, name, on }) => (
        <i key={mark} className={on ? styles.lit : undefined} title={name}>{mark}</i>
      ))}
    </span>
  );
}
