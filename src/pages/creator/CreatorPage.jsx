import { useEffect, useMemo, useState } from "react";
import FigureCredits from "../../components/FigureCredits.jsx";
import PauseButton from "../../components/PauseButton.jsx";
import { Button, PageHeader } from "../../components/ui/ui.jsx";
import { useMediaQuery } from "../../lib/hooks.js";
import { canDraw3D } from "../../lib/webgl.js";
import { change, getDraft, rename, save, takeBack, toggleLock, undo, useDraft, useSaved } from "./creatorStore.js";
import PartPicker from "./PartPicker.jsx";
import { suggestName } from "./partShelf.js";
import { NAME_LENGTH, SLOTS, blockedSlots, choose, cleanName, faceOf, isHand, randomise, readLink, resolve, turnHead, writeLink } from "./recipe.js";
import { LinkSheet, NameSheet, SavedSheet } from "./Sheets.jsx";
import { loadShelves } from "./shelves.js";
import SlotList from "./SlotList.jsx";
import { useCreatorStage } from "./useCreatorStage.js";
import "./creator.css";

// Putting a figure together from the parts of others. A toy: nothing made here is in the collection, the packs or the
// battles. The rules are in recipe.js, and docs/ui-design.md says why the page is as it is.

// who is there the first time
const FIRST = { headgear: "cas512", head: "dim017", torso: "njo0009", back: "sh0329", legs: "coltlbm03", right: "green-bow" };
// how far an arrow key turns the figure, in radians
const TURN = Math.PI / 8;
const labelOf = slot => SLOTS.find(each => each.key === slot).label.toLowerCase();

// Puts a character that comes from outside, as resolve() gives it, in the place of the one there is. Returns what to say
function open({ recipe, lost }, name, hello) {
  change({ recipe }, name);
  if (lost.length === 0) return hello;
  return `${hello} ${lost.length === 1 ? "A part was" : `${lost.length} parts were`} not found: ${lost.map(({ slot }) => labelOf(slot)).join(", ")}.`;
}

// Opens the one in the address, if there is one. Returns what to say, or null
function openLink(catalog) {
  const { hash } = window.location;
  const link = /^#\/?creator\?/.test(hash) ? readLink(catalog, hash) : null;
  if (!link) return null;
  // from here on it may be changed, and the address would no longer be true
  window.history.replaceState(window.history.state, "", "#/creator");
  return open(link, link.name, `${link.name || "A character"}, from a link.`);
}

// Who is there when the page opens: the one of the link, or of the last time, or the first
function arrive(catalog) {
  const said = openLink(catalog);
  if (said) return said;
  const { recipe, name } = getDraft();
  if (!recipe) return change(resolve(catalog, FIRST)) ?? null;
  // what the browser kept may have parts that are gone since
  const kept = resolve(catalog, recipe);
  return kept.lost.length > 0 ? open(kept, name, "This is where you were.") : null;
}

export default function CreatorPage() {
  const [shelves, setShelves] = useState(null);
  const [problem, setProblem] = useState(null);
  const [tries, setTries] = useState(0);
  const able = canDraw3D();

  useEffect(() => {
    if (!able) return;
    let left = false;
    setProblem(null);
    loadShelves().then(
      found => !left && setShelves({ ...found, hello: arrive(found.catalog) }),
      () => !left && setProblem("The list of parts did not load.")
    );
    return () => {
      left = true;
    };
  }, [able, tries]);

  return (
    <main className="page creator">
      <PageHeader route="creator" />
      {!able ? (
        <CannotDraw />
      ) : shelves ? (
        <Creator {...shelves} />
      ) : (
        <p className="cr-message" role="status">
          {problem ?? "Getting the parts…"} {problem && <Button small onClick={() => setTries(tries + 1)}>Try again</Button>}
        </p>
      )}
    </main>
  );
}

const CannotDraw = () => <p className="cr-message">This browser cannot draw in 3D, and the figures here are only in 3D. Another browser may, or this one with hardware acceleration on.</p>;

