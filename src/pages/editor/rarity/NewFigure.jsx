import { useState } from "react";
import { Button } from "../../../components/ui/ui.jsx";
import { themeName } from "../../../data/collection.js";
import { ALL } from "./raritySort.js";

const namesOf = theme => ALL.flatMap(tier => theme[tier]).sort((a, b) => a.localeCompare(b));

// Who a figure that is not in rarity.yaml yet is: another look of somebody, which needs no
// comparing, somebody new, or a nameless kind, which is Common.
//   guess             the name it probably belongs to, or null
//   onLook(key, name), onNew(name, isKind)
export default function NewFigure({ figure, more, themes, themeKey, guess, onLook, onNew }) {
  const { variant, character } = figure;
  const [name, setName] = useState(character.name);
  const [target, setTarget] = useState(guess ? `${themeKey}/${guess}` : "");
  const taken = namesOf(themes[themeKey]).some(each => each.toLowerCase() === name.trim().toLowerCase());
  const lookOf = () => {
    const at = target.indexOf("/");
    onLook(target.slice(0, at), target.slice(at + 1));
  };

  return (
    <section className="rs-new" aria-labelledby="rs-new-title">
      <img src={variant.cutout} alt="" />
      <div>
        <h2 id="rs-new-title">Who is this?</h2>
        <p>
          <b>{character.name}</b>
          {variant.label && ` · ${variant.label}`} · {variant.id}
          <br />
          {more > 0 ? `This one and ${more} more have no rarity yet.` : "It has no rarity yet."}
        </p>

        <label htmlFor="rs-target">Another look of somebody who is there. It does the same.</label>
        <div className="rs-new__row">
          <select id="rs-target" value={target} onChange={event => setTarget(event.target.value)}>
            <option value="">Choose who…</option>
            <optgroup label={themeName(themeKey)}>
              {namesOf(themes[themeKey]).map(each => <option key={each} value={`${themeKey}/${each}`}>{each}</option>)}
            </optgroup>
            <optgroup label="Kinds of other themes">
              {Object.entries(themes).flatMap(([key, theme]) => (key === themeKey ? [] : theme.common.map(each => <option key={`${key}/${each}`} value={`${key}/${each}`}>{each}</option>)))}
            </optgroup>
          </select>
          <Button small primary={!!guess} disabled={!target} onClick={lookOf}>Same character</Button>
        </div>

        <label htmlFor="rs-name">Or somebody else, under this name</label>
        <div className="rs-new__row">
          <input id="rs-name" type="text" value={name} onChange={event => setName(event.target.value)} />
          <Button small primary={!guess} disabled={!name.trim() || taken} onClick={() => onNew(name.trim(), false)}>Compare</Button>
          <Button small disabled={!name.trim() || taken} title="Common, with one ability for all of them" onClick={() => onNew(name.trim(), true)}>A nameless kind</Button>
        </div>
        {taken && <p className="rs-new__hint">“{name.trim()}” is taken. If this is somebody else, give another name.</p>}
      </div>
    </section>
  );
}
