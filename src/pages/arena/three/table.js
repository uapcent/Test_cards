// The arena in 3D: a stage with the board on it, and whoever stands there. It is told what to show and shows it; what may be
// done is the page's business (ArenaPage.jsx), and what is seen one after another is playback.js's.
import * as THREE from "three";
import config from "../../../../data/tactics.yaml";
import { xOf, yOf } from "../../../game/tactics/board.js";
import { SECONDS, TRAVELS, walkSeconds } from "../../../game/tactics/replay.js";
import { PLATE, STUD, createBrickBox } from "../../../lib/three/bricks.js";
import { createFigure } from "../../../lib/three/figures.js";
import { createStage } from "../../../lib/three/stage.js";
import { attacksOf, cheerOf, guardOf, hitOf, landingOf } from "../../../lib/three/weapons.js";
import { CAMERA } from "./camera.js";
import { DEBRIS, WIDE, footing, groundOf, isThing, lookOf, middleOf, plainOf, signsOf, squareUnder, standsOf, thingsOf } from "./scenery.js";

const TURNS = { up: Math.PI, down: 0, left: -Math.PI / 2, right: Math.PI / 2 };
// nobody is wider than their square: Hulk is a big figure, half as wide again
const WIDEST = WIDE * 1.05;
// under the ground, where whoever comes up is before, and whoever drowns goes
const UNDER = -4.6;
// a quarter turn of the camera takes so long, in seconds
const QUARTER = 0.35;
// a pointer that moved further than this, in pixels, turned the camera and meant no square
const DRAGGED = 6;

const placeOn = (state, square) => {
  const [x, z] = middleOf(square);
  return [x, footing(state, square), z];
};
const angleTo = (from, to) => Math.atan2(xOf(to) - xOf(from), yOf(to) - yOf(from));
const near = ([ax, ay, az], [bx, by, bz]) => Math.hypot(bx - ax, by - ay, bz - az) < 0.01;

