import { useCallback, useEffect, useMemo, useState } from "react";
import { parse } from "yaml";
import { catalogUrl, ID_PATTERN } from "../../../scripts/lib/bricklink.js";
import { themes } from "../../data/collection.js";
import { inWords, markOf, useFigureMarks } from "./figureMarks.js";
import { themeText } from "./registerYaml.js";
import { readRarity } from "./rarity/raritySort.js";
import { callDevServer } from "./registerShared.js";
import "./editor.css";

const BASE = import.meta.env.BASE_URL;

// What can be wrong with a figure, worst first. `level` says how much it matters:
// a problem stops a figure from showing or becoming a card, a note is only missing detail.
const CHECKS = {
  marked: { level: "problem", label: "Marked by hand", help: "In the figure's details, or on the 3D figures page." },
  "no-code": { level: "problem", label: "No BrickLink code", help: "Without a code there is no picture, and no card." },
  "bad-code": { level: "problem", label: "Odd code", help: "Not the shape of a BrickLink ID, so its picture will not be found." },
  "duplicate-code": { level: "problem", label: "Code used twice", help: "A code is one specific figure; two entries share it." },
  "no-cutout": { level: "problem", label: "No cutout", help: "Run npm run cutouts. Without one it has no card." },
  "no-thumbnail": { level: "problem", label: "No thumbnail", help: "Run npm run thumbnails." },
  "two-favourites": { level: "problem", label: "Two favourites", help: "Only one variant of a character can be its favourite; the first is used." },
  "no-owned": { level: "problem", label: "No owned field", help: "Every variant writes owned out, true or false." },
  "no-rarity": { level: "problem", label: "No rarity", help: "In no line of data/rarity.yaml. The Rarity page asks who it is and compares it." },
  "no-source": { level: "note", label: "No original picture", help: "Not in source_images/, so cutouts and thumbnails cannot be redone." },
  "remote-image": { level: "note", label: "Picture is a web link", help: "It has no files of its own, so no cutout and no card." },
  "no-year": { level: "note", label: "No year", help: "Optional." },
  "no-set": { level: "note", label: "No set link", help: "Optional; the catalog link is built from the code anyway." }
};

const LEVELS = ["problem", "note"];
const SHOWN_BY_DEFAULT = new Set(["problem"]);
const isRemote = image => /^(https?:)?\/\//i.test(image);
// source_images/ names may carry ".original", the others do not
const idOf = file => file.replace(/\.original(?=\.)/, "").replace(/\.[^.]+$/, "");

// Every variant of the collection, straight from the YAML so that a missing field is seen
// as missing and not as the default the site would fill in
function readVariants() {
  return themes.flatMap(theme => {
    const characters = parse(themeText(theme.key)) ?? [];
    return characters.flatMap((character, characterIndex) =>
      (character.variants?.length ? character.variants : [null]).map((variant, index) => ({
        key: `${theme.key}-${characterIndex}-${index}`,
        characterKey: `${theme.key}-${characterIndex}`,
        theme,
        name: character.name,
        variant
      }))
    );
  });
}

function checkVariants(rows, files, marks, ranked) {
  const has = {
    source: new Set(files.source.map(idOf)),
    cutouts: new Set(files.cutouts.map(idOf)),
    thumbnails: new Set(files.thumbnails.map(idOf))
  };
  const uses = new Map();
  const favourites = new Map();
  for (const { variant, characterKey } of rows) {
    if (variant?.favourite) favourites.set(characterKey, (favourites.get(characterKey) ?? 0) + 1);
    const id = variant?.image == null ? null : String(variant.image);
    if (id) uses.set(id, (uses.get(id) ?? 0) + 1);
  }

  return rows.map(row => {
    const { variant } = row;
    const id = variant?.image == null ? null : String(variant.image);
    const issues = id && marks[id] ? ["marked"] : [];
    if (!variant || !id) {
      issues.push("no-code");
    } else if (isRemote(id)) {
      issues.push("remote-image");
    } else {
      if (!ID_PATTERN.test(id)) issues.push("bad-code");
      if (uses.get(id) > 1) issues.push("duplicate-code");
      if (!has.cutouts.has(id)) issues.push("no-cutout");
      if (!has.thumbnails.has(id)) issues.push("no-thumbnail");
      if (!ranked.has(id)) issues.push("no-rarity");
      if (!has.source.has(id)) issues.push("no-source");
    }
    if (variant?.favourite && favourites.get(row.characterKey) > 1) issues.push("two-favourites");
    if (variant && typeof variant.owned !== "boolean") issues.push("no-owned");
    if (variant && !variant.year) issues.push("no-year");
    if (variant && !variant.set && !variant.digital) issues.push("no-set");
    return { ...row, id: id && !isRemote(id) ? id : null, issues };
  });
}

// Files in the image folders that no figure uses. A full art is named after a figure's code
// like everything else, and is meant to be a trimmed WebP.
function strayFiles(rows, files) {
  const used = new Set(rows.map(row => row.id).filter(Boolean));
  const stray = [];
  const folders = [
    ["source_images/", files.source],
    ["cutouts/", files.cutouts],
    ["thumbnails/", files.thumbnails],
    ["full_arts/", files.fullArts]
  ];
  for (const [folder, list] of folders) {
    for (const file of list) {
      if (idOf(file) === "unknown_character") continue; // the stand-in for a figure with no picture
      if (!used.has(idOf(file))) stray.push({ folder, file, why: folder === "full_arts/" ? "matches no figure — name it after the BrickLink code" : "matches no figure" });
    }
  }
  for (const file of files.fullArts) {
    if (used.has(idOf(file)) && !/\.webp$/i.test(file)) stray.push({ folder: "full_arts/", file, why: "not optimised yet — run npm run full-arts" });
  }
  return stray;
}

