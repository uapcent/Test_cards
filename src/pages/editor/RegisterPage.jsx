import { useEffect, useMemo, useState } from "react";
import { parse } from "yaml";
import { catalogUrl, extractId, pictureUrl } from "../../../scripts/lib/bricklink.js";
import { variants as collectionVariants, themeName, themes } from "../../data/collection.js";
import { docText, themeText } from "./registerYaml.js";
import RegisterSet from "./RegisterSet.jsx";
import { callDevServer, describeVariants, guessTheme, savePicture, splitTitle } from "./registerShared.js";
import { applyAll, applySets } from "./setsYaml.js";
import SaveFiles from "./SaveFiles.jsx";
import "./editor.css";

// set for the page that loads after saving, which makes the pictures
const PICTURES_DUE = "register-pictures-due";

// Adds figures from BrickLink: give a code, check what it guessed, add it to the list, and
// when the list is done save it: the figures go into the theme files in data/ and their
// cutouts and thumbnails are made. The full-size picture those start from is saved into
// source_images/ as soon as a figure is in the list.
//
// The Set tab (RegisterSet.jsx) does the same for a whole set and its figures. Both tabs
// share one export, so a theme file touched by both comes out once with everything in it.
//
// DEV ONLY, like the card editor: App.jsx only imports this page when import.meta.env.DEV.
export default function RegisterPage() {
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState(null);
  const [pending, setPending] = useState([]);
  const [pendingSets, setPendingSets] = useState([]);
  const [tab, setTab] = useState("figure");
  const [making, setMaking] = useState(false);
  const [makeResult, setMakeResult] = useState(null);

  const docs = useMemo(() => applyAll(pending, pendingSets), [pending, pendingSets]);
  const setsDoc = useMemo(() => applySets(pendingSets), [pendingSets]);

  // the characters of the chosen theme as they will be once the pending figures are in
  const characters = useMemo(() => {
    if (!draft) return [];
    return docs.get(draft.themeKey)?.toJS() ?? parse(themeText(draft.themeKey)) ?? [];
  }, [docs, draft?.themeKey]);

  useEffect(() => {
    if (!sessionStorage.getItem(PICTURES_DUE)) return;
    // saving loads the page again, sometimes twice: only the last one gets this far
    const timer = setTimeout(() => {
      sessionStorage.removeItem(PICTURES_DUE);
      makeImages();
    }, 1500);
    return () => clearTimeout(timer);
  }, []);

  if (!import.meta.env.DEV) return null;

  const change = fields => setDraft(current => ({ ...current, ...fields }));

  async function lookUp(event) {
    event.preventDefault();
    setError("");
    const id = extractId(input);
    if (!id) {
      setError(`No BrickLink ID in "${input}". Give a catalog URL or an ID like sw0812.`);
      return;
    }
    setBusy(true);
    try {
      const found = await callDevServer(`bricklink?id=${encodeURIComponent(id)}`);
      setDraft({
        id,
        themeKey: guessTheme(found.themeGuess),
        bricklinkTheme: found.themeGuess,
        ...splitTitle(found),
        source: "",
        favourite: false,
        year: found.yearGuess,
        set: catalogUrl(id),
        owned: false,
        wishlist: false,
        replica: false,
        choice: null
      });
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  const sameName = draft ? characters.map((character, index) => ({ character, index })).filter(({ character }) => character.name.trim().toLowerCase() === draft.name.trim().toLowerCase()) : [];
  // as the command line does: join the one character with that name, or start a new one
  // when there are several (names repeat on purpose) or none
  const target = draft ? (draft.choice === "new" ? null : (draft.choice ?? (sameName.length === 1 ? sameName[0].index : null))) : null;

  const inCollection = draft && collectionVariants.find(entry => entry.variant.brickLinkId === draft.id);
  const inList =
    draft &&
    (pending.some(entry => entry.image === draft.id) ||
      pendingSets.some(set => set.figures.some(row => row.id === draft.id && row.kind === "new" && row.include)));

  async function addToList() {
    const entry = { ...draft, image: draft.id, name: draft.name.trim(), target };
    setPending(list => [...list, entry]);
    setDraft(null);
    setInput("");
    const note = await savePicture(entry.image);
    setPending(list => list.map(item => (item === entry ? { ...item, picture: note } : item)));
  }

  // A set from the Set tab: into the list, then the pictures of its new figures saved one
  // by one, as the figure tab does for one
  async function addSet(set) {
    setPendingSets(list => [...list.filter(item => item.id !== set.id), set]);
    const ids = set.figures.filter(row => row.kind === "new" && row.include).map(row => row.id);
    const notes = [];
    for (const id of ids) notes.push(`${id}: ${await savePicture(id)}`);
    if (notes.length) setPendingSets(list => list.map(item => (item.id === set.id ? { ...item, pictures: notes.join("; ") } : item)));
  }

  // The picture sizes are made for the figures in data/, so this comes after saving
  async function makeImages() {
    setMaking(true);
    setMakeResult(null);
    try {
      setMakeResult(await callDevServer("make-images", { method: "POST" }));
    } catch (problem) {
      setMakeResult({ ok: false, output: problem.message });
    } finally {
      setMaking(false);
    }
  }


  // a figure's picture is fetched after it is added to the list
  const picturesComing =
    pending.some(entry => !entry.picture) || pendingSets.some(set => !set.pictures && set.figures.some(row => row.kind === "new" && row.include));

  return (
    <main className="ed">
      <header className="ed-header">
        <div>
          <h1>
            Register figures and sets <span className="ed-badge">local only</span>
          </h1>
          <p>
            Give a BrickLink code, check what it found, and add it to the list. When the list is done, press Save: it
            goes into the files in <code>data/</code>, and the cutouts and thumbnails are made.
          </p>
        </div>
      </header>

      <div className="ed-tabs" role="tablist" aria-label="What to add">
        {[["figure", "A figure"], ["set", "A set"]].map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
      </div>

      <div className="ed-split ed-split--wide">
        {/* both stay mounted, so switching tabs keeps what was being typed */}
        <div style={tab === "set" ? undefined : { display: "none" }}>
          <RegisterSet pendingFigures={pending} pendingSets={pendingSets} docs={docs} onAdd={addSet} />
        </div>
        <section className="ed-form" aria-label="New figure" style={tab === "figure" ? undefined : { display: "none" }}>
          <form className="ed-row" onSubmit={lookUp}>
            <input
              type="text"
              value={input}
              onChange={event => setInput(event.target.value)}
              placeholder="BrickLink URL or code, e.g. sw0812"
              aria-label="BrickLink URL or code"
              className="ed-grow"
            />
            <button type="submit" className="ed-button ed-button--primary" disabled={busy || !input.trim()}>
              {busy ? "Looking up…" : "Look up"}
            </button>
          </form>
          {error && <p className="ed-hint ed-hint--warn">{error}</p>}

          {draft && (
            <>
              <div className="ed-found">
                <img src={pictureUrl(draft.id)} alt="" width="120" height="120" />
                <div>
                  <h2>{draft.id}</h2>
                  <p className="ed-hint">
                    BrickLink files it under {draft.bricklinkTheme || "no theme we could read"} ·{" "}
                    <a href={catalogUrl(draft.id)} target="_blank" rel="noreferrer">
                      catalog page
                    </a>
                  </p>
                  {inCollection && (
                    <p className="ed-hint ed-hint--warn">
                      Already in the collection: {inCollection.character.name}
                      {inCollection.variant.label ? ` (${inCollection.variant.label})` : ""}, {inCollection.theme.name}.
                    </p>
                  )}
                  {inList && <p className="ed-hint ed-hint--warn">Already in the list below.</p>}
                </div>
              </div>

              <label htmlFor="reg-theme">Theme</label>
              <select id="reg-theme" value={draft.themeKey} onChange={event => change({ themeKey: event.target.value, choice: null })}>
                {themes.map(theme => (
                  <option key={theme.key} value={theme.key}>
                    {theme.name}
                  </option>
                ))}
              </select>

              <label htmlFor="reg-name">Character name</label>
              <input id="reg-name" type="text" value={draft.name} onChange={event => change({ name: event.target.value, choice: null })} />

              {sameName.length > 0 && (
                <div className="ed-choice ed-choice--column" role="group" aria-label="Where it goes">
                  <p className="ed-hint">
                    {draft.name} is already in {themeName(draft.themeKey)}. Add this figure to it as another variant, or make it a
                    character of its own? Names repeat on purpose.
                  </p>
                  {sameName.map(({ character, index }) => (
                    <button key={index} type="button" className={target === index ? "is-on" : ""} onClick={() => change({ choice: index })}>
                      Add to the existing {character.name}: {describeVariants(character)}
                    </button>
                  ))}
                  <button type="button" className={target === null ? "is-on" : ""} onClick={() => change({ choice: "new" })}>
                    Make {sameName.length > 1 ? "another" : "a second"} {draft.name}
                  </button>
                </div>
              )}

              <label htmlFor="reg-label">Label</label>
              <input id="reg-label" type="text" value={draft.label} onChange={event => change({ label: event.target.value })} />
              <p className="ed-hint">Only needed when the character has more than one version.</p>

              <label htmlFor="reg-description">Description</label>
              <input id="reg-description" type="text" value={draft.description} onChange={event => change({ description: event.target.value })} />
              <p className="ed-hint">The rest of the name that does not fit in the label, e.g. "Hammerhead - Space Suit".</p>

              <label htmlFor="reg-source">Inspired by</label>
              <input id="reg-source" type="text" value={draft.source} onChange={event => change({ source: event.target.value })} />
              <p className="ed-hint">The film, comic or game this look is from, e.g. "Iron Man 3".</p>

              <label htmlFor="reg-year">Year</label>
              <input id="reg-year" type="text" inputMode="numeric" value={draft.year} onChange={event => change({ year: event.target.value })} />

              <label htmlFor="reg-set">BrickLink link</label>
              <input id="reg-set" type="text" value={draft.set} onChange={event => change({ set: event.target.value })} />
              <p className="ed-hint">Its own catalog page unless the figure came from a particular set.</p>

              <div className="ed-checks">
                <label>
                  <input type="checkbox" checked={draft.owned} onChange={event => change({ owned: event.target.checked })} /> Owned
                </label>
                <label>
                  <input type="checkbox" checked={draft.wishlist && !draft.owned} disabled={draft.owned} onChange={event => change({ wishlist: event.target.checked })} /> Wishlist
                </label>
                <label>
                  <input type="checkbox" checked={draft.replica} onChange={event => change({ replica: event.target.checked })} /> Replica (not official LEGO)
                </label>
                <label>
                  <input type="checkbox" checked={draft.favourite} onChange={event => change({ favourite: event.target.checked })} /> Favourite (the one shown for the character)
                </label>
              </div>

              <div className="ed-row">
                <button type="button" className="ed-button ed-button--primary" disabled={!draft.name.trim()} onClick={addToList}>
                  Add to the list
                </button>
                <button type="button" className="ed-button" onClick={() => setDraft(null)}>
                  Cancel
                </button>
              </div>
            </>
          )}
        </section>

        <section className="ed-form" aria-label="The list">
          <h2>
            The list{" "}
            <small>
              {pending.length} figure{pending.length === 1 ? "" : "s"}, {pendingSets.length} set{pendingSets.length === 1 ? "" : "s"}
            </small>
          </h2>
          {pending.length === 0 && pendingSets.length === 0 && (
            <p className="ed-hint">Nothing yet. Figures and sets you add show up here until you save them.</p>
          )}
          <ul className="ed-pending">
            {pendingSets.map(set => {
              const added = set.figures.filter(row => row.kind === "new" && row.include).length;
              const marked = set.figures.filter(row => row.kind === "known" && row.mark).length;
              return (
                <li key={set.id}>
                  <span className="ed-set-box">{set.id.replace(/-1$/, "")}</span>
                  <div>
                    <b>{set.name}</b>
                    <small> · {set.owned ? "owned" : "wanted"}{set.replica ? ", replica" : ""}</small>
                    <p className="ed-hint">
                      {themeName(set.themeKey)} · {set.figures.length} figures: {added} new, {marked} marked owned
                      {set.pictures && <> · {set.pictures}</>}
                    </p>
                  </div>
                  <button type="button" className="ed-button ed-button--danger" onClick={() => setPendingSets(list => list.filter(item => item !== set))}>
                    Remove
                  </button>
                </li>
              );
            })}
          </ul>
          <ul className="ed-pending">
            {pending.map(entry => (
              <li key={entry.image}>
                <img src={pictureUrl(entry.image)} alt="" width="56" height="56" />
                <div>
                  <b>{entry.name}</b>
                  {entry.label && <small> · {entry.label}</small>}
                  <p className="ed-hint">
                    {themeName(entry.themeKey)} · {entry.image} · {entry.target == null ? "new character" : "added to an existing one"}
                    {entry.picture && <> · {entry.picture}</>}
                  </p>
                </div>
                <button type="button" className="ed-button ed-button--danger" onClick={() => setPending(list => list.filter(item => item !== entry))}>
                  Remove
                </button>
              </li>
            ))}
          </ul>

          {(docs.size > 0 || setsDoc) && (
            <>
              <label>Save</label>
              <div className="ed-row">
                <SaveFiles
                  files={[...(setsDoc ? [["sets", setsDoc]] : []), ...docs].map(([name, doc]) => ({ name, text: docText(doc) }))}
                  disabled={picturesComing && "Waiting for the pictures…"}
                  onSaved={() => sessionStorage.setItem(PICTURES_DUE, "yes")}
                />
              </div>
              <p className="ed-hint">
                New figures go at the end of their character, or of the theme file, and the figures a set brings are marked as
                owned. <code>sets.yaml</code> gets the sets. Afterwards, <a href="#/rarity">Rarity</a> asks where the new ones belong.
              </p>
            </>
          )}

          <label>Picture sizes</label>
          <div className="ed-row">
            <button type="button" className="ed-button" disabled={making} onClick={makeImages}>
              {making ? "Working…" : "Make cutouts and thumbnails"}
            </button>
          </div>
          <p className="ed-hint">
            Makes the cutout and the thumbnail of each figure in <code>data/</code> that lacks one. Saving does it too. Existing ones are left alone; <code>npm run thumbnails</code> redoes them all.
          </p>
          {makeResult && (
            <>
              <p className={makeResult.ok ? "ed-hint" : "ed-hint ed-hint--warn"}>{makeResult.ok ? "Done." : "It stopped with an error:"}</p>
              <pre className="ed-log">{makeResult.output || "(no output)"}</pre>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
