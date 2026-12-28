import { useEffect, useState } from "react";
import { variants } from "../../../data/collection.js";
import { heldBy } from "../../../data/heldItems.js";
import { personalityOf } from "../../../data/personality.js";
import { hasModel, loadItemIndex, useFigureIndex } from "../../../lib/figureIndex.js";
import { figureTiming, TIMINGS } from "../../../lib/figureTiming.js";
import { hovers } from "../../../lib/three/personalities.js";
import { STYLES } from "../../../lib/three/weapons.js";
import Choices from "../figures3d/Choices.jsx";
import AnimationTile from "./AnimationTile.jsx";
import "../editor.css";
import "./animations.css";

// TEMPORARY, while the animations of the 3D figures are redone in batches: those of one batch side by side, each as it was and as
// it is now, on the characters who have it. Local only. When the last batch is done this folder goes, with its line in
// App.jsx, `apply` in stage.js and the paragraph in docs/figures-3d.md.

const BATCHES = {
  "Batch 2": {
    calm: "At ease. Shifts its weight, looks round, scratches its head and shrugs.",
    rickety: "Held together by nothing. The hips fall one way, the ribs the other.",
    flying: "Light and stretched out. Banks to both sides, and darts off fist first.",
    jetpack: "Hangs from its hands, with legs that dangle. Now and then the engine splutters.",
    robot: "One motor at a time, and each stops dead. Now and then it gets stuck."
  },
  "Batch 1": {
    afraid: "Small and closed. Quick eyes, hands never far from the face.",
    sinister: "Slow and sure. Looks at you over a shoulder, and reaches for you.",
    hyper: "Cannot stand still. For speedsters.",
    brave: "Tall and open. Takes up room, and holds every pose.",
    brute: "Low, wide and heavy. The whole body does the work."
  }
};
const LOOKS = { Front: 0, "Half turned": 40, Side: 90, Back: 180 };
// one with nothing special, to see whether an animation is known by its movement alone
const PLAIN = "tlm096";

// Who stands like this on the site: whoever has a weapon stands ready with that instead, unless they are in the air
function whoStands(kind, index, items) {
  return variants
    .filter(({ variant: { brickLinkId: id } }) => {
      if (!hasModel(index[id])) return false;
      // as in figures.js, for whoever nobody named
      if ((personalityOf(id) ?? (index[id].rig === "skeleton" ? "rickety" : "calm")) !== kind) return false;
      const { right, left, idle } = heldBy(id);
      return idle === "personality" || (idle !== "weapon" && (hovers(kind) || ![right, left].some(name => STYLES[items[name]?.use])));
    })
    .map(({ variant, character }) => ({ id: variant.brickLinkId, name: character.name }));
}

export default function AnimationsPage() {
  const index = useFigureIndex();
  const [items, setItems] = useState(null);
  const [batch, setBatch] = useState(Object.keys(BATCHES)[0]);
  const [show, setShow] = useState("Before and now");
  const [who, setWho] = useState("Their characters");
  const [facing, setFacing] = useState(0);
  const { timing } = figureTiming.use();
  useEffect(() => void loadItemIndex().then(setItems), []);

  return (
    <main className="ed">
      <header className="ed-header">
        <h1>
          Animations <span className="ed-badge">Temporary, local only</span>
        </h1>
      </header>
      <div className="an-tools">
        {Object.keys(BATCHES).length > 1 && <Choices label="Batch" options={Object.keys(BATCHES)} value={batch} onPick={setBatch} />}
        <Choices label="Show" options={["Before and now", "Now"]} value={show} onPick={setShow} />
        <Choices label="On" options={["Their characters", "The same figure"]} value={who} onPick={setWho} />
        <Choices label="Timing" options={Object.keys(TIMINGS)} value={timing} onPick={name => figureTiming.set({ timing: name })} />
        <Choices label="Seen from" options={Object.keys(LOOKS)} value={Object.keys(LOOKS).find(name => LOOKS[name] === facing)} onPick={name => setFacing(LOOKS[name])}>
          <input type="range" min="-180" max="180" value={facing} onChange={event => setFacing(Number(event.target.value))} aria-label="Turn them, in degrees" />
        </Choices>
      </div>
      {index && items && (
        <div className={`an-grid${show === "Now" ? " an-grid--now" : ""}`}>
          {Object.entries(BATCHES[batch]).map(([kind, idea]) => (
            <AnimationTile
              key={kind}
              kind={kind}
              idea={idea}
              who={who === "The same figure" ? [{ id: PLAIN, name: "Emmet" }] : whoStands(kind, index, items)}
              both={show === "Before and now"}
              facing={facing}
            />
          ))}
        </div>
      )}
    </main>
  );
}
