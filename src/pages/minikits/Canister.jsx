import styles from "./minikits.module.css";

// The canister a piece of a minikit comes in, as a picture. `of` is which: each theme has its own (src/data/boosters.js),
// and `npm run canisters` makes them
export default function Canister({ of, size = 64 }) {
  return <img className={styles.canister} src={`${import.meta.env.BASE_URL}figures_3d/canisters/${of}.webp`} width={size} height={size} alt="" draggable="false" />;
}
