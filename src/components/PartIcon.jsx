import { useState } from "react";
import styles from "./partIcon.module.css";

// The small picture of a part or an item, on a ground that a black one shows on too. Without a picture it shows `blank`
export default function PartIcon({ src = null, size, title = "", blank = "?" }) {
  const [missing, setMissing] = useState(null);
  if (!src || missing === src) return <i className={styles.icon} style={{ width: size, height: size }} role={title ? "img" : undefined} aria-label={title || undefined} title={title || undefined}>{blank}</i>;
  return <img className={styles.icon} src={src} alt={title} title={title || undefined} width={size} height={size} loading="lazy" onError={() => setMissing(src)} />;
}

// Of something to hold, made by `npm run held-items`
export const ItemIcon = ({ slug, ...rest }) => <PartIcon src={`${import.meta.env.BASE_URL}figures_3d/items/${slug}.webp`} {...rest} />;
