import { useEffect } from "react";
import { picked } from "../lib/figureSound.js";
import FigureDetails from "./FigureDetails.jsx";
import { Sheet } from "./ui/ui.jsx";

// A character's details in front of the page. Left and right step through the variants.
export default function FigureSheet({ character, variantIndex, onVariant, onClose }) {
  const count = character.variants.length;

  useEffect(() => {
    const onKeyDown = event => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      if (event.target.matches?.("input, textarea")) return;
      event.preventDefault();
      if (count > 1) onVariant((variantIndex + (event.key === "ArrowRight" ? 1 : -1) + count) % count);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [count, variantIndex, onVariant]);

  // a link to one of its sets closes the sheet
  useEffect(() => {
    window.addEventListener("hashchange", onClose);
    return () => window.removeEventListener("hashchange", onClose);
  }, [onClose]);

  useEffect(() => {
    const variant = character.variants[variantIndex];
    picked({ id: variant?.brickLinkId, name: character.name }, variant?.owned || variant?.digital);
  }, [character, variantIndex]);

  return (
    <Sheet label={character.name} onClose={onClose}>
      <FigureDetails character={character} variantIndex={variantIndex} onVariant={onVariant} />
    </Sheet>
  );
}
