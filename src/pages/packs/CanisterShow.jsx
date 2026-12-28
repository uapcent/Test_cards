import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "../../lib/hooks.js";
import { GROUPS } from "../../lib/minikitShow.js";
import { recordings } from "../../lib/recordings.js";
import { play } from "../../lib/unlockSound.js";
import { canDraw3D } from "../../lib/webgl.js";
import Canister from "../minikits/Canister.jsx";
import "./build.css";

// They come with the 3D library
const loadThrow = () => import("./ThrowShow.jsx");
const ThrowShow = lazy(loadThrow);
const loadCanister = name => import("../../lib/three/canister.js").then(({ createCanister }) => createCanister(name));

// ready to go when the cards have been looked at
export const prepareCanister = name => {
  if (prefersReducedMotion() || !canDraw3D()) return;
  loadThrow().catch(() => {});
  loadCanister(name).catch(() => {});
};

// The last thing in a pack without a figure to build: the canister with a piece of a minikit falls out of it, and turns
// until it is pressed. Of several packs opened at once, it has all their pieces of this minikit, `added` of them. For who asked for less motion, or without 3D, it is a picture.
export default function CanisterShow({ booster, contents, from, kit, had, added, onDone }) {
  const [flat, setFlat] = useState(() => prefersReducedMotion() || !canDraw3D());
  const quiet = useRef(null);
  const shimmer = () => (quiet.current = recordings()?.canister());
  useEffect(() => {
    if (flat) shimmer();
    return () => quiet.current?.();
  }, [flat]);

  const look = { "--tier": "var(--minikit)", "--theme-accent": booster.accent, ...(booster.art ? { "--theme-art": `url("${booster.art}")` } : {}) };
  const which = added > 1 ? `${had + 1}–${had + added}` : had + 1;
  const label = `A minikit canister, with ${added > 1 ? "pieces" : "piece"} ${which} of ${GROUPS} of ${kit.name}. Go on`;
  const words = (
    <>
      <b>Minikit {which}{added > 1 ? " of " : "/"}{GROUPS}</b>
      <i>{kit.name}</i>
    </>
  );
  const take = () => {
    recordings()?.takeCanister();
    onDone();
  };

  if (flat) {
    return (
      <button type="button" className="build build--done build--flat" style={look} data-sound="none" onClick={take} aria-label={label} autoFocus>
        <span className="build__rays" aria-hidden="true" />
        <Canister of={booster.canister} size={260} />
        <span className="build__caption" aria-live="polite">{words}</span>
        <span className="build__skip">Click to go on</span>
      </button>
    );
  }
  const load = async stage => {
    try {
      const { createCanister, canisterToPour } = await import("../../lib/three/canister.js");
      return canisterToPour(stage, await createCanister(booster.canister));
    } catch (error) {
      console.warn(`The canister ${booster.canister} did not load, so its picture is shown`, error);
      setFlat(true);
      return null;
    }
  };
  return (
    <Suspense fallback={null}>
      <ThrowShow
        booster={booster}
        contents={contents}
        from={from}
        look={look}
        load={load}
        onBuilt={() => {
          play("appear", { tier: "rare", at: 60 });
          shimmer();
        }}
        label={label}
        onDone={take}
      >
        {words}
      </ThrowShow>
    </Suspense>
  );
}
