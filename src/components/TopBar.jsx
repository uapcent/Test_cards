import { useEffect, useRef, useState } from "react";
import { collection } from "../data/collection.js";
import { PLACES, placeOf } from "../lib/router.js";
import { soundSettings, updateSound } from "../lib/soundSettings.js";
import { playUi } from "../lib/sound.js";
import { hasMusic } from "../lib/unlockSound.js";
import { Icon } from "./icons.jsx";
import { Progress } from "./ui/ui.jsx";
import styles from "./topBar.module.css";

// A button with a small panel under it, closed by a press anywhere else or Esc
function Popover({ icon, label, children }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = event => !root.current.contains(event.target) && setOpen(false);
    const onKey = event => event.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className={styles.popover} ref={root}>
      <button type="button" className={styles.icon} aria-label={label} title={label} aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name={icon} size={22} />
      </button>
      {open && <div className={styles.panel} onClick={event => event.target.closest("a") && setOpen(false)}>{children}</div>}
    </div>
  );
}

function SoundControl() {
  const { muted, volume, music } = soundSettings.use();
  return (
    <Popover icon={muted ? "muted" : "sound"} label="Sound">
      <label className={styles.row}>
        <input
          type="checkbox"
          checked={!muted}
          onChange={event => {
            updateSound({ muted: !event.target.checked });
            playUi("click");
          }}
        />
        Sound
      </label>
      <label className={styles.volume}>
        Volume
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={volume}
          disabled={muted}
          onChange={event => updateSound({ volume: Number(event.target.value) })}
          onPointerUp={() => playUi("click")}
        />
      </label>
      {hasMusic && (
        <label className={styles.row}>
          <input type="checkbox" checked={music} disabled={muted} onChange={event => updateSound({ music: event.target.checked })} />
          Music in the unlock
        </label>
      )}
    </Popover>
  );
}

// The same bar on every page: how far the collection is, the three places, and the sound.
// On a phone the places move to the bottom, within reach of a thumb. `workshop` are the
// owner's local tools, which a build does not have.
export default function TopBar({ route, workshop }) {
  const here = placeOf(route);
  return (
    <>
      <header className={styles.bar}>
        <a className={styles.count} href="#/collection" aria-label={`${collection.owned} of ${collection.total} figures owned`}>
          <Icon name="brickCount" size={28} />
          <span>
            <span className={styles.numbers}>
              <b>{collection.owned}</b> / {collection.total}
            </span>
            <Progress have={collection.owned} total={collection.total} />
          </span>
        </a>

        <nav className={styles.places} aria-label="Main">
          {PLACES.map(place => (
            <a
              key={place.key}
              href={`#/${place.pages[0].route}`}
              aria-current={place === here ? "page" : undefined}
              data-sound="slide"
            >
              <Icon name={place.icon} size={24} />
              {place.label}
            </a>
          ))}
        </nav>

        <div className={styles.tools}>
          {workshop.length > 0 && (
            <Popover icon="tools" label="Workshop">
              <p className={styles.note}>Only on this computer</p>
              {workshop.map(page => (
                <a key={page.route} href={`#/${page.route}`} aria-current={page.route === route ? "page" : undefined}>
                  {page.label}
                </a>
              ))}
            </Popover>
          )}
          <SoundControl />
        </div>
      </header>
    </>
  );
}
