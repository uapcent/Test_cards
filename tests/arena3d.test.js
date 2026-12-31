import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { load } from "js-yaml";
import * as THREE from "three";
import { attack, begin, canRepair, createBattle, endTurn, move, movesOf, repair, targetsOf } from "../src/game/tactics/rules.js";
import { beatsOf, replay } from "../src/game/tactics/replay.js";
import { CAMERA, NARROWEST } from "../src/pages/arena/three/camera.js";
import { PLAIN, WIDE, groundOf, houseHigh, isThing, middleOf, modelsOf, plainOf, signsOf, squareUnder, standsOf, thingsOf } from "../src/pages/arena/three/scenery.js";
import { STRIKES, flightOf, leavesAt, rushOf, timing } from "../src/pages/arena/three/looks.js";
import { heardOf, isSound } from "../src/pages/arena/sounds.js";
import { layersOf } from "../scripts/lib/studio.js";
import { MOVES } from "../src/lib/three/poses.js";
import { along, turnTowards } from "../src/lib/three/walk.js";

const root = path.join(import.meta.dirname, "..");
const config = load(fs.readFileSync(path.join(root, "data/tactics.yaml"), "utf8"));
const looks = load(fs.readFileSync(path.join(root, "data/tactics-looks.yaml"), "utf8"));
const secondsOf = (from, state) => timing(looks, id => [...from.units, ...state.units].find(unit => unit.id === id)?.kind);

// Battles played at random, on every map and with every figure: calls `onStep` with { name, from, state, events } for each thing done
function playAll(seeds, onStep) {
  for (const map of Object.keys(config.maps)) {
    for (let seed = 1; seed <= seeds; seed++) {
      let chance = seed;
      const any = list => list[(chance = (chance * 48271) % 2147483647) % list.length];
      const team = [0, 1, 2].map(i => config.figures[(seed * 3 + i) % config.figures.length]);
      let state = createBattle(config, seed, { map, team, lock: seed % 2 === 0, also: seed % 2 === 0 ? "locking" : null });
      const did = (name, done) => {
        onStep({ name: `${name} on ${map}, seed ${seed}, turn ${state.turn}`, from: state, ...done });
        state = done.state;
      };
      did("begin", begin(state));
      while (!state.result) {
        for (const { id } of state.units.filter(({ side }) => side === "figure")) {
          const moves = movesOf(state, id);
          if (moves.length > 0) did("move", move(state, id, any(moves)));
          const targets = targetsOf(state, id);
          if (seed % 5 === 0 && canRepair(state, id)) did("repair", repair(state, id));
          else if (targets.length > 0) did("attack", attack(state, id, any(targets)));
          if (state.result) break;
        }
        if (!state.result) did("end of the turn", endTurn(state));
      }
    }
  }
}

const seen = state => ({
  units: Object.fromEntries(state.units.filter(({ squares }) => squares.length > 0).map(({ id, squares, down, health, acid, frozen, shield }) => [id, { squares, down, health, acid, frozen, shield }])),
  // once the battle is over nobody is about to do anything
  plans: state.result ? null : Object.fromEntries(state.units.filter(({ plan }) => plan).map(({ id, plan }) => [id, plan])),
  buildings: Object.fromEntries(state.buildings.map(({ square, health, frozen }) => [square, { health, frozen: !!frozen }])),
  mountains: Object.fromEntries(state.mountains.map(({ square, health }) => [square, health])),
  ground: state.ground,
  marks: [...state.marks].sort(),
  city: state.city,
  pod: state.pod
});

// fire can go out, and acid with it, without a word: that is put right when the last beat is over
const smolders = state => ["fire", "smoke", "acid"].map(name => [...state[name]].sort().join()).join("|");

test("what happened, played one beat after another, ends where the rules say", () => {
  const wrong = [];
  let [steps, quiet] = [0, 0];
  playAll(20, ({ name, from, state, events }) => {
    steps += 1;
    const end = beatsOf(events, from, state, secondsOf(from, state)).reduce((now, beat) => replay(now, beat.events, state), from);
    if (smolders(end) !== smolders(state)) quiet += 1;
    try {
      assert.deepEqual(seen(end), seen(state));
    } catch (error) {
      wrong.push(`${name}: ${error.message.split("\n").filter(line => /^[+-] /.test(line)).slice(0, 5).join(" ")}`);
    }
  });
  assert.ok(steps > 1000, `only ${steps} steps`);
  assert.ok(quiet < steps * 0.01, `${quiet} of ${steps}`);
  assert.deepEqual(wrong.slice(0, 12), [], `${wrong.length} of ${steps}`);
});

