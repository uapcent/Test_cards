import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { LANES, ROWS } from "../../../lib/battleEngine.js";
import { prefersReducedMotion } from "../../../lib/hooks.js";
import { UnitFloats, UnitStats, UnitStatuses } from "../BattleCard.jsx";
import { createFigure, loadFigureIndex } from "./figures.js";
import { createStage } from "./stage.js";
import "./board3d.css";

// The board of a fight with 3D figures. It plays the same
// frames as the flat board: BattlePage has the rules and the cards, this only shows them.
// The figures are drawn on a canvas; their names, health and the slots to click are plain
// HTML that follows them.

const LANE_WIDTH = 3.5;
const ROW_DEPTH = [2.1, 5.3];
const CAMERA = { camera: [5.2, 9.6, 16], target: [0, 0.6, 0.7], wide: 1.45 };
const SLOTS = ["enemy", "player"].flatMap(side =>
  Array.from({ length: ROWS * LANES }, (_, i) => ({ side, row: Math.floor(i / LANES), lane: i % LANES }))
);
const keyOf = ({ side, row, lane }) => `${side}-${row}-${lane}`;
// yours fight away from you, theirs towards you
const placeOf = ({ side, row, lane }) => [(lane - 1) * LANE_WIDTH, 0, ROW_DEPTH[row] * (side === "player" ? 1 : -1)];

const ATTACKS = ["chop", "kick"];
// Only one move at a time: the weightiest of what happened to a unit in a frame
function moveFor(kinds, unit, count) {
  if (kinds.has("act")) return unit.tags.includes("ninja") && count % 3 === 2 ? "spinjitzu" : ATTACKS[count % ATTACKS.length];
  if (kinds.has("place")) return "land";
  if (kinds.has("hit")) return "hit";
  if (kinds.has("block")) return "guard";
  if (kinds.has("heal")) return "cheer";
  return null;
}

export default function Board3D(props) {
  return (
    <div>
      <Board {...props} />
      <Credits />
    </div>
  );
}

// The licence of the parts (CC BY) asks for the authors, the licence and what was changed
function Credits() {
  const [authors, setAuthors] = useState([]);
  useEffect(() => {
    let left = false;
    loadFigureIndex().then(index => !left && setAuthors([...new Set(Object.values(index).flatMap(figure => figure.authors ?? []))].sort()));
    return () => {
      left = true;
    };
  }, []);
  if (authors.length === 0) return null;
  return (
    <details className="b3__credits">
      <summary>About the 3D figures</summary>
      <p>
        Built from parts of the <a href="https://library.ldraw.org">LDraw Parts Library</a>, used under{" "}
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. The parts were coloured, put together and given joints here, and some
        carry a print taken from a photo. Part authors: {authors.join(", ")}. LDraw is a trademark of the Estate of James Jessiman.
      </p>
    </details>
  );
}

