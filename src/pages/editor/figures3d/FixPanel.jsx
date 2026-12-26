import FigureMarks from "../FigureMarks.jsx";
import FigureTextures from "../FigureTextures.jsx";
import { LOOKS_WRONG, WEAK } from "./reviewFigures.js";

// what a note of the build means, the ones worth a look first
const NOTES = {
  missing: "Missing",
  standIn: "Stand-in",
  plain: "Without its print",
  photo: "Print from a photo"
};
const KINDS = Object.keys(NOTES);

// What is wrong with the open figure and what can be done about it.
//   parts       how many figures have a note about each part
//   building    { id, error }: the one being built again, or why that failed
//   onFind      shows the figures with a part
export default function FixPanel({ figure, parts, building, onBuild, onFind, onRebuilt }) {
  const notes = [...(figure.notes ?? [])].sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind));
  const busy = !!building && !building.error;
  return (
    <>
      <FigureMarks key={figure.id} variant={{ brickLinkId: figure.id, cutout: figure.image }} solid={!figure.flat} holds={false} open />
      {notes.length > 0 && (
        <section>
          <h3>What the build says</h3>
          <ul className="f3-notes">
            {notes.map((note, at) => {
              const others = (parts.get(note.part) ?? 1) - 1;
              return (
                <li key={at} className={LOOKS_WRONG.includes(note.kind) || note.match < WEAK ? "is-wrong" : ""}>
                  <b>{NOTES[note.kind]}:</b> {note.text}. <small>{note.name} ({note.part}{note.match !== undefined && `, match ${Math.round(note.match * 100)}%`})</small>
                  {others > 0 && (
                    <button type="button" className="ed-link" onClick={() => onFind(note.part)}>
                      {others} other{others > 1 && "s"} with this part
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <section>
        <h3>Build it again</h3>
        <p className="ed-hint">
          Corrections go in <code>scripts/figures3d.yaml</code>. One marked <code>flat</code> there keeps its picture.
        </p>
        <div className="ed-row f3-build">
          <button type="button" className="ed-button" disabled={busy} onClick={onBuild}>{busy && building.id === figure.id ? "Building…" : "Build this figure"}</button>
          <small className={building?.error ? "ed-hint--warn" : ""} role="status">
            {building?.error ? `${building.id}: ${building.error}` : busy && building.id !== figure.id ? `Building ${building.id} first…` : ""}
          </small>
        </div>
      </section>
      {!figure.flat && <FigureTextures id={figure.id} onRebuilt={onRebuilt} />}
      {figure.triangles && (
        <p className="ed-hint">
          {figure.triangles.toLocaleString()} triangles. Parts from the LDraw library (CC BY), by {figure.authors?.join(", ")}.
        </p>
      )}
    </>
  );
}
