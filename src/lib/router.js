import { startTransition, useEffect, useState } from "react";
import { minikits } from "../data/minikits.js";

// Hash routes keep every page reachable on GitHub Pages without server rules. Anything after
// "?" is for the page itself: #/sets?set=76026-1 opens on that set.
export const PLACES = [
  {
    key: "collection",
    label: "Collection",
    icon: "collection",
    pages: [
      { route: "collection", label: "Figures" },
      { route: "sets", label: "Sets" }
    ]
  },
  {
    key: "packs",
    label: "Packs",
    icon: "pack",
    pages: [
      { route: "packs", label: "Open" },
      { route: "roster", label: "Roster" },
      { route: "album", label: "Album" },
      // not before there is one to show
      ...(minikits.length > 0 ? [{ route: "minikits", label: "Minikits" }] : [])
    ]
  },
  {
    key: "play",
    label: "Play",
    icon: "play",
    pages: [
      { route: "versus", label: "Versus" },
      { route: "battle", label: "Battle" },
      { route: "creator", label: "Creator" }
    ]
  }
];

// addresses from before the three places
const MOVED = { "": "collection", tokens: "collection", showcase: "collection", classic: "collection", rankings: "versus" };

const ORDER = PLACES.flatMap(place => place.pages.map(page => page.route));

export const placeOf = route => PLACES.find(place => place.pages.some(page => page.route === route)) ?? null;

const read = () => {
  const route = window.location.hash.replace(/^#\/?/, "").split("?")[0];
  return MOVED[route] ?? route;
};

// The page to show, and the class that slides it in: from the right going forward along the
// tabs, from the left going back. (React's ViewTransition was tried here. It holds the new
// page back until the browser has pictures of both, for a second or more on a full grid.)
export function useRoute() {
  const [state, setState] = useState(() => ({ route: read(), enter: undefined }));

  useEffect(() => {
    let current = read();
    const onChange = () => {
      const next = read();
      if (next === current) return;
      const forward = ORDER.indexOf(next) >= ORDER.indexOf(current);
      current = next;
      // a transition, so the old page stays while Battle's code is on its way
      startTransition(() => setState({ route: next, enter: forward ? "enter-right" : "enter-left" }));
    };
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);

  return state;
}
