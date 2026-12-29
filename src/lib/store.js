import { useSyncExternalStore } from "react";

// A small piece of state shared by any page and kept outside React, so it survives
// switching pages. With a `key` it is also saved in the browser, under that name; `save`
// picks the part worth keeping. A blocked or full storage only means nothing is remembered.
export function createStore(initial, { key = null, save = state => state } = {}) {
  let state = initial;
  if (key) {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? "null");
      if (saved && typeof saved === "object") state = { ...initial, ...saved };
    } catch {
      // unreadable: start fresh
    }
  }

  const listeners = new Set();
  const subscribe = listener => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  const get = () => state;

  const set = patch => {
    state = { ...state, ...(typeof patch === "function" ? patch(state) : patch) };
    if (key) {
      try {
        localStorage.setItem(key, JSON.stringify(save(state)));
      } catch {
        // not remembered this time
      }
    }
    listeners.forEach(listener => listener());
  };

  return { get, set, subscribe, use: () => useSyncExternalStore(subscribe, get) };
}
