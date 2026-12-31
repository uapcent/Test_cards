import { Button } from "../../components/ui/ui.jsx";
import { createStore } from "../../lib/store.js";
import CollectionPage from "./collection/CollectionPage.jsx";
import RunPage from "./run/RunPage.jsx";
import SingleBattle from "./SingleBattle.jsx";
import "./arena.css";

// The tactics game: a whole run, the collection it is for, or one battle by itself to try the rules. Local only. What it is meant to be is in
// docs/tactics-design.md, and what is tried in the single battles in docs/tactics-prototype.md.

const arenaMode = createStore({ mode: "run" }, { key: "arena-mode" });

export default function ArenaPage() {
  const { mode } = arenaMode.use();
  const to = (next, name) => <Button small onClick={() => arenaMode.set({ mode: next })}>{name}</Button>;
  if (mode === "single") return <SingleBattle change={to("run", "Play a run")} />;
  if (mode === "collection") return <CollectionPage change={to("run", "Back to the run")} />;
  return <RunPage change={to("single", "Single battles")} toCollection={to("collection", "Collection")} />;
}
