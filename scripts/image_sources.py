"""Finding the full-size originals in source_images/, shared by makeCutouts.py and
optimizeImages.py so both pick the same file for an image ID."""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent.parent
SOURCE_DIR = ROOT / "source_images"
SUPPORTED_EXTS = {".png", ".jpg", ".jpeg", ".webp"}


def clean_stem(stem: str) -> str:
    """The image ID from a file name: "sw0812.original.png" -> "sw0812"."""
    return re.sub(r"original", "", stem, flags=re.IGNORECASE).rstrip("._-")


def find_sources() -> dict[str, Path]:
    """The biggest original for each image ID."""
    sources: dict[str, Path] = {}
    for path in SOURCE_DIR.iterdir():
        if not path.is_file() or path.suffix.lower() not in SUPPORTED_EXTS:
            continue
        key = clean_stem(path.stem)
        if key not in sources or path.stat().st_size > sources[key].stat().st_size:
            sources[key] = path
    return sources
