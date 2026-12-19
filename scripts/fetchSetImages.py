"""Downloads BrickLink's picture of each set, for the Sets page.

The picture is kept as it comes in source_images/sets/<set id>.png (not served), and a
smaller WebP goes to assets/set_images/<set id>.webp, which is what the site shows, with
the plain background cut out. A picture of a scene (the background is not plain and light)
is left as it is.
A set that already has its WebP is skipped, so this is cheap to run again after adding
sets. Collectible-series entries (col...) are not shown as sets, so they are left out.

    python scripts/fetchSetImages.py                 every set that has no picture yet
    python scripts/fetchSetImages.py --limit 3       only the first 3 of those
    python scripts/fetchSetImages.py 9493-1 2260-1   these sets
    python scripts/fetchSetImages.py --force 9493-1  download again
    python scripts/fetchSetImages.py --rebuild       remake every WebP from the originals kept

A WebP fixed by hand is protected the same way as a figure's cutout: list its set number in
scripts/manual_cutouts.txt, and neither --force nor --rebuild will overwrite it.

The dev server needs a restart to notice a new picture.
"""
from io import BytesIO
from pathlib import Path
import argparse
import time
import urllib.error
import urllib.request

import yaml
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

from makeCutouts import manual_ids

ROOT = Path(__file__).resolve().parent.parent
SETS_FILE = ROOT / "data/sets.yaml"
ORIGINALS_DIR = ROOT / "source_images/sets"
OUT_DIR = ROOT / "assets/set_images"

PICTURE_URL = "https://img.bricklink.com/ItemImage/SN/0/{}.png"
USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"

MAX_SIZE = (800, 600)
WEBP_QUALITY = 82
PAUSE_SECONDS = 1.0

FILL_TOLERANCE = 24   # how far a pixel may differ from the background and still count as it
LIGHT_ENOUGH = 215    # a background darker than this in any channel is part of the picture
PLAIN_SHARE = 0.9     # how much of the edge must be that colour
EDGE_SOFTNESS = 0.6   # blur on the cut edge, in pixels
MARKER = (255, 0, 255)

# mostly white sets, whose own bricks the shadow clearing would eat into
KEEP_SHADOWS = {"3863-1", "8741-1"}

SHADOW_DARKEST = 200  # a shadow is no darker than this
SHADOW_TINT = 14      # nor more coloured than this (highest channel minus lowest)
SHADOW_SMOOTH = 10    # nor does it change faster than this between neighbouring pixels
PURE_WHITE = 253
GAP_SIZE = 7          # a square of pure white this wide is a gap in the model
SLIVER_SIZE = 5       # pale remains narrower than this are cleared too


def save_webp(img: Image.Image, set_id: str) -> Path:
    img = remove_background(img, keep_shadows=set_id in KEEP_SHADOWS)
    img.thumbnail(MAX_SIZE, Image.LANCZOS)
    out_path = OUT_DIR / f"{set_id}.webp"
    img.save(out_path, "WEBP", quality=WEBP_QUALITY, method=6)
    return out_path


def clear_shadows(flat: Image.Image, background: np.ndarray) -> np.ndarray:
    """Adds to the background the soft shadows under a model and the gaps seen through it.

    Both would show as white patches on a dark page. A shadow is light, grey and smooth, and
    is followed outwards from the background; a gap is a patch of pure white, which the
    light on a white brick does not make this large.
    """
    rgb = np.array(flat).astype(int)
    grey = flat.convert("L")
    spread = np.array(grey.filter(ImageFilter.MaxFilter(3))).astype(int) - np.array(grey.filter(ImageFilter.MinFilter(3)))
    shadow = (rgb.min(axis=2) >= SHADOW_DARKEST) & (np.ptp(rgb, axis=2) <= SHADOW_TINT) & (spread <= SHADOW_SMOOTH)

    pure = Image.fromarray(np.where(rgb.min(axis=2) >= PURE_WHITE, 255, 0).astype(np.uint8))
    gaps = np.array(pure.filter(ImageFilter.MinFilter(GAP_SIZE))) > 0

    mask = background | gaps
    while True:
        near = mask.copy()
        near[1:] |= mask[:-1]
        near[:-1] |= mask[1:]
        near[:, 1:] |= mask[:, :-1]
        near[:, :-1] |= mask[:, 1:]
        grown = mask | (near & (shadow | (rgb.min(axis=2) >= PURE_WHITE)))
        if np.array_equal(grown, mask):
            break
        mask = grown

    # the edge of a shadow is left behind as thin pale lines
    kept = Image.fromarray(np.where(mask, 0, 255).astype(np.uint8))
    solid = np.array(kept.filter(ImageFilter.MinFilter(SLIVER_SIZE)).filter(ImageFilter.MaxFilter(SLIVER_SIZE))) > 0
    pale = (rgb.min(axis=2) >= SHADOW_DARKEST) & (np.ptp(rgb, axis=2) <= SHADOW_TINT)
    return mask | (pale & ~solid)


