import { useEffect, useState } from "react";
import { PutBack } from "./FigureMarks.jsx";
import { readPicture, sendPicture } from "./figureMarks.js";
import { callDevServer } from "./registerShared.js";
import "./figureMarks.css";

const SOURCES = { photo: "From a photo", fixed: "Corrected by hand", blank: "Nothing yet: draw on it" };

// The prints of a 3D figure, to correct in a drawing program and put back. A corrected one goes
// to source_images/figures_3d/ and the models with that part are built again. DEV ONLY.
export default function FigureTextures({ id, onRebuilt }) {
  const [sheets, setSheets] = useState(null);
  const [busy, setBusy] = useState(null);
  const [said, setSaid] = useState(null);
  // changes with every answer, so that the browser asks for the pictures again
  const [round, setRound] = useState(0);

  useEffect(() => {
    setSheets(null);
    setSaid(null);
  }, [id]);

  const run = async (doing, job) => {
    setBusy(doing);
    setSaid(null);
    try {
      const answer = await job();
      setSheets({ id, list: answer.sheets });
      setRound(value => value + 1);
      if (answer.rebuilt) {
        const others = answer.rebuilt.filter(each => each !== id);
        setSaid(`Done.${others.length ? ` ${others.join(", ")} ${others.length > 1 ? "have" : "has"} the same part and changed too.` : ""}`);
        onRebuilt(answer.rebuilt);
      }
    } catch (problem) {
      setSaid(problem.message);
    } finally {
      setBusy(null);
    }
  };
  const address = name => `texture?id=${encodeURIComponent(id)}&name=${encodeURIComponent(name)}`;
  const putBack = (sheet, file) =>
    run("Building the model again…", async () => {
      const { blob, width, height } = await readPicture(file, "image/png");
      if (Math.abs(width / height / (sheet.width / sheet.height) - 1) > 0.02) {
        throw new Error(`That picture is ${width} × ${height}. It can be larger, but needs the shape of the one you downloaded (${sheet.width} × ${sheet.height}).`);
      }
      return sendPicture(address(sheet.name), blob);
    });

  // an answer for the figure before this one
  const list = sheets?.id === id ? sheets.list : null;
  return (
    <section className="fm" aria-label="Textures">
      <div className="fm__row">
        <span>Textures</span>
        <button type="button" disabled={!!busy} onClick={() => run("Collecting them…", () => callDevServer(`textures?id=${encodeURIComponent(id)}`))}>
          {list ? "Show again" : "Show them"}
        </button>
        <small role="status">{busy ?? said}</small>
      </div>
      {list?.length === 0 && <p>This figure has no print from a photo: LDraw has all of its prints as shapes.</p>}
      {list?.length > 0 && (
        <ul className="fm__sheets">
          {list.map(sheet => (
            <li key={sheet.name}>
              <img src={`/__dev/texture?name=${sheet.name}&at=${round}`} alt={`${sheet.part}, ${sheet.side}`} />
              <p title={sheet.part}>
                <b>{sheet.name}</b>, {sheet.side} <small>{SOURCES[sheet.source]}</small>
              </p>
              <div className="fm__row">
                <a href={`/__dev/texture?name=${sheet.name}&at=${round}`} download={`${sheet.name}.png`}>Download</a>
                <PutBack label="Put back" disabled={!!busy} onFile={file => putBack(sheet, file)} />
                {sheet.source === "fixed" && (
                  <button
                    type="button"
                    disabled={!!busy}
                    onClick={() => window.confirm(`Delete your corrected ${sheet.name}.png and go back to what was there before?`) && run("Building the model again…", () => callDevServer(address(sheet.name), { method: "DELETE" }))}
                  >
                    Undo
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
