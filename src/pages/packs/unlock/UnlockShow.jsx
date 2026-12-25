import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import TradingCard from "../../../components/TradingCard.jsx";
import { TIER_INFO, tierRank } from "../../../data/tiers.js";
import { prefersReducedMotion } from "../../../lib/hooks.js";
import { Sequence } from "../../../lib/sequence.js";
import { planShow } from "../../../lib/unlock.js";
import { PRESS, cut, play, startMusic, stopMusic } from "../../../lib/unlockSound.js";
import Roster from "./Roster.jsx";
import "./unlock.css";

// How long each part of the show takes, in milliseconds. `each` is for every character but
// the last, `last` for the best one. `gap` is the rest between a landing and the next
// portrait, and `breath` the one after a roster arrives. In `game`, what `each` does was
// measured from the video, except `gap`: the game only ever unlocks one, so the rests are ours.
const PACE = {
  relaxed: { rise: 1200, slide: 1000, breath: 500, each: { appear: 650, hold: 1800, fly: 1100, gap: 750 }, last: { appear: 800, hold: 2600, fly: 1250 } },
  game: { rise: 800, slide: 800, breath: 250, each: { appear: 500, hold: 1500, fly: 950, gap: 500 }, last: { appear: 500, hold: 2000, fly: 950 } },
  brisk: { rise: 800, slide: 650, breath: 0, each: { appear: 350, hold: 800, fly: 700, gap: 250 }, last: { appear: 450, hold: 1500, fly: 850 } }
};
const SETTLE = "cubic-bezier(0.16, 1, 0.3, 1)";

const centreOf = element => {
  const box = element.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2, size: box.width };
};

// Every picture the show needs, fetched before it starts so nobody flies in blank
const preload = urls =>
  Promise.race([
    Promise.all(urls.map(url => Object.assign(new Image(), { src: url }).decode().catch(() => {}))),
    new Promise(resolve => setTimeout(resolve, 2500))
  ]);