function Creator({ catalog, shelves, find, hello }) {
  const { recipe, worn, name, locked, past } = useDraft();
  const saved = useSaved();
  const narrow = useMediaQuery("(max-width: 1100px)");
  const [slot, setSlot] = useState("headgear");
  const [sheet, setSheet] = useState(null);
  // what the page has to say: { text, retry }
  const [note, setNote] = useState(hello && { text: hello });

  // a link opened while the page is there
  useEffect(() => {
    const onChange = () => {
      const text = openLink(catalog);
      if (text) setNote({ text });
    };
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, [catalog]);

  const stage = useCreatorStage(recipe, (slot, last) => {
    const which = slot && find(slot, recipe[slot])?.label;
    const text = `${which ? `${which} (${labelOf(slot)})` : "The figure"} did not load.`;
    if (last) takeBack(last);
    setNote({ text, retry: !last });
  });

  const reasons = useMemo(() => {
    const said = {};
    for (const [blocked, by] of Object.entries(blockedSlots(catalog, recipe))) {
      const { name } = find(by, recipe[by]);
      said[blocked] = isHand(by) ? `The ${name.split(",")[0].toLowerCase()} needs both hands` : `Nothing fits on the head of ${name}`;
    }
    return said;
  }, [catalog, find, recipe]);

  if (stage.broken) return <CannotDraw />;

  const suggested = suggestName(find("head", recipe.head).name, find("torso", recipe.torso).name);
  const shownName = cleanName(name) || suggested;
  const pick = (slot, id) => {
    setNote(null);
    change(choose(catalog, { recipe, worn }, slot, id));
  };
  const random = () => {
    // the last ones are still on their way
    if (stage.busy) return;
    setNote(null);
    change(randomise(catalog, { recipe }, locked));
  };
  const keep = typed => {
    const { name: given, kept, already } = save(cleanName(typed) || suggested, recipe);
    rename(given);
    setSheet(null);
    setNote({ text: !kept ? `${given} was not saved: this browser keeps nothing for this site. It is among the saved ones until you close the page.` : already ? `${given} was already saved.` : `${given} is saved in this browser.` });
  };
  const link = () => `${window.location.origin}${window.location.pathname}${writeLink(recipe, shownName)}`;
  const share = async () => {
    try {
      await navigator.clipboard.writeText(link());
      setNote({ text: "The link is copied. Whoever opens it sees this character." });
    } catch {
      setSheet("link");
    }
  };

  return (
    <div className="cr-columns">
      <SlotList open={slot} partIn={key => find(key, recipe[key])} reasons={reasons} locked={locked} onOpen={setSlot} onLock={toggleLock} />

      <section className="cr-figure" aria-label="The figure">
        <div className="cr-top">
          {!narrow && <input type="text" className="cr-name" value={name} placeholder={suggested} maxLength={NAME_LENGTH} aria-label="Name of the character" onChange={event => rename(event.target.value)} />}
          <Button
            small
            disabled={past.length === 0}
            onClick={() => {
              setNote(null);
              undo();
            }}
          >
            Undo
          </Button>
          <Button small onClick={() => setSheet("saved")}>Saved ({saved.length})</Button>
        </div>
        <div
          ref={stage.place}
          className={`cr-stage${stage.busy ? " is-busy" : ""}`}
          role="img"
          aria-label={`${shownName} in 3D. The left and right arrow keys turn it`}
          aria-busy={stage.busy}
          tabIndex={0}
          onKeyDown={event => {
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            event.preventDefault();
            stage.turn(event.key === "ArrowRight" ? TURN : -TURN);
          }}
        />
        <p className="cr-note" role="status">
          {note?.text}
          {note?.retry && (
            <>
              {" "}
              <button
                type="button"
                className="cr-link"
                onClick={() => {
                  setNote(null);
                  stage.retry();
                }}
              >
                Try again
              </button>
            </>
          )}
        </p>
        <div className="cr-does">
          <Button small primary onClick={random}>Random</Button>
          {faceOf(catalog, recipe) && (
            <Button
              small
              title="Its head has two faces"
              onClick={() => {
                setNote(null);
                change(turnHead(catalog, { recipe, worn }));
              }}
            >
              Other face
            </Button>
          )}
          {!stage.calm && <Button small disabled={stage.building || stage.moves.length === 0} onClick={stage.build}>Build it</Button>}
          <span className="cr-moves" role="group" aria-label="Its moves">
            {stage.moves.map(move => (
              <Button key={move} small disabled={stage.building} onClick={() => stage.play(move)}>{move}</Button>
            ))}
          </span>
          <PauseButton />
          <Button small className="cr-share" onClick={share}>Share</Button>
          <Button small onClick={() => (narrow ? setSheet("name") : keep(name))}>Save</Button>
        </div>
        <FigureCredits />
      </section>

      <PartPicker key={slot} slot={slot} shelf={shelves[slot]} chosen={recipe[slot]} reason={reasons[slot]} locked={locked.includes(slot)} onLock={toggleLock} onPick={pick} />

      {sheet === "name" && <NameSheet name={name} suggested={suggested} onSave={keep} onClose={() => setSheet(null)} />}
      {sheet === "link" && <LinkSheet link={link()} onClose={() => setSheet(null)} />}
      {sheet === "saved" && (
        <SavedSheet
          find={find}
          onClose={() => setSheet(null)}
          onOpen={({ name, recipe }) => {
            setSheet(null);
            setNote({ text: open(resolve(catalog, recipe), name, `${name} is here.`) });
          }}
        />
      )}
    </div>
  );
}
