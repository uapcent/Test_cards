import { Suspense, lazy, useEffect, useLayoutEffect } from "react";
import TopBar from "./components/TopBar.jsx";
import { useRoute } from "./lib/router.js";
import { startUiSounds } from "./lib/uiSound.js";
import CollectionPage from "./pages/collection/CollectionPage.jsx";
import PacksPage from "./pages/packs/PacksPage.jsx";
import AlbumPage from "./pages/packs/AlbumPage.jsx";
import RosterPage from "./pages/packs/RosterPage.jsx";
import SetsPage from "./pages/SetsPage.jsx";
import VersusPage from "./pages/VersusPage.jsx";

// The battle prototype is loaded only when opened, since nothing else needs its code
const BattlePage = lazy(() => import("./pages/battle/BattlePage.jsx"));

const PAGES = {
  collection: CollectionPage,
  sets: SetsPage,
  packs: PacksPage,
  roster: RosterPage,
  album: AlbumPage,
  versus: VersusPage,
  battle: BattlePage
};

// Local tools for the owner, NOT part of the site: the card editor, the page that registers
// new figures, the one that checks the collection and the one that reviews the sets. They
// are added only when import.meta.env.DEV is true; Vite turns that into `false` in a build
// and drops the dead branch, so they (and the YAML library they need) are never shipped.
// The last three are the pages the Collection replaces, kept to compare until it is approved.
const WORKSHOP = [];
if (import.meta.env.DEV) {
  WORKSHOP.push(
    { route: "card-editor", label: "Card editor", Page: lazy(() => import("./pages/editor/CardEditorPage.jsx")) },
    { route: "register", label: "Register", Page: lazy(() => import("./pages/editor/RegisterPage.jsx")) },
    { route: "check", label: "Check", Page: lazy(() => import("./pages/editor/CheckPage.jsx")) },
    { route: "review-sets", label: "Review sets", Page: lazy(() => import("./pages/editor/ReviewSetsPage.jsx")) },
    { route: "old-tokens", label: "Old Tokens page", Page: lazy(() => import("./pages/TokensPage.jsx")) },
    { route: "old-showcase", label: "Old Showcase page", Page: lazy(() => import("./pages/ShowcasePage.jsx")) },
    { route: "old-classic", label: "Old Classic page", Page: lazy(() => import("./pages/ClassicPage.jsx")) }
  );
}

export default function App() {
  const { route, enter } = useRoute();
  const tool = WORKSHOP.find(page => page.route === route);
  const shown = tool || PAGES[route] ? route : "collection";
  const Page = tool?.Page ?? PAGES[shown];

  useEffect(startUiSounds, []);
  // a new page starts at its top
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [shown]);

  return (
    <>
      <TopBar route={shown} workshop={WORKSHOP} />
      <div key={shown} className={enter}>
        <Suspense fallback={null}>
          <Page />
        </Suspense>
      </div>
    </>
  );
}
