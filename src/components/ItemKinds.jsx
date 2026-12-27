import { useMemo } from "react";
import { nameOfUse } from "../lib/itemShelf.js";
import { STYLES } from "../lib/three/weapons.js";
import { ItemIcon } from "./PartIcon.jsx";
import styles from "./itemKinds.module.css";

const USES = [...Object.keys(STYLES), "none"];
// the picture of a kind, where the one most figures hold does not say it
const TYPICAL = { heavy: "hammer", magic: "magic-wand", shield: "round-shield", none: "mug" };

// The kinds of things to hold, by how they are used, since that decides how their owner stands and fights
//   shelf   from shelve()
//   value   one of the uses, or "all"
export default function ItemKinds({ shelf, value, onChange }) {
  const kinds = useMemo(() => USES.map(use => [use, shelf.filter(item => item.use === use)]).filter(([, those]) => those.length > 0), [shelf]);
  return (
    <div className={styles.kinds} role="group" aria-label="Kind">
      <button type="button" aria-pressed={value === "all"} onClick={() => onChange("all")}>
        <b>{shelf.length}</b>
        all
      </button>
      {kinds.map(([use, those]) => (
        <button key={use} type="button" aria-pressed={value === use} title={`${nameOfUse(use)}, ${those.length}`} onClick={() => onChange(value === use ? "all" : use)}>
          <ItemIcon slug={(those.find(item => item.slug === TYPICAL[use]) ?? those[0]).slug} size={26} />
          {use === "none" ? "other" : use}
        </button>
      ))}
    </div>
  );
}
