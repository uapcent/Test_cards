// Whether something on the page is being scrolled, whatever it is. Nobody looks at the 3D figure then, and the browser
// needs the time for the list.

// how long after the last scroll it is over, in milliseconds
const QUIET = 150;

let timer = 0;
const listeners = new Set();

export const isScrolling = () => timer !== 0;

// Calls back each time it is over. Returns what stops that
export function onScrolled(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

if (typeof document !== "undefined") {
  // a scroll does not bubble, so it is caught on the way down
  const options = { capture: true, passive: true };
  document.addEventListener(
    "scroll",
    () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        timer = 0;
        listeners.forEach(listener => listener());
      }, QUIET);
    },
    options
  );
}