test("nothing that happened is left out, and the end of a turn does not take long", () => {
  const long = [];
  playAll(20, ({ name, from, state, events }) => {
    const beats = beatsOf(events, from, state, secondsOf(from, state));
    assert.equal(beats.flatMap(beat => beat.events).length, events.length);
    if (name.startsWith("end")) long.push(beats.reduce((sum, { seconds }) => sum + seconds, 0));
  });
  long.sort((a, b) => a - b);
  assert.ok(long[long.length >> 1] < 6, `${long[long.length >> 1].toFixed(1)} seconds in the middle`);
  if (process.env.SAY) console.log(long[long.length >> 1], long.at(-1));
  assert.ok(long.at(-1) < 14, `${long.at(-1).toFixed(1)} seconds at most`);
});

test("what happens to somebody who is pushed is seen where they end up", () => {
  playAll(6, ({ name, from, state, events }) => {
    for (const { events: beat } of beatsOf(events, from, state, secondsOf(from, state))) {
      const went = new Set();
      for (const { type, unit, to } of beat) {
        assert.ok(!unit || !went.has(unit.id), `${name}: ${type} at the same time as going there`);
        if (to !== undefined) went.add(unit.id);
      }
    }
  });
});

test("the end of the plain is never seen, wherever the camera may go", () => {
  // as createStage sets it up
  const [VIEW, FAR] = [32, 120];
  const { up, far, aside } = CAMERA.limits;
  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  for (const shape of [NARROWEST, 1, 1.3, 2, 3.2]) {
    const half = Math.tan(THREE.MathUtils.degToRad(VIEW / 2)) * Math.max(1, CAMERA.wide / shape);
    const camera = new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(Math.atan(half)) * 2, shape, 0.1, FAR);
    for (const high of up) {
      for (let round = 0; round < 360; round += 15) {
        const [polar, turn] = [90 - high, round].map(THREE.MathUtils.degToRad);
        const looksAt = new THREE.Vector3(-Math.sin(turn), 0, -Math.cos(turn)).multiplyScalar(aside);
        camera.position.setFromSphericalCoords(far, polar, turn).add(looksAt);
        camera.lookAt(looksAt);
        camera.updateMatrixWorld();
        for (const corner of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
          ray.setFromCamera(new THREE.Vector2(...corner), camera);
          const seen = ray.ray.intersectPlane(ground, new THREE.Vector3());
          const where = `${shape} wide, ${high} up, ${round} round`;
          assert.ok(seen, `the sky, ${where}`);
          assert.ok(Math.max(Math.abs(seen.x), Math.abs(seen.z)) < PLAIN, `its end, ${where}`);
          assert.ok(-seen.clone().applyMatrix4(camera.matrixWorldInverse).z < FAR, `further than the camera sees, ${where}`);
        }
      }
    }
  }
});

