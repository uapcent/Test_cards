import { battleIcons as ICONS } from "../../data/battle.js";

const ROLE_LABEL = { leader: "Leader", icon: "Icon", character: "Character", henchman: "Henchman" };

// A card in the hand, in the starter pack or among the rewards
export function HandCard({ def, selected, onClick, onHover, disabled }) {
  const isGear = def.kind === "gear";
  return (
    <button
      type="button"
      className={`bcard${isGear ? " bcard--gear" : ""}${selected ? " bcard--selected" : ""}`}
      style={{ "--accent": def.accent ?? "#8a6d1c" }}
      onClick={onClick}
      onMouseEnter={() => onHover?.({ def })}
      onFocus={() => onHover?.({ def })}
      disabled={disabled}
      aria-pressed={selected}
    >
      <span className="bcard__art">
        {isGear ? <span className="bcard__gear">{def.icon}</span> : def.image && <img src={def.image} alt="" loading="lazy" />}
      </span>
      <span className="bcard__name">{def.name}</span>
      <span className="bcard__label">{isGear ? "Gear" : def.label ?? ROLE_LABEL[def.role]}</span>
      {!isGear && (
        <span className="bcard__stats">
          <span title="Health">
            {ICONS.health} {def.health}
          </span>
          <span title="Attack">
            {ICONS.attack} {def.attack}
          </span>
          <span title="Turns between attacks">
            {ICONS.counter} {def.counter || "–"}
          </span>
        </span>
      )}
      <span className="bcard__text">{isGear ? def.text : def.ability?.text}</span>
    </button>
  );
}

// A unit on the board. `fx` is what just happened to it; the parent changes the tile's
// key when there is some, so the animation plays again.
export function UnitTile({ unit, fx, frameKey, onHover }) {
  const kinds = new Set(fx.map(entry => entry.kind));
  const classes = ["unit", `unit--${unit.side}`];
  if (unit.leader) classes.push("unit--leader");
  if (unit.enraged) classes.push("unit--enraged");
  for (const kind of kinds) classes.push(`unit--fx-${kind}`);

  return (
    <div
      className={classes.join(" ")}
      style={{ "--accent": unit.accent ?? "#555" }}
      onMouseEnter={() => onHover({ unit })}
      tabIndex={0}
      onFocus={() => onHover({ unit })}
      aria-label={`${unit.name}, ${unit.health} of ${unit.maxHealth} health, attack ${unit.attack}`}
    >
      {unit.leader && <span className="unit__crown">{ICONS.leader}</span>}
      <span className="unit__art">{unit.image && <img src={unit.image} alt="" />}</span>
      <span className="unit__name">{unit.name}</span>
      {unit.disguise && unit.label && <span className="unit__label">{unit.label}</span>}
      <UnitStats unit={unit} />
      <UnitStatuses unit={unit} />
      <UnitFloats fx={fx} frameKey={frameKey} />
    </div>
  );
}

// Health, attack and the turns left, under a unit's name
export function UnitStats({ unit }) {
  return (
    <>
      <span className="unit__bar">
        <span style={{ width: `${Math.max(0, (unit.health / unit.maxHealth) * 100)}%` }} />
      </span>
      <span className="unit__stats">
        <span>
          {ICONS.health} {unit.health}
        </span>
        <span>
          {ICONS.attack} {unit.attack}
        </span>
        {unit.counterMax > 0 && (
          <span className={unit.counter === 1 ? "unit__ready" : undefined}>
            {ICONS.counter} {unit.counter}
          </span>
        )}
      </span>
    </>
  );
}

export function UnitStatuses({ unit }) {
  const statuses = Object.entries(unit.status).filter(([, value]) => value > 0);
  if (statuses.length === 0 && unit.gear.length === 0) return null;
  return (
    <span className="unit__statuses">
      {statuses.map(([key, value]) => (
        <span key={key} title={key}>
          {ICONS[key]}
          {value}
        </span>
      ))}
      {unit.gear.map((gear, index) => (
        <span key={index} title={gear.name}>
          {gear.icon}
        </span>
      ))}
    </span>
  );
}

// "-3" and the like, rising from a unit
export function UnitFloats({ fx, frameKey }) {
  return (
    <span className="unit__floats">
      {fx
        .filter(entry => entry.text)
        .map((entry, index) => (
          <span key={`${frameKey}-${index}`} className={`float float--${entry.kind}`} style={{ "--i": index }}>
            {entry.text}
          </span>
        ))}
    </span>
  );
}
