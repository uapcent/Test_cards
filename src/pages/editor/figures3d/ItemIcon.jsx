import { useState } from "react";

// The picture of something to hold, made by `npm run held-items`. One without a picture yet shows a blank
export default function ItemIcon({ slug, size, title = "" }) {
  const [missing, setMissing] = useState(null);
  if (missing === slug) return <i className="f3-icon" style={{ width: size, height: size }} role={title ? "img" : undefined} aria-label={title || undefined} title={title || undefined}>?</i>;
  return <img className="f3-icon" src={`${import.meta.env.BASE_URL}figures_3d/items/${slug}.webp`} alt={title} title={title || undefined} width={size} height={size} loading="lazy" onError={() => setMissing(slug)} />;
}