test("every map can be built, and the plain leaves room for the board alone", () => {
  for (const map of Object.keys(config.maps)) {
    assert.ok(["grass", "sand", "snow", "stone"].includes(config.maps[map].look), `the look of ${map}`);
    const state = begin(createBattle(config, 3, { map })).state;
    const plain = plainOf(state);
    // the slabs are 12 by 12 studs, and nothing is missing but the board
    assert.equal(plain.length, (2 * PLAIN / 6) ** 2 - 16);
    for (const { at, size, color } of [...groundOf(state), ...thingsOf(state), ...signsOf(state, {}), ...standsOf(state), ...plain]) {
      assert.ok(at.length === 3 && at.every(Number.isFinite), map);
      assert.ok(size === undefined || size.every(side => side > 0), map);
      assert.match(color, /^#[0-9a-f]{6}$/);
    }
  }
});

test("a place on the board is told from beside it", () => {
  for (let square = 0; square < 64; square++) assert.equal(squareUnder(...middleOf(square)), square);
  for (const [x, z] of [[-4.1, 0], [4.1, 0], [0, -4.1], [0, 4.1]]) assert.equal(squareUnder(x * WIDE, z * WIDE), null);
});

test("everybody in the arena has a 3D figure, or is built from bricks", () => {
  const index = JSON.parse(fs.readFileSync(path.join(root, "assets/figures_3d/index.json"), "utf8")).figures;
  for (const [kind, { picture }] of Object.entries(config.pieces)) assert.ok(isThing({ kind }) || (picture ?? kind) in index, kind);
});

test("who walks starts and ends where they should, and faces the way they go", () => {
  const points = [[0, 0, 0], [3, 0, 0], [3, 0, 6]];
  assert.deepEqual(along(points, 0).place, [0, 0, 0]);
  assert.deepEqual(along(points, 1).place, [3, 0, 6]);
  assert.equal(along(points, 0.2).facing, Math.PI / 2);
  assert.equal(along(points, 0.9).facing, 0);
  assert.equal(along(points, 0.5, 2).place[1], 2);
  // the short way round
  assert.ok(turnTowards(3, -3, 0.1) > 3);
  assert.equal(turnTowards(1, 1.05, 0.1), 1.05);
});

test("the looks of the attacks are of pieces and moves that there are", () => {
  const known = { move: move => move in MOVES, throws: ["weapon", "arrow", "rock"], flies: ["flat", "lobbed", "returns"], pours: ["flame", "water", "acid"], lightning: colour => /^#[0-9a-f]{6}$/.test(colour), beam: colour => /^#[0-9a-f]{6}$/.test(colour), web: [true], runs: [true], leaps: [true] };
  for (const [kind, look] of Object.entries(looks)) {
    assert.ok(config.pieces[kind]?.attack, kind);
    for (const [name, value] of Object.entries(look)) {
      assert.ok(known[name], `${kind}: ${name}`);
      assert.ok(Array.isArray(known[name]) ? known[name].includes(value) : known[name](value), `${kind}: ${name} ${value}`);
    }
    // it lets go of what it throws before the move is over, and what goes there first hits at the end
    if (look.move) assert.ok(leavesAt(look) < MOVES[look.move].seconds, kind);
    if (look.throws) for (let far = 1; far < 8; far++) assert.ok(flightOf(look, far) > 0.1 && flightOf(look, far) < 0.8, kind);
    if (look.runs) assert.ok(rushOf(look, 0) >= leavesAt(look), kind);
  }
  for (const { hazard } of Object.values(config.maps)) assert.ok(!hazard || hazard in STRIKES, hazard);
});

test("whatever happens in a battle is heard as a sound that there is", () => {
  const heard = new Set();
  playAll(2, ({ from, state, events }) => {
    const kindOf = id => [...from.units, ...state.units].find(unit => unit.id === id)?.kind;
    for (const beat of beatsOf(events, from, state, secondsOf(from, state))) {
      for (const [name, at] of heardOf(beat, id => looks[kindOf(id)] ?? {}, leavesAt)) {
        assert.ok(isSound(name), name);
        assert.ok(at >= 0 && at < 2, `${name} at ${at}`);
        heard.add(name);
      }
    }
  });
  for (const name of ["hit", "breaks", "swing", "step"]) assert.ok(heard.has(name), name);
  if (process.env.SAY) console.log([...heard].join(" "));
});

test("whatever stands on the board has a model with the layers it needs, as high as the board thinks", () => {
  const folder = path.join(root, "assets/figures_3d/scenery");
  const index = JSON.parse(fs.readFileSync(path.join(folder, "index.json"), "utf8"));
  const lists = fs.readdirSync(path.join(root, "scripts/scenery-builds")).map(file => path.basename(file, ".ldr"));
  assert.deepEqual(Object.keys(index).sort(), lists.sort(), "npm run scenery");
  const layers = new Map(
    lists.map(name => {
      assert.deepEqual(index[name].notes, [], `${name}: LDraw has all of its parts`);
      const file = fs.readFileSync(path.join(folder, `${name}.glb`));
      const { nodes } = JSON.parse(file.toString("utf8", 20, 20 + file.readUInt32LE(12)));
      assert.deepEqual(nodes[0].children.map(at => nodes[at].name), layersOf(fs.readFileSync(path.join(root, `scripts/scenery-builds/${name}.ldr`), "utf8")).map(({ side }) => side), name);
      return [name, nodes[0].children.map(at => nodes[at].name)];
    })
  );
  const used = new Set();
  playAll(2, ({ state }) => {
    for (const { model, layer, square, up } of modelsOf(state)) {
      assert.ok(layers.get(model)?.includes(layer), `${model} ${layer}`);
      assert.ok(square >= 0 && square < 64 && up >= 0);
      used.add(model);
    }
    const built = new Set(modelsOf(state).map(({ square }) => square));
    for (const each of state.buildings) assert.ok(built.has(each.square) && houseHigh(each) < 4);
    // with all of the models there, only what lies about is left to draw
    assert.ok(thingsOf(state, built).length <= thingsOf(state).length);
  });
  // the Dwarf Cleric leaves one where he hits nobody, which chance may not bring
  const empty = begin(createBattle(config, 1, { map: "village" })).state;
  const [rock] = modelsOf({ ...empty, buildings: [], mountains: [], ground: {}, units: [{ kind: "rock", squares: [9], health: 1 }] });
  assert.ok(layers.get(rock.model).includes(rock.layer));
  used.add(rock.model);
  assert.deepEqual(lists.filter(name => !used.has(name)), [], "never seen");
});

test("a list of scenery says what is wrong with it", () => {
  const part = "1 16 0 0 0 1 0 0 0 1 0 0 0 1";
  const list = (...main) => [`0 FILE hut.ldr`, ...main.map(name => `${part} ${name}`), "0 NOFILE", "0 FILE ground.ldr", `${part} 3003.dat`, "0 NOFILE", "0 FILE Roof 2.ldr", `${part} 3003.dat`, "0 NOFILE"].join("\n");
  assert.equal(layersOf(list("ground.ldr"))[0].side, "ground");
  assert.throws(() => layersOf(list("ground.ldr", "3005.dat")), /in no submodel/);
  assert.throws(() => layersOf(list("ground.ldr", "ground.ldr")), /twice/);
  assert.throws(() => layersOf(list("Roof 2.ldr")), /no name/);
});
