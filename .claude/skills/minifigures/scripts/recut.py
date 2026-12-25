"""Cuts one figure out again, for when scripts/makeCutouts.py ate white parts of it or left
background behind. Shows the result; only --save puts it in place.

    py .claude/skills/minifigures/scripts/recut.py sw0812 preview.png
    py ... sw0812 preview.png --tolerance 14          white parts eaten: lower than the usual 36
    py ... sw0812 preview.png --seal 3                the background leaks in through a gap: closes
                                                      gaps up to about twice this many pixels
    py ... sw0812 preview.png --keep 120,300,180,420  this box (left, top, right, bottom, in the
                                                      original's pixels) belongs to the figure
    py ... sw0812 preview.png --hole 210,90,230,120   white seen through the figure: takes away what
                                                      is background colour in this box
    py ... sw0812 preview.png --drop 460,140,590,290  not the figure: a spare head next to it
    py ... sw0812 preview.png --tolerance 14 --save   the same, put in place

The preview has the original with its pixels marked, today's cutout and the new one, on
magenta, where a missing white part shows at once. --keep, --hole and --drop can be given more than once.
"""
import argparse
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[4]
sys.path.insert(0, str(ROOT / "scripts"))
from image_sources import find_sources  # noqa: E402
from makeCutouts import EDGE_SOFTNESS, FILL_TOLERANCE, MANUAL_LIST, MAX_HEIGHT, OUT_DIR, WEBP_QUALITY, manual_ids  # noqa: E402

BEHIND = (255, 0, 200)
SPECK = 0.004  # a loose piece smaller than this share of the figure is not part of it
box = lambda text: [int(each) for each in text.split(",")]


def cut(original, options):
    rgb = np.array(original.convert("RGB")).astype(int)
    if original.mode in ("RGBA", "LA", "P"):
        # one that comes cut out already is put back on white, or its hidden pixels would show
        layered = original.convert("RGBA")
        white = Image.new("RGBA", original.size, "white")
        rgb = np.array(Image.alpha_composite(white, layered).convert("RGB")).astype(int)
    corners = [(0, 0), (0, -1), (-1, 0), (-1, -1)]
    like_background = np.zeros(rgb.shape[:2], bool)
    for y, x in corners:
        like_background |= np.abs(rgb - rgb[y, x]).sum(2) <= options.tolerance
    # a frame round it, so that all of the outside is one area, wide enough to get past a
    # figure that touches the edge of the picture with the gaps closed
    frame = 2 * options.seal + 2
    open_area = np.pad(like_background, frame, constant_values=True)
    if options.seal:
        outside = from_corner(ndimage.distance_transform_edt(open_area) > options.seal)
        # and back out to the edge it was kept away from
        outside = ndimage.binary_dilation(outside, iterations=options.seal + 1, mask=open_area)
    else:
        outside = from_corner(open_area)
    background = outside[frame:-frame, frame:-frame]
    for left, top, right, bottom in options.hole:
        background[top:bottom, left:right] |= like_background[top:bottom, left:right]
    for left, top, right, bottom in options.drop:
        background[top:bottom, left:right] = True
    for left, top, right, bottom in options.keep:
        background[top:bottom, left:right] = False
    # specks of shadow that the background left behind
    pieces, _ = ndimage.label(~background)
    sizes = np.bincount(pieces.ravel())
    sizes[0] = 0
    background |= (sizes < SPECK * sizes.max())[pieces]
    alpha = Image.fromarray(np.where(background, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(EDGE_SOFTNESS))
    figure = Image.fromarray(rgb.astype(np.uint8)).convert("RGBA")
    figure.putalpha(alpha)
    edges = alpha.getbbox()
    if edges is None:
        sys.exit("Nothing is left of the figure: lower the tolerance.")
    figure = figure.crop(edges)
    if figure.height > MAX_HEIGHT:
        figure = figure.resize((round(figure.width * MAX_HEIGHT / figure.height), MAX_HEIGHT), Image.LANCZOS)
    return figure


def from_corner(area):
    areas, _ = ndimage.label(area)
    return areas == areas[0, 0] if area[0, 0] else np.zeros_like(area)


def preview(original, today, new, path):
    height = 760
    pictures = []
    for number, picture in enumerate([original, today, new]):
        if picture is None:
            continue
        picture = picture.convert("RGBA")
        scale = height / picture.height
        size = (round(picture.width * scale), height)
        sheet = Image.new("RGBA", size, "white" if number == 0 else BEHIND)
        sheet.alpha_composite(picture.resize(size, Image.LANCZOS))
        if number == 0:
            draw = ImageDraw.Draw(sheet)
            for at in range(0, max(picture.size), 100):
                draw.line([(at * scale, 0), (at * scale, height)], fill=(0, 120, 255, 255))
                draw.line([(0, at * scale), (size[0], at * scale)], fill=(0, 120, 255, 255))
                draw.text((at * scale + 2, 1), str(at), fill="red")
                draw.text((2, at * scale + 1), str(at), fill="red")
        pictures.append(sheet)
    whole = Image.new("RGB", (sum(each.width for each in pictures) + 12 * (len(pictures) - 1), height), "black")
    left = 0
    for each in pictures:
        whole.paste(each.convert("RGB"), (left, 0))
        left += each.width + 12
    whole.save(path)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("id")
    parser.add_argument("preview", help="where to write the comparison, outside the project")
    parser.add_argument("--tolerance", type=int, default=FILL_TOLERANCE)
    parser.add_argument("--seal", type=int, default=0)
    parser.add_argument("--keep", type=box, action="append", default=[])
    parser.add_argument("--hole", type=box, action="append", default=[])
    parser.add_argument("--drop", type=box, action="append", default=[])
    parser.add_argument("--save", action="store_true")
    options = parser.parse_args()

    source = find_sources().get(options.id)
    if source is None:
        sys.exit(f"source_images/ has no picture of {options.id}.")
    original = Image.open(source)
    place = OUT_DIR / f"{options.id}.webp"
    today = Image.open(place).copy() if place.exists() else None
    new = cut(original, options)
    preview(original, today, new, options.preview)
    print(f"{source.name}, {original.width} x {original.height}: comparison in {options.preview}")
    if not options.save:
        return
    new.save(place, "WEBP", quality=WEBP_QUALITY, method=6)
    # or making all cutouts again would undo it
    if options.id not in manual_ids():
        text = MANUAL_LIST.read_text(encoding="utf-8")
        with open(MANUAL_LIST, "a", encoding="utf-8", newline="") as listed:
            listed.write(("" if text.endswith("\n") else "\n") + options.id + "\n")
    subprocess.run([sys.executable, str(ROOT / "scripts/optimizeImages.py"), options.id], check=True)


if __name__ == "__main__":
    main()