// Goes through the whole collection and says which figures lack something. The folders are
// read from the dev server every time, so a fix is seen with the Check again button and
// needs no restart.
//
// DEV ONLY, like the card editor.
export default function CheckPage() {
  const [files, setFiles] = useState(null);
  const [ranked, setRanked] = useState(new Set());
  const [error, setError] = useState("");
  const [themeKey, setThemeKey] = useState("");
  const [shown, setShown] = useState(SHOWN_BY_DEFAULT);
  const [issueFilter, setIssueFilter] = useState("");

  const scan = useCallback(async () => {
    setError("");
    try {
      const [found, rarity] = await Promise.all([callDevServer("files"), callDevServer("rarity")]);
      setRanked(new Set(Object.values(readRarity(rarity.text)).flatMap(theme => Object.values(theme.looks).flat())));
      setFiles(found);
    } catch {
      setError("The dev server did not answer. This page only works under npm run dev.");
    }
  }, []);
  useEffect(() => {
    scan();
  }, [scan]);

  const { marks } = useFigureMarks();
  const rows = useMemo(() => (files ? checkVariants(readVariants(), files, marks, ranked) : []), [files, marks, ranked]);
  const stray = useMemo(() => (files ? strayFiles(rows, files) : []), [rows, files]);

  if (!import.meta.env.DEV) return null;

  const counts = {};
  for (const row of rows) for (const issue of row.issues) counts[issue] = (counts[issue] ?? 0) + 1;
  const withProblem = rows.filter(row => row.issues.some(issue => CHECKS[issue].level === "problem")).length;

  const visible = rows
    .map(row => ({ ...row, issues: row.issues.filter(issue => shown.has(CHECKS[issue].level) && (!issueFilter || issue === issueFilter)) }))
    .filter(row => row.issues.length && (!themeKey || row.theme.key === themeKey));

  const toggleLevel = level =>
    setShown(current => {
      const next = new Set(current);
      next.has(level) ? next.delete(level) : next.add(level);
      return next;
    });

  return (
    <main className="ed">
      <header className="ed-header">
        <div>
          <h1>
            Check the collection <span className="ed-badge">local only</span>
          </h1>
          <p>
            Goes through every figure and lists what is missing: mostly the BrickLink code and the picture sizes made from it.
            Nothing here changes any file.
          </p>
        </div>
        <button type="button" className="ed-button" onClick={scan}>
          Check again
        </button>
      </header>

      {error && <p className="ed-hint ed-hint--warn">{error}</p>}
      {files && (
        <>
          <p className="ed-summary">
            <b>{rows.length}</b> figures, <b>{withProblem}</b> with a problem, <b>{stray.length}</b> stray file{stray.length === 1 ? "" : "s"}.
          </p>

          <div className="ed-filters">
            <div className="ed-choice" role="group" aria-label="Which issues">
              {Object.entries(CHECKS).map(([key, check]) => (
                <button
                  key={key}
                  type="button"
                  className={issueFilter === key ? "is-on" : ""}
                  title={check.help}
                  disabled={!counts[key]}
                  onClick={() => {
                    setIssueFilter(issueFilter === key ? "" : key);
                    setShown(current => new Set([...current, check.level]));
                  }}
                >
                  {check.label} <small>{counts[key] ?? 0}</small>
                </button>
              ))}
            </div>
            <div className="ed-row">
              <select value={themeKey} onChange={event => setThemeKey(event.target.value)} aria-label="Theme">
                <option value="">All themes</option>
                {themes.map(theme => (
                  <option key={theme.key} value={theme.key}>
                    {theme.name}
                  </option>
                ))}
              </select>
              {LEVELS.map(level => (
                <label key={level} className="ed-check">
                  <input type="checkbox" checked={shown.has(level)} onChange={() => toggleLevel(level)} /> Show {level}s
                </label>
              ))}
            </div>
          </div>

          {visible.length === 0 ? (
            <p className="ed-hint">Nothing to show with these filters.</p>
          ) : (
            <ul className="ed-issues">
              {visible.map(row => (
                <li key={row.key}>
                  <img src={row.id ? `${BASE}minifigures_images/thumbnails/${row.id}.webp` : `${BASE}minifigures_images/thumbnails/unknown_character.webp`} alt="" width="48" height="48" loading="lazy" />
                  <div className="ed-issues__who">
                    <b>{row.name}</b>
                    {row.variant?.label && <small> · {row.variant.label}</small>}
                    <p className="ed-hint">
                      {row.theme.name} · {row.id ? <a href={catalogUrl(row.id)} target="_blank" rel="noreferrer">{row.id}</a> : String(row.variant?.image ?? "no code")}
                    </p>
                    {row.issues.includes("marked") && <p className="ed-hint ed-hint--warn">{inWords(markOf(marks, row.id))}</p>}
                  </div>
                  <div className="ed-tags">
                    {row.issues.map(issue => (
                      <span key={issue} className={`ed-tag ed-tag--${CHECKS[issue].level}`} title={CHECKS[issue].help}>
                        {CHECKS[issue].label}
                      </span>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          )}

          {stray.length > 0 && (
            <section aria-label="Stray files">
              <h2 className="ed-subhead">Files no figure uses</h2>
              <ul className="ed-stray">
                {stray.map(item => (
                  <li key={item.folder + item.file}>
                    <code>
                      {item.folder}
                      {item.file}
                    </code>{" "}
                    <small>{item.why}</small>
                  </li>
                ))}
              </ul>
              <p className="ed-hint">
                <code>npm run images:unused</code> lists the same, and deletes the ones you tell it to.
              </p>
            </section>
          )}
        </>
      )}
    </main>
  );
}
