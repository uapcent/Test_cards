import PartIcon from "../../components/PartIcon.jsx";
import { Icon } from "../../components/icons.jsx";
import { SLOTS } from "./recipe.js";

export function LockButton({ slot, label, locked, onLock }) {
  return (
    <button type="button" className="cr-lock" aria-pressed={locked} aria-label={`Keep ${label.toLowerCase()} when you press Random`} title={locked ? "Random leaves it alone" : "Random changes it"} onClick={() => onLock(slot)}>
      <Icon name={locked ? "lock" : "unlock"} size={18} />
    </button>
  );
}

// The seven slots with what is in each. On a narrow screen only their pictures, in a row
//   partIn(slot)   what is in it, or null
//   reasons        why a slot cannot be used, { left: "The bow needs both hands" }
export default function SlotList({ open, partIn, reasons, locked, onOpen, onLock }) {
  return (
    <section className="cr-slots" aria-label="Slots">
      <ul>
        {SLOTS.map(({ key, label }) => {
          const part = partIn(key);
          const said = reasons[key] ?? part?.label ?? "Nothing";
          return (
            <li key={key}>
              <button type="button" className={`cr-slot${reasons[key] ? " is-blocked" : ""}`} aria-pressed={key === open} title={`${label}: ${said}`} onClick={() => onOpen(key)}>
                <PartIcon src={part?.icon} size={54} blank="–" />
                <span>
                  <small>{label}</small>
                  <b>{said}</b>
                </span>
              </button>
              <LockButton slot={key} label={label} locked={locked.includes(key)} onLock={onLock} />
            </li>
          );
        })}
      </ul>
      <p className="cr-hint">A locked part stays when you press Random.</p>
    </section>
  );
}
