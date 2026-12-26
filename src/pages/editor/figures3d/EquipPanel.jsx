import { useMemo } from "react";
import { heldBy, everyoneHolds } from "../../../data/heldItems.js";
import { idleBy } from "../../../lib/three/weapons.js";
import { Icon } from "../../../components/icons.jsx";
import PartIcon, { ItemIcon } from "../../../components/PartIcon.jsx";
import { shelve } from "../../../lib/itemShelf.js";
import Choices from "./Choices.jsx";
import { changeHands, emptyHand, putInHand, swapHands, undoHands, useHands } from "./hands.js";
import ItemPicker from "./ItemPicker.jsx";

const BOTH = ["right", "left"];
// what somebody with a weapon does while nothing happens
const IDLES = ["weapon", "personality"];

// What the open figure has in its hands. What it holds decides how it stands and fights.
//   own      what the stage says of it, or null while it is on its way
//   side     the hand to fill
//   search   a ref to the picker's search field, for the page's "R" and "L"
export default function EquipPanel({ figure, own, items, side: asked, onSide, search }) {
  const { version, undo, problem } = useHands();
  const shelf = useMemo(() => shelve(items, everyoneHolds()), [items, version]);
  const labels = useMemo(() => new Map(shelf.map(item => [item.slug, item.label])), [shelf]);
  const hands = heldBy(figure.id);
  const sides = own?.sides ?? BOTH;
  if (figure.flat || figure.error) return <p className="ed-hint">It has no 3D model to put anything in its hands.</p>;
  if (sides.length === 0) return <p className="ed-hint">It cannot hold anything. Idle: <b>{own.personality}</b>, its own way.</p>;
  const side = sides.includes(asked) ? asked : sides[0];

  return (
    <>
      <div className="f3-hands">
        {sides.map(each => (
          <div key={each} className="f3-hand">
            <button type="button" className="f3-hand__choose" aria-pressed={each === side} onClick={() => onSide(each)}>
              {hands[each] ? <ItemIcon slug={hands[each]} size={42} /> : <PartIcon size={42} blank="+" />}
              <span>
                <small>{each === "right" ? "Right hand" : "Left hand"}</small>
                <b>{hands[each] ? (labels.get(hands[each]) ?? hands[each]) : "Nothing"}</b>
              </span>
            </button>
            {hands[each] && (
              <button type="button" className="f3-hand__empty" aria-label={`Empty the ${each} hand`} title="Empty this hand" disabled={!own} onClick={() => emptyHand(figure, each)}>
                <Icon name="close" size={14} />
              </button>
            )}
          </div>
        ))}
        {sides.length === 2 && (
          <button type="button" className="f3-swap" aria-label="Swap hands" title="Swap hands" disabled={!own || (!hands.right && !hands.left)} onClick={() => swapHands(figure)}>⇄</button>
        )}
      </div>
      <p className={`f3-said ${problem ? "ed-hint--warn" : ""}`} role="status">
        {problem ??
          (undo?.id === figure.id ? (
            <>
              {undo.said} <button type="button" className="ed-link" onClick={() => undoHands(figure)}>Undo</button>
            </>
          ) : (
            own && (own.style ? <>Fights with <b>{own.style}</b> moves.</> : <>No weapon: stands <b>{own.personality}</b>, its own way.</>)
          ))}
      </p>
      {own?.style && <Choices label="Stands by its" options={IDLES} value={own.idle} onPick={idle => idle !== own.idle && changeHands(figure, { idle: idle === idleBy(own.personality) ? null : idle }, `Stands by its ${idle}.`)} />}
      <ItemPicker figure={figure} shelf={shelf} side={side} held={hands[side]} ready={!!own} search={search} onPick={item => item.slug !== hands[side] && putInHand(figure, side, item)} />
    </>
  );
}
