import { useId } from "react";
import styles from "./minikits.module.css";

// The pieces in it, drawn three times side by side: they go past behind the glass, and once round is back where it began
const PIECES = [["#e3342f", 3, 62, 15, 9], ["#ffc21a", 14, 51, 12, 11], ["#2f7dff", 29, 60, 13, 11], ["#dfe5ee", 24, 44, 10, 9], ["#36b24a", 2, 40, 10, 10]];
const AROUND = 44;

// A canister with a piece of a minikit in it. It is our own drawing, turning once in 4 seconds as the game's does
export default function Canister({ size = 64 }) {
  const id = useId();
  return (
    <svg className={styles.canister} width={size * 0.7} height={size} viewBox="0 0 56 80" aria-hidden="true">
      <defs>
        <clipPath id={`${id}glass`}><rect x="8" y="14" width="40" height="54" rx="4" /></clipPath>
        <linearGradient id={`${id}shade`} x1="0" x2="1">
          <stop offset="0" stopColor="#0b1020" stopOpacity="0.65" />
          <stop offset="0.25" stopColor="#fff" stopOpacity="0.45" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#0b1020" stopOpacity="0.6" />
        </linearGradient>
        <linearGradient id={`${id}cap`} x1="0" x2="1">
          <stop offset="0" stopColor="#6d7688" />
          <stop offset="0.3" stopColor="#f4f6fa" />
          <stop offset="1" stopColor="#7b8497" />
        </linearGradient>
      </defs>
      <rect x="8" y="14" width="40" height="54" rx="4" fill="#31405f" fillOpacity="0.75" />
      <g clipPath={`url(#${id}glass)`}>
        <g className={styles.pieces}>
          {[0, AROUND, AROUND * 2].map(from =>
            PIECES.map(([fill, x, y, width, height]) => (
              <g key={`${from} ${x}`} fill={fill}>
                <rect x={from + x} y={y} width={width} height={height} rx="1" />
                <rect x={from + x + width / 2 - 2.5} y={y - 2.5} width="5" height="3" rx="0.8" />
              </g>
            ))
          )}
        </g>
      </g>
      <rect x="8" y="14" width="40" height="54" rx="4" fill={`url(#${id}shade)`} />
      <rect x="4" y="6" width="48" height="11" rx="3.500" fill={`url(#${id}cap)`} />
      <rect x="18" y="1.500" width="20" height="6" rx="2" fill={`url(#${id}cap)`} />
      <rect x="4" y="65" width="48" height="11" rx="3.500" fill={`url(#${id}cap)`} />
      <path d="M4 14.500h48M4 67.500h48" stroke="#ff007f" strokeWidth="2" />
    </svg>
  );
}
