import { Suspense, lazy, useEffect, useState } from "react";
import TokensPage from "./pages/TokensPage.jsx";
import ShowcasePage from "./pages/ShowcasePage.jsx";
import ClassicPage from "./pages/ClassicPage.jsx";
import RankingsPage from "./pages/RankingsPage.jsx";
import PacksPage from "./pages/packs/PacksPage.jsx";
import SetsPage from "./pages/SetsPage.jsx";

// The battle prototype is loaded only when opened, since nothing else needs its code
const BattlePage = lazy(() => import("./pages/battle/BattlePage.jsx"));

// Hash routes keep every page reachable on GitHub Pages without server rules
const PAGES = [
  { route: "tokens", label: "Tokens", Page: TokensPage },
  { route: "showcase", label: "Showcase", Page: ShowcasePage },
  { route: "classic", label: "Classic", Page: ClassicPage },
  { route: "rankings", label: "Rankings", Page: RankingsPage },
  { route: "packs", label: "Packs", Page: PacksPage },
  { route: "sets", label: "Sets", Page: SetsPage },
  { route: "battle", label: "Battle", Page: BattlePage }
];

// Local tools for the owner, NOT part of the site: the card editor, the page that registers
// new figures, the one that checks the collection and the one that reviews the sets. They
// are added only when import.meta.env.DEV is true; Vite turns that into `false` in a build
// and drops the dead branch, so they (and the YAML library they need) are never shipped.
if (import.meta.env.DEV) {
  PAGES.push(
    { route: "card-editor", label: "Card editor", Page: lazy(() => import("./pages/editor/CardEditorPage.jsx")) },
    { route: "register", label: "Register", Page: lazy(() => import("./pages/editor/RegisterPage.jsx")) },
    { route: "check", label: "Check", Page: lazy(() => import("./pages/editor/CheckPage.jsx")) },
    { route: "review-sets", label: "Review sets", Page: lazy(() => import("./pages/editor/ReviewSetsPage.jsx")) }
  );
}

function useHashRoute() {
  // anything after "?" is for the page itself (#/sets?set=76026-1 opens on that set)
  const read = () => window.location.hash.replace(/^#\/?/, "").split("?")[0] || "tokens";
  const [route, setRoute] = useState(read);

  useEffect(() => {
    const onChange = () => setRoute(read());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);

  return route;
}

export default function App() {
  const route = useHashRoute();
  const current = PAGES.find(page => page.route === route) ?? PAGES[0];
  const { Page } = current;

  return (
    <>
      <nav className="layout-nav" aria-label="Layouts">
        {PAGES.map(page => (
          <a
            key={page.route}
            href={`#/${page.route}`}
            aria-current={page === current ? "page" : undefined}
          >
            {page.label}
          </a>
        ))}
      </nav>
      <Suspense fallback={null}>
        <Page />
      </Suspense>
    </>
  );
}
