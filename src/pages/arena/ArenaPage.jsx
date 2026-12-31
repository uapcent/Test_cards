import { Button } from "../../components/ui/ui.jsx";
import { createStore } from "../../lib/store.js";
import RunPage from "./run/RunPage.jsx";
import SingleBattle from "./SingleBattle.jsx";
import "./arena.css";

// The tactics game: a whole run, or one battle by itself to try the rules. Local only. What it is meant to be is in
// docs/tactics-design.md, and what is tried in the single battles in docs/tactics-prototype.md.

const arenaMode = createStore({ mode: "run" }, { key: "arena-mode" });

export default function ArenaPage() {
  const single = arenaMode.use().mode === "single";
  const change = <Button small onClick={() => arenaMode.set({ mode: single ? "run" : "single" })}>{single ? "Play a run" : "Single battles"}</Button>;
  return single ? <SingleBattle change={change} /> : <RunPage change={change} />;
}
