import { useCallback, useEffect, useMemo, useState } from "react";
import { battleDefs } from "../../../data/battle.js";
import { cardPool } from "../../../data/cardPool.js";
import { themesByKey } from "../../../data/collection.js";
import { heldBy } from "../../../data/heldItems.js";
import { loadFigureIndex, loadItemIndex, readFigureIndexAgain } from "../../../lib/figureIndex.js";
import { forgetModel } from "../../../lib/three/figures.js";
import { useFigureMarks } from "../figureMarks.js";
import { forgetChecks, readChecks, useFigureChecks } from "./figureChecks.js";
import { useHands } from "./hands.js";
import { countParts, describeFigure, neighbour, readView, reviewList, writeView } from "./reviewFigures.js";

const cards = new Map(cardPool.map(card => [card.id, card]));

function cardOf(id) {
  const card = cards.get(id);
  return {
    name: card?.name ?? battleDefs[id]?.name ?? id,
    label: card?.label,
    themeKey: card?.themeKey,
    theme: themesByKey.get(card?.themeKey)?.name,
    image: card?.cutout,
    thumbnail: card?.thumbnail
  };
}

// The figures under review, which of them the list shows and which is open. The view is kept in
// the address, so a link opens it and a reload keeps it
export function useReview() {
  const [index, setIndex] = useState(null);
  const [items, setItems] = useState({});
  // counts the times models were built again from this page
  const [builds, setBuilds] = useState(0);
  const [view, setView] = useState(() => readView(window.location.hash));
  const { marks } = useFigureMarks();
  const { states } = useFigureChecks();
  const { version } = useHands();

  useEffect(() => {
    loadFigureIndex().then(setIndex);
    readChecks();
  }, []);
  useEffect(() => void loadItemIndex().then(setItems), [builds]);
  useEffect(() => forgetChecks(Object.keys(marks)), [marks, states]);

  // a link followed while the page is open, and going back
  useEffect(() => {
    const follow = () => window.location.hash.startsWith("#/figures-3d") && setView(readView(window.location.hash));
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);

  // Only a click on a figure is a step to go back to, or typing a word would take several
  const change = useCallback((next, { step = false } = {}) => {
    const now = { ...readView(window.location.hash), ...next };
    const address = writeView(now);
    if (address !== window.location.hash) window.history[step ? "pushState" : "replaceState"](null, "", address);
    setView(now);
  }, []);

  const figures = useMemo(() => {
    const itemOf = slug => slug && { slug, name: items[slug]?.name ?? slug };
    return Object.entries(index ?? {}).map(([id, entry]) => {
      const { right, left } = heldBy(id);
      return describeFigure({ id, entry, card: cardOf(id), held: { right: itemOf(right), left: itemOf(left) }, marked: !!marks[id], check: states[id] });
    });
    // `version` is for heldBy
  }, [index, items, marks, states, version]);

  const list = useMemo(() => reviewList(figures, view), [figures, view.q, view.show, view.theme, view.sort]);
  const parts = useMemo(() => countParts(figures), [figures]);

  // without one asked for, the first
  const first = list.ordered[0]?.id;
  useEffect(() => {
    if (!view.id && first) change({ id: first });
  }, [view.id, first, change]);

  const rebuilt = useCallback(ids => {
    ids.forEach(forgetModel);
    readChecks();
    return readFigureIndexAgain().then(found => {
      setIndex(found);
      setBuilds(value => value + 1);
    });
  }, []);

  return {
    ready: !!index,
    figures,
    items,
    parts,
    list,
    view,
    change,
    open: figures.find(figure => figure.id === view.id) ?? null,
    before: neighbour(list, view.id, -1),
    after: neighbour(list, view.id, 1),
    builds,
    rebuilt
  };
}
