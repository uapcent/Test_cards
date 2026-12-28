import { useState } from "react";
import { PERSONALITIES } from "../../../lib/three/personalities.js";
import { figureTiming, TIMINGS } from "../../../lib/figureTiming.js";
import { MOVES, POSES } from "../../../lib/three/poses.js";
import Choices from "./Choices.jsx";

// Poses that are only a moment in the middle of a move with a weapon, or with four arms
const STEPS = new Set(Object.values(MOVES).filter(move => move.weapon || move.four).flatMap(move => move.steps.map(([, pose]) => pose)));
const GENERAL = Object.keys(POSES).filter(pose => !STEPS.has(pose));

// Every way to stand and move, tried on the open figure. Nothing here is saved
export default function AnimatePanel({ stage }) {
  const { own, pose, idle } = stage;
  const [every, setEvery] = useState(false);
  const { timing } = figureTiming.use();
  if (!own) return <p className="ed-hint">There is no 3D figure to move.</p>;
  return (
    <>
      <Choices label="Timing" options={Object.keys(TIMINGS)} value={timing} onPick={name => figureTiming.set({ timing: name })} />
      <p className="ed-hint">As in a brickfilm, a pose is held for two or three pictures of a film. This browser remembers it, for every page with 3D figures.</p>
      <Choices label="Try idle" options={Object.keys(PERSONALITIES)} value={pose ? null : (idle ?? (own.style && own.idle === "weapon" ? null : own.personality))} onPick={stage.tryIdle} />
      <p className="ed-hint">Who stands how with empty hands is in <code>data/personalities.yaml</code>.</p>
      <Choices label="Pose" options={every ? Object.keys(POSES) : GENERAL} value={pose} onPick={stage.tryPose}>
        <button type="button" aria-expanded={every} onClick={() => setEvery(!every)}>{every ? "Fewer" : `Every pose (${STEPS.size} more)`}</button>
      </Choices>
      <p className="ed-hint">A pose stays until you choose it again, also for the next figure.</p>
      <Choices label="Its moves" options={own.moves} onPick={stage.play} />
      <Choices label="Other moves" options={Object.keys(MOVES).filter(move => !own.moves.includes(move))} onPick={stage.play} />
      <Choices label="Whole figure" options={["fall", "build"]} onPick={move => stage[move]()} />
    </>
  );
}