// The show that follows a pack. The roster rises with everyone it does not have as a "?",
// and the characters of the pack are unlocked into it one after another.
//   pack      the cards, as rollPack gives them
//   before    who was unlocked before this pack, as unlockedFrom gives it
//   onDone    called with who is unlocked now, when the show ends
//   children  the buttons shown then
export default function UnlockShow({ pack, before, pace = "relaxed", onDone, children }) {
  const [{ items, groups, last }] = useState(() => planShow(pack, before));
  // the cards laid out at the top: all of them, or in a large pack only those that fly
  const [table] = useState(() => (groups.some(group => group.items.some(item => item.wave)) ? groups.flatMap(group => group.items).filter(item => !item.wave) : items));
  const [times] = useState(PACE[pace]);
  const [unlocked, setUnlocked] = useState(before);
  const [groupIndex, setGroupIndex] = useState(0);
  const [caption, setCaption] = useState(null);
  const [used, setUsed] = useState(() => new Map());
  const [area, setArea] = useState(null);
  const [done, setDone] = useState(false);
  // who this pack changed, marked in the roster once the show is over
  const changed = useMemo(() => new Set(done ? items.filter(item => item.kind !== "repeat").map(item => item.characterId) : []), [done, items]);

  const stage = useRef(null);
  const hero = useRef(null);
  const rosterArea = useRef(null);
  const layer = useRef(null);
  const cardRefs = useRef(new Map());
  const rosterRefs = useRef([]);
  const sequence = useRef(null);

  useLayoutEffect(() => {
    const measure = () => {
      const box = rosterArea.current.getBoundingClientRect();
      setArea({ width: box.width, height: box.height, stage: stage.current.clientWidth });
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  const ready = area !== null;
  useEffect(() => {
    if (!ready) return;
    const seq = new Sequence();
    sequence.current = seq;
    const still = prefersReducedMotion();
    const log = [];
    const start = performance.now();
    const note = text => log.push(`${((performance.now() - start) / 1000).toFixed(2)} ${text}`);
    const sound = (name, options) => !seq.skipped && play(name, options);
    const layerElement = layer.current;
    const seatOf = (index, id) => rosterRefs.current[index].querySelector(`[data-seat="${id}"]`);
    let landed = 0;

    const light = item =>
      setUnlocked(current => {
        const ids = current.get(item.characterId) ?? [];
        return new Map(current).set(item.characterId, [...ids.filter(id => id !== item.card.id), item.card.id]);
      });

    // what the landing does around the seat: a flash, sparks for a good card, and a ripple
    // through the neighbours, as if the plate they stand on took the knock
    const impact = (seat, item, strong) => {
      const color = TIER_INFO[item.tier].color;
      const { x, y, size } = centreOf(seat);
      const spawn = (className, styles) => {
        const element = document.createElement("span");
        element.className = className;
        Object.assign(element.style, { left: `${x}px`, top: `${y}px`, ...styles });
        layerElement.append(element);
        return element;
      };
      const flash = spawn("fx-ring", { width: `${size}px`, height: `${size}px`, borderColor: color });
      seq.animate(flash, [{ transform: "translate(-50%,-50%) scale(1)", opacity: 1 }, { transform: `translate(-50%,-50%) scale(${strong ? 4.5 : 2.4})`, opacity: 0 }], { duration: strong ? 650 : 380 })
        .finished.finally(() => flash.remove());

      const sparks = tierRank(item.tier) >= 2 ? 22 : tierRank(item.tier) === 1 ? 10 : 6;
      for (let i = 0; i < sparks; i++) {
        const spark = spawn("fx-spark", { background: i % 3 ? color : "#fff" });
        const angle = (i / sparks) * Math.PI * 2 + Math.random() * 0.4;
        const reach = size * (0.8 + Math.random() * (strong ? 2.6 : 1.1));
        seq.animate(
          spark,
          [
            { transform: "translate(-50%,-50%) scale(1)", opacity: 1 },
            { transform: `translate(calc(-50% + ${Math.cos(angle) * reach}px), calc(-50% + ${Math.sin(angle) * reach}px)) scale(0.2)`, opacity: 0 }
          ],
          { duration: 350 + Math.random() * 300, easing: "cubic-bezier(0.1,0.8,0.3,1)" }
        ).finished.finally(() => spark.remove());
      }

      const list = seat.parentElement;
      const columns = Number(list.dataset.columns);
      const at = [...list.children].indexOf(seat);
      const radius = strong ? 5 : 2.3;
      for (let row = -Math.floor(radius); row <= radius; row++) {
        for (let column = -Math.floor(radius); column <= radius; column++) {
          const distance = Math.hypot(row, column);
          const inRow = (at % columns) + column;
          const neighbour = list.children[at + row * columns + column];
          if (!distance || distance > radius || inRow < 0 || inRow >= columns || !neighbour) continue;
          const push = (1 - distance / (radius + 1)) * (strong ? 0.22 : 0.14);
          seq.animate(neighbour, [{ transform: "scale(1)" }, { transform: `scale(${1 - push})` }, { transform: `scale(${1 + push / 2})` }, { transform: "scale(1)" }], { duration: 300, delay: distance * 32, fill: "none" });
        }
      }
    };

    // One character: out of their card, held up, and down into their seat. It ends when the
    // next one may start, which can be before the landing, so `landings` collects those.
    const unlock = async (item, index, landings) => {
      const isLast = item === last;
      const time = isLast ? times.last : times.each;
      const seat = seatOf(index, item.characterId);
      const step = landed++;

      setCaption({ item });
      setUsed(current => new Map(current).set(item.uid, "used"));
      note(`appear ${item.character.name}`);
      // in the game it rings out a moment after the portrait starts to show
      sound("appear", { tier: item.tier, at: Math.min(200, time.appear * 0.4) });

      if (still) {
        await seq.wait(time.appear + time.hold);
        if (seq.cancelled) return;
        sound("land", { step, big: isLast });
        await seq.wait(PRESS);
        light(item);
        await seq.wait(300);
        return;
      }

      const from = centreOf(cardRefs.current.get(item.uid));
      const middle = centreOf(hero.current);
      const target = centreOf(seat);
      const flyer = document.createElement("span");
      flyer.className = `flyer flyer--${item.tier}`;
      flyer.style.cssText = `left:${middle.x}px;top:${middle.y}px;width:${middle.size}px;height:${middle.size}px;--tier:${TIER_INFO[item.tier].color}`;
      flyer.innerHTML = `<span class="flyer__glow"></span><span class="seat__disc"><img alt=""></span>`;
      flyer.querySelector("img").src = item.card.cutout;
      layerElement.append(flyer);

      const place = (point, scale) => `translate(-50%,-50%) translate(${point.x - middle.x}px, ${point.y - middle.y}px) scale(${scale})`;
      const small = target.size / middle.size;
      seq.animate(flyer, [{ transform: place(from, 0.3), opacity: 0 }, { opacity: 1, offset: 0.4 }, { transform: place(middle, 1), opacity: 1 }], { duration: time.appear, easing: SETTLE });
      await seq.wait(time.appear + time.hold);
      if (seq.cancelled) return;

      // it stops just short, a little too big, and is then pressed home on the second click
      const pan = Math.max(-0.6, Math.min(0.6, (target.x / window.innerWidth) * 2 - 1));
      note(`launch ${item.character.name}`);
      sound("launch", { pan, fadeAt: time.fly });
      sound("land", { at: time.fly, step, big: isLast, pan });
      setCaption(current => (current?.item === item ? { item, leaving: true } : current));
      seq.animate(flyer.firstChild, [{ opacity: 1 }, { opacity: 0 }], { duration: time.fly * 0.6 });
      seq.animate(flyer, [{ transform: place(middle, 1) }, { transform: place(target, small * 1.35) }], { duration: time.fly, easing: "cubic-bezier(0.45, 0, 0.4, 1)" });

      const land = async () => {
        await seq.wait(time.fly);
        seq.animate(flyer, [{ transform: place(target, small * 1.35) }, { transform: place(target, small) }], { duration: PRESS, easing: "ease-in" });
        await seq.wait(PRESS);
        if (seq.cancelled) return;
        note(`home ${item.character.name}`);
        light(item);
        flyer.remove();
        impact(seat, item, isLast);
        seq.animate(seat, [{ transform: "scale(0.82)", filter: "brightness(2.2)" }, { transform: "scale(1.14)", filter: "brightness(1.4)", offset: 0.45 }, { transform: "scale(1)", filter: "brightness(1)" }], { duration: 320, fill: "none" });
      };
      landings.push(land());

      await seq.wait(time.fly + PRESS + (time.gap ?? 0));
    };

    const repeat = async (item, index) => {
      note(`repeat ${item.character.name}`);
      setCaption({ item });
      setUsed(current => new Map(current).set(item.uid, "repeat"));
      sound("tap");
      const seat = seatOf(index, item.characterId);
      if (!still) seq.animate(seat, [{ transform: "none" }, { transform: "translateY(-35%) scale(1.15)" }, { transform: "none" }], { duration: 260, fill: "none", easing: "ease-in-out" });
      await seq.wait(480);
    };

    const run = async () => {
      await preload([...table.map(item => item.card.cutout), ...items.map(item => item.card.thumbnail)]);
      if (seq.cancelled) return;

      const dealt = table.length * 70 + 600;
      startMusic();
      table.forEach((item, index) => {
        seq.animate(cardRefs.current.get(item.uid), [{ transform: "translateY(60vh) rotate(14deg)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: still ? 1 : 420, delay: index * 70, easing: SETTLE });
        sound("deal", { at: index * 70 + 40 });
      });
      await seq.wait(dealt);

      for (const [index, group] of groups.entries()) {
        if (seq.cancelled) return;
        setCaption(null);
        setGroupIndex(index);
        const roster = rosterRefs.current[index];
        note(`roster ${group.roster.name}`);
        if (index === 0) {
          sound("rise", { length: times.rise / 1000 });
          seq.animate(roster, [{ transform: "translateY(110%)", visibility: "visible" }, { transform: "none", visibility: "visible" }], { duration: still ? 1 : times.rise, easing: SETTLE });
          await seq.wait(times.rise);
        } else {
          sound("slide", { length: times.slide / 1000 });
          const move = { duration: still ? 1 : times.slide, easing: "cubic-bezier(0.6, 0, 0.2, 1)" };
          seq.animate(rosterRefs.current[index - 1], [{ transform: "none", visibility: "visible" }, { transform: "translateX(-105%)", visibility: "hidden" }], move);
          seq.animate(roster, [{ transform: "translateX(105%)", visibility: "visible" }, { transform: "none", visibility: "visible" }], move);
          await seq.wait(times.slide);
        }
        await seq.wait(times.breath);

        const wave = group.items.filter(item => item.wave);
        if (wave.length) {
          const step = Math.min(90, 1800 / wave.length);
          setCaption({ wave: wave.length });
          for (const [i, item] of wave.entries()) {
            const seat = seatOf(index, item.characterId);
            // a click for each would be a buzz
            if (i % Math.ceil(90 / step) === 0) sound("land", { step: landed++ });
            light(item);
            if (!still) seq.animate(seat, [{ transform: "scale(0.6)" }, { transform: "scale(1.2)", offset: 0.5 }, { transform: "scale(1)" }], { duration: 260, fill: "none" });
            await seq.wait(step);
            if (seq.cancelled) return;
          }
          await seq.wait(500);
        }

        const landings = [];
        for (const item of group.items.filter(entry => !entry.wave)) {
          await seq.wait(item === last ? 220 : 0);
          if (seq.cancelled) return;
          if (item.kind === "repeat") await repeat(item, index);
          else await unlock(item, index, landings);
        }
        await Promise.all(landings);
        await seq.wait(380);
        if (seq.cancelled) return;

        // everyone in this roster unlocked, and by this pack
        const fresh = new Set(group.items.filter(item => item.kind === "new").map(item => item.characterId));
        if (fresh.size && group.roster.characters.every(({ id }) => before.has(id) || fresh.has(id))) {
          note(`complete ${group.roster.name}`);
          sound("fanfare");
          setCaption({ complete: group.roster.name });
          const seats = [...roster.querySelectorAll(".seat")];
          const columns = Number(roster.querySelector("ul").dataset.columns);
          if (!still) {
            seats.forEach((seat, i) =>
              seq.animate(seat, [{ transform: "none", filter: "none" }, { transform: "translateY(-22%) scale(1.08)", filter: "brightness(1.9)" }, { transform: "none", filter: "none" }], { duration: 380, delay: (i % columns) * 32 + Math.floor(i / columns) * 32, fill: "none" })
            );
          }
          await seq.wait(1700);
        }
      }

      if (seq.cancelled) return;
      note("done");
      setDone(true);
    };

    if (import.meta.env.DEV) window.unlockLog = log;
    run();
    return () => {
      seq.cancel();
      cut();
      stopMusic();
      layerElement.replaceChildren();
    };
    // the show is planned once, when it is mounted; a new pack is a new component
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  useEffect(() => {
    if (done) onDone?.(unlocked);
  }, [done]);

  const skip = () => {
    if (done || !sequence.current || sequence.current.skipped) return;
    cut();
    sequence.current.skip();
    play("land", { big: true });
  };

  useEffect(() => {
    const onKey = event => {
      if ([" ", "Enter", "Escape"].includes(event.key) && !done && !event.repeat) {
        event.preventDefault();
        skip();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const cardScale = useMemo(() => (area ? Math.min(0.42, (area.stage - 24) / table.length / 236) : 0.42), [area, table.length]);
  const shown = caption?.item;
  const fresh = items.filter(item => item.kind === "new").length;
  const newLooks = items.filter(item => item.kind === "look").length;
  const summary = [
    fresh && `${fresh} new ${fresh === 1 ? "character" : "characters"}`,
    newLooks && `${newLooks} new ${newLooks === 1 ? "look" : "looks"}`,
    items.length - fresh - newLooks && `${items.length - fresh - newLooks} you already had`
  ].filter(Boolean).join(" · ");

  return (
    <section ref={stage} className="show" aria-label="Characters unlocked" onClick={skip}>
      {groups.map((group, index) => (
        <span
          key={group.roster.key}
          className={`show__backdrop${index === groupIndex ? " is-current" : ""}`}
          style={{ "--theme-accent": group.roster.accent, ...(group.roster.art ? { "--theme-art": `url("${group.roster.art}")` } : {}) }}
          aria-hidden="true"
        />
      ))}

      <div className="show__cards">
        {table.map(item => (
          <span
            key={item.uid}
            ref={element => { if (element) cardRefs.current.set(item.uid, element); }}
            className={`show__card${used.has(item.uid) ? ` is-${used.get(item.uid)}` : ""}${shown?.uid === item.uid && !caption.leaving && !done ? " is-current" : ""}`}
          >
            <TradingCard card={item.card} tier={item.tier} scale={cardScale} interactive={false} />
            {done && item.kind === "repeat" && <small>Had it</small>}
          </span>
        ))}
      </div>

      <div className="show__middle">
        <span ref={hero} className="show__hero" />
        <div className="show__caption" aria-live="polite">
          {done ? (
            <div className="show__end">
              <p>{summary}</p>
              <div className="actions">
                {children}
              </div>
            </div>
          ) : caption?.complete ? (
            <p className="show__name show__name--complete">{caption.complete} complete!</p>
          ) : caption?.wave ? (
            <p className="show__name">{caption.wave} more</p>
          ) : shown ? (
            <div key={shown.uid} className={caption.leaving ? "is-leaving" : undefined}>
              <p className="show__name">{shown.character.name}</p>
              <p className="show__sub" style={{ color: TIER_INFO[shown.tier].color }}>
                {TIER_INFO[shown.tier].label}
                {shown.kind === "look" && ` · New look${shown.card.label ? `: ${shown.card.label}` : ""}`}
                {shown.kind === "repeat" && " · Already unlocked"}
              </p>
            </div>
          ) : null}
        </div>
      </div>

      <div ref={rosterArea} className="show__rosters">
        {area &&
          groups.map((group, index) => (
            <Roster
              key={group.roster.key}
              roster={group.roster}
              unlocked={unlocked}
              fresh={changed}
              area={area}
              rosterRef={element => { rosterRefs.current[index] = element; }}
            />
          ))}
      </div>

      <div ref={layer} className="show__layer" aria-hidden="true" />
      {!done && <p className="show__skip">Click to skip</p>}
    </section>
  );
}
