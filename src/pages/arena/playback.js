import { useEffect, useMemo, useState } from "react";
import looks from "../../../data/tactics-looks.yaml";
import { beatsOf, replay } from "../../game/tactics/replay.js";
import { timing } from "./three/looks.js";

// Plays what happened one beat after another (see replay.js).
//   step     { from, to, events }: the states before and after, and what happened between; null if there is nothing to play
//   on       whether it is to be played at all
// Gives null once it is over, and until then { state, beat, told, skip }: what the board looks like after the beat that is
// playing, how many of the events were seen by its end, and what ends all of it at once
export function usePlayback(step, on) {
  const [at, setAt] = useState({ step: null, index: 0 });
  const plays = useMemo(() => {
    if (!step || !on) return [];
    let state = step.from;
    let told = 0;
    const kindOf = id => [step.from, step.to].map(({ units }) => units.find(unit => unit.id === id)?.kind).find(Boolean);
    return beatsOf(step.events, step.from, step.to, timing(looks, kindOf)).map(beat => {
      state = replay(state, beat.events, step.to);
      told += beat.events.length;
      return { state, beat, told };
    });
  }, [step, on]);
  const index = at.step === step ? at.index : 0;
  const playing = plays[index];

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => setAt({ step, index: index + 1 }), playing.beat.seconds * 1000);
    return () => clearTimeout(timer);
  }, [step, playing, index]);

  return playing ? { ...playing, skip: () => setAt({ step, index: Infinity }) } : null;
}
