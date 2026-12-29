import { useEffect, useState } from "react";
import { themes } from "../../../data/collection.js";
import { callDevServer } from "../registerShared.js";
import { compare, fetchScene, forget } from "./renderModels.js";
import "../editor.css";
import "./compare3d.css";

// Every 3D model that is no longer what it was in a commit, drawn before and after, so that a
// correction that spoils another figure is seen before it goes live. Local only. See
// docs/figures-3d.md, "Checking a change".

const BASE = import.meta.env.BASE_URL;
const figures = new Map(
  themes.flatMap(theme => theme.characters.flatMap(character => character.variants.map(variant => [variant.brickLinkId, { name: character.name, theme: theme.name }])))
);

async function draw({ id, status }, commit) {
  const load = query => fetchScene(`/__dev/model?id=${encodeURIComponent(id)}${query}`);
  const [before, after] = await Promise.all([status === "new" ? null : load(`&base=${commit}`), status === "removed" ? null : load("")]);
  const views = compare(before, after);
  forget(before);
  forget(after);
  return views;
}

const percent = share => (share > 0 && share < 0.001 ? "<0.1%" : `${(share * 100).toFixed(1)}%`);
const most = row => Math.max(0, ...(row.views ?? []).map(view => view.share));

export default function ComparePage() {
  const [asked, setAsked] = useState(() => new URLSearchParams(window.location.hash.split("?")[1]).get("base") ?? "");
  const [found, setFound] = useState(null);
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [round, setRound] = useState(0);

  useEffect(() => {
    let left = false;
    setFound(null);
    setRows([]);
    setError("");
    (async () => {
      try {
        const answer = await callDevServer(`model-changes?base=${encodeURIComponent(asked)}`);
        if (left) return;
        setFound(answer);
        setRows(answer.changes);
        for (const change of answer.changes) {
          const drawn = await draw(change, answer.commit).then(
            views => ({ views }),
            problem => ({ problem: problem.message })
          );
          // between figures, or the page would not be drawn until the last
          await new Promise(done => setTimeout(done));
          if (left) return;
          setRows(all => all.map(row => (row.id === change.id ? { ...row, ...drawn } : row)));
        }
      } catch (problem) {
        if (!left) setError(problem.message);
      }
    })();
    return () => {
      left = true;
    };
  }, [asked, round]);

  const drawn = rows.filter(row => row.views || row.problem).length;
  const done = !!found && drawn === rows.length;
  // the most changed first, once all are drawn, so that nothing jumps while they are
  const shown = done ? [...rows].sort((a, b) => most(b) - most(a)) : rows;

  return (
    <main className="ed cmp">
      <header className="ed-header">
        <div>
          <h1>Compare 3D</h1>
          <p>
            The figures whose model is no longer what it was, before and after. Magenta is what differs. A script cannot tell
            whether it got better: that is for you to say.
          </p>
        </div>
        <form
          className="ed-row"
          onSubmit={event => {
            event.preventDefault();
            const typed = new FormData(event.target).get("base").trim();
            setAsked(typed);
            setRound(last => last + 1);
          }}
        >
          <label>
            Compared with <input name="base" defaultValue={asked} placeholder="origin/main" />
          </label>
          <button className="ed-button">Compare</button>
        </form>
      </header>

      {error && <p role="alert">{error}</p>}
      {!error && (
        <p role="status">
          {!found
            ? "Looking for what changed…"
            : rows.length === 0
              ? `No model differs from ${found.base}.`
              : `${rows.length === 1 ? "1 model differs" : `${rows.length} models differ`} from ${found.base}${done ? "." : `: ${drawn} drawn…`}`}
        </p>
      )}

      {shown.map(row => (
        <section key={row.id} className="cmp-figure">
          <h2>
            <a href={`#/figures-3d?id=${row.id}`}>{figures.get(row.id)?.name ?? row.id}</a>
            <span>
              {row.id} · {figures.get(row.id)?.theme} · {row.status}
              {row.views && row.status === "changed" && (most(row) ? ` · ${percent(most(row))} of it` : " · looks the same")}
            </span>
          </h2>
          {row.approved && <p className="cmp-warn">You had marked the old model as right.</p>}
          {row.problem && <p role="alert">Not drawn: {row.problem}</p>}
          <div className="cmp-row">
            <figure>
              <img src={`${BASE}minifigures_images/cutouts/${row.id}.webp`} alt="" />
              <figcaption>Picture</figcaption>
            </figure>
            {row.views?.map(view => (
              <div key={view.view} className="cmp-view">
                {["before", "after", "difference"]
                  .filter(each => (each === "difference" ? row.status === "changed" : row.status !== (each === "before" ? "new" : "removed")))
                  .map(each => (
                    <figure key={each}>
                      <img src={view[each]} alt={`${view.view}, ${each}`} />
                      <figcaption>
                        {view.view}, {each}
                      </figcaption>
                    </figure>
                  ))}
              </div>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}
