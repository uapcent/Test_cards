// The gold brick for a finished minikit
export default function GoldBrick({ size = 24 }) {
  const studs = [[20, 13], [34, 20], [48, 27], [34, 6], [48, 13], [62, 20]];
  return (
    <svg width={size} height={size * 0.8} viewBox="0 0 80 64" aria-hidden="true">
      <path d="M4 14 48 36v24L4 38z" fill="#e0a012" />
      <path d="M48 36 76 22v24L48 60z" fill="#b87a08" />
      <path d="M4 14 32 0l44 22-28 14z" fill="#ffd34d" />
      {studs.map(([x, y]) => (
        <g key={`${x} ${y}`}>
          <path d={`M${x - 6} ${y - 3}v4a6 3 0 0 0 12 0v-4z`} fill="#d3940e" />
          <ellipse cx={x} cy={y - 3} rx="6" ry="3" fill="#ffe486" />
        </g>
      ))}
    </svg>
  );
}
