import { useEffect, useRef, useState } from "react";
import { createTestFigure } from "../../../../docs/prototypes/stretch/testFigure.js";
import { prefersReducedMotion } from "../../../lib/hooks.js";
import { createModel } from "../../../lib/three/figures.js";
import { PERSONALITIES } from "../../../lib/three/personalities.js";
import { MOVES, SIDED } from "../../../lib/three/poses.js";
import { createStage } from "../../../lib/three/stage.js";
import { forgetStretch, makeStretchy } from "../../../lib/three/stretch.js";

// The figure of our own, from docs/prototypes/stretch/
export const OWN = "own";

// What each does when asked for the same. Null: it has nothing like it, and goes on standing there
export const MOVES_OF_BOTH = {
  idle: { parts: "rubber", tubes: "elastic" },
  punch: { parts: "farPunch", tubes: "snap" },
  legs: { parts: "farKick", tubes: "stilts" },
  guard: { parts: "stepOver", tubes: "splat" },
  cheer: { parts: "springs", tubes: "sway" },
  hit: { parts: "hit", tubes: "boggle" },
  land: { parts: "land", tubes: "arrive" },
  whip: { parts: null, tubes: "whip" },
  hammer: { parts: null, tubes: "hammer" },
  clap: { parts: null, tubes: "clap" }
};

// from where a long arm to the front is seen as well
export const VIEWS = { corner: [-9, 4, 10.5], side: [-14, 2.6, 2], front: [0, 3, 15], back: [6, 4.4, -11] };
const MIDDLE = [0, 2.1, 1.5];
const KEYS = ["parts", "tubes"];
// between one time and the next, in seconds
const PAUSE = 0.7;

async function createOne(id, way) {
  // what a model from a file has, and this one does not
  const figure = id === OWN ? Object.assign(createTestFigure(), { visors: [], propellers: [], weapon: null }) : await createModel(id);
  // whoever is in data/stretchy.yaml came with tubes already
  forgetStretch(figure);
  if (way === "tubes") makeStretchy(figure);
  return figure;
}

function trianglesOf(root) {
  let all = 0;
  root.traverseVisible(({ isMesh, geometry }) => {
    if (isMesh) all += (geometry.index ?? geometry.attributes.position).count / 3;
  });
  return Math.round(all);
}

export function useBothWays({ id, canvases, counts, slow, again }) {
  const stages = useRef(null);
  const actors = useRef({});
  const [failed, setFailed] = useState(null);
  // what the frames read without the stages being made again
  const now = useRef({});
  Object.assign(now.current, { again });

  const play = name => {
    now.current.asked = name;
    now.current.left = !now.current.left;
    now.current.rested = 0;
    for (const key of KEYS) {
      const actor = actors.current[key];
      const move = name === "idle" ? null : MOVES_OF_BOTH[name][key];
      if (!actor) continue;
      if (move) stages.current[key].play(actor, now.current.left && SIDED.includes(move) ? `${move}Left` : move);
      // from the beginning, and both at once
      else Object.assign(actor, name === "idle" ? { move: null, since: null } : { move: null });
    }
  };

  useEffect(() => {
    const calm = prefersReducedMotion();
    const made = Object.fromEntries(KEYS.map(key => [key, createStage(canvases[key].current, { camera: VIEWS.corner, target: MIDDLE, shadow: 8, calm })]));
    stages.current = made;
    // the one that was touched last turns the other
    let leads = "parts";
    const touched = KEYS.map(key => {
      const lead = () => (leads = key);
      canvases[key].current.addEventListener("pointerdown", lead);
      return () => canvases[key].current?.removeEventListener("pointerdown", lead);
    });
    let counted = 0;
    for (const key of KEYS) {
      made[key].onFrame((camera, seconds, delta) => {
        if (key === leads) made[KEYS.find(other => other !== key)].look(camera.position.toArray());
        if (key !== "parts") return;
        counted += delta;
        if (counted > 0.15) {
          counted = 0;
          for (const each of KEYS) {
            const actor = actors.current[each];
            if (actor && counts[each].current) counts[each].current.textContent = `${trianglesOf(actor.figure.root).toLocaleString("en")} triangles`;
          }
        }
        const { again: repeats, asked } = now.current;
        if (!repeats || !asked || asked === "idle" || KEYS.some(each => actors.current[each]?.move)) return;
        now.current.rested = (now.current.rested ?? 0) + delta;
        if (now.current.rested > PAUSE) play(asked);
      });
    }
    return () => {
      touched.forEach(stop => stop());
      for (const key of KEYS) made[key].dispose();
      stages.current = null;
      actors.current = {};
    };
  }, []);

  useEffect(() => {
    let left = false;
    setFailed(null);
    now.current.asked = "idle";
    Promise.all(KEYS.map(key => createOne(id, key))).then(
      figures => {
        if (left || !stages.current) return;
        KEYS.forEach((key, at) => {
          const actor = stages.current[key].add(figures[at]);
          actor.idle = PERSONALITIES[MOVES_OF_BOTH.idle[key]];
          actors.current[key] = actor;
        });
      },
      error => !left && setFailed(error.message)
    );
    return () => {
      left = true;
      for (const key of KEYS) {
        const actor = actors.current[key];
        if (!actor || !stages.current) continue;
        stages.current[key].remove(actor);
        forgetStretch(actor.figure);
      }
      actors.current = {};
    };
  }, [id]);

  useEffect(() => {
    for (const key of KEYS) stages.current?.[key].pace(slow ? 0.25 : 1);
  }, [slow]);

  return { failed, play, look: from => KEYS.forEach(key => stages.current?.[key].look(VIEWS[from], MIDDLE)) };
}

// so that a renamed move is noticed here, and not by a button that does nothing
for (const pair of Object.values(MOVES_OF_BOTH)) for (const move of Object.values(pair)) if (move && !MOVES[move] && !PERSONALITIES[move]) console.warn(`There is no move "${move}"`);