//   overlay    the element whose children follow the board. Each says where it is: `data-unit` an id, or `data-square` a
//              square, with `data-up` how high above it; one with `data-near` is at the side of the square nearest to you
//   onOver     is told the square the pointer is on, or null, and onPick the one that is clicked
export function createTable(canvas, { overlay, calm, onOver, onPick }) {
  const stage = createStage(canvas, { ...CAMERA, shadow: 18, floor: false, zoom: true, calm });
  const box = createBrickBox();
  const parts = {};
  // whoever is here, by id: { kind, actor, high, state, square, attacks, gone }
  const cast = new Map();
  let shown = null;
  let beatShown = null;
  let loading = 0;
  let left = 0;

  // Builds a part of the board again if it is to be another
  function build(name, bricks) {
    const key = JSON.stringify(bricks);
    if (parts[name]?.key === key) return;
    if (parts[name]) box.clear(parts[name].group);
    const group = box.build(bricks);
    parts[name] = { key, group };
    stage.scene.add(group);
    stage.wake();
  }

  // ---------- who is here ----------

  function faces(state, unit) {
    if (unit.plan?.way) return TURNS[unit.plan.way];
    const others = state.units.filter(({ side, squares, down }) => (side === "enemy") !== (unit.side === "enemy") && squares.length > 0 && !down);
    const [from] = unit.squares;
    const far = ({ squares: [to] }) => Math.abs(xOf(to) - xOf(from)) + Math.abs(yOf(to) - yOf(from));
    const [closest] = others.sort((a, b) => far(a) - far(b));
    return closest ? angleTo(from, closest.squares[0]) : 0;
  }

  async function join(unit, state, comes) {
    const member = { kind: unit.kind, actor: null, high: 3, state, square: unit.squares[0], attacks: 0, gone: false };
    cast.set(unit.id, member);
    loading += 1;
    const facing = faces(state, unit);
    try {
      const figure = await createFigure(config.pieces[unit.kind].picture ?? unit.kind, null);
      await stage.prepare(figure);
      if (member.gone) return;
      const size = new THREE.Box3().setFromObject(figure.root).getSize(new THREE.Vector3());
      const scale = Math.min(1, WIDEST / size.x);
      figure.root.scale.setScalar(scale);
      member.high = figure.height * scale;
      const place = placeOn(member.state, member.square);
      member.actor = stage.add(figure, { position: place, facing, seed: member.square });
      // one that was here before only took its time to load
      if (comes) rise(member, place);
    } catch (error) {
      console.warn(`${unit.name} has no 3D figure to show`, error);
    } finally {
      loading -= 1;
    }
  }
  const rise = (member, [x, y, z]) => stage.go(member.actor, [[x, UNDER, z], [x, y, z]], { seconds: SECONDS.arrived });

  function leave(id, { quietly = false } = {}) {
    const member = cast.get(id);
    if (!member) return;
    member.gone = true;
    cast.delete(id);
    if (member.actor) stage[quietly ? "remove" : "breakApart"](member.actor);
  }

  // ---------- what happens ----------

  const play = (member, move) => member?.actor && stage.play(member.actor, move(member.actor.figure));
  const go = (member, points, how) => {
    if (!member?.actor) return;
    // from where they are, whatever that was to be
    stage.go(member.actor, [member.actor.figure.root.position.toArray(), ...points], how);
  };

  function debris(square, colours) {
    const [x, z] = middleOf(square);
    stage.scatter(colours.map((color, i) => {
      const mesh = box.single({ size: i % 2 ? [2, 1] : [1, 1], high: i % 3 ? 3 : 1, color });
      mesh.position.set(x + ((i % 3) - 1) * STUD, 0.4 + (i % 4) * 0.45, z + ((i % 2) - 0.5) * STUD * 2);
      return mesh;
    }));
  }

  // What each event looks like. `after` is the state it leads to
  const SHOWS = {
    moved: (event, member, after, paths) => {
      const path = paths[event.unit.id] ?? [event.unit.square, event.to];
      const facing = after.units.find(({ id }) => id === event.unit.id)?.plan?.way;
      if (path.length < 2) return facing && member?.actor && stage.face(member.actor, TURNS[facing]);
      go(member, path.slice(1).map(square => placeOn(after, square)), { seconds: walkSeconds(path), walks: true, facing: facing ? TURNS[facing] : null });
    },
    rushed: (event, member, after) => {
      if (event.to === event.unit.square) return;
      go(member, [placeOn(after, event.to)], { seconds: walkSeconds(Array(1 + Math.max(Math.abs(xOf(event.to) - xOf(event.unit.square)), Math.abs(yOf(event.to) - yOf(event.unit.square))))) * 0.8, walks: true });
    },
    pushed: (event, member, after) => go(member, [placeOn(after, event.to)], { seconds: SECONDS.pushed, hop: 0.25 }),
    pulled: (event, member, after) => go(member, [placeOn(after, event.to)], { seconds: SECONDS.pulled, hop: 0.2 }),
    thrown: (event, member, after) => go(member, [placeOn(after, event.to)], { seconds: SECONDS.thrown, hop: 2 }),
    bumped: ({ unit, into: [first] }, member, after) => {
      if (!first || !member?.actor) return;
      const [here, there] = [placeOn(after, unit.square), placeOn(after, first.square)];
      go(member, [here.map((value, axis) => (axis === 1 ? value : value + (there[axis] - value) * 0.22)), here], { seconds: 0.24 });
    },
    attack: ({ unit, square }, member) => {
      if (!member?.actor) return;
      if (square !== unit.square) stage.face(member.actor, angleTo(unit.square, square));
      const count = member.attacks++;
      play(member, figure => attacksOf(figure)[count % attacksOf(figure).length]);
    },
    hurt: (event, member) => play(member, hitOf),
    shielded: (event, member) => play(member, guardOf),
    armored: (event, member) => play(member, guardOf),
    repaired: (event, member) => play(member, cheerOf),
    exploded: ({ unit }) => debris(unit.square, ["#ff8a2b", "#f2cd37", "#ff8a2b", "#f2cd37", "#ffffff", "#ff8a2b"]),
    stopped: (event, member) => play(member, hitOf),
    drowned: ({ unit }, member) => sink(unit, member),
    fell: ({ unit }, member) => sink(unit, member),
    won: () => cast.forEach((member, id) => shown.units.find(unit => unit.id === id)?.side === "figure" && play(member, cheerOf))
  };
  SHOWS.planned = SHOWS.moved;
  for (const [type, colours] of Object.entries(DEBRIS)) SHOWS[type] = ({ square }) => debris(square, colours);

  // They go down where they are, and are taken away when that is over
  function sink(unit, member) {
    if (!member?.actor) return;
    const [x, , z] = member.actor.figure.root.position.toArray();
    go(member, [[x, UNDER, z]], { seconds: SECONDS.drowned });
    member.sinks = true;
  }

  // ---------- all of it ----------

  // Shows a state: whoever is new comes, whoever is gone falls apart, and the rest are where it says. With a `beat` what
  // happened on the way to it is played, and that brings them there
  //   signs   as for signsOf, and `selected` the id of the chosen one
  function show(state, { beat = null, selected = null, ...signs }) {
    const before = shown;
    shown = state;
    const begins = beat && beat !== beatShown;
    beatShown = beat;
    if (before?.setup !== state.setup) {
      const { plain } = lookOf(state);
      stage.scene.background = new THREE.Color(plain);
      build("plain", plainOf(state));
    }
    build("ground", groundOf(state));
    build("things", thingsOf(state));
    build("signs", signsOf(state, signs));

    const travels = new Set(beat?.events.filter(({ type, unit, to }) => TRAVELS.has(type) && (type !== "planned" || beat.paths[unit.id]?.length > 1) && to !== undefined).map(({ unit }) => unit.id));
    build("stands", standsOf(state, { chosen: selected, away: travels }));

    if (begins) for (const event of beat.events) SHOWS[event.type]?.(event, cast.get(event.unit?.id), state, beat.paths);

    const arrives = new Set(beat?.events.filter(({ type }) => type === "arrived").map(({ unit }) => unit.id));
    const here = new Map(state.units.filter(unit => unit.squares.length > 0 && !unit.down && !isThing(unit)).map(unit => [unit.id, unit]));
    for (const [id, member] of [...cast]) {
      if (here.get(id)?.kind === member.kind) continue;
      // still going down
      if (member.sinks && beat && begins) continue;
      leave(id, { quietly: member.sinks || !before || (!beat && !here.has(id) && !state.units.some(unit => unit.id === id)) });
    }
    for (const [id, unit] of here) {
      const member = cast.get(id);
      if (!member) {
        join(unit, state, arrives.has(id));
        continue;
      }
      Object.assign(member, { state, square: unit.squares[0] });
      if (!member.actor) continue;
      const place = placeOn(state, member.square);
      const { going, figure } = member.actor;
      const bound = going ? going.points.at(-1) : figure.root.position.toArray();
      if (!near(bound, place)) stage.put(member.actor, place);
      if (unit.plan?.way && !going && !beat) stage.face(member.actor, TURNS[unit.plan.way]);
    }
    stage.wake();
  }

  // ---------- what follows the board ----------

  const point = new THREE.Vector3();
  function follow() {
    const { clientWidth: width, clientHeight: height } = canvas;
    const aside = new THREE.Vector2(stage.camera.position.x, stage.camera.position.z).normalize().multiplyScalar(WIDE * 0.4);
    for (const element of overlay.children) {
      const { unit, square, up = 0, near: nearest } = element.dataset;
      const member = cast.get(unit);
      if (member?.actor) {
        const { x, y, z } = member.actor.figure.root.position;
        point.set(x, y + member.high + 0.2, z);
      } else {
        const [x, z] = middleOf(Number(square));
        point.set(x, Number(up), z);
      }
      if (nearest !== undefined) point.set(point.x + aside.x, 0.1, point.z + aside.y);
      point.project(stage.camera);
      element.style.transform = `translate(${(((point.x + 1) / 2) * width).toFixed(1)}px, ${(((1 - point.y) / 2) * height).toFixed(1)}px)`;
      // nearer ones in front
      element.style.zIndex = Math.round((1 - point.z) * 10000);
    }
  }
  const stopFrames = stage.onFrame((camera, seconds, delta) => {
    if (left !== 0) {
      const step = Math.sign(left) * Math.min(Math.abs(left), ((Math.PI / 2) * delta) / QUARTER);
      left -= step;
      stage.turn(step);
    }
    follow();
    return left !== 0;
  });

  // ---------- the pointer ----------

  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const solid = new THREE.Box3();
  // The square of what is seen there: a figure or a house stands for its own, though it hides the one behind
  function squareAt(event) {
    if (!shown) return null;
    const { left: x, top: y, width, height } = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((event.clientX - x) / width) * 2 - 1, 1 - ((event.clientY - y) / height) * 2), stage.camera);
    let [best, closest] = [null, Infinity];
    const tries = (square, half, high) => {
      const [cx, cz] = middleOf(square);
      solid.min.set(cx - half, 0, cz - half);
      solid.max.set(cx + half, high, cz + half);
      const hit = ray.ray.intersectBox(solid, point);
      if (hit && hit.distanceTo(ray.ray.origin) < closest) [best, closest] = [square, hit.distanceTo(ray.ray.origin)];
    };
    for (const { square, high } of cast.values()) tries(square, 0.65, high);
    for (const { square, health } of shown.buildings) tries(square, 1, health * 4 * PLATE);
    for (const { square, health } of shown.mountains) tries(square, 0.9, health > 1 ? 1.4 : 0.8);
    if (best !== null) return best;
    return ray.ray.intersectPlane(ground, point) ? squareUnder(point.x, point.z) : null;
  }

  let over = null;
  let pressed = null;
  const tell = square => {
    if (square !== over) onOver((over = square));
  };
  const listen = {
    pointerdown: event => void (pressed = event.isPrimary && event.button === 0 ? { x: event.clientX, y: event.clientY, dragged: false } : null),
    pointermove: event => {
      if (pressed && Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) > DRAGGED) pressed.dragged = true;
      if (!event.buttons) tell(squareAt(event));
      else if (pressed?.dragged) tell(null);
    },
    pointerup: event => {
      const clicked = pressed && !pressed.dragged;
      pressed = null;
      if (!clicked) return;
      const square = squareAt(event);
      if (event.pointerType === "mouse") tell(square);
      onPick(square);
    },
    pointercancel: () => void (pressed = null),
    pointerleave: () => tell(null)
  };
  for (const [type, listener] of Object.entries(listen)) canvas.addEventListener(type, listener);

  return {
    stage,
    show,
    wake: stage.wake,
    // a quarter round, 1 or -1
    turn(way) {
      if (calm) stage.turn((way * Math.PI) / 2);
      else left += (way * Math.PI) / 2;
      stage.wake();
    },
    isReady: () => loading === 0,
    dispose() {
      for (const [type, listener] of Object.entries(listen)) canvas.removeEventListener(type, listener);
      stopFrames();
      for (const member of cast.values()) member.gone = true;
      cast.clear();
      for (const { group } of Object.values(parts)) box.clear(group);
      box.dispose();
      stage.dispose();
    }
  };
}

