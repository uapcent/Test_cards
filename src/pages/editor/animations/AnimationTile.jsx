import { useEffect, useRef, useState } from "react";
import { createModel, timesFurther } from "../../../lib/three/figures.js";
import { PERSONALITIES } from "../../../lib/three/personalities.js";
import { createStage } from "../../../lib/three/stage.js";
import { applyAsBefore, BEFORE } from "./before.js";

const CAMERA = [0, 2.4, 8.6];
const MIDDLE = [0, 1.75, 0];
const APART = 1.75;

// One animation: how it was on the left, if `both`, and how it is now on the right, on one of the figures in `who`
export default function AnimationTile({ kind, idea, who, both, facing }) {
  const place = useRef(null);
  const [stage, setStage] = useState(null);
  const actors = useRef([]);
  const turned = useRef(0);
  turned.current = (facing * Math.PI) / 180;
  const [at, setAt] = useState(0);
  const [again, setAgain] = useState(0);
  const [failed, setFailed] = useState(null);
  const shown = who[at % Math.max(who.length, 1)];

  useEffect(() => {
    // a canvas of its own each time: one whose graphics were given back cannot draw again
    const canvas = document.createElement("canvas");
    place.current.append(canvas);
    const made = createStage(canvas, { camera: CAMERA, target: MIDDLE, shadow: 5, wide: 1, turns: false });
    setStage(made);
    return () => {
      made.dispose();
      canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
      canvas.remove();
    };
  }, []);

  useEffect(() => {
    if (!stage || !shown) return;
    let left = false;
    setFailed(null);
    Promise.all((both ? ["before", "now"] : ["now"]).map(async when => ({ when, figure: await createModel(shown.id) }))).then(
      all => {
        if (left) return;
        actors.current = all.map(({ when, figure }) => {
          const actor = stage.add(figure, { position: [both ? (when === "now" ? APART : -APART) : 0, 0, 0], facing: turned.current });
          return Object.assign(actor, when === "now" ? { idle: PERSONALITIES[kind] } : { idle: BEFORE[kind], apply: applyAsBefore });
        });
        const further = timesFurther(all[0].figure);
        stage.look(CAMERA.map(each => each * further), MIDDLE.map(each => each * further));
      },
      error => !left && setFailed(error.message)
    );
    return () => {
      left = true;
      for (const actor of actors.current) stage.remove(actor);
      actors.current = [];
    };
  }, [stage, shown?.id, both, kind, again]);

  useEffect(() => {
    for (const { figure } of actors.current) figure.root.rotation.y = turned.current;
  }, [facing]);

  return (
    <section className="an-tile">
      <h2>{kind}</h2>
      <p className="ed-hint">{idea}</p>
      <div ref={place} className={`an-stage${both ? " an-stage--both" : ""}`} role="img" aria-label={`${kind} on ${shown?.name ?? "nobody"}`}>
        {both && <span className="an-label">Before</span>}
        <span className="an-label an-label--now">Now</span>
      </div>
      {failed && <p className="ed-hint ed-hint--warn">{failed}</p>}
      <div className="ed-row">
        {who.length > 1 && (
          <>
            <button type="button" className="ed-button" onClick={() => setAt((at + who.length - 1) % who.length)} aria-label="The character before">‹</button>
            <button type="button" className="ed-button" onClick={() => setAt((at + 1) % who.length)} aria-label="The next character">›</button>
          </>
        )}
        <button type="button" className="ed-button" onClick={() => setAgain(again + 1)}>From the start</button>
        <span className="an-who">
          {shown ? shown.name : "Nobody"}
          {who.length > 1 && ` (${(at % who.length) + 1} of ${who.length})`}
        </span>
      </div>
    </section>
  );
}
