import { useState } from "react";
import { Sheet } from "../../../components/ui/ui.jsx";
import { VIEWS } from "./useReviewStage.js";

const NAMES = { picture: "Like picture" };
const nameOf = view => NAMES[view] ?? view[0].toUpperCase() + view.slice(1);

// The open figure in 3D, with the real one in a corner and the moves that go with what it holds
export default function FigureStage({ figure, stage }) {
  const [large, setLarge] = useState(false);
  const { own, view } = stage;
  const problem = figure && (figure.error ?? (figure.flat ? `It keeps its picture: ${figure.flat}.` : stage.failed));
  const solid = !!figure && !problem;
  return (
    <>
      <div className="f3-stage">
        <canvas ref={stage.canvas} aria-label={figure ? `${figure.name} in 3D. Drag to turn, and use the wheel to zoom.` : undefined} onPointerDown={stage.turned} onWheel={stage.turned} />
        {problem && (
          <div className="f3-stage__instead">
            {figure.image && <img src={figure.image} alt={`The real ${figure.name}`} />}
            <p className="ed-hint ed-hint--warn">{problem}</p>
          </div>
        )}
        {solid && figure.image && (
          <button type="button" className="f3-picture" onClick={() => setLarge(true)}>
            <img src={figure.image} alt={`The real ${figure.name}`} />
            Enlarge
          </button>
        )}
        {solid && (
          <>
            <div className="f3-stage__views" role="group" aria-label="Look from">
              {Object.keys(VIEWS).map(each => (
                <button key={each} type="button" aria-pressed={view === each} onClick={() => stage.lookFrom(each)}>
                  {nameOf(each)}
                </button>
              ))}
            </div>
            <div className="f3-stage__zoom" role="group" aria-label="Zoom">
              <button type="button" aria-label="Further away" onClick={() => stage.zoom(1 / 1.3)}>−</button>
              <button type="button" aria-label="Closer" onClick={() => stage.zoom(1.3)}>+</button>
            </div>
          </>
        )}
      </div>
      <div className="f3-moves" role="group" aria-label="Its moves">
        {own && (
          <>
            <span>Its moves</span>
            {own.moves.map(move => (
              <button key={move} type="button" onClick={() => stage.play(move)}>{move}</button>
            ))}
            <small>{own.style ? `${own.style}, from what it holds` : "with empty hands"}</small>
          </>
        )}
      </div>
      {large && (
        <Sheet label={`The real ${figure.name}`} wide onClose={() => setLarge(false)}>
          <Original key={figure.id} figure={figure} />
        </Sheet>
      )}
    </>
  );
}

// The full-size picture, or the cutout if there is none
function Original({ figure }) {
  const [missing, setMissing] = useState(false);
  return <img className="f3-original" src={missing ? figure.image : `/__dev/original?id=${encodeURIComponent(figure.id)}`} alt={`The real ${figure.name}`} onError={() => setMissing(true)} />;
}