def remove_background(img: Image.Image, keep_shadows: bool = False) -> Image.Image:
    """Makes the plain background transparent and trims what is left to its edges.

    The fill starts outside the picture and works inwards, so white parts of a model stay
    unless they touch the background with no edge between them.
    """
    flat = Image.new("RGB", img.size, "white")
    flat.paste(img, mask=img.getchannel("A"))

    pixels = np.array(flat).astype(int)
    border = np.concatenate([pixels[0], pixels[-1], pixels[:, 0], pixels[:, -1]])
    colour = np.median(border, axis=0)
    plain = np.mean(np.abs(border - colour).sum(axis=1) <= FILL_TOLERANCE)
    if colour.min() < LIGHT_ENOUGH or plain < PLAIN_SHARE:
        return flat.convert("RGBA")

    # a frame of the background colour joins every stretch of background touching an edge
    framed = ImageOps.expand(flat, border=1, fill=tuple(int(value) for value in colour))
    ImageDraw.floodfill(framed, (0, 0), MARKER, thresh=FILL_TOLERANCE)
    background = np.all(np.array(framed)[1:-1, 1:-1] == MARKER, axis=2)
    if not keep_shadows:
        background = clear_shadows(flat, background)

    alpha = Image.fromarray(np.where(background, 0, 255).astype(np.uint8))
    cut = flat.convert("RGBA")
    cut.putalpha(alpha.filter(ImageFilter.GaussianBlur(EDGE_SOFTNESS)))
    box = cut.getchannel("A").getbbox()
    return cut.crop(box) if box else flat.convert("RGBA")


def download(set_id: str) -> bytes:
    request = urllib.request.Request(PICTURE_URL.format(set_id), headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=30) as response:
        return response.read()


def main():
    parser = argparse.ArgumentParser(description="Download set pictures from BrickLink.")
    parser.add_argument("ids", nargs="*", help="set numbers; all sets without a picture if none")
    parser.add_argument("--limit", type=int, help="stop after this many")
    parser.add_argument("--force", action="store_true", help="download even if already there")
    parser.add_argument("--rebuild", action="store_true", help="remake the WebPs from the kept originals")
    args = parser.parse_args()

    sets = yaml.safe_load(SETS_FILE.read_text(encoding="utf-8")) or []
    known = [str(each["id"]) for each in sets if not str(each["id"]).lower().startswith("col")]
    unknown = [each for each in args.ids if each not in known]
    if unknown:
        parser.error(f"not in data/sets.yaml: {', '.join(unknown)}")

    # fixed by hand, so never written over; one that has been deleted is made again
    protected = {each for each in manual_ids() if (OUT_DIR / f"{each}.webp").exists()}
    kept = [each for each in (args.ids or known) if each in protected]
    if kept and (args.rebuild or args.force):
        print(f"Kept {len(kept)} manually edited: {', '.join(kept)}")

    if args.rebuild:
        OUT_DIR.mkdir(parents=True, exist_ok=True)
        rebuilt = 0
        for set_id in args.ids or known:
            if set_id in protected:
                continue
            original = next(ORIGINALS_DIR.glob(f"{set_id}.*"), None)
            if original:
                save_webp(Image.open(original).convert("RGBA"), set_id)
                rebuilt += 1
        print(f"Rebuilt {rebuilt} set pictures.")
        return

    wanted = [
        each for each in (args.ids or known)
        if each not in protected and (args.force or not (OUT_DIR / f"{each}.webp").exists())
    ]
    if args.limit is not None:
        wanted = wanted[: args.limit]

    ORIGINALS_DIR.mkdir(parents=True, exist_ok=True)
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    failed = []
    for index, set_id in enumerate(wanted):
        if index:
            time.sleep(PAUSE_SECONDS)
        try:
            data = download(set_id)
            img = Image.open(BytesIO(data))
            extension = {"JPEG": "jpg"}.get(img.format, img.format.lower())
            img = img.convert("RGBA")
        except (urllib.error.URLError, OSError) as error:
            print(f"{set_id}  failed: {error}")
            failed.append(set_id)
            continue

        (ORIGINALS_DIR / f"{set_id}.{extension}").write_bytes(data)
        out_path = save_webp(img, set_id)
        print(f"{set_id}  {len(data) / 1024:.0f} KB -> {out_path.stat().st_size / 1024:.0f} KB")

    print(f"Saved {len(wanted) - len(failed)} of {len(wanted)} set pictures.")
    if failed:
        print(f"No picture for: {', '.join(failed)}")


if __name__ == "__main__":
    main()
