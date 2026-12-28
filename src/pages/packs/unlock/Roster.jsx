import { Fragment, memo } from "react";
import { Icon, ThemeIcon } from "../../../components/icons.jsx";
import { sectionsOf } from "../../../data/collection.js";
import { looks } from "../../../lib/unlock.js";
import "./unlock.css";

// The largest seats that fit everyone in the space there is
function fitGrid(count, width, height) {
  for (let pitch = 66; pitch > 10; pitch--) {
    const columns = Math.min(count, Math.floor(width / pitch));
    if (columns * Math.floor(height / pitch) >= count) return { pitch, columns };
  }
  return { pitch: 10, columns: Math.floor(width / 10) };
}

const Seat = memo(function Seat({ character, unlocked, fresh, onOpen }) {
  const variant = unlocked && character.variants.find(entry => entry.id === unlocked.at(-1));
  const disc = <span className="seat__disc">{variant ? <img src={variant.image} alt={onOpen ? "" : character.name} loading={onOpen ? "lazy" : undefined} /> : "?"}</span>;
  return (
    <li
      className={`seat${variant ? " seat--on" : ""}${variant && fresh ? " seat--fresh" : ""}`}
      data-seat={character.id}
      style={variant ? { "--share": `${(unlocked.length / looks(character)) * 100}%` } : undefined}
      title={variant ? character.name : undefined}
    >
      {onOpen ? (
        <button
          type="button"
          className="seat__press"
          data-token={character.id}
          data-tick
          data-sound={variant ? "click" : "locked"}
          aria-label={variant ? `${character.name}, ${unlocked.length} of ${looks(character)} looks` : "Not unlocked yet"}
          onClick={event => onOpen(character, event.currentTarget)}
        >
          {disc}
          {variant && character.ownedCount > 0 && <span className="seat__star"><Icon name="star" size={14} title="In your collection" /></span>}
        </button>
      ) : (
        disc
      )}
    </li>
  );
});

// A theme's roster: a seat for everyone a pack can hold, a "?" until they are unlocked. It
// fits its seats into `area`, or with none given keeps them at `pitch` and grows downwards. Only
// then are the sections of the theme apart: in the show everyone stands in one block.
export default function Roster({ roster, unlocked, fresh, area, pitch: fixed, rosterRef, onOpen }) {
  const total = roster.characters.length;
  const have = roster.characters.filter(character => unlocked.has(character.id)).length;
  const { pitch, columns } = fixed ? { pitch: fixed, columns: null } : fitGrid(total, area.width, area.height - 44);
  return (
    <section
      ref={rosterRef}
      className={`roster${onOpen ? " roster--live" : ""}`}
      style={{ "--pitch": `${pitch}px` }}
      aria-label={`${roster.name}, ${have} of ${total} unlocked`}
    >
      <h2>
        <ThemeIcon name={roster.icon} size={20} />
        {roster.name}
        <span className="roster__count"><b key={have}>{have}</b> / {total}</span>
      </h2>
      {(fixed ? sectionsOf(roster.characters) : [{ name: null, characters: roster.characters }]).map(({ name, characters }) => (
        <Fragment key={name ?? ""}>
          {name && (
            <h3>
              {name}
              <small>{characters.filter(character => unlocked.has(character.id)).length} / {characters.length}</small>
            </h3>
          )}
          <ul style={{ gridTemplateColumns: `repeat(${columns ?? "auto-fill"}, ${pitch}px)` }} data-columns={columns ?? undefined}>
            {characters.map(character => (
              <Seat key={character.id} character={character} unlocked={unlocked.get(character.id)} fresh={!!fresh?.has(character.id)} onOpen={onOpen} />
            ))}
          </ul>
        </Fragment>
      ))}
    </section>
  );
}
