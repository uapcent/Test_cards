import { useEffect, useRef, useState } from "react";
import PartIcon from "../../components/PartIcon.jsx";
import { Button, Sheet } from "../../components/ui/ui.jsx";
import { remove, renameSaved, useSaved } from "./creatorStore.js";
import { NAME_LENGTH, SLOTS } from "./recipe.js";

// The field a sheet is opened for. The dialog gives the focus to its first button, so it is taken from there after
function useFirstField() {
  const field = useRef(null);
  useEffect(() => {
    field.current.focus();
    field.current.select();
  }, []);
  return field;
}

// Asks for the name, where there is no room for it on the page
export function NameSheet({ name, suggested, onSave, onClose }) {
  const [typed, setTyped] = useState(name);
  const field = useFirstField();
  return (
    <Sheet label="Save this character" onClose={onClose}>
      <form
        className="cr-sheet"
        onSubmit={event => {
          event.preventDefault();
          onSave(typed);
        }}
      >
        <h2>Save this character</h2>
        <label>
          Name
          <input ref={field} type="text" value={typed} placeholder={suggested} maxLength={NAME_LENGTH} onChange={event => setTyped(event.target.value)} />
        </label>
        <Button primary type="submit">Save</Button>
      </form>
    </Sheet>
  );
}

// The link by hand, where the browser does not let the page copy it
export function LinkSheet({ link, onClose }) {
  const field = useFirstField();
  return (
    <Sheet label="Share this character" onClose={onClose}>
      <div className="cr-sheet">
        <h2>Share this character</h2>
        <label>
          Copy this link
          <input ref={field} type="text" readOnly value={link} onFocus={event => event.target.select()} />
        </label>
      </div>
    </Sheet>
  );
}

const NOT_KEPT = "This browser keeps nothing for this site, so that is gone when you close the page.";

//   find   from shelves.js
//   onOpen({ name, recipe })
export function SavedSheet({ find, onOpen, onClose }) {
  const characters = useSaved();
  const [removed, setRemoved] = useState(null);
  const [problem, setProblem] = useState(null);
  return (
    <Sheet label="Saved characters" onClose={onClose}>
      <div className="cr-sheet">
        <h2>Saved characters</h2>
        <p className="cr-hint" role="status">
          {problem ??
            (removed ? (
              <>
                {removed.name} was deleted.{" "}
                <button
                  type="button"
                  className="cr-link"
                  onClick={() => {
                    removed.bringBack();
                    setRemoved(null);
                  }}
                >
                  Bring it back
                </button>
              </>
            ) : characters.length > 0 ? (
              "Kept in this browser only."
            ) : (
              "None yet. Save one and it will be here."
            ))}
        </p>
        <ul className="cr-saved">
          {characters.map(({ key, name, recipe }) => (
            <li key={key}>
              <input
                type="text"
                // typed text is only taken when it is left, so it can be empty on the way
                key={name}
                defaultValue={name}
                maxLength={NAME_LENGTH}
                aria-label={`Name of ${name}`}
                onKeyDown={event => event.key === "Enter" && event.target.blur()}
                onBlur={event => {
                  if (!event.target.value.trim()) event.target.value = name;
                  else if (event.target.value !== name) setProblem(renameSaved(key, event.target.value) ? null : NOT_KEPT);
                }}
              />
              <span className="cr-saved__parts" aria-hidden="true">
                {SLOTS.map(slot => recipe[slot.key] && <PartIcon key={slot.key} src={find(slot.key, recipe[slot.key])?.icon} size={38} />)}
              </span>
              <span className="cr-saved__does">
                <Button small aria-label={`Open ${name}`} onClick={() => onOpen({ name, recipe })}>Open</Button>
                <Button small aria-label={`Delete ${name}`} onClick={() => setRemoved({ name, bringBack: remove(key) })}>Delete</Button>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Sheet>
  );
}