function Board({ state, frame, targetAt, isDisguise, onPlay, onHover, onFail }) {
  const canvas = useRef(null);
  const stageRef = useRef(null);
  const cast = useRef(new Map());
  const overlays = useRef({ tags: {}, spots: {} });
  const [loaded, setLoaded] = useState(0);

  useEffect(() => {
    let stage;
    try {
      stage = createStage(canvas.current, { ...CAMERA, calm: prefersReducedMotion() });
    } catch (error) {
      console.warn("The browser gave no 3D canvas, so the flat board is shown", error);
      onFail();
      return;
    }
    stageRef.current = stage;
    const actors = cast.current;
    drawTiles(stage.scene);

    const point = new THREE.Vector3();
    const put = (element, x, y, z) => {
      if (!element) return;
      point.set(x, y, z).project(stage.camera);
      const left = ((point.x + 1) / 2) * stage.canvas.clientWidth;
      const top = ((1 - point.y) / 2) * stage.canvas.clientHeight;
      element.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
      // nearer ones in front
      element.style.zIndex = Math.round((1 - point.z) * 10000);
    };
    const stop = stage.onFrame(() => {
      for (const slot of SLOTS) {
        const [x, , z] = placeOf(slot);
        const key = keyOf(slot);
        put(overlays.current.spots[key], x, 0, z);
        put(overlays.current.tags[key], x, overlays.current.tags[key]?.dataset.height ?? 3, z);
      }
    });
    return () => {
      stop();
      stage.dispose();
      for (const member of actors.values()) member.gone = true;
      actors.clear();
      stageRef.current = null;
    };
  }, []);

  // Brings the figures in line with the state after each frame of the fight
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const members = cast.current;
    const present = new Set();
    for (const slot of SLOTS) {
      const uid = state.sides[slot.side].grid[slot.row][slot.lane];
      const unit = state.units[uid];
      if (!unit) continue;
      present.add(uid);
      let member = members.get(uid);
      if (!member) {
        member = { actor: null, defId: null, attacks: 0, height: 3, gone: false };
        members.set(uid, member);
      }
      const kinds = new Set(frame.fx.filter(entry => entry.uid === uid).map(entry => entry.kind));
      const move = moveFor(kinds, unit, member.attacks);
      if (kinds.has("act")) member.attacks += 1;

      if (member.defId !== unit.defId) {
        // new here, or in a new disguise
        member.defId = unit.defId;
        createFigure(unit.defId, unit.image).then(figure => {
          // it fell, changed again or the page was left while it loaded
          if (member.gone || member.defId !== unit.defId) return;
          if (member.actor) stage.remove(member.actor);
          member.actor = stage.add(figure, { position: placeOf(slot), facing: slot.side === "player" ? Math.PI : 0, seed: Number(uid.slice(1)) });
          member.height = figure.height;
          if (move) stage.play(member.actor, move);
          setLoaded(count => count + 1);
        });
      } else if (member.actor && move) {
        stage.play(member.actor, move);
      }
    }
    for (const [uid, member] of members) {
      if (present.has(uid)) continue;
      member.gone = true;
      if (member.actor) stage.breakApart(member.actor);
      members.delete(uid);
    }
    // each frame is a new object, and only a new frame moves anyone
  }, [state, frame]);

  return (
    <div className="b3" data-loaded={loaded}>
      <canvas ref={canvas} className="b3__canvas" aria-label="The board in 3D. Drag to look from another side." />
      {SLOTS.map(slot => {
        const key = keyOf(slot);
        const unit = state.units[state.sides[slot.side].grid[slot.row][slot.lane]];
        const target = targetAt(slot);
        const disguise = target && unit && isDisguise;
        const bones = state.sides[slot.side].bones[slot.row][slot.lane];
        const fx = unit ? frame.fx.filter(entry => entry.uid === unit.uid) : [];
        const place = `${slot.row === 0 ? "front" : "back"} row, lane ${slot.lane + 1}`;
        return (
          <div key={key}>
            <div className="b3__at" ref={element => void (overlays.current.spots[key] = element)}>
              {target && (
                <button
                  type="button"
                  className={`b3__target${disguise ? " b3__target--disguise" : ""}`}
                  data-sound="none"
                  onClick={() => onPlay({ row: slot.row, lane: slot.lane })}
                  aria-label={`Play on ${place}`}
                >
                  {disguise ? "Disguise" : unit ? "Equip" : "Place"}
                </button>
              )}
              {!unit && bones && (
                <span className="b3__bones" title="Bones: Garmadon can raise a Skeleton here">
                  🦴
                </span>
              )}
            </div>
            <div className="b3__at" data-height={(cast.current.get(unit?.uid)?.height ?? 3) + 0.15} ref={element => void (overlays.current.tags[key] = element)}>
              {unit && (
                <div
                  key={fx.length ? `${unit.uid}-${frame.n}` : unit.uid}
                  className={`b3__tag b3__tag--${unit.side}${unit.leader ? " b3__tag--leader" : ""}${unit.enraged ? " b3__tag--enraged" : ""}`}
                  onMouseEnter={() => onHover({ unit })}
                  onFocus={() => onHover({ unit })}
                  tabIndex={0}
                  aria-label={`${unit.name}, ${unit.health} of ${unit.maxHealth} health, attack ${unit.attack}`}
                >
                  <span className="b3__name">{unit.name}</span>
                  <UnitStats unit={unit} />
                  <UnitStatuses unit={unit} />
                  <UnitFloats fx={fx} frameKey={frame.n} />
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// The twelve places to stand, and the line between the sides
function drawTiles(scene) {
  const shape = new THREE.CylinderGeometry(1.25, 1.32, 0.12, 48);
  for (const slot of SLOTS) {
    const colour = slot.side === "player" ? "#2f4a6b" : "#6b2f35";
    const tile = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ color: colour, roughness: 0.6, transparent: true, opacity: slot.row === 0 ? 0.95 : 0.6 }));
    tile.position.set(...placeOf(slot));
    // just above the floor that catches the shadows, or the two would flicker
    tile.position.y = -0.05;
    tile.receiveShadow = true;
    scene.add(tile);
  }
  const line = new THREE.Mesh(new THREE.BoxGeometry(LANE_WIDTH * 3, 0.02, 0.06), new THREE.MeshBasicMaterial({ color: "#f2c14e", transparent: true, opacity: 0.6 }));
  scene.add(line);
}
