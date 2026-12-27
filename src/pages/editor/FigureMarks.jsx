import { useState } from "react";
import { MODEL, PICTURE, mark, markOf, readPicture, sendPicture, useFigureMarks } from "./figureMarks.js";
import "./figureMarks.css";

// Marks what is wrong with a figure and what it should hold, and takes a cutout corrected by
// hand. In the figure's details and on the 3D review page. DEV ONLY.
//   variant   the variant from the collection, or just { brickLinkId, cutout }
//   solid     whether there is a 3D model to say something about
//   open      shown at once instead of behind its title
//   holds     whether to ask what it should hold; the 3D figures page does that where the items are
export default function FigureMarks({ variant, solid, open = false, holds = true }) {
  const { marks, error } = useFigureMarks();
  const id = variant.brickLinkId;
  const own = markOf(marks, id);

  const kinds = (part, title, names) => (
    <div className="fm__row" role="group" aria-label={title}>
      <span>{title}</span>
      {Object.entries(names).map(([key, name]) => {
        const on = own[part].includes(key);
        return (
          <button key={key} type="button" aria-pressed={on} onClick={() => mark(id, { [part]: on ? own[part].filter(each => each !== key) : [...own[part], key] })}>
            {name}
          </button>
        );
      })}
    </div>
  );

  return (
    <details className="fm" open={open || undefined}>
      <summary>{marks[id] ? "Marked" : "Mark what is wrong"}</summary>
      {kinds("picture", "Picture", PICTURE)}
      {solid && kinds("model", "3D model", MODEL)}
      {holds && (
        <label className="fm__row">
          <span>Holds</span>
          <input type="text" value={own.holds} maxLength={200} placeholder="e.g. golden sword in the right hand" onChange={event => mark(id, { holds: event.target.value })} />
        </label>
      )}
      <label className="fm__row">
        <span>Note</span>
        <textarea rows={2} value={own.note} maxLength={1000} placeholder="What is wrong" onChange={event => mark(id, { note: event.target.value })} />
      </label>
      {variant.cutout && <Cutout key={id} id={id} src={variant.cutout} />}
      {solid && !open && <p>Its textures are on the <a className="fm__link" href={`#/figures-3d?id=${encodeURIComponent(id)}`}>3D figures page</a>.</p>}
      {error && <p className="fm__wrong">{error}</p>}
    </details>
  );
}

// The cutout, to correct in a drawing program and put back
function Cutout({ id, src }) {
  const [state, setState] = useState(null);
  const putBack = async file => {
    setState("Saving…");
    try {
      const { blob } = await readPicture(file, "image/webp", 600);
      const { warning } = await sendPicture(`cutout?id=${encodeURIComponent(id)}`, blob);
      // the picture is on the page already, under the same name
      await fetch(src, { cache: "reload" });
      for (const image of document.images) if (new URL(image.src).pathname === new URL(src, location.href).pathname) image.src = `${src}?at=${Date.now()}`;
      setState(warning ?? "Saved, with a new thumbnail.");
    } catch (problem) {
      setState(problem.message);
    }
  };
  return (
    <div className="fm__row">
      <span>Cutout</span>
      <a href={src} download={`${id}.webp`}>Download</a>
      <a href={`/__dev/original?id=${encodeURIComponent(id)}`} target="_blank" rel="noopener">Original</a>
      <PutBack label="Put back" onFile={putBack} />
      {state && <small role="status">{state}</small>}
    </div>
  );
}

export function PutBack({ label, onFile, disabled }) {
  return (
    <label className="fm__file" aria-disabled={disabled}>
      {label}
      <input
        type="file"
        accept="image/*"
        disabled={disabled}
        onChange={event => {
          const [file] = event.target.files;
          // so that the same file can be chosen again
          event.target.value = "";
          if (file) onFile(file);
        }}
      />
    </label>
  );
}
