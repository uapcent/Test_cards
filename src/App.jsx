import { Suspense, lazy, useEffect, useLayoutEffect } from "react";
import TopBar from "./components/TopBar.jsx";
import { minikits } from "./data/minikits.js";
import { useRoute } from "./lib/router.js";
import { startUiSounds } from "./lib/uiSound.js";
import CollectionPage from "./pages/collection/CollectionPage.jsx";
import PacksPage from "./pages/packs/PacksPage.jsx";
import AlbumPage from "./pages/packs/AlbumPage.jsx";
import RosterPage from "./pages/packs/RosterPage.jsx";
import SetsPage from "./pages/SetsPage.jsx";
import VersusPage from "./pages/VersusPage.jsx";

// These are loaded only when opened, since nothing else needs their code
const BattlePage = lazy(() => import("./pages/battle/BattlePage.jsx"));
const CreatorPage = lazy(() => import("./pages/creator/CreatorPage.jsx"));
const MinikitsPage = lazy(() => import("./pages/minikits/MinikitsPage.jsx"));

const PAGES = {
  collection: CollectionPage,
  sets: SetsPage,
  packs: PacksPage,
  roster: RosterPage,
  album: AlbumPage,
  ...(minikits.length > 0 ? { minikits: MinikitsPage } : {}),
  versus: VersusPage,
  battle: BattlePage,
  creator: CreatorPage
};

// Local tools for the owner, NOT part of the site: the card editor, the page that registers
// new figures, the ones that check the collection, the sets, the rarities and the 3D figures,
// and the test arena of the tactics game. They are added only when import.meta.env.DEV is true;
// Vite turns that into `false` in a build and drops the dead branch, so they (and the YAML
// library they need) are never shipped.
const WORKSHOP = [];
if (import.meta.env.DEV) {
  WORKSHOP.push(
    { route: "card-editor", label: "Card editor", Page: lazy(() => import("./pages/editor/CardEditorPage.jsx")) },
    { route: "register", label: "Register", Page: lazy(() => import("./pages/editor/RegisterPage.jsx")) },
    { route: "check", label: "Check", Page: lazy(() => import("./pages/editor/CheckPage.jsx")) },
    { route: "review-sets", label: "Review sets", Page: lazy(() => import("./pages/editor/ReviewSetsPage.jsx")) },
    { route: "rarity", label: "Rarity", Page: lazy(() => import("./pages/editor/rarity/RarityPage.jsx")) },
    { route: "figures-3d", label: "3D figures", Page: lazy(() => import("./pages/editor/figures3d/Figures3dPage.jsx")) },
    { route: "compare-3d", label: "Compare 3D", Page: lazy(() => import("./pages/editor/compare3d/ComparePage.jsx")) },
    { route: "compare-speed", label: "Compare speed", Page: lazy(() => import("./pages/editor/speed/SpeedPage.jsx")) },
    { route: "arena", label: "Arena", Page: lazy(() => import("./pages/arena/ArenaPage.jsx")) }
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
