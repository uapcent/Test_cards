import { useState } from "react";
import { parse } from "yaml";
import { extractSetId, pictureUrl, setCatalogUrl } from "../../../scripts/lib/bricklink.js";
import { variants as collectionVariants, themes } from "../../data/collection.js";
import { sets as savedSets } from "../../data/sets.js";
import { themeText } from "./registerYaml.js";
import { callDevServer, describeVariants, guessTheme, splitBrickLinkName } from "./registerShared.js";

// The Set tab of the Register page: give a set number, and every minifigure in the box is
// matched by its BrickLink ID against the collection. One you have needs nothing; one that
// is in a theme file but not owned can be marked owned; one that is not there at all is
// registered the way the figure tab would, with the fields filled in. The set goes to
// sets.yaml. A replica set (not official LEGO) marks the figures it brings as replicas.
// Nothing is written here: the set goes into the page's list, and the files come from its
// downloads. See setsYaml.js for what is written where.

const themeName = key => themes.find(theme => theme.key === key)?.name ?? key;
const sameNameOf = (characters, name) =>
  characters.map((character, index) => ({ character, index })).filter(({ character }) => character.name.trim().toLowerCase() === name.trim().toLowerCase());

export default function RegisterSet({ pendingFigures, pendingSets, docs, onAdd }) {
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState(null);

  // a theme's characters as they will be once everything in the list is written
  const charactersOf = key => docs.get(key)?.toJS() ?? parse(themeText(key)) ?? [];

  async function lookUp(event) {
    event.preventDefault();
    setError("");
    const id = extractSetId(input);
    if (!id) {
      setError(`No set number in "${input}". Give a BrickLink set URL or a number like 76026-1.`);
      return;
    }
    setBusy(true);
    try {
      const found = await callDevServer(`bricklink-set?id=${encodeURIComponent(id)}`);
      const rows = found.figures.map(figure => {
        const known = collectionVariants.find(entry => entry.variant.brickLinkId === figure.id);
        const listed =
          pendingFigures.some(entry => entry.image === figure.id) ||
          pendingSets.some(set => set.id !== id && set.figures.some(row => row.id === figure.id && row.kind === "new" && row.include));
        const base = { id: figure.id, brickLinkName: figure.name, quantity: figure.quantity };
        if (known) {
          return {
            ...base,
            kind: known.variant.owned ? "have" : "known",
            themeKey: known.theme.key,
            where: `${known.character.name}${known.variant.label ? ` (${known.variant.label})` : ""}, ${known.theme.name}`,
            mark: true
          };
        }
        if (listed) return { ...base, kind: "listed" };
        return { ...base, kind: "new", include: true, mark: true, themeKey: null, choice: null, ...splitBrickLinkName(figure.name) };
      });

      // the theme most of its known figures are in, else BrickLink's theme name
      const counts = {};
      for (const row of rows) if (row.themeKey) counts[row.themeKey] = (counts[row.themeKey] ?? 0) + 1;
      const themeKey = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? guessTheme(found.themeGuess);

      setDraft({
        id,
        name: found.name,
        year: found.year,
        bricklinkTheme: found.themeGuess,
        themeKey,
        owned: true,
        wishlist: false,
        replica: false,
        figures: rows
      });
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  const change = fields => setDraft(current => ({ ...current, ...fields }));
  // moving the set to another theme makes any "variant of this one" choice point at the wrong
  // file, so those are cleared, as changing a figure's own theme does
  const changeTheme = themeKey =>
    setDraft(current => ({ ...current, themeKey, figures: current.figures.map(row => (row.kind === "new" && !row.themeKey ? { ...row, choice: null } : row)) }));
  const changeRow = (id, fields) =>
    setDraft(current => ({ ...current, figures: current.figures.map(row => (row.id === id ? { ...row, ...fields } : row)) }));

  // owning the set ticks every figure in it, wanting it unticks them; each can still be changed
  const setOwned = owned => setDraft(current => ({ ...current, owned, wishlist: !owned, figures: current.figures.map(row => ({ ...row, mark: owned })) }));

  // where each new figure goes, worked out as the figure tab does: join the one character
  // with that name, or start a new one when there are several or none
  const rows = (draft?.figures ?? []).map(row => {
    if (row.kind !== "new") return row;
    // a new figure follows the set's theme until it is given one of its own
    const themeKey = row.themeKey ?? draft.themeKey;
    const sameName = sameNameOf(charactersOf(themeKey), row.name);
    const target = row.choice === "new" ? null : (row.choice ?? (sameName.length === 1 ? sameName[0].index : null));
    return { ...row, themeKey, sameName, target };
  });

  const alreadySaved = draft && savedSets.find(set => set.id === draft.id);
  const alreadyListed = draft && pendingSets.some(set => set.id === draft.id);
  const missingName = rows.some(row => row.kind === "new" && row.include && !row.name.trim());

  function add() {
    onAdd({ ...draft, name: draft.name.trim(), figures: rows.map(({ sameName, ...row }) => row) });
    setDraft(null);
    setInput("");
  }

  return (
    <section className="ed-form" aria-label="New set">
      <form className="ed-row" onSubmit={lookUp}>
        <input
          type="text"
          value={input}
          onChange={event => setInput(event.target.value)}
          placeholder="BrickLink set URL or number, e.g. 76026-1"
          aria-label="BrickLink set URL or number"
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
            <span className="ed-set-box ed-set-box--large">{draft.id.replace(/-1$/, "")}</span>
            <div>
              <h2>{draft.id}</h2>
              <p className="ed-hint">
                BrickLink files it under {draft.bricklinkTheme || "no theme we could read"} ·{" "}
                <a href={setCatalogUrl(draft.id)} target="_blank" rel="noreferrer">
                  catalog page
                </a>
              </p>
              {alreadySaved && <p className="ed-hint ed-hint--warn">Already in sets.yaml. Downloading replaces that entry.</p>}
              {alreadyListed && <p className="ed-hint ed-hint--warn">Already in the list. Adding it again replaces it there.</p>}
            </div>
          </div>

          <label htmlFor="set-name">Name</label>
          <input id="set-name" type="text" value={draft.name} onChange={event => change({ name: event.target.value })} />

          <label htmlFor="set-year">Year</label>
          <input id="set-year" type="text" inputMode="numeric" value={draft.year} onChange={event => change({ year: event.target.value })} />

          <label htmlFor="set-theme">Theme</label>
          <select id="set-theme" value={draft.themeKey} onChange={event => changeTheme(event.target.value)}>
            {themes.map(theme => (
              <option key={theme.key} value={theme.key}>
                {theme.name}
              </option>
            ))}
          </select>
          <p className="ed-hint">Where the set is grouped on the Sets page. New figures default to it, and each can be moved below.</p>

          <label>Status</label>
          <div className="ed-choice" role="radiogroup" aria-label="Status">
            <button type="button" role="radio" aria-checked={draft.owned} className={draft.owned ? "is-on" : ""} onClick={() => setOwned(true)}>
              I own it
            </button>
            <button type="button" role="radio" aria-checked={!draft.owned} className={draft.owned ? "" : "is-on"} onClick={() => setOwned(false)}>
              I want it
            </button>
          </div>

          <div className="ed-checks ed-replica">
            <label>
              <input type="checkbox" checked={draft.replica} onChange={event => change({ replica: event.target.checked })} /> Replica, not an official LEGO set
            </label>
          </div>
          {draft.replica && (
            <p className="ed-hint">
              New figures, and figures you did not own that this set marks as owned, are written with <code>replica: true</code>. A
              figure you already own officially is left as it is.
            </p>
          )}

          <label>
            Minifigures <small>{rows.length}</small>
          </label>
          {rows.length === 0 && <p className="ed-hint">BrickLink lists no minifigures for this set.</p>}
          <ul className="ed-pending ed-set-figures">
            {rows.map(row => (
              <li key={row.id}>
                <img src={pictureUrl(row.id)} alt="" width="56" height="56" />
                <div>
                  <b>{row.brickLinkName || row.id}</b>
                  <small>
                    {" "}
                    · {row.id}
                    {row.quantity > 1 ? ` · ×${row.quantity}` : ""}
                  </small>
                  <div className="ed-tags">
                    {row.kind === "have" && <span className="ed-tag">owned</span>}
                    {row.kind === "known" && <span className="ed-tag">in the collection</span>}
                    {row.kind === "new" && <span className="ed-tag ed-tag--note">new figure</span>}
                    {row.kind === "listed" && <span className="ed-tag">in the list</span>}
                  </div>

                  {row.kind === "have" && <p className="ed-hint">{row.where}. Already owned, nothing to change.</p>}
                  {row.kind === "listed" && <p className="ed-hint">Already in the list, added by another figure or set.</p>}
                  {row.kind === "known" && (
                    <>
                      <p className="ed-hint">{row.where}. You do not have it yet.</p>
                      <label className="ed-check">
                        <input type="checkbox" checked={row.mark} onChange={event => changeRow(row.id, { mark: event.target.checked })} /> Mark as owned
                        {draft.replica ? " (replica)" : ""}
                      </label>
                    </>
                  )}

                  {row.kind === "new" && (
                    <>
                      <label className="ed-check">
                        <input type="checkbox" checked={row.include} onChange={event => changeRow(row.id, { include: event.target.checked })} /> Add to the
                        collection
                      </label>
                      {!row.include && <p className="ed-hint">It stays in the set's list, shown as not in the collection.</p>}
                      {row.include && (
                        <div className="ed-set-fields">
                          <label>
                            Character
                            <input type="text" value={row.name} onChange={event => changeRow(row.id, { name: event.target.value, choice: null })} />
                          </label>
                          <label>
                            Label
                            <input type="text" value={row.label} onChange={event => changeRow(row.id, { label: event.target.value })} />
                          </label>
                          <label>
                            Theme
                            <select value={row.themeKey} onChange={event => changeRow(row.id, { themeKey: event.target.value, choice: null })}>
                              {themes.map(theme => (
                                <option key={theme.key} value={theme.key}>
                                  {theme.name}
                                </option>
                              ))}
                            </select>
                          </label>
                          {row.sameName.length > 0 && (
                            <div className="ed-choice ed-choice--column" role="group" aria-label={`Where ${row.name} goes`}>
                              <p className="ed-hint">
                                {row.name} is already in {themeName(row.themeKey)}. Add this figure to it as another variant, or make it a character of its own?
                              </p>
                              {row.sameName.map(({ character, index }) => (
                                <button key={index} type="button" className={row.target === index ? "is-on" : ""} onClick={() => changeRow(row.id, { choice: index })}>
                                  Add to the existing {character.name}: {describeVariants(character)}
                                </button>
                              ))}
                              <button type="button" className={row.target === null ? "is-on" : ""} onClick={() => changeRow(row.id, { choice: "new" })}>
                                Make {row.sameName.length > 1 ? "another" : "a second"} {row.name}
                              </button>
                            </div>
                          )}
                          <label className="ed-check">
                            <input type="checkbox" checked={row.mark} onChange={event => changeRow(row.id, { mark: event.target.checked })} /> Owned
                            {draft.replica ? " (replica)" : ""}
                          </label>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>

          <div className="ed-row">
            <button type="button" className="ed-button ed-button--primary" disabled={!draft.name.trim() || missingName} onClick={add}>
              Add set to the list
            </button>
            <button type="button" className="ed-button" onClick={() => setDraft(null)}>
              Cancel
            </button>
          </div>
          {missingName && <p className="ed-hint ed-hint--warn">Every new figure you add needs a character name.</p>}
        </>
      )}
    </section>
  );
}
