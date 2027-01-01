"""Builds the 3D figures in assets/figures_3d/ from what fetchFigures3d.js collected in figures-3d/.

  python scripts/buildFigures3d.py [ids...]
  python scripts/buildFigures3d.py --textures ids...   only writes their prints as pictures
  python scripts/buildFigures3d.py --items             what they hold, into items/, from held-plan.json
  python scripts/buildFigures3d.py --minikits          the minikits, into minikits/, from minikit-plan.json
  python scripts/buildFigures3d.py --canisters         the canisters, into canisters/, from canister-plan.json

Run through `npm run figures-3d`, which fetches first. Each figure becomes one .glb file:
a tree of named bones (torso, head, armR, handR, legR...) with loose parts such as hair as nodes of their own (head-1),
so that the site can pose it. The index.json beside them says how each one turned out. LDraw
measures in units of 0.4 mm with y pointing down and the face looking to -z; a .glb has y
up and the face to +z, and here 40 LDraw units are 1. See docs/figures-3d.md.
"""
import glob
import hashlib
import io
import json
import math
import os
import re
import struct
import sys
from multiprocessing import Pool

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage, optimize

import holding
import hoses
import minikits
import weaves
from models import model_names, remove_model, write_model

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "figures-3d")
OUT = os.path.join(ROOT, "..", "assets", "figures_3d")
SHEETS = os.path.join(ROOT, "textures")
# prints corrected by hand: 973pb1234c01-1.png is the front of that torso, -2 its back
FIXED = os.path.join(ROOT, "..", "source_images", "figures_3d")
# parts LDraw lacks, drawn by us
DRAWN = os.path.join(ROOT, "..", "scripts", "figures3d-parts")
SCALE = 1 / 40
FLIP = np.diag([1.0, -1.0, -1.0])  # LDraw's axes to glTF's


# ---------- matrices ----------
def move(x, y, z):
    m = np.eye(4)
    m[:3, 3] = (x, y, z)
    return m


def turn(axis, degrees):
    a = math.radians(degrees)
    c, s = math.cos(a), math.sin(a)
    m = np.eye(4)
    i, j = {"x": (1, 2), "y": (2, 0), "z": (0, 1)}[axis]
    m[i, i] = m[j, j] = c
    m[i, j], m[j, i] = -s, s
    return m


def placing(fix):
    """Where a correction puts a part: turned about x, y and z, then moved"""
    x, y, z = fix.get("turn", [0, 0, 0])
    return move(*fix.get("move", [0, 0, 0])) @ turn("z", z) @ turn("y", y) @ turn("x", x)


def placed(position, rotation):
    m = move(*position)
    m[:3, :3] = np.array(rotation, float).reshape(3, 3)
    return m


# How a minifigure goes together, each bone inside its parent. The arms and hands are the
# matrices LDraw's own assembled torsos use.
ARM_R = placed((-15.57, 8.91, 0), (0.985495, -0.169703, 0, 0.169703, 0.985495, 0, 0, 0, 1))
ARM_L = placed((15.47, 8.88, 0), (0.985328, 0.170671, 0, -0.170671, 0.985328, 0, 0, 0, 1))
HAND_R = placed((-23.73, 26.78, -9.5), (0.991565, 0.048984, 0.119998, 0.048984, 0.715542, -0.69685, -0.119998, 0.69685, 0.707107))
HAND_L = placed((23.64, 26.74, -10), (0.991482, 0.04898, -0.120682, -0.119745, 0.707266, -0.696732, 0.051229, 0.705249, 0.707107))
MINIFIGURE = {
    "torso": (None, np.eye(4)),
    "head": ("torso", move(0, -24, 0)),
    "armR": ("torso", ARM_R),
    "armL": ("torso", ARM_L),
    "handR": ("armR", np.linalg.inv(ARM_R) @ HAND_R),
    "handL": ("armL", np.linalg.inv(ARM_L) @ HAND_L),
    "hips": ("torso", move(0, 32, 0)),
    "legR": ("hips", move(0, 12, 0)),
    "legL": ("hips", move(0, 12, 0)),
}
# a skeleton's arms and legs clip onto bars at the ends of its rib cage
SKELETON = {
    "torso": (None, np.eye(4)),
    "head": ("torso", move(0, -24, 0)),
    "armR": ("torso", move(-20, 6, 0)),
    "armL": ("torso", move(20, 6, 0)),
    # held out behind the first pair
    "armR2": ("torso", move(-22, 6, 3) @ turn("z", 38) @ turn("x", 25)),
    "armL2": ("torso", move(22, 6, 3) @ turn("z", -38) @ turn("x", 25)),
    "hips": ("torso", move(0, 32, 0)),
    "legR": ("hips", move(-10, 12, 0)),
    "legL": ("hips", move(10, 12, 0)),
}
# Samukai's second pair hangs from the armour round his neck, above the first
HIGHER_ARMS = {
    **SKELETON,
    "armR2": ("torso", move(-25.2, -15.6, 0.3) @ turn("z", 38) @ turn("x", 8)),
    "armL2": ("torso", move(25.2, -15.6, 0.3) @ turn("z", -38) @ turn("x", 8)),
}

# a second torso on top of the first, with arms of its own: those have the hands that hold things, and
# the pair of the lower torso follows them
HIGHER = 24
TWO_TORSOS = {
    **MINIFIGURE,
    "armR": ("torso", move(0, -HIGHER, 0) @ ARM_R),
    "armL": ("torso", move(0, -HIGHER, 0) @ ARM_L),
    "armR2": ("torso", ARM_R),
    "armL2": ("torso", ARM_L),
}

def general():
    """General Grievous: every joint is a clip on a round bar, and each second arm is clipped round the upper arm of
    the first. The bars are where LDraw's parts have them: 87566 is the body, 87568 an arm and 87569 a leg. His hands
    are the clips at the end of the arms, so their bones have no shape and only hold things."""
    # from the bar an arm is on to the elbow, and to the hole of its hand
    elbow, hole = np.array([0, 18.2, -15]), move(0, 18.2, -40)
    # the middle of the round part of the upper arm, and which way that goes
    middle, along = (0, 10.44, -8.6), np.array([0, 0.7716, -0.6361])
    bones = {"torso": (None, np.eye(4)), "head": ("torso", move(0, -26, 0))}
    for side, out in (("R", -1), ("L", 1)):
        # the bar of a shoulder goes up a little; at rest the forearm hangs down, with the elbow behind
        bones[f"arm{side}"] = ("torso", move(out * 19.95, -19.56, 0) @ turn("z", -out * 11.47) @ turn("x", 90))
        # the white side of the second arm is in front, its elbow far out and its forearm down
        x = -out * along
        first = np.array([1.0, 0, 0])
        second = np.cross(x, first)
        down = np.array([0, -0.6361, -0.7716])
        goal = out * math.cos(math.radians(18)) * first + math.sin(math.radians(18)) * down
        angle = math.atan2(goal @ second, goal @ first) - math.atan2(elbow[2], elbow[1])
        y = math.cos(angle) * first + math.sin(angle) * second
        bones[f"arm{side}2"] = (f"arm{side}", placed(middle, np.stack([x, y, np.cross(x, y)], 1)))
    for side in "RL":
        bones[f"hand{side}"] = (f"arm{side}", hole)
        # what it holds points away from the body
        bones[f"hand{side}2"] = (f"arm{side}2", hole @ turn("z", 180))
    bones["hips"] = ("torso", move(0, 14, 0))
    bones["legR"], bones["legL"] = ("hips", move(-10, 0, 0)), ("hips", move(10, 0, 0))
    return bones


GENERAL = general()

# built from bricks: one block, that comes apart brick by brick
BRICKS = {"torso": (None, np.eye(4))}


# ---------- reading LDraw ----------
FILES = {}


def read(name):
    name = name.replace("\\", "/").lower()
    if name not in FILES:
        FILES[name] = None
        for folder in (DRAWN, os.path.join(ROOT, "ldraw", "parts"), os.path.join(ROOT, "ldraw", "p")):
            path = os.path.join(folder, name)
            if os.path.isfile(path):
                with open(path, encoding="utf8", errors="ignore") as f:
                    FILES[name] = f.read().splitlines()
                break
    return FILES[name]


def author(name):
    for line in (read(name) or [])[:12]:
        if line.startswith("0 Author:"):
            return re.sub(r"\s*\[.*", "", line[9:]).strip()
    return None


# the colours that shine like a mirror, once read_colours has been there
CHROME = set()
# the colours of cloth, which does not shine at all
CLOTH = set()


def read_colours():
    """LDraw's colour numbers -> (r, g, b, alpha)"""
    colours = {}
    with open(os.path.join(ROOT, "ldraw", "LDConfig.ldr"), encoding="utf8", errors="ignore") as f:
        for line in f:
            m = re.search(r"!COLOUR\s+\S+\s+CODE\s+(\d+)\s+VALUE\s+#(\w{6})", line)
            if m:
                alpha = re.search(r"ALPHA\s+(\d+)", line)
                rgb = [int(m[2][i : i + 2], 16) / 255 for i in (0, 2, 4)]
                # what glows in the dark is a little see-through here, and what is behind it would show
                clear = int(alpha[1]) / 255 if alpha else 1.0
                colours[int(m[1])] = (*rgb, clear if clear < 0.9 else 1.0)
                if re.search(r"\bCHROME\b", line):
                    if any(np.allclose(rgb, other[:3]) for number, other in colours.items() if number != int(m[1])):
                        # chrome is told by its value, and chrome black has that of plain black: a hair's breadth apart
                        rgb[0] += 1 / 255
                        colours[int(m[1])] = (*rgb, 1.0)
                    CHROME.add(tuple(np.round(rgb, 4)))
    # LDraw's cloth has the number of its colour plus 20000, and not every colour has one. Told by its value too, so a hair's
    # breadth from the plastic one
    for number, (r, g, b, alpha) in list(colours.items()):
        if number < 1000 and alpha == 1 and number not in (16, 24):
            shade = (r, g, b + (1 if b < 0.5 else -1) / 255)
            colours[20000 + number] = (*shade, 1.0)
            CLOTH.add(tuple(np.round(shade, 4)))
    taken = {tuple(np.round(colour[:3], 4)) for number, colour in colours.items() if number < 20000}
    CLOTH.difference_update(taken)
    return colours


def collect(name, colour, matrix, out, palette, flipped=False, depth=0):
    """Adds every triangle of a file, and of the files it is built from, to out"""
    lines = read(name)
    if lines is None:
        out["missing"].add(name)
        return
    out["authors"].add(author(name))
    clockwise = flipped
    invert_next = False
    for line in lines:
        fields = line.split()
        if not fields:
            continue
        kind = fields[0]
        if kind == "0":
            if len(fields) > 2 and fields[1] == "BFC":
                if "INVERTNEXT" in fields:
                    invert_next = True
                elif "CW" in fields:
                    clockwise = not flipped
                elif "CCW" in fields:
                    clockwise = flipped
            continue
        if kind not in "134" or len(kind) != 1:
            continue
        code = int(fields[1], 0) if fields[1].isdigit() or fields[1].startswith("0x") else 16
        own = colour if code in (16, 24) else palette.get(code, colour)
        if code >> 24 == 2:  # LDraw's way to give an exact colour: 0x2RRGGBB
            own = (*(((code >> shift) & 255) / 255 for shift in (16, 8, 0)), 1.0)
        if kind == "1":
            values = [float(v) for v in fields[2:14]]
            inner = placed(values[:3], values[3:])
            mirrored = np.linalg.det(inner[:3, :3]) < 0
            if depth < 12:
                collect(" ".join(fields[14:]), own, matrix @ inner, out, palette, flipped ^ mirrored ^ invert_next, depth + 1)
            invert_next = False
            continue
        corners = 3 if kind == "3" else 4
        points = np.array([float(v) for v in fields[2 : 2 + 3 * corners]]).reshape(corners, 3)
        points = points @ matrix[:3, :3].T + matrix[:3, 3]
        for a, b, c in ((0, 1, 2), (0, 2, 3))[: corners - 2]:
            out["corners"].append(points[[a, c, b]] if clockwise else points[[a, b, c]])
            out["colours"].append(own)


def load_part(name, colour, palette):
    out = {"corners": [], "colours": [], "missing": set(), "authors": set()}
    collect(name, colour, np.eye(4), out, palette)
    corners = np.array(out["corners"]).reshape(-1, 3, 3)
    colours = np.array(out["colours"]).reshape(-1, 4)
    flat = np.linalg.norm(np.cross(corners[:, 1] - corners[:, 0], corners[:, 2] - corners[:, 0]), axis=1) > 1e-6
    return corners[flat], colours[flat], out["missing"], out["authors"] - {None, ""}


def cut_level(corners, colours, level):
    """The same shape, with no triangle on both sides of a height"""
    done, own = [], []
    for triangle, colour in zip(corners, colours):
        over = triangle[:, 1] > level + 1e-6
        under = triangle[:, 1] < level - 1e-6
        if not over.any() or not under.any():
            pieces = [triangle]
        else:
            sides = ([], [])
            for k in range(3):
                a, b = triangle[k], triangle[(k + 1) % 3]
                for side, there in zip(sides, (a[1] >= level, a[1] <= level)):
                    if there:
                        side.append(a)
                if (a[1] - level) * (b[1] - level) < 0:
                    middle = a + (b - a) * (level - a[1]) / (b[1] - a[1])
                    sides[0].append(middle)
                    sides[1].append(middle)
            pieces = [np.array([side[0], side[k], side[k + 1]]) for side in sides for k in range(1, len(side) - 1)]
        done += pieces
        own += [colour] * len(pieces)
    return np.array(done), np.array(own)


def smooth_normals(corners):
    """A normal per corner: faces that meet there are averaged, unless the edge is sharp"""
    cross = np.cross(corners[:, 1] - corners[:, 0], corners[:, 2] - corners[:, 0])
    area = np.linalg.norm(cross, axis=1, keepdims=True)
    unit = cross / (area + 1e-9)
    keys = np.round(corners.reshape(-1, 3) / 0.08).astype(np.int64)
    _, inverse = np.unique(keys, axis=0, return_inverse=True)
    inverse = inverse.ravel()
    order = np.argsort(inverse)
    normals = np.repeat(unit, 3, 0)
    for group in np.split(order, np.where(np.diff(inverse[order]))[0] + 1):
        if len(group) < 2 or len(group) > 120:
            continue
        faces = group // 3
        together = (unit[faces] @ unit[faces].T) > 0.72
        total = together @ (unit[faces] * np.clip(area[faces], 0.05, 8))
        length = np.linalg.norm(total, axis=1, keepdims=True)
        normals[group] = np.where(length > 1e-6, total / (length + 1e-9), unit[faces])
    return normals.reshape(-1, 3, 3)


# ---------- prints, from BrickLink's photos ----------
def by_white(limit):
    """What is darker than an (almost) white background"""
    return lambda rgb, colour: rgb.min(2) < limit


def by_edges(rgb, colour):
    """What cannot be reached from the picture's border without crossing an edge"""
    edges = sum(ndimage.gaussian_gradient_magnitude(rgb[..., k], 1.0) for k in range(3))
    areas, _ = ndimage.label(edges < 0.035)
    return ndimage.binary_opening(~ndimage.binary_dilation(np.isin(areas, border(areas)), iterations=2), iterations=2)


def by_colour(rgb, colour):
    """What has the part's hue, for a bright part on a grey background"""
    own = np.array(colour[:3]) - np.mean(colour[:3])
    strength = np.linalg.norm(own)
    if strength < 0.25:
        return np.zeros(rgb.shape[:2], bool)
    tint = rgb - rgb.mean(2, keepdims=True)
    size = np.linalg.norm(tint, axis=2)
    same = (tint @ own) / (size * strength + 1e-9) > 0.85
    return ndimage.binary_opening(same & (size > strength * 0.3), iterations=2)


def by_rows(rgb, colour):
    """What differs from both ends of its row, for a white part on light grey"""
    ends = np.concatenate([rgb[:, :8], rgb[:, -8:]], 1).mean(1, keepdims=True)
    return ndimage.binary_opening(np.abs(rgb - ends).max(2) > 0.06, iterations=2)


def by_shade(limit):
    """What has another colour than the background, or is much darker: a shadow is neither"""

    def separate(rgb, colour):
        height, width = rgb.shape[:2]
        down, across = np.mgrid[0:height, 0:width]
        around = np.zeros((height, width), bool)
        around[:6] = around[-6:] = around[:, :6] = around[:, -6:] = True
        # the light is seldom even: a background that changes slowly from side to side
        terms = np.stack([np.ones((height, width)), across / width, down / height, (across / width) ** 2, (down / height) ** 2], -1)
        light = np.clip(terms @ np.linalg.lstsq(terms[around], rgb[around], rcond=None)[0], 0.1, 1)
        share = rgb / light
        tint = np.abs(share - share.mean(2, keepdims=True)).max(2)
        solid = ndimage.binary_closing((tint > 0.09) | (share.mean(2) < limit), iterations=2)
        return ndimage.binary_opening(solid, iterations=2)

    return separate


# No one way of telling a part from its background suits every photo: some have shadows,
# some show a white part on white, one a head on a baseplate
SEPARATORS = [by_white(0.93), by_edges, by_white(0.97), by_white(0.85), by_white(0.985), by_colour, by_rows]


def open_photo(part):
    path = os.path.join(ROOT, "photos", f"{part}.png")
    if not os.path.isfile(path):
        return None
    with Image.open(path) as picture:
        rgba = np.asarray(picture.convert("RGBA"), float) / 255
    return rgba[..., :3] * rgba[..., 3:] + 1 - rgba[..., 3:]


def open_picture(figure_id):
    """The original of a figure's picture"""
    for name in (f"{figure_id}.original", figure_id):
        for path in sorted(glob.glob(os.path.join(ROOT, "..", "source_images", f"{name}.*"))):
            with Image.open(path) as picture:
                rgba = np.asarray(picture.convert("RGBA"), float) / 255
            return rgba[..., :3] * rgba[..., 3:] + 1 - rgba[..., 3:]
    raise FileNotFoundError(f"no picture of {figure_id}")


def find_shots(rgb, kind, colour, separate, bottom=None):
    """The shots in a part's photo (front, and often back beside it), each with the figure's
    outline and where the part itself starts and ends. None if this way finds nothing."""
    solid = separate(rgb, colour)
    if kind == "torso":
        # nothing checks a torso's outline afterwards, so a doubtful one is turned down here
        around = np.concatenate([solid[0], solid[-1], solid[:, 0], solid[:, -1]])
        if around.mean() > 0.12 or solid.mean() > 0.85:
            return None
    else:
        areas, count = ndimage.label(ndimage.binary_fill_holes(solid))
        if count:
            sizes = ndimage.sum(areas > 0, areas, range(1, count + 1))
            solid = np.isin(areas, 1 + np.where(sizes > max(sizes) * 0.3)[0])
        # white areas can get lost in the background; a low column is a shadow
        solid = fill_columns(solid)
        solid = solid & (solid.sum(0) > solid.sum(0).max() * 0.2)
    body = solid if kind == "legs" else solid[int(len(solid) * 0.55) :]
    columns = np.where(body.sum(0) > 3)[0]
    if len(columns) == 0:
        return None
    height, width = solid.shape
    runs = [run for run in np.split(columns, np.where(np.diff(columns) > 2)[0] + 1) if len(run) > width * 0.15]
    if kind != "legs" and len(runs) == 1 and width / height > 1.2 and len(runs[0]) > width * 0.8:
        half = len(runs[0]) // 2
        runs = [runs[0][:half], runs[0][half:]]
    shots = []
    for run in runs[: 1 if kind == "legs" else 2]:
        left, right = run[0], run[-1] + 1
        own = solid[:, left:right]
        rows = np.where(own.sum(1) > 3)[0]
        if len(rows) < 20:
            return None
        top, last, middle = rows[0], rows[-1], (right - left) / 2
        if kind == "torso":
            shoulders = [np.where(own[y])[0] for y in range(top + 1, top + max(3, int((last - top) * 0.06)))]
            if not all(len(across) for across in shoulders):
                return None
            middle = np.mean([across.mean() for across in shoulders])
        if kind in ("torso", "head"):
            # hands hang below a torso, and a small second head can float above a head:
            # the middle column has neither
            reach = int((right - left) * (0.06 if kind == "torso" else 0.08))
            column = own[:, max(0, int(middle) - reach) : int(middle) + reach].mean(1) > 0.5
            if not column.any():
                return None
            if kind == "torso":
                last = np.where(column)[0][-1]
            else:
                top = last = np.where(column)[0][-1]
                while top > 0 and column[max(0, top - 3) : top + 1].any():
                    top -= 1
                if last - top < 20:
                    return None
        shots.append({"rgb": rgb, "solid": solid, "middle": left + middle, "top": top, "bottom": bottom or last, "left": left, "right": right})
    return shots or None


def border(areas):
    """The labels that touch the picture's border"""
    return list(set(np.concatenate([areas[0], areas[-1], areas[:, 0], areas[:, -1]])) - {0})


def fill_columns(shape):
    """Fills every gap that has more of the shape above and below it"""
    return np.logical_or.accumulate(shape, 0) & np.logical_or.accumulate(shape[::-1], 0)[::-1]


def outline(points, size):
    picture = Image.new("L", size)
    draw = ImageDraw.Draw(picture)
    # its own polygon() does the same with more checks, and this is done a million times
    for triangle in points.reshape(-1, 6).tolist():
        draw.draw.draw_polygon(triangle, 1, 1)
    return np.asarray(picture) > 0


def find_skirts(rgb, colour):
    """The outlines of a skirt in its photo, by each way that finds any: first taken as a front with its
    back beside it, then as a front alone. The two can touch, and then there is little of them in between"""
    alone, pairs = [], []
    for separate in [*SEPARATORS, by_shade(0.45), by_shade(0.6)]:
        solid = ndimage.binary_fill_holes(separate(rgb, colour))
        if np.concatenate([solid[0], solid[-1], solid[:, 0], solid[:, -1]]).mean() > 0.12:
            continue
        areas, count = ndimage.label(solid)
        if not count:
            continue
        sizes = ndimage.sum(solid, areas, range(1, count + 1))
        found = [areas == 1 + each for each in np.where(sizes > max(sizes) * 0.5)[0]]
        if len(found) == 1:
            high = found[0].sum(0)
            left, right = np.where(high)[0][[0, -1]]
            middle = np.arange(left + (right - left) * 2 // 5, left + (right - left) * 3 // 5 + 1)
            cut = middle[high[middle].argmin()]
            if high[cut] < high.max() * 0.4:
                columns = np.arange(solid.shape[1])
                found = [found[0] & (columns < cut), found[0] & (columns > cut)]
        found.sort(key=lambda each: np.where(each.any(0))[0][0])
        spans = np.array([[each.any(way).sum() for way in (0, 1)] for each in found])
        if len(found) == 2 and (spans.min(0) > spans.max(0) * 0.7).all():
            pairs.append(found)
        alone.append([ndimage.binary_fill_holes(solid & (areas == 1 + sizes.argmax()))])
    # ways that find almost the same outline need only one try
    return [
        [[each for at, each in enumerate(side) if not any((each ^ other).sum() < each.sum() * 0.02 for other in side[:at])] for side in map(list, zip(*ways))]
        for ways in (pairs, alone) if ways
    ]


def find_camera(shot, corners, yaws, pitches, least=0.8, exact=False):
    """Heads and legs are photographed a little from above or the side. Tries each angle and
    keeps the one whose outline matches the photo best; None if nothing comes close. Only
    from above: from below and turned the other way, the outline is almost the same."""
    solid = shot["solid"].copy()
    solid[:, : shot["left"]] = solid[:, shot["right"] :] = False
    solid[: shot["top"]] = solid[shot["bottom"] + 1 :] = False
    rows, columns = np.where(solid.sum(1) > 3)[0], np.where(solid.sum(0) > 3)[0]
    if len(rows) < 20 or len(columns) < 20:
        return None
    y0, y1, x0, x1 = rows[0], rows[-1] + 1, columns[0], columns[-1] + 1
    height = 110
    shrink = height / (y1 - y0)
    width = int((x1 - x0) * shrink)
    wanted = np.asarray(Image.fromarray((solid[y0:y1, x0:x1] * 255).astype("uint8")).resize((width, height))) > 127
    points = corners.reshape(-1, 3)

    def closest(angles, best):
        for yaw, pitch in angles:
            rotation = (turn("x", pitch) @ turn("y", yaw))[:3, :3]
            seen = (points @ rotation.T)[:, :2]
            low, high = seen.min(0), seen.max(0)
            scale = height / (high[1] - low[1])
            own = int((high[0] - low[0]) * scale)
            if abs(own - width) > width * 0.2:
                continue
            shape = fill_columns(outline((seen - low) * scale, (max(own, width) + 2, height)))
            target = np.zeros_like(shape)
            target[:, :width] = wanted
            match = (shape & target).sum() / (shape | target).sum()
            if best is None or match > best["match"]:
                # each direction on its own, so that the edges meet the photo's
                fit = np.array([x1 - x0, y1 - y0]) / (high - low)
                best = {"match": match, "rotation": rotation, "low": low, "scale": fit, "at": (x0, y0), "angles": (yaw, pitch)}
        return best

    best = closest([(yaw, pitch) for yaw in yaws for pitch in pitches], None)
    if best:
        yaw, pitch = best["angles"]
        sideways = (-2.5, 0, 2.5) if len(yaws) > 1 else (0,)
        if not exact:
            best = closest([(yaw + a, pitch + b) for a in sideways for b in (-2.5, 0, 2.5)], best)
        # where the part is in the whole photo, without what was filled
        seen = (points @ best["rotation"].T)[:, :2]
        best["shape"] = outline(best["at"] + (seen - best["low"]) * best["scale"], solid.shape[::-1])
    return best if best and best["match"] > least else None


def plain_colour(plain, base):
    """What the part's own colour looks like in the photo. A black vest on a brown torso is close to brown too: when
    most of it turns out grey, what has the hue of the part counts instead, if there is enough of that"""
    def share(rgb):
        return rgb / (rgb.sum(-1, keepdims=True) + 1e-9)

    middle = np.median(plain, 0)
    if np.ptp(share(middle)) < 0.1 and np.ptp(share(base)) > 0.2:
        alike = np.abs(share(plain) - share(base)).max(1) < 0.16
        if alike.sum() > max(200, len(plain) * 0.06):
            middle = np.median(plain[alike], 0)
    return middle


def to_part_colour(rgb, plain, base):
    """Shifts the photo's colours so that its plain areas have the part's own. Only shades of that colour move, and
    the darker the less, so that black stays black, white boots white and other colours stay theirs"""
    middle = plain_colour(plain, base)
    shift = np.clip(base - middle, -0.2, 0.2)
    # how light it is as a shade of the plain colour, and how far it is from being one
    along = rgb @ middle / (middle @ middle + 1e-9)
    off = np.linalg.norm(rgb - along[..., None] * middle, axis=-1)
    bright = np.linalg.norm(middle)
    over = np.maximum(along - 1, 0) * bright
    # a highlight on brown is brown too, while on grey it can as well be a white print
    lighter = 0.3 + 2 * np.ptp(middle / (middle.sum() + 1e-9))
    # on a black part it is black that is plain
    dark = max(0, 0.35 - bright)
    much = np.clip((along * bright + dark) / (bright + dark), 0, 1) * np.exp(-((off / (0.13 * np.clip(along, 0.7, 1.7))) ** 2) - (over / lighter) ** 2)
    return np.clip(rgb + shift * much[..., None], 0, 1)


def print_texture(shot, colour, camera=None):
    """The photo with its background replaced by the part's colour, and its light evened out so
    that plain areas match the rest of the part"""
    outside, _ = ndimage.label(~(shot["solid"] & camera["shape"] if camera else shot["solid"]))
    inside = ~ndimage.binary_dilation(np.isin(outside, border(outside)), iterations=3)
    base = np.array(colour[:3])
    rgb = shot["rgb"].copy()
    area = np.zeros_like(inside)
    area[shot["top"] : shot["bottom"], shot["left"] : shot["right"]] = True
    plain = rgb[inside & area & (np.abs(rgb - base).max(2) < 0.28)]
    if len(plain) > 200:
        rgb = to_part_colour(rgb, plain, base)
    soft = ndimage.gaussian_filter(inside.astype(float), 0.8)[..., None]
    return rgb * soft + base * (1 - soft)


def even_light(shot, colour):
    """The shot with its plain places all as light as the part's colour: a face half in shadow would look dirty
    beside the one in front"""
    rgb, base = shot["rgb"], np.array(colour[:3])
    share = rgb / (rgb.sum(2, keepdims=True) + 1e-9)
    plain = shot["solid"] & (np.abs(share - base / base.sum()).max(2) < 0.07) & (rgb.max(2) > base.max() * 0.45)
    # lines and eyes are narrower than this, and shadows wider
    wide = (shot["bottom"] - shot["top"]) * 0.07
    known = sum(ndimage.gaussian_filter(plain.astype(float), wide * times) * much for times, much in ((1, 1), (3, 1e-2)))
    light = np.stack([sum(ndimage.gaussian_filter(np.where(plain, rgb[..., k], 0), wide * times) * much for times, much in ((1, 1), (3, 1e-2))) for k in range(3)], -1)
    return {**shot, "rgb": np.clip(rgb * np.clip(base / np.maximum(light / np.maximum(known, 1e-6)[..., None], 1e-3), 0.6, 2.2), 0, 1)}


def own_side(corners, index, colour, size=480, edge=20):
    """A side of a part that no photo shows (0 the front, 1 the back), seen straight on: a sheet
    in the part's colour to draw on, a little darker around the part, and where the part is on it"""
    rotation = turn("y", 180 * index)[:3, :3]
    seen = (corners.reshape(-1, 3) @ rotation.T)[:, :2]
    low, high = seen.min(0), seen.max(0)
    scale = size / (high[1] - low[1])
    width, height = (int(math.ceil(side)) + 2 * edge for side in (high - low) * scale)
    shape = ndimage.binary_dilation(outline(edge + (seen - low) * scale, (width, height)), iterations=3)
    sheet = np.where(shape[..., None], 1, 0.8) * np.array(colour[:3])
    return {"solid": shape}, {"rotation": rotation, "low": low, "scale": np.array([scale, scale]), "at": (edge, edge)}, sheet


def from_picture(picture, about, colour, sheet, edge=20):
    """The front of a part as it is in the picture of a figure, on the sheet of own_side. The picture is
    straight on, and `corners` or `box` say where the part's own outer edges are in it"""
    left, top, right, bottom = about.get("box", [0, 0, 0, 0])
    there = about.get("corners", [[left, top], [right, top], [right, bottom], [left, bottom]])
    height, width = sheet.shape[:2]
    flat = plane([(edge, edge), (width - edge, edge), (width - edge, height - edge), (edge, height - edge)], there)
    y, x = np.mgrid[0:height, 0:width]
    if about.get("turned"):
        # a head that looks to one side, in degrees: it is round, so its front is around the corner
        half = width / 2 - edge
        angle = np.arcsin(np.clip((x - width / 2) / half, -1, 1)) - math.radians(about["turned"])
        x = width / 2 + half * np.sin(np.clip(angle, -math.pi / 2, math.pi / 2))
    at = np.stack([x, y, np.ones_like(x)], -1) @ flat.T
    at = at[..., 1::-1] / at[..., 2:]
    # what is not the part, the white around the figure first of all, takes the colour next to it
    around, _ = ndimage.label(picture.min(2) > 0.93)
    seen = ~ndimage.binary_dilation(np.isin(around, border(around)), iterations=2)
    rows, columns = np.mgrid[0 : len(picture), 0 : picture.shape[1]]
    if "within" in about:
        x0, y0, x1, y1 = about["within"]
        seen &= (columns >= x0) & (columns <= x1) & (rows >= y0) & (rows <= y1)
    if about.get("plain"):
        # the rest is hair or a hat: there the part has its own colour
        whole = np.where(seen[..., None], picture, np.array(colour[:3]))
    else:
        close = ndimage.distance_transform_edt(~seen, return_distances=False, return_indices=True)
        whole = picture[tuple(close)]
    base = np.array(colour[:3])
    plain = picture[seen & (np.abs(picture - base).max(2) < 0.28)]
    if len(plain) > 200 and not about.get("asItIs"):
        whole = to_part_colour(whole, plain, base)
    whole = np.stack([ndimage.map_coordinates(whole[..., each], np.moveaxis(at, -1, 0), order=1, mode="nearest") for each in range(3)], -1)
    return np.clip(whole, 0, 1)


def project(camera, points):
    """Where points of a part are in its photo, and how far away: with perspective"""
    seen = (points - camera["centre"]) @ camera["rotation"].T
    nearer = 1 / (1 + seen[..., 2:] * camera["closeness"])
    return seen[..., :2] * nearer * camera["zoom"] + camera["shift"], seen[..., 2]


def fit_camera(solid, corners):
    """The camera a pair of legs was photographed with: the angles, the distance and the place
    with which the outline of the model covers the one in the photo best. Never stretched, as
    then a wrong angle fits almost as well as the right one."""
    rows, columns = np.where(solid.sum(1) > 3)[0], np.where(solid.sum(0) > 3)[0]
    if len(rows) < 20 or len(columns) < 20:
        return None
    y0, y1, x0, x1 = rows[0], rows[-1] + 1, columns[0], columns[-1] + 1
    height, edge = 150, 8
    shrink = height / (y1 - y0)
    width = int((x1 - x0) * shrink)
    if not 0.3 < width / height < 1.6:
        return None
    wanted = np.zeros((height + 2 * edge, width + 2 * edge), bool)
    small = Image.fromarray((solid[y0:y1, x0:x1] * 255).astype("uint8")).resize((width, height), Image.BOX)
    wanted[edge:-edge, edge:-edge] = np.asarray(small) > 127
    points = corners.reshape(-1, 3)
    centre = (points.min(0) + points.max(0)) / 2

    def camera(values):
        yaw, pitch, roll, closeness, zoom, right, down = values
        rotation = (turn("z", roll) @ turn("x", pitch) @ turn("y", yaw))[:3, :3]
        found = {"centre": centre, "rotation": rotation, "closeness": closeness / 1000, "zoom": 1, "shift": np.zeros(2)}
        seen, _ = project(found, points)
        low, high = seen.min(0), seen.max(0)
        found["zoom"] = height / (high[1] - low[1]) * (1 + zoom / 100)
        found["shift"] = np.array([width / 2 + right, height / 2 + down]) + edge - (low + high) / 2 * found["zoom"]
        return found

    def miss(values):
        if abs(values[0]) > 60 or not -10 < values[1] < 60 or not 0 <= values[3] < 8:
            return 1
        seen, _ = project(camera(values), points)
        seen = seen.reshape(-1, 3, 2)
        one, two = seen[:, 1] - seen[:, 0], seen[:, 2] - seen[:, 0]
        # one side of a closed shape has the whole outline
        towards = one[:, 0] * two[:, 1] - one[:, 1] * two[:, 0] > 0
        shape = outline(seen[towards], wanted.shape[::-1])
        return 1 - (shape & wanted).sum() / (shape | wanted).sum()

    starts = [(yaw, pitch, 0, 2.5, 0, 0, 0) for yaw in (-30, -15, 0, 15, 30) for pitch in (5, 18, 32)]
    steps = np.array([8, 8, 2, 1.5, 2, 2, 2])
    best = None
    for start in sorted(starts, key=miss)[:3]:
        simplex = np.array([start] + [np.array(start) + steps * (np.arange(7) == k) for k in range(7)])
        end = optimize.minimize(miss, start, method="Nelder-Mead", options={"initial_simplex": simplex, "maxfev": 260, "xatol": 0.05, "fatol": 0.0003})
        if best is None or end.fun < best.fun:
            best = end
    found = camera(best.x)
    found["shift"] = (found["shift"] - edge) / shrink + (x0, y0)
    found["zoom"] /= shrink
    return found | {"match": 1 - best.fun, "angles": tuple(best.x[:2].round(1).tolist())}


def known_camera(part, rgb, corners, outlines):
    """The best camera for a photo, and which outline it was for. It takes seconds to find, so
    it is kept in figures-3d/cameras/ for as long as the photo and the outlines are the same"""
    path = os.path.join(ROOT, "cameras", f"{part}.json")
    about = hashlib.sha1(b"1" + rgb.tobytes() + corners.tobytes() + b"".join(np.packbits(each).tobytes() for each in outlines)).hexdigest()
    if os.path.isfile(path):
        with open(path, encoding="utf8") as f:
            kept = json.load(f)
        if kept["about"] == about:
            return kept["camera"] and {key: np.array(value) if isinstance(value, list) else value for key, value in kept["camera"].items()}, kept["outline"]
    fits = [(camera, at) for at, solid in enumerate(outlines) if (camera := fit_camera(solid, corners))]
    camera, at = max(fits, key=lambda fit: fit[0]["match"], default=(None, 0))
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf8") as f:
        json.dump({"about": about, "outline": at, "camera": camera and {key: np.asarray(value).tolist() for key, value in camera.items()}}, f)
    return camera, at


def nearest(places, depth, size):
    """For each pixel the triangle in front there, and where in it; -1 where there is none"""
    width, height = size
    in_front, far = np.full((height, width), -1), np.full((height, width), np.inf)
    shares = np.zeros((height, width, 3))
    for number, (corner, away) in enumerate(zip(places, depth)):
        x0, y0 = np.maximum(np.floor(corner.min(0)).astype(int), 0)
        x1, y1 = np.minimum(np.ceil(corner.max(0)).astype(int) + 1, size)
        (ax, ay), (bx, by), (cx, cy) = corner
        area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
        if x1 <= x0 or y1 <= y0 or abs(area) < 1e-9:
            continue
        x, y = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1))
        second = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / area
        third = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / area
        share = np.stack([1 - second - third, second, third], -1)
        distance = share @ away
        here = (share > -1e-6).all(-1) & (distance < far[y0:y1, x0:x1])
        far[y0:y1, x0:x1][here] = distance[here]
        in_front[y0:y1, x0:x1][here] = number
        shares[y0:y1, x0:x1][here] = share[here]
    return in_front, shares, far


def straight_front(rgb, solid, camera, body, colour):
    """The front of a part as a sheet seen straight on, each spot taken from where the camera saw
    it. What it did not see, such as the top of the legs under the hips, gets what is beside it."""
    shot, straight, _ = own_side(body, 0, colour)
    height, width = shot["solid"].shape
    seen = np.array(straight["at"]) + (body[..., :2] - straight["low"]) * straight["scale"]
    triangle, share, _ = nearest(seen, body[..., 2], (width, height))
    on = triangle >= 0
    spots = np.einsum("nk,nkc->nc", share[on], body[triangle[on]])
    places, away = project(camera, spots)
    _, _, front = nearest(*project(camera, body), rgb.shape[1::-1])
    columns, rows = np.clip(places.round().astype(int), 0, np.array(rgb.shape[1::-1]) - 1).T
    # how near the front is around it, as an edge can be a pixel off
    front = ndimage.maximum_filter(np.where(np.isfinite(front), front, -np.inf), 3)
    # without the background that shows at the edge where the outline is not exact
    light = rgb.min(2) > 0.72
    pale, _ = ndimage.label(~solid | light)
    # on white legs it cannot be told apart, and does not show either
    rim = ~ndimage.binary_erosion(solid, iterations=max(2, round(solid.any(0).sum() * (0.08 if light[solid].mean() < 0.35 else 0.01))))
    inside = ndimage.binary_erosion(solid & ~(rim & np.isin(pale, border(pale))), iterations=2)
    base = np.array(colour[:3])
    photo = rgb
    plain = rgb[inside & (np.abs(rgb - base).max(2) < 0.28)]
    if len(plain) > 200:
        photo = to_part_colour(rgb, plain, base)
    sheet = np.full((height, width, 3), base)
    sheet[on] = np.stack([ndimage.map_coordinates(photo[..., k], places.T[::-1], order=1, mode="nearest") for k in range(3)], -1)
    known = np.zeros((height, width), bool)
    known[on] = inside[rows, columns] & (away < front[rows, columns] + 1)
    if not known.any():
        return None
    _, (row, column) = ndimage.distance_transform_edt(~known, return_indices=True)
    around = ndimage.binary_dilation(on, iterations=4)
    return shot, straight, np.where(around[..., None], sheet[row, column], base)


# the edges of the flat front of a torso, and points along them
TORSO_EDGES = [((-12, 0), (12, 0)), ((14.3, 2), (19, 29)), ((-14.3, 2), (-19, 29)), ((-19, 32), (19, 32))]
TORSO_FAR = {1: np.linspace((-12, 0, 10), (12, 0, 10), 40), -1: np.linspace((-19, 32, 10), (19, 32, 10), 40)}
TORSO_LINES = np.concatenate([np.linspace((*start, -10), (*end, -10), 40) for start, end in TORSO_EDGES])


def coarse(corners, step):
    """The same shape with far fewer triangles, for its outline only"""
    grid = (corners / step).round()
    whole = np.abs(np.cross(grid[:, 1] - grid[:, 0], grid[:, 2] - grid[:, 0])).sum(1) > 0
    return np.unique(grid[whole].reshape(-1, 9), axis=0).reshape(-1, 3, 3) * step


def fit_torso(rgb, solid, body, arms, index, quick=False):
    """The camera a torso was photographed with (0 its front, 1 its back). Its arms are in the
    outline and swing as they like, so they are looked for as well: `arms` has each with its hand
    and where it hangs. The outline says little about how much from above it is seen, but the
    edges of its flat side do: they are to be on edges in the photo. With `quick`, only how well
    the outline fits before anything is adjusted."""
    rows, columns = np.where(solid.sum(1) > 3)[0], np.where(solid.sum(0) > 3)[0]
    if len(rows) < 20 or len(columns) < 20:
        return None
    y0, y1, x0, x1 = rows[0], rows[-1] + 1, columns[0], columns[-1] + 1
    height, edge = 130, 8
    shrink = height / (y1 - y0)
    width = int((x1 - x0) * shrink)
    if not 0.6 < width / height < 2:
        return None
    wanted = np.zeros((height + 2 * edge, width + 2 * edge), bool)
    small = Image.fromarray((solid[y0:y1, x0:x1] * 255).astype("uint8")).resize((width, height), Image.BOX)
    wanted[edge:-edge, edge:-edge] = np.asarray(small) > 127
    small = Image.fromarray((rgb[y0:y1, x0:x1] * 255).astype("uint8")).resize((width * 2, height * 2), Image.BOX)
    small = np.asarray(small, float) / 255
    lines = np.sqrt(sum(ndimage.gaussian_gradient_magnitude(small[..., k], 1.2) ** 2 for k in range(3)))
    lines = np.pad(np.minimum(lines / 0.1, 1), 2 * edge)
    around = turn("y", 180 * index)[:3, :3]
    lying = on_table(rgb)

    def shape(values):
        pieces = [body]
        for (arm, hangs), swing in zip(arms, values[7:]):
            place = hangs @ turn("x", swing)
            pieces.append(arm @ place[:3, :3].T + place[:3, 3])
        return np.concatenate(pieces) @ around.T

    def camera(values, corners):
        yaw, pitch, roll, closeness, zoom, right, down = values[:7]
        rotation = (turn("z", roll) @ turn("x", pitch) @ turn("y", yaw))[:3, :3]
        found = {"centre": np.array([0, 10.0, 0]), "rotation": rotation, "closeness": closeness / 1000, "zoom": 1, "shift": np.zeros(2)}
        seen, _ = project(found, corners.reshape(-1, 3))
        low, high = seen.min(0), seen.max(0)
        found["zoom"] = height / (high[1] - low[1]) * (1 + zoom / 100)
        found["shift"] = np.array([width / 2 + right, height / 2 + down]) + edge - (low + high) / 2 * found["zoom"]
        return found

    def miss(values, edges=0.0):
        if abs(values[0]) > 40 or not -30 < values[1] < 45 or not 0 <= values[3] < 9 or max(abs(values[7]), abs(values[8])) > 70:
            return 1
        corners = shape(values)
        view = camera(values, corners)
        seen, _ = project(view, corners)
        one, two = seen[:, 1] - seen[:, 0], seen[:, 2] - seen[:, 0]
        own = outline(seen[one[:, 0] * two[:, 1] - one[:, 1] * two[:, 0] > 0], wanted.shape[::-1])
        value = 1 - (own & wanted).sum() / (own | wanted).sum()
        if edges:
            places, _ = project(view, TORSO_LINES)
            on_edge = ndimage.map_coordinates(lines, places.T[::-1] * 2, order=1).reshape(4, 40).mean(1)
            if lying and values[1] < 0:
                # the hollow underside shows: its far edge looks just like the lower edge of the
                # front, so both have to be there, some way apart
                far, _ = project(view, TORSO_FAR[-1])
                apart = np.abs(far[:, 1] - places[120:, 1]).mean() / (height / 44)
                there = ndimage.map_coordinates(lines, far.T[::-1] * 2, order=1).mean()
                on_edge = np.append(on_edge * 0.8, (there + on_edge[3]) * 0.5 * min(apart / 2, 1) * 1.5)
                value -= edges * on_edge.sum() / 4
            else:
                value -= edges * on_edge.mean()
        return value

    if quick:
        return 1 - min(miss([yaw, pitch, 0, 2.5, 0, 0, 0, swing, swing]) for yaw in (-6, 6) for pitch in (0, 14) for swing in (-10, 15))
    steps = np.array([5, 6, 2, 1.5, 2, 2, 2, 12, 12])
    ends = []
    # most are seen a little from above, some that lie on a table a little from below
    for pitches in ((4, 12, 22), (-6, -14)):
        best = min((np.array([yaw, pitch, 0, 2.5, 0, 0, 0, swing, swing]) for yaw in (-10, 0, 10) for pitch in pitches for swing in (-15, 0, 20)), key=miss)
        for size, edges in ((1, 0), (0.6, 0.2 if lying else 0.12)):
            simplex = np.array([best] + [best + size * steps * (np.arange(9) == k) for k in range(9)])
            end = optimize.minimize(miss, best, args=(edges,), method="Nelder-Mead", options={"initial_simplex": simplex, "maxfev": 420, "xatol": 0.05, "fatol": 0.0003})
            best = end.x
        ends.append(end)
    best = min(ends, key=lambda end: end.fun).x
    found = camera(best, shape(best))
    found["shift"] = (found["shift"] - edge) / shrink + (x0, y0)
    found["zoom"] /= shrink
    return found | {"match": 1 - miss(best), "score": -miss(best, 0.12), "angles": tuple(best[:2].round(1).tolist())}


def one_torso(shots):
    """Whether the shots of a torso's photo are one torso cut in two halfway: there is one large
    thing in the photo, and it is no wider than a torso with its arms"""
    if len(shots) != 2 or shots[0]["right"] != shots[1]["left"]:
        return False
    areas, count = ndimage.label(ndimage.binary_fill_holes(shots[0]["solid"]))
    sizes = ndimage.sum(areas > 0, areas, range(1, count + 1))
    large = np.where(sizes > sizes.max() * 0.3)[0]
    down, across = ndimage.find_objects(areas)[large[0]]
    return len(large) == 1 and across.stop - across.start < 1.5 * (down.stop - down.start)


def torso_sides(part, rgb, colour, body, arms, separators):
    """The front of a torso in its photo, and its back if that is there too: for each the camera
    it was seen with, or None. Only the front if the photo shows nothing else."""
    outlines = [[], []]
    alone = []
    for separate in separators:
        shots = list(enumerate(find_shots(rgb, "torso", colour, separate) or []))
        if one_torso([shot for _, shot in shots]):
            shots.append((0, {**shots[0][1], "right": shots[1][1]["right"], "alone": True}))
        for index, shot in shots:
            solid = ndimage.binary_fill_holes(shot["solid"])
            solid[:, : max(0, shot["left"] - 2)] = solid[:, shot["right"] + 2 :] = False
            areas, count = ndimage.label(solid)
            if count:
                solid = areas == 1 + np.argmax(ndimage.sum(solid, areas, range(1, count + 1)))
            if not any((solid ^ other).sum() < solid.sum() * 0.02 for other in outlines[index]):
                outlines[index].append(solid)
                if "alone" in shot:
                    alone.append(solid)
    body, arms = coarse(body, 0.5), [(coarse(arm, 1), hangs) for arm, hangs in arms]
    found = []
    for index, name in enumerate(("front", "back")):
        found.append(kept(f"{part}-{name}", [rgb, body, *(np.packbits(each) for each in outlines[index])], lambda: best_torso(rgb, outlines[index], body, arms, index, alone)))
        if found[0] and found[0].get("alone"):
            break
    return found


def best_torso(rgb, outlines, body, arms, index, alone):
    best = None
    # the outlines that look most like a torso, as to fit one takes seconds
    likely = [(fit_torso(rgb, solid, body, arms, index, True) or 0, -at) for at, solid in enumerate(outlines)]
    for _, at in sorted(likely, reverse=True)[:3]:
        solid = outlines[-at]
        camera = fit_torso(rgb, solid, body, arms, index)
        if camera and (best is None or camera["score"] > best["score"]):
            best = camera | ({"alone": True} if any(solid is one for one in alone) else {})
        if best and best["match"] > 0.93:
            break
    return best


def kept(name, about, find):
    """What `find` gives, a camera or None. It takes seconds, so it is kept in figures-3d/cameras/
    for as long as what it is about is the same"""
    path = os.path.join(ROOT, "cameras", f"{name}.json")
    about = hashlib.sha1(b"t4" + b"".join(np.ascontiguousarray(each).tobytes() for each in about)).hexdigest()
    if os.path.isfile(path):
        with open(path, encoding="utf8") as f:
            saved = json.load(f)
        if saved["about"] == about:
            return saved["camera"] and {key: np.array(value) if isinstance(value, list) else value for key, value in saved["camera"].items()}
    camera = find()
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf8") as f:
        json.dump({"about": about, "camera": camera and {key: np.asarray(value).tolist() for key, value in camera.items()}}, f)
    return camera


def torso_corners(camera, low, wide):
    """Where the corners of a torso's flat side are in its photo"""
    return project(camera, np.array([(-14, 0, -10), (14, 0, -10), (wide, low, -10), (-wide, low, -10)], float))[0]


def plane(points, places):
    """The matrix that takes four points of a flat side to where they are in a photo"""
    rows, wanted = [], []
    for (x, y), (u, v) in zip(points, places):
        rows += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]
        wanted += [u, v]
    return np.append(np.linalg.solve(np.array(rows, float), np.array(wanted, float)), 1).reshape(3, 3)


def on_table(rgb):
    """Whether a photo has a real background: the others are cut out, on white"""
    return np.median(np.concatenate([rgb[0], rgb[:, 0], rgb[:, -1]]), 0).min() < 0.99


def without_underside(rgb, photo):
    """The corners of a torso's flat side, with the lower ones moved up to its edge if some of
    its hollow underside is between them: then a line goes all the way across just above"""
    there = plane([(0, 0), (1, 0), (1, 1), (0, 1)], photo)
    down = np.linspace(0.8, 1.02, 72)
    lower, across = np.meshgrid(down, np.linspace(0.06, 0.94, 120), indexing="ij")
    u, v, w = there @ np.stack([across.ravel(), lower.ravel(), np.ones(lower.size)])
    seen = np.stack([ndimage.map_coordinates(rgb[..., k], [v / w, u / w], order=1, mode="nearest") for k in range(3)], -1).reshape(*lower.shape, 3)
    change = np.abs(ndimage.gaussian_filter1d(seen, 1.6, axis=0, order=1)).sum(2)
    line = np.minimum(change / 0.035, 1).mean(1)
    edges = [down[k] for k in range(1, len(down) - 1) if line[k - 1] <= line[k] > line[k + 1] and line[k] > 0.95 and 0.83 < down[k] < 0.965]
    if not edges:
        return photo
    u, v, w = there @ np.array([(1, edges[-1], 1), (0, edges[-1], 1)]).T
    return np.concatenate([np.asarray(photo)[:2], np.stack([u / w, v / w], -1)])


def flat_side(rgb, photo, index, body, colour, as_it_is=False):
    """The front or back of a torso, which is flat: with its four corners in the photo known, it
    can be laid straight on a sheet, however the camera was tilted"""
    shot, camera, sheet = own_side(body, index, colour)
    points = body.reshape(-1, 3)
    low = points[:, 1].max()
    wide = np.abs(points[points[:, 1] > low - 0.1][:, 0]).max()
    model = np.array([(-14, 0), (14, 0), (wide, low), (-wide, low)])
    on_sheet = np.array(camera["at"]) + (model - camera["low"]) * camera["scale"]
    there = plane(on_sheet, photo)
    height, width = sheet.shape[:2]
    across, down = np.meshgrid(np.arange(width), np.arange(height))
    u, v, w = there @ np.stack([across.ravel(), down.ravel(), np.ones(width * height)])
    straight = np.stack([ndimage.map_coordinates(rgb[..., k], [v / w, u / w], order=3, mode="nearest") for k in range(3)], -1)
    # a light background was white, whatever the lamp made of it
    white = np.median(np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]]), 0)
    straight = np.clip(straight.reshape(height, width, 3) / (white if white.min() > 0.5 else 1), 0, 1)
    face = Image.new("L", (width, height))
    # its upper corners are cut off, and just inside the edge there is no background in it
    edge = np.array([(-12, 0), (12, 0), (14.3, 2), (wide, low), (-wide, low), (-14.3, 2)])
    ImageDraw.Draw(face).polygon([tuple(point) for point in np.array(camera["at"]) + (edge - camera["low"]) * camera["scale"]], fill=1)
    face = np.asarray(face) > 0
    inside = ndimage.binary_erosion(face, iterations=7)
    base = np.array(colour[:3])
    plain = straight[inside & (np.abs(straight - base).max(2) < 0.28)]
    if len(plain) > 200:
        straight = straight if as_it_is else to_part_colour(straight, plain, base)
    # the edge itself shines, or shows what is behind it: it gets what is beside it
    _, (row, column) = ndimage.distance_transform_edt(~inside, return_indices=True)
    return shot, camera, np.where(ndimage.binary_dilation(face, iterations=4)[..., None], straight[row, column], base)


def fixed_print(name):
    """A print corrected by hand, which goes before the one from the photo"""
    path = os.path.join(FIXED, f"{name}.png")
    if not os.path.isfile(path):
        return None
    with Image.open(path) as picture:
        return np.asarray(picture.convert("RGB"), float) / 255


def own_part(shot):
    """The columns of the photo that are this shot: front and back are often on one photo"""
    if "left" not in shot:
        return slice(None)
    return slice(max(0, shot["left"] - 6), shot["right"] + 6)


def put_back(texture, columns, fixed):
    """A corrected side, back in its place in the whole picture. It can be larger than it was"""
    width = texture[:, columns].shape[1]
    grown = fixed.shape[1] / width
    if columns == slice(None):
        return fixed
    size = (round(texture.shape[1] * grown), fixed.shape[0])
    whole = np.asarray(Image.fromarray((texture * 255).round().astype("uint8")).resize(size, Image.LANCZOS), float) / 255
    start = round((columns.start or 0) * grown)
    room = whole[:, start : start + fixed.shape[1]].shape[1]
    whole[:, start : start + room] = fixed[:, :room]
    return whole


def print_part(corners, kind, shots, cameras, offset):
    """Which triangles carry the print, on which shot, and where in the photo each corner is"""
    normal = np.cross(corners[:, 1] - corners[:, 0], corners[:, 2] - corners[:, 0])
    normal /= np.linalg.norm(normal, axis=1, keepdims=True) + 1e-9
    centre = corners.mean(1)
    # rounded shapes: which side a triangle is on says more than where it points
    back = np.where(np.abs(centre[:, 2]) > 0.5, centre[:, 2] > 0, normal[:, 2] > 0)
    facing = np.abs(normal[:, 2]) > (0.25 if kind in ("head", "skirt") else 0.5)
    low, high = corners[..., 1].min(), corners[..., 1].max()
    shot_of = np.full(len(corners), -1)
    places = np.zeros((len(corners), 3, 2))
    if kind == "mirrored":
        camera = cameras[0]
        towards = -camera["rotation"][2]
        # the half the camera saw stays; the other is put on its place
        other = centre[:, 0] * towards[0] < 0
        flip = np.where(other[:, None], np.array([-1.0, 1, 1]), 1.0)
        chosen = (normal * flip) @ towards > 0.1
        points = corners * flip[:, None]
        # what crosses the middle keeps to it
        points[..., 0] = np.where(points[..., 0] * towards[0] < 0, 0, points[..., 0])
        seen = (points @ camera["rotation"].T)[..., :2]
        height, width = shots[0]["solid"].shape
        places[chosen] = ((np.array(camera["at"]) + (seen - camera["low"]) * camera["scale"]) / (width, height))[chosen]
        shot_of[chosen] = 0
        return shot_of, places
    for index, shot in enumerate(shots):
        chosen = facing & (back == bool(index))
        points = corners[chosen]
        camera = cameras[index] if cameras else None
        if camera:
            seen = ((points + offset) @ camera["rotation"].T)[..., :2]
            pixels = np.array(camera["at"]) + (seen - camera["low"]) * camera["scale"]
        else:
            scale = (shot["bottom"] - shot["top"]) / (high - low)
            across = points[..., 0] * (-1 if index else 1)
            pixels = np.stack([shot["middle"] + across * scale, shot["top"] + (points[..., 1] - low) * scale], -1)
        height, width = shot["solid"].shape
        places[chosen] = pixels / (width, height)
        shot_of[chosen] = index
    return shot_of, places


# Which way each side of a brick looks, and which way is right on it: front, back, right, left
BRICK_SIDES = {1: ("front", (0, 0, -1), (1, 0, 0)), 2: ("back", (0, 0, 1), (-1, 0, 0)), 3: ("right", (1, 0, 0), (0, 0, 1)), 4: ("left", (-1, 0, 0), (0, 0, -1)), 5: ("top", (0, -1, 0), (1, 0, 0))}


def brick_side(corners, side):
    """The triangles of a brick's flat side, where each corner is on it from 0 to 1, and its size"""
    if side == 5:
        return brick_top(corners)
    _, outwards, right = BRICK_SIDES[side]
    away, across = corners @ np.array(outwards, float), corners @ np.array(right, float)
    # y points down, and what is above 0 are the studs
    height = corners[..., 1].max()
    on = (away > away.max() - 0.05).all(1)
    left, width = across[on].min(), np.ptp(across[on])
    places = np.stack([(across - left) / width, corners[..., 1] / height], -1)
    return on, np.clip(places, 0, 1), (width, height)


def brick_top(corners):
    """The same for its top, which is the slanted side of a slope. Seen from the front and above: the back is up"""
    normals = np.cross(corners[:, 1] - corners[:, 0], corners[:, 2] - corners[:, 0])
    sizes = np.linalg.norm(normals, axis=1)
    normals = normals / sizes[:, None]
    planes = np.column_stack([normals, (normals * corners[:, 0]).sum(1)])
    # the largest flat side that looks up
    up = np.flatnonzero(normals[:, 1] < -0.5)
    alike = np.abs(planes[up, None] - planes[None]).max(2) < 0.02
    best = up[(alike * sizes).sum(1).argmax()]
    on = np.abs(planes - planes[best]).max(1) < 0.02
    low, high = corners[on][..., [0, 2]].reshape(-1, 2).min(0), corners[on][..., [0, 2]].reshape(-1, 2).max(0)
    places = (corners[..., [0, 2]] - low) / (high - low) * [1, -1] + [0, 1]
    width, depth = high - low
    return on, np.clip(places, 0, 1), (width, depth / -normals[best, 1])


# ---------- writing a .glb ----------
# what is not plain plastic: a mirror, or metal paint, which is what "metallic" in a figure's notes gives
SHINES = {"chrome": {"metallicFactor": 1, "roughnessFactor": 0.18}, "metal": {"metallicFactor": 0.85, "roughnessFactor": 0.32}, "cloth": {"metallicFactor": 0, "roughnessFactor": 0.95}, "woven": {"metallicFactor": 0, "roughnessFactor": 1}}


class Glb:
    """Just enough of the format: a tree of nodes, and meshes with colours and textures.
    Everything but the positions is stored in fewer bits than usual, which halves the file"""

    def __init__(self):
        self.data = bytearray()
        self.json = {
            "asset": {"version": "2.0", "generator": "minifigure checklist"},
            "extensionsUsed": ["KHR_mesh_quantization"],
            "extensionsRequired": ["KHR_mesh_quantization"],
            "scene": 0,
            "scenes": [{"nodes": [0]}],
            "nodes": [],
            "meshes": [],
            "materials": [],
            "accessors": [],
            "bufferViews": [],
        }
        self.materials = {}

    def view(self, raw, stride=None):
        self.data.extend(b"\0" * (-len(self.data) % 4))
        entry = {"buffer": 0, "byteOffset": len(self.data), "byteLength": len(raw)}
        self.json["bufferViews"].append(entry | ({"byteStride": stride} if stride else {}))
        self.data.extend(raw)
        return len(self.json["bufferViews"]) - 1

    def accessor(self, values, kind, extent=False):
        """Whole numbers in a corner's values stand for -1 to 1 or 0 to 1; indices are just numbers"""
        code = {"int8": 5120, "uint16": 5123, "uint32": 5125, "float32": 5126}[values.dtype.name]
        stride = None
        if kind != "SCALAR":
            # each corner has to start at a multiple of four bytes
            spare = -values.shape[1] * values.itemsize % 4 // values.itemsize
            values = np.pad(values, ((0, 0), (0, spare)))
            stride = values.shape[1] * values.itemsize
        entry = {"bufferView": self.view(values.tobytes(), stride), "componentType": code, "count": len(values), "type": kind}
        if kind != "SCALAR" and code != 5126:
            entry["normalized"] = True
        if extent:
            entry["min"], entry["max"] = values.min(0).tolist(), values.max(0).tolist()
        self.json["accessors"].append(entry)
        return len(self.json["accessors"]) - 1

    def picture(self, pixels, sampler, quality):
        """Adds a picture; what it gives is the number of its texture"""
        picture = io.BytesIO()
        Image.fromarray((pixels * 255).round().astype("uint8")).save(picture, "WEBP", quality=quality, method=6)
        self.json.setdefault("images", []).append({"bufferView": self.view(picture.getvalue()), "mimeType": "image/webp"})
        samplers = self.json.setdefault("samplers", [])
        if sampler not in samplers:
            samplers.append(sampler)
        self.json.setdefault("textures", []).append(
            {"sampler": samplers.index(sampler), "extensions": {"EXT_texture_webp": {"source": len(self.json["images"]) - 1}}}
        )
        for list_name in ("extensionsUsed", "extensionsRequired"):
            if "EXT_texture_webp" not in self.json[list_name]:
                self.json[list_name].append("EXT_texture_webp")
        return {"index": len(self.json["textures"]) - 1}

    def material(self, alpha=1.0, texture=None, shine=None, facing=None):
        """`facing` is the normal map of a cloth, whose pictures repeat"""
        key = (round(alpha, 2), id(texture) if texture is not None else None, shine)
        if key not in self.materials:
            entry = {"pbrMetallicRoughness": {"metallicFactor": 0, "roughnessFactor": 0.35}, "doubleSided": True}
            if shine:
                entry["pbrMetallicRoughness"] = dict(SHINES[shine])
            if alpha < 1:
                entry["alphaMode"] = "BLEND"
                entry["pbrMetallicRoughness"]["baseColorFactor"] = [1, 1, 1, max(0.45, alpha)]
            if texture is not None:
                wrap = 33071 if facing is None else 10497
                sampler = {"magFilter": 9729, "minFilter": 9987, "wrapS": wrap, "wrapT": wrap}
                entry["pbrMetallicRoughness"]["baseColorTexture"] = self.picture(texture, sampler, 90)
                if facing is not None:
                    entry["normalTexture"] = self.picture(facing, sampler, 85)
            self.json["materials"].append(entry)
            # the texture is kept, or its id could be given to another
            self.materials[key] = (len(self.json["materials"]) - 1, texture)
        return self.materials[key][0]

    def primitive(self, corners, normals, colours=None, uv=None, **material):
        extra = np.repeat(colours, 3, 0) if uv is None else uv.reshape(-1, 2)
        # a place outside the picture cannot be written as 0 to 1
        small = uv is None or (extra.min() >= 0 and extra.max() <= 1)
        rows = [corners.reshape(-1, 3).round(4), (normals.reshape(-1, 3) * 127).round(), (extra * 65535).round() if small else extra]
        unique, inverse = np.unique(np.concatenate(rows, 1), axis=0, return_inverse=True)
        extra = unique[:, 6:].astype(np.uint16 if small else np.float32)
        attributes = {
            "POSITION": self.accessor(unique[:, :3].astype(np.float32), "VEC3", extent=True),
            "NORMAL": self.accessor(unique[:, 3:6].astype(np.int8), "VEC3"),
        }
        if uv is None:
            attributes["COLOR_0"] = self.accessor(extra, "VEC3")
        else:
            attributes["TEXCOORD_0"] = self.accessor(extra, "VEC2")
        return {
            "attributes": attributes,
            "indices": self.accessor(inverse.ravel().astype(np.uint16 if len(unique) < 65535 else np.uint32), "SCALAR"),
            "material": self.material(**material),
        }

    def save(self, folder, name):
        """Says how large it is to download"""
        self.data.extend(b"\0" * (-len(self.data) % 4))
        self.json["buffers"] = [{"byteLength": len(self.data)}]
        text = json.dumps({k: v for k, v in self.json.items() if v != []}, separators=(",", ":")).encode()
        text += b" " * (-len(text) % 4)
        whole = struct.pack("<III", 0x46546C67, 2, 28 + len(text) + len(self.data))
        whole += struct.pack("<II", len(text), 0x4E4F534A) + text
        whole += struct.pack("<II", len(self.data), 0x004E4942) + self.data
        return write_model(folder, name, whole)


def linear(rgb):
    """Vertex colours are stored as light, not as screen values"""
    rgb = np.asarray(rgb)
    return np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)


# ---------- putting a figure together ----------
# how far down an arm its short sleeve goes, and how far down a leg, or a pair of short ones, its boot starts
SLEEVE = 9
BOOT, SHORT_BOOT = 11.5, 11
OTHER_LEGS = {
    r"Medium Legs": {"legR": "37365.dat", "legL": "37366.dat"},
    r"Animal Leg": {"legR": "24082.dat"},
    r"Animal Legs": {"legL": "24083.dat"},
    r"Pirate Peg Leg": {"legR": "2532.dat"},
    r"Cybernetic Right Leg": {"legR": "10177b.dat"},
}


class Figure:
    def __init__(self, plan, palette):
        self.plan = plan
        self.palette = {**palette, **self.looks(palette)}
        # by bone: (whether it comes off, its shape, how it turns if it is a visor or a propeller)
        self.pieces = {}
        self.notes = []
        # how many faces its head has
        self.faces = 1
        # by bone and place among its loose pieces: the same brick with the print of the other face
        self.seconds = {}
        self.authors = set()
        self.triangles = 0
        # the colours that are metal on this figure, and the prints on parts of those colours
        self.metal, self.metal_prints = set(), []
        # the normal map of each cloth, by the id of its picture
        self.woven = {}
        # every side of a part that has or could have a print: name, part, side, picture
        self.sheets = []

    def looks(self, palette):
        """The colours that LDraw shows otherwise than they are, as scripts/figures3d.yaml gives them"""
        found = {}
        for name, look in self.plan.get("looks", {}).items():
            number = self.plan["colours"][name][1]
            found[number] = (*(int(look[at : at + 2], 16) / 255 for at in (1, 3, 5)), palette[number][3])
        return found

    def note(self, part, kind, text, **more):
        self.notes.append({"part": part["id"], "name": part["name"], "kind": kind, "text": text, **more})

    def colour(self, brick_link):
        for ours, theirs in self.plan["colours"].values():
            if ours == brick_link:
                return self.palette[theirs]
        raise ValueError(f"BrickLink's colour {brick_link} is not in scripts/figures3d.yaml")

    def named_colour(self, name, otherwise):
        # "Lime", but also "Lime Double" and "Flat Silver Prosthetic / Cybernetic"
        if name.startswith("#"):
            return (*(int(name[at : at + 2], 16) / 255 for at in (1, 3, 5)), 1.0)
        words = name.split()
        while words:
            known = self.plan["colours"].get(" ".join(words))
            if known:
                return self.palette[known[1]]
            words.pop()
        return otherwise

    def load(self, file, colour):
        """A part's triangles, their colours and what it lacks; its authors are remembered"""
        corners, colours, missing, authors = load_part(file, colour, self.palette)
        self.authors |= authors
        return corners, colours, missing

    def visor(self, file):
        """How a visor opens, if this file is one. A print on it changes nothing: 10908p02 is 10908"""
        return self.plan.get("visors", {}).get(re.sub(r"(p\w+)?\.dat$", "", file))

    def propeller(self, file):
        """Whether this file is a propeller, whatever its print"""
        return re.sub(r"(p\w+)?\.dat$", "", file) in self.plan.get("propellers", [])

    def add(self, bone, file, colour, matrix=None, prints=None, loose=False, below=None, inside=None, visor=None, weave=None):
        corners, colours, missing = self.load(file, colour)
        if missing:
            self.notes.append({"part": file, "name": file, "kind": "missing", "text": f"files not on ldraw.org: {', '.join(sorted(missing))}"})
        if len(corners) == 0:
            return
        if below:
            # moulded in two colours: another one from this height down
            corners, colours = cut_level(corners, colours, below[0])
            own = (corners[..., 1].mean(1) > below[0]) & (np.abs(colours - np.array(colour)).max(1) < 1e-6)
            colours[own] = below[1]
        if inside:
            # so is what is in this box, like glasses in one piece with the hair
            middles = corners.mean(1)
            if "under" in inside:
                # or what is under a line, on both sides, like white temples
                along, down = np.array(inside["under"], float).T
                own = (np.abs(middles[:, 0]) > inside["beyond"]) & (middles[:, 1] > np.interp(middles[:, 2], along, down))
            else:
                own = ((middles > inside["from"]) & (middles < inside["to"])).all(1)
            own &= np.abs(colours - np.array(colour)).max(1) < 1e-6
            colours[own] = self.named_colour(inside["colour"], None)
        if bone == "head" and self.raised:
            # on top of a bow tie or a collar
            matrix = move(0, -self.raised, 0) @ (np.eye(4) if matrix is None else matrix)
        normals = smooth_normals(corners)
        shot_of, places, textures = np.full(len(corners), -1), None, []
        if prints and "sides" in prints:
            places = np.zeros((len(corners), 3, 2))
            for index, (side, texture) in enumerate(prints["sides"]):
                on, where, _ = brick_side(corners, side)
                shot_of[on], places[on] = index, where[on]
                textures.append(texture)
        elif prints:
            shot_of, places = print_part(corners @ prints.get("turned", np.eye(3)).T, prints["kind"], prints["shots"], prints["cameras"], prints.get("offset", 0))
            textures = prints["textures"]
        elif weave:
            loose_hairs, standing, of = weaves.hairs(weave, corners)
            corners, normals, colours = (np.concatenate(pair) for pair in ((corners, loose_hairs), (normals, standing), (colours, colours[of])))
            places = weaves.laid(corners, normals)
            shades, shot_of = np.unique(np.round(colours[:, :3], 3), axis=0, return_inverse=True)
            shot_of = shot_of.ravel()
            for shade in shades:
                texture, facing = weaves.weave(weave, tuple(shade.tolist()))
                self.woven[id(texture)] = facing
                textures.append(texture)
        if tuple(np.round(colour[:3], 4)) in self.metal:
            self.metal_prints += textures
        # what turns by itself: about which point, and what the site has to know of it
        turns = (np.array([0, *visor["hinge"]], float), {"opens": visor["opens"]}) if visor else None
        if loose and self.propeller(file):
            # its axle goes through its origin, along z
            axle = np.array([0, 0, 1.0]) if matrix is None else matrix[:3, 2] / np.linalg.norm(matrix[:3, 2])
            turns = np.zeros(3), {"spins": (np.round(FLIP @ axle, 5) + 0.0).tolist()}
        if matrix is not None:
            if turns:
                turns = matrix[:3, :3] @ turns[0] + matrix[:3, 3], turns[1]
            corners = corners @ matrix[:3, :3].T + matrix[:3, 3]
            normals = normals @ matrix[:3, :3].T
        self.triangles += len(corners)
        self.pieces.setdefault(bone, []).append((loose, (corners @ FLIP * SCALE, normals @ FLIP, colours, shot_of, places, textures), turns and (turns[0] @ FLIP * SCALE, turns[1])))

    def photo_print(self, part, kind, colour, corners, yaws, pitches, least=0.8):
        """A print from BrickLink's photo, or None, with a note either way"""
        # drawn straight on: the photo is left alone, and the print is on the same sheet as a side without one
        own = self.plan["parts"].get(part["id"], {})
        about = own.get("fromPicture") if kind != "torso" else None
        rgb = None if own.get("straight") or about else open_photo(part["id"])
        shots, cameras, laid, best = None, None, None, 0
        if about:
            shot, camera, sheet = own_side(corners, 0, colour)
            shots, cameras, laid = [shot], [camera], [from_picture(open_picture(about["figure"]), about, colour, sheet)]
            if "back" in about:
                shot, camera = self.other_face(part, colour, corners, about, pitches)
                shots, cameras, laid = [*shots, shot], [*cameras, camera], [*laid, print_texture(shot, colour, camera)]
        if kind == "torso":
            sides = self.torso_photos(part, rgb, colour, corners, own)
            if sides:
                shots, cameras, laid = zip(*(flat_side(photo, there, index, corners, colour, index == 0 and own.get("fromPicture", {}).get("asItIs", False)) for index, (photo, there, _) in enumerate(sides)))
                cameras = [camera | about for camera, (_, _, about) in zip(cameras, sides)]
        for ways in ([SEPARATORS, [by_shade(0.45), by_shade(0.6)]] if kind == "legs" and rgb is not None else []):
            # the second ones are for photos with shadows, when the usual ones do not fit well
            if shots and cameras[0]["match"] > 0.955:
                break
            outlines = [found[0]["solid"] for found in (find_shots(rgb, kind, colour, separate) for separate in ways) if found]
            # the whole photo is not a pair of legs
            outlines = [each for each in outlines if np.concatenate([each[0], each[-1], each[:, 0], each[:, -1]]).mean() < 0.12]
            # ways that find almost the same outline need only one try
            outlines = [each for at, each in enumerate(outlines) if not any((each ^ other).sum() < each.sum() * 0.02 for other in outlines[:at])]
            camera, at = known_camera(part["id"] + ("" if ways is SEPARATORS else "-shade"), rgb, corners, outlines)
            found = straight_front(rgb, outlines[at], camera, corners, colour) if camera and camera["match"] > max(least, 0.92) else None
            if found and (not shots or camera["match"] > cameras[0]["match"]):
                shots, cameras, laid = [found[0]], [found[1] | {"match": camera["match"], "angles": camera["angles"]}], [found[2]]
        if kind == "skirt" and rgb is not None:
            # its front is flat, so it is laid straight like that of legs, and its back too if there is one
            for photographed in find_skirts(rgb, colour):
                sides = []
                for index, outlines in enumerate(photographed):
                    around = turn("y", 180 * index)[:3, :3]
                    camera, at = known_camera(f"{part['id']}-skirt-{len(photographed)}-{index + 1}", rgb, corners @ around.T, outlines)
                    found = straight_front(rgb, outlines[at], camera, corners @ around.T, colour) if camera and camera["match"] > 0.92 else None
                    if not found:
                        break
                    sides.append((found[0], found[1] | {"rotation": around, "match": camera["match"], "angles": camera["angles"]}, found[2]))
                if sides:
                    shots, cameras, laid = map(list, zip(*sides))
                    break
        # a photo that is wide enough shows both faces of a head that has two
        faces = 2 if kind == "head" and rgb is not None and "Dual Sided" in part["name"] and rgb.shape[1] > rgb.shape[0] * 1.2 else 1
        for separate in SEPARATORS if rgb is not None and kind not in ("legs", "torso") and not laid else []:
            if separate is by_rows and best > 0:
                break
            found = find_shots(rgb, kind, colour, separate, self.plan["parts"].get(part["id"], {}).get("photoBottom"))
            if not found:
                continue
            angles = own.get("photoAngles")
            if angles:
                views = [find_camera(shot, corners, [angles[0] + 180 * index], [angles[1]], least, exact=True) for index, shot in enumerate(found)]
            else:
                views = [find_camera(shot, corners, [yaw + 180 * index for yaw in yaws], pitches, least) for index, shot in enumerate(found)]
            if not all(views):
                continue
            # a second shot is worth a slightly worse outline
            score = min(view["match"] for view in views) + 0.05 * len(views)
            if score > best or len(views) == faces > len(shots):
                shots, cameras, best = found, views, score
            if best > 1 and len(shots) >= faces:
                break
        found = len(shots or [])
        cameras = list(cameras or [None] * found)
        textures = list(laid) if laid else [print_texture(shot, colour, camera) for shot, camera in zip(shots or [], cameras)]
        shots = list(shots or [])
        fixed = [fixed_print(f"{part['id']}-{side}") for side in (1, 2)]
        for index in range(2):
            source = "photo" if index < found else "blank"
            if index >= found:
                shot, camera, sheet = own_side(corners, index, colour)
                shots.append(shot)
                cameras.append(camera)
                textures.append(sheet)
            columns = own_part(shots[index])
            if fixed[index] is not None:
                textures[index] = put_back(textures[index], columns, fixed[index])
                source = "fixed"
            self.sheets.append({"name": f"{part['id']}-{index + 1}", "part": part["name"], "side": ["front", "back"][index], "source": source, "picture": textures[index][:, columns] if fixed[index] is None else fixed[index]})
        if not found and not any(each is not None for each in fixed):
            self.note(part, "plain", "no usable photo of its print, so it is plain")
            return None
        # a side nobody has drawn stays without a picture
        sides = 2 if fixed[1] is not None else max(found, 1)
        by_hand = [side for side, each in zip(("front", "back"), fixed) if each is not None]
        text = f"print taken from a photo, {'front and back' if found == 2 else 'front only'}" if found else "print drawn by hand"
        if found and by_hand:
            text += f"; {' and '.join(by_hand)} corrected by hand"
        matches = [camera["match"] for camera in cameras[:found] if camera and "match" in camera]
        self.note(part, "photo", text, **({"match": round(float(min(matches)), 2)} if matches else {}))
        # a photo from the side shows half a head, and the other half is the same
        mirrored = bool(own.get("mirrored")) and found == 1 and fixed[0] is None
        return {"kind": "mirrored" if mirrored else kind, "shots": shots[:sides], "cameras": cameras[:sides], "textures": textures[:sides]}

    def other_face(self, part, colour, corners, about, pitches):
        """The face that the figure's picture does not show, from the photo of its head: which of the two there
        it is (`back`), how far that one looks to the side (`backTurned`) and from how far above it is seen, if
        its outline does not tell (`backAbove`)"""
        rgb = open_photo(part["id"])
        best = None
        for separate in [*SEPARATORS, by_shade(0.45), by_shade(0.6)]:
            shots = find_shots(rgb, "head", colour, separate) or []
            if len(shots) < 2:
                continue
            shot = shots[about["back"] - 1]
            camera = find_camera(shot, corners, [180 + about.get("backTurned", 0)], [about["backAbove"]] if "backAbove" in about else pitches)
            if camera and (not best or camera["match"] > best[1]["match"]):
                best = shot, camera
        if not best:
            raise ValueError(f"the photo of {part['id']} shows no second face")
        return even_light(best[0], colour), best[1]

    def torso_photos(self, part, rgb, colour, corners, own):
        """The front of a torso and its back, if there is a photo of it: for each the photo, where
        its corners are there and how well that fits"""
        low, wide = corners[..., 1].max(), corners[..., 0].max()
        by_hand = own.get("photoCorners", [])
        sides = []
        if rgb is not None and by_hand and all(by_hand):
            sides = [(rgb, there, {}) for there in by_hand]
        elif rgb is not None:
            separators = [*SEPARATORS, by_shade(0.45), by_shade(0.6)]
            views = torso_sides(part["id"], rgb, colour, corners, self.arms(colour), separators)
            # without a camera it is taken to be seen straight on
            shots = next((found for separate in separators if (found := find_shots(rgb, "torso", colour, separate))), [])
            if one_torso(shots):
                shots = shots[:1]
            for index in range(max(len(views), len(by_hand))):
                view = views[index] if index < len(views) else None
                if index < len(by_hand) and by_hand[index]:
                    sides.append((rgb, by_hand[index], {}))
                elif view and view["match"] > 0.88:
                    there = torso_corners(view, low, wide)
                    sides.append((rgb, without_underside(rgb, there) if on_table(rgb) else there, {"match": view["match"], "angles": view["angles"]}))
                elif index < len(shots):
                    middle, top, bottom = (shots[index][key] for key in ("middle", "top", "bottom"))
                    neck = -corners[..., 1].min()
                    size = (bottom - top) / (low + neck)
                    model = np.array([(-14, 0), (14, 0), (wide, low), (-wide, low)])
                    sides.append((rgb, (middle, top + neck * size) + model * size, {}))
                elif index == 0 and "fromPicture" in own:
                    sides.append(None)  # replaced below
                else:
                    break
        # the figure's own picture is straight on, but shows no back
        if "fromPicture" in own:
            sides = [(open_picture(own["fromPicture"]["figure"]), own["fromPicture"]["corners"], {}), *(sides[1:] if own["fromPicture"].get("back", True) else [])]
        return sides

    def arms(self, colour):
        """Both arms, each with its hand, and where it hangs"""
        hand = self.load("3820.dat", colour)[0]
        found = []
        for file, hangs, place in (("3818.dat", ARM_R, HAND_R), ("3819.dat", ARM_L, HAND_L)):
            own = np.linalg.inv(hangs) @ place
            found.append((np.concatenate([self.load(file, colour)[0], hand @ own[:3, :3].T + own[:3, 3]]), hangs))
        return found

    def second_torso(self, part, colour, file):
        """A short torso on top of the ordinary one, whose arms become the lower pair, hands and all"""
        for side, hangs, place in (("R", ARM_R, HAND_R), ("L", ARM_L, HAND_L)):
            own = np.linalg.inv(hangs) @ place
            hands = [(loose, (corners @ FLIP @ own[:3, :3].T @ FLIP + FLIP @ own[:3, 3] * SCALE, normals @ FLIP @ own[:3, :3].T @ FLIP, *rest), None) for loose, (corners, normals, *rest), _ in self.pieces.pop(f"hand{side}", [])]
            self.pieces[f"arm{side}2"] = self.pieces.pop(f"arm{side}", []) + hands
        # LDraw draws it with its back to the front
        matrix = move(0, -HIGHER, 0) @ turn("y", 180) @ placing(self.plan["parts"][part["id"]])
        prints = self.photo_print(part, "head", colour, self.load(file, colour)[0] @ matrix[:3, :3].T, [0], [0])
        if prints:
            prints["turned"] = matrix[:3, :3]
        self.add("torso", file, colour, matrix, prints, loose=True)
        for side, arm in (("R", "3818.dat"), ("L", "3819.dat")):
            self.add(f"arm{side}", arm, colour)
            self.add(f"hand{side}", "3820.dat", colour)

    def torso(self, part, colour, file):
        name = part["name"]
        prints = None
        if not file and re.search(r"p[bx]\d", part["id"]):
            prints = self.photo_print(part, "torso", colour, self.load("973.dat", colour)[0], [0], [0])
        self.add("torso", file or "973.dat", colour, prints=prints)
        arms, hands = {}, {}
        for side, bone in (("Right", "R"), ("Left", "L")):
            arms[bone] = colour
            for found in re.finditer(r"/\s*([A-Z][\w\- ]*?) Arm(s| Left| Right)\b", name):
                if found[2] in ("s", f" {side}"):
                    arms[bone] = self.named_colour(found[1], colour)
            hands[bone] = arms[bone]
            for found in re.finditer(r"/\s*([A-Z][\w\- ]*?) Hand(s Left|s Right|s| Left| Right)\b", name):
                # "Lime Hands Right" are the two of an arm that has two
                if found[2] in ("s", f" {side}", f"s {side}"):
                    hands[bone] = self.named_colour(found[1], colour)
            # both in one: "Orange Arm and Dark Bluish Gray Hand Left"
            both = re.search(rf"/\s*([A-Z][\w\- ]*?) Arm and (?:([A-Z][\w\- ]*?) )?\w+ {side}\b", name)
            if both:
                arms[bone] = self.named_colour(both[1], colour)
                hands[bone] = self.named_colour(both[2] or both[1], arms[bone])
        for bone, arm_file in (("R", "3818.dat"), ("L", "3819.dat")):
            other = self.plan["parts"].get(part["id"], {}).get(f"arm{bone}")
            if other:
                # an arm of another shape, which takes the place of the hand too
                self.add(f"arm{bone}", other["file"], arms[bone], placing(other))
                for extra in other.get("also", []):
                    self.add(f"arm{bone}", extra["file"], self.named_colour(extra.get("colour", ""), hands[bone]), placing(other) @ placing(extra), loose=True)
                continue
            sleeve = re.search(r"Arms with (?:Molded )?([A-Z][\w\- ]*?) Short Sleeves", name)
            self.add(f"arm{bone}", arm_file, self.named_colour(sleeve[1], arms[bone]) if sleeve else arms[bone], below=(SLEEVE, arms[bone]) if sleeve else None)
            self.add(f"hand{bone}", "3820.dat", hands[bone])

    def head(self, part, colour, file):
        prints = None
        if not file:
            corners, _, _ = self.load("3626c.dat", colour)
            prints = self.photo_print(part, "head", colour, corners, [0], range(0, 31, 3))
        self.add("head", file or "3626c.dat", colour, prints=prints)
        # LDraw draws both faces of those it has
        if "Dual Sided" in part["name"] and (file or prints and len(prints["shots"]) == 2):
            self.faces = 2

    def legs(self, part, colour, files):
        own = re.match(r"970c(\d+)", part["id"])
        both = colour if not own or int(own[1]) == 0 else self.colour(int(own[1]))
        colours = {"hips": colour, "legR": both, "legL": both}
        # two different legs: "1 Black Left Leg, 1 Red Right Leg"
        for own_colour, side in re.findall(r"1 ([A-Z][\w\- /]*?) (Left|Right)\b", part["name"]):
            colours[f"leg{side[0]}"] = self.named_colour(own_colour, both)
        names = {"hips": "3815.dat", "legR": "3816.dat", "legL": "3817.dat"}
        # other legs than the ordinary ones; fetchFigures3d.js fetches these with the body
        for words, other in OTHER_LEGS.items():
            if re.search(words, part["name"]):
                names |= other
        peg = re.search(r"1 ([A-Z][\w ]*?) Pirate Peg Leg", part["name"])
        if peg:
            colours["legR"] = self.named_colour(peg[1], both)
        prints = None
        if files:
            for bone, start in (("hips", "3815"), ("legR", "3816"), ("legL", "3817")):
                names[bone] = next((f for f in files if f.startswith(start)), names[bone])
        elif re.search(r"p[bx]\d", part["id"]):
            pieces = [self.load(names[bone], colour)[0] + (0, 0 if bone == "hips" else 12, 0) for bone in names]
            prints = self.photo_print(part, "legs", colour, np.concatenate(pieces), range(-50, 51, 5), range(0, 41, 5))
        for bone, file in names.items():
            piece = {**prints, "offset": np.array([0, 0 if bone == "hips" else 12, 0])} if prints else None
            boot = self.boot(part) if bone != "hips" else None
            if boot is None and bone != "hips" and self.plan["parts"][part["id"]].get("boots"):
                # printed on, but all the way round
                boot = self.named_colour(self.plan["parts"][part["id"]]["boots"], None)
            self.add(bone, file, colours[bone], prints=piece, below=(BOOT, boot) if boot is not None else None)

    def boot(self, part):
        """The colour of the lower legs, if they are moulded in another one"""
        found = re.search(r"Molded ([A-Z][\w\- ]*?) Lower Legs", part["name"])
        return self.named_colour(found[1], None) if found else None

    def other(self, part, colour, fix, files, skeleton):
        if fix.get("unseen"):
            return None
        if fix.get("skip"):
            return self.note(part, "missing", fix["skip"])
        if not files:
            return self.note(part, "missing", "LDraw has no model of it")
        if fix.get("standIn"):
            self.note(part, "standIn", fix["standIn"])
        colour = self.named_colour(fix.get("colour", ""), colour)
        # a skirt goes where the legs would; a dress is a slope with its back to the front
        skirt = re.search(r"Lower Body|Slope 65", part["name"])
        if part["id"].startswith("3678b") and "turn" not in fix:
            fix = {**fix, "turn": [0, 180, 0]}
        # LDraw draws a creature's head from the neck, and a plain one from its middle
        if "Head, Modified" in part["name"] and "move" not in fix and self.load(files[0], colour)[0][:, 1].min() < -20:
            fix = {**fix, "move": [0, 24, 0]}
        matrix = placing(fix)
        if skeleton and re.match(r"(93061|93609|93062|6265|6266)", part["id"]):
            # as many as the list says, each on the next free side; Samukai has a second pair of arms
            limb = "leg" if part["id"].startswith(("93062", "6266")) else "arm"
            free = [bone for bone in SKELETON if bone.startswith(limb) and bone not in self.pieces]
            for bone in free[: part["quantity"]]:
                self.add(bone, files[0], colour, matrix)
            return None
        # armour can have a lion's head on it
        on_body = re.search(r"Minifigure (Vest|Armor|Cape)\b", part["name"])
        on_head = not on_body and re.search(r"Hair|Headgear|Visor|Hat\b|Helmet|Head\b|Bandana", part["name"])
        short = re.search(r"Legs Short", part["name"])
        boot = self.boot(part) if short else None
        prints = None
        if boot is not None and not re.search(r"Print", part["name"]):
            pass  # two colours, and no print
        elif fix.get("print"):
            prints = self.brick_print(fix["print"], files[0], colour)
        elif fix.get("photo") or fix.get("fromPicture"):
            corners = self.load(files[0], colour)[0] @ matrix[:3, :3].T
            # chosen by hand, so a rougher match will do
            kind = "skirt" if skirt or fix.get("on") == "hips" else "head"
            prints = self.photo_print({**part, "id": fix.get("photo", part["id"])}, kind, colour, corners, range(-60, 61, 10), range(0, 41, 5), 0.7)
            if prints:
                prints["turned"] = matrix[:3, :3]
        elif fix.get("plainShape"):
            self.note(part, "plain", "LDraw has it without this print only")
        # hair, hats, masks and armour come off; a skull or a rib cage is the bone itself
        loose = not re.search(r"Head,|Skeleton|Lower Body|Brick, Round|Legs Mech|Torso Mech|Arm Mech|Leg Mech|Slope 65|^Cone|Legs Short", part["name"])
        bone = fix.get("on") or ("hips" if skirt or short else "head" if on_head else "torso")
        for place in fix.get("at", [[0, 0, 0]]):
            # one that is moulded on its helmet is in `also`, and stays shut
            self.add(bone, files[0], colour, move(*place) @ matrix, prints, loose, visor=self.visor(files[0]) if bone == "head" and not fix.get("stays") else None, below=(SHORT_BOOT, boot) if boot is not None else None, inside=fix.get("inside"), weave=fix.get("weave"))
        for extra in fix.get("also", []):
            self.add(extra.get("on", bone), extra["file"], self.named_colour(extra.get("colour", ""), colour), placing(extra), loose=loose)
        return None

    def build(self, parts, own=None):
        skeleton = any(re.match(r"(93060|60115|6260)", part["id"]) for part in parts)
        second = None
        for part in parts:
            only_here = (own or {}).get(part["id"], {})
            fix = {**self.plan["parts"][part["id"]], **only_here}
            files = [only_here["file"]] if "file" in only_here else fix["files"]
            colour = self.colour(part["colour"])
            if part["id"].startswith("973"):
                self.torso(part, colour, files[0] if files else None)
            elif part["id"].startswith("3626"):
                self.head(part, colour, files[0] if files else None)
            elif part["id"].startswith("970"):
                self.legs(part, colour, files)
            elif fix.get("secondTorso"):
                second = part, colour, files[0]
            else:
                self.other(part, colour, fix, files, skeleton)
        if second:
            # once the first has its arms
            self.second_torso(*second)
            return TWO_TORSOS
        if any(part["id"].startswith("87566") for part in parts):
            return GENERAL
        if skeleton and any(self.plan["parts"][part["id"]].get("higherArms") for part in parts):
            return HIGHER_ARMS
        return SKELETON if skeleton else MINIFIGURE

    def assemble(self, figure_id):
        """The whole figure, from its part list, from the bricks of its own build, or from both"""
        own = self.plan["notes"].get(figure_id) or {}
        bricks = self.plan.get("builds", {}).get(figure_id)
        limbs = own.get("limbs")
        # by the figure, or by what lies around its neck
        self.raised = own.get("raise", max((self.plan["parts"].get(part["id"], {}).get("raise", 0) for part in self.plan["figures"].get(figure_id, [])), default=0))
        self.metal = {tuple(np.round(self.named_colour(name, None)[:3], 4)) for name in own.get("metallic", [])}
        bones = self.bricks(bricks, own.get("facing", 0)) if bricks and not limbs else self.build(self.plan["figures"][figure_id], own.get("parts"))
        if limbs:
            self.limbs(bricks or [], limbs, bones)
        self.hoses = own.get("hoses", {})
        for extra in own.get("add", []):
            self.add(extra.get("on", "torso"), extra["file"], self.named_colour(extra["colour"], None), placing(extra), loose=True)
        return bones

    def brick_print(self, name, file, colour):
        """The print of a brick that LDraw lacks: a picture of each side, drawn by hand or None"""
        part = {"id": name, "name": f"{file[:-4]} with the print {name}"}
        corners, _, _ = self.load(file, colour)
        # two of the same brick have one print, which is listed once
        again = any(sheet["name"].rsplit("-", 1)[0] == name for sheet in self.sheets)
        sides = []
        for side, (words, _, _) in BRICK_SIDES.items():
            texture = fixed_print(f"{name}-{side}")
            if texture is not None:
                sides.append((side, texture))
            elif side > 1 or fixed_print(f"{name}-5") is not None:
                continue
            if again:
                continue
            _, _, (width, height) = brick_side(corners, side)
            blank = np.ones((round(height * 20), round(width * 20), 3)) * np.array(colour[:3])
            self.sheets.append({"name": f"{name}-{side}", "part": part["name"], "side": words, "source": "blank" if texture is None else "fixed", "picture": blank if texture is None else texture})
        if again:
            pass
        elif sides:
            self.note(part, "photo", "print drawn by hand")
        else:
            self.note(part, "plain", "nobody has drawn its print yet, so it is plain")
        return {"sides": sides}

    def bricks(self, bricks, facing):
        """Bricks where Stud.io has them, moved to the middle and with their front to the front"""
        placed_bricks = self.place_bricks(bricks, turn("y", facing))
        low = np.min([each[0] for each in placed_bricks], 0)
        high = np.max([each[1] for each in placed_bricks], 0)
        middle = (low + high) / 2
        # from the floor up, which is the order it is put together in; y points down
        for number, (_, _, file, colour, matrix, prints, second) in enumerate(sorted(placed_bricks, key=lambda each: -each[1][1])):
            matrix = move(-middle[0], 0, -middle[2]) @ matrix
            self.add("torso", file, colour, matrix, prints=prints, loose=True)
            if second:
                # not a piece of its own: the two are in one place, and the site shows one of them (src/lib/three/faces.js)
                self.add("torso", file, colour, matrix, prints=self.brick_print(second, file, colour) if second != "plain" else None, loose=True)
                _, self.seconds["torso", number], _ = self.pieces["torso"].pop()
                self.faces = 2
        return BRICKS

    def limbs(self, bricks, limbs, bones):
        """Submodels of a build, each hung from a bone of the minifigure. The notes say how to
        move them from where Stud.io has them to where they are when its torso is at 0, 0, 0"""
        for name, place in limbs.items():
            bone, whole = place["on"], np.eye(4)
            while bone:
                parent, matrix = bones[bone]
                bone, whole = parent, matrix @ whole
            inside = self.place_bricks([brick for brick in bricks if brick["group"] == name], np.linalg.inv(whole) @ placing(place))
            for _, _, file, colour, matrix, prints, _ in sorted(inside, key=lambda each: -each[1][1]):
                self.add(place["on"], file, colour, matrix, prints=prints, loose=True)

    def place_bricks(self, bricks, where):
        """Each brick's lowest and highest corner, file, colour, matrix, prints and the name of the print of its second face"""
        placed_bricks = []
        for brick in bricks:
            colour = self.palette.get(brick["colour"])
            if colour is None:
                raise ValueError(f"LDraw has no colour {brick['colour']}")
            if brick.get("plain"):
                self.note({"id": brick["plain"][:-4], "name": brick["file"]}, "plain", "LDraw has it without this print only")
            matrix = where @ np.array(brick["matrix"], float)
            corners, _, _ = self.load(brick["file"], colour)
            points = corners.reshape(-1, 3) @ matrix[:3, :3].T + matrix[:3, 3]
            if len(points):
                prints = self.brick_print(brick["print"], brick["file"], colour) if brick.get("print") else None
                placed_bricks.append((points.min(0), points.max(0), brick["file"], colour, matrix, prints, brick.get("second")))
            else:
                self.note({"id": brick["file"], "name": brick["file"]}, "missing", "LDraw has no model of it")
        return placed_bricks

    def write(self, folder, figure_id, bones):
        glb = Glb()
        names = list(bones)
        extras = []
        for name in names:
            _, matrix = bones[name]
            matrix = matrix.copy()
            rotation = FLIP @ matrix[:3, :3] @ FLIP
            whole = np.eye(4)
            whole[:3, :3], whole[:3, 3] = rotation, FLIP @ matrix[:3, 3] * SCALE
            node = {"name": name, "rotation": quaternion(rotation), "translation": whole[:3, 3].tolist()}
            children = [names.index(child) for child in names if bones[child][0] == name]
            pieces = self.pieces.get(name, [])
            fixed = [piece for loose, piece, _ in pieces if not loose]
            for number, (_, piece, turns) in enumerate([each for each in pieces if each[0]]):
                extras.append((name, f"{name}-{number + 1}", piece, turns, self.seconds.get((name, number))))
            if children:
                node["children"] = children
            self.mesh(glb, node, fixed)
            glb.json["nodes"].append(node)
        # what can come off is a node of its own, so that a figure can be built piece by piece
        for bone, name, piece, turns, second in extras:
            glb.json["nodes"][names.index(bone)].setdefault("children", []).append(len(glb.json["nodes"]))
            node = {"name": name}
            if turns:
                # it turns about its own origin, and the site only has to turn it (src/lib/three/visors.js and propellers.js)
                place, how = turns
                node.update(translation=place.tolist(), extras=how)
                piece = (piece[0] - place, *piece[1:])
            glb.json["nodes"].append(node)
            if second is None:
                self.mesh(glb, node, [piece])
                continue
            node["children"] = []
            for face, each in enumerate((piece, second), 1):
                node["children"].append(len(glb.json["nodes"]))
                glb.json["nodes"].append({"name": f"face-{face}", "extras": {"face": face}})
                self.mesh(glb, glb.json["nodes"][-1], [each])
        # where a hose from each hand goes in, for the site: nothing to see, but loose, so that it goes along with the back
        for side, place in self.hoses.items():
            glb.json["nodes"][names.index("torso")].setdefault("children", []).append(len(glb.json["nodes"]))
            glb.json["nodes"].append({"name": f"torso-hose{side[0].upper()}", **where(placing(place))})
        return glb.save(folder, figure_id)

    def mesh(self, glb, node, pieces):
        primitives = self.primitives(glb, pieces)
        if primitives:
            glb.json["meshes"].append({"primitives": primitives})
            node["mesh"] = len(glb.json["meshes"]) - 1

    def primitives(self, glb, pieces):
        primitives, plain = [], []
        for corners, normals, colours, shot_of, places, textures in pieces:
            for index, texture in enumerate(textures):
                on = shot_of == index
                if on.any():
                    facing = self.woven.get(id(texture))
                    shine = "woven" if facing is not None else "metal" if any(texture is each for each in self.metal_prints) else None
                    primitives.append(glb.primitive(corners[on], normals[on], uv=places[on], texture=texture, shine=shine, facing=facing))
            on = shot_of < 0
            plain.append((corners[on], normals[on], colours[on]))
        if plain:
            corners, normals, colours = (np.concatenate(column) for column in zip(*plain))
            shades, which = np.unique(np.round(colours[:, :3], 4), axis=0, return_inverse=True)
            kinds = [None, "chrome", "metal", "cloth"]
            shiny = np.array([1 if tuple(shade) in CHROME else 2 if tuple(shade) in self.metal else 3 if tuple(shade) in CLOTH else 0 for shade in shades])[which.ravel()]
            for alpha, kind in np.unique(np.stack([colours[:, 3], shiny], 1), axis=0):
                on = (colours[:, 3] == alpha) & (shiny == kind)
                primitives.append(glb.primitive(corners[on], normals[on], linear(colours[on, :3]), alpha=float(alpha), shine=kinds[int(kind)]))
        return primitives


def where(matrix):
    """A place in LDraw's units and axes, as a node has it"""
    return {"rotation": quaternion(FLIP @ matrix[:3, :3] @ FLIP), "translation": (FLIP @ matrix[:3, 3] * SCALE).tolist()}


def quaternion(m):
    w = math.sqrt(max(0, 1 + m[0, 0] + m[1, 1] + m[2, 2])) / 2
    x = math.copysign(math.sqrt(max(0, 1 + m[0, 0] - m[1, 1] - m[2, 2])) / 2, m[2, 1] - m[1, 2])
    y = math.copysign(math.sqrt(max(0, 1 - m[0, 0] + m[1, 1] - m[2, 2])) / 2, m[0, 2] - m[2, 0])
    z = math.copysign(math.sqrt(max(0, 1 - m[0, 0] - m[1, 1] + m[2, 2])) / 2, m[1, 0] - m[0, 1])
    length = math.sqrt(x * x + y * y + z * z + w * w)
    return [x / length, y / length, z / length, w / length]


def sheets(job):
    """Writes the prints of a figure as pictures, to be corrected in any drawing program"""
    figure_id, plan = job
    own = plan["notes"].get(figure_id) or {}
    figure = Figure(plan, read_colours())
    if not own.get("flat"):
        figure.assemble(figure_id)
    os.makedirs(SHEETS, exist_ok=True)
    listed = []
    for sheet in {sheet["name"]: sheet for sheet in figure.sheets}.values():
        picture = Image.fromarray((sheet.pop("picture") * 255).round().astype("uint8"))
        picture.save(os.path.join(SHEETS, f"{sheet['name']}.png"))
        listed.append({**sheet, "width": picture.width, "height": picture.height})
    with open(os.path.join(SHEETS, f"{figure_id}.json"), "w", encoding="utf8") as f:
        json.dump(listed, f)


def build(job):
    figure_id, plan = job
    own = plan["notes"].get(figure_id) or {}
    if own.get("flat"):
        remove_model(OUT, figure_id)
        return figure_id, {"flat": own["flat"]}
    try:
        figure = Figure(plan, read_colours())
        bones = figure.assemble(figure_id)
        size = figure.write(OUT, figure_id, bones)
        return figure_id, {
            "rig": "skeleton" if bones is SKELETON or bones is HIGHER_ARMS else "general" if bones is GENERAL else "bricks" if bones is BRICKS else "minifigure",
            **({"faces": 2} if figure.faces == 2 else {}),
            # how far its head is above where it would be, in LDraw units, for the creator
            **({"raised": figure.raised} if figure.raised else {}),
            "notes": figure.notes,
            "authors": sorted(figure.authors),
            "triangles": figure.triangles,
            "size": size,
        }
    except Exception as error:  # one bad figure must not stop the others
        return figure_id, {"error": f"{type(error).__name__}: {error}"}


def build_item(job):
    """A thing to hold, as one piece around the hole of the hand, for the site to put there"""
    name, item, plan = job
    folder = os.path.join(OUT, "items")
    figure = Figure(plan, read_colours())

    def load(entry):
        file = plan["files"].get(entry["part"])
        if not file:
            figure.note({"id": entry["part"], "name": item["name"]}, "missing", "LDraw has no model of it")
            return None
        corners, colours, missing = figure.load(file, figure.named_colour(entry["colour"], None))
        if missing:
            figure.note({"id": entry["part"], "name": item["name"]}, "missing", f"files not on ldraw.org: {', '.join(sorted(missing))}")
        return corners, colours, smooth_normals(corners) if len(corners) else corners

    def flat_print(name, corners):
        """The print on the top of a tile that is held: which triangles have it, where, and the picture"""
        texture = fixed_print(f"{name}-5")
        if texture is not None:
            # over all that looks up, as a sticker on a curved or a double slope. The back is up, as in brick_top
            normals = np.cross(corners[:, 1] - corners[:, 0], corners[:, 2] - corners[:, 0])
            top = normals[:, 1] < -0.2 * np.linalg.norm(normals, axis=1)
            across = corners[..., [0, 2]]
            low, high = across[top].reshape(-1, 2).min(0), across[top].reshape(-1, 2).max(0)
            places = (across - low) / (high - low) * [1, -1] + [0, 1]
            return np.where(top, 0, -1), np.where(top[:, None, None], places, 0), [texture]
        texture = fixed_print(f"{name}-1")
        if item["use"] == "shield":
            # drawn upright, with its flat side to the front
            front = (corners[..., 2] < corners[..., 2].min() + 0.05).all(1)
            across = corners[..., :2]
            low, high = across[front].reshape(-1, 2).min(0), across[front].reshape(-1, 2).max(0)
            return np.where(front, 0, -1), np.where(front[:, None, None], (across - low) / (high - low), 0), [texture]
        top = (corners[..., 1] < corners[..., 1].min() + 0.05).all(1)
        across = corners[..., [0, 2]]
        low, high = across[top].reshape(-1, 2).min(0), across[top].reshape(-1, 2).max(0)
        # looked at from above, the far side is up
        places = (across - low) / (high - low) * [1, -1] + [0, 1]
        return np.where(top, 0, -1), np.where(top[:, None, None], places, 0), [texture]

    try:
        parts = holding.put_together(item["parts"], load)
        rows = [
            (holding.moved(matrix, corners) @ FLIP * SCALE, normals @ matrix[:3, :3].T @ FLIP, colours)
            for matrix, _, (corners, colours, normals) in parts
        ]
        prints = [flat_print(entry["print"], corners) if "print" in entry else (np.full(len(corners), -1), None, []) for _, entry, (corners, _, _) in parts]
        if not rows:
            remove_model(folder, name)
            return name, {"name": item["name"], "use": item["use"], "error": "LDraw has no model of it"}
        glb, node = Glb(), {"name": "held"}
        if any(textures for _, _, textures in prints):
            figure.mesh(glb, node, [(*row, *about) for row, about in zip(rows, prints)])
        else:
            corners, normals, colours = (np.concatenate(column) for column in zip(*rows))
            figure.mesh(glb, node, [(corners, normals, colours, np.full(len(corners), -1), None, [])])
        glb.json["nodes"].append(node)
        if "hose" in item:
            # beside it and not on it: only who has something on the back to connect it to gets to see it
            glb.json["scenes"][0]["nodes"].append(1)
            glb.json["nodes"].append(hose(figure, glb, item["hose"], load))
        glb.save(folder, name)
        # said in degrees, or false for not at all; otherwise it goes by the handle
        turn = int(item["wrist"]) if "wrist" in item else holding.wrist(parts[0][0])
        return name, {"name": item["name"], "use": item["use"], "notes": figure.notes, "authors": sorted(figure.authors), **({"hands": 2} if item.get("hands") == 2 else {}), **({"wrist": turn} if turn else {}), **({"sides": True} if any(entry.get("sides") for entry in item["parts"]) else {})}
    except Exception as error:  # one bad item must not stop the others
        return name, {"name": item["name"], "use": item["use"], "error": f"{type(error).__name__}: {error}"}


def hose(figure, glb, entry, load):
    """The hose of a thing to hold, straight up from where it leaves it. The site bends it"""
    corners, colours, _ = load(entry)
    if entry["part"] == hoses.WHIP:
        corners, long = hoses.straight(corners)
        handle, end = hoses.HANDLE, hoses.END_LONG
        if entry.get("back"):
            # turned round: its thin end is at the thing, and its handle at the back
            corners = corners * [1, -1, -1] - [0, long, 0]
            handle, end = end, handle
        for level in np.arange(handle + hoses.STEP, long - end, hoses.STEP):
            corners, colours = cut_level(corners, colours, -level)
    else:
        # drawn by us, straight up from 0 already and in short pieces
        long, handle, end = -corners[..., 1].min(), entry["handle"], entry["end"]
    extras = {"long": round(long * SCALE, 4), "handle": round(handle * SCALE, 4), "end": round(end * SCALE, 4), **{how: True for how in ("stiff", "loops", "springy") if entry.get(how)}}
    node = {"name": "hose", **where(placing(entry)), "extras": extras}
    figure.mesh(glb, node, [(corners @ FLIP * SCALE, smooth_normals(corners) @ FLIP, colours, np.full(len(corners), -1), None, [])])
    return node


def build_items():
    with open(os.path.join(ROOT, "held-plan.json"), encoding="utf8") as f:
        plan = json.load(f)
    os.makedirs(os.path.join(OUT, "items"), exist_ok=True)
    index_path = os.path.join(OUT, "items", "index.json")
    index = {}
    if os.path.isfile(index_path):
        with open(index_path, encoding="utf8") as f:
            index = json.load(f)
    failed = 0
    with Pool(min(6, os.cpu_count() or 1)) as pool:
        for name, result in pool.imap(build_item, [(name, item, plan) for name, item in plan["items"].items()]):
            index[name] = result
            failed += "error" in result
            lacking = [note["part"] for note in result.get("notes", [])]
            print(f"  {name}: {result.get('error') or ('without ' + ', '.join(lacking) if lacking else 'done')}")
    with open(index_path, "w", encoding="utf8") as f:
        # only what is still in the file, a line for each
        kept = [(name, index[name]) for name in sorted(index) if name in plan["all"]]
        f.write("{\n" + ",\n".join(json.dumps(name) + ":" + json.dumps(entry, ensure_ascii=False, separators=(",", ":")) for name, entry in kept) + "\n}\n")
    for name in model_names(os.path.join(OUT, "items")):
        if name not in plan["all"]:
            remove_model(os.path.join(OUT, "items"), name)
    print(f"{len(plan['items']) - failed} of {len(plan['items'])} items done")


def build_minikit(job):
    """A small model of bricks, as ten nodes: group-1 to group-10, in the order they are put on.
    A canister is one of them, so all of it is group-1"""
    name, kit, plan, kind = job
    figure = Figure(plan, read_colours())
    # hoses are for figures
    figure.hoses = {}
    try:
        groups = [(group["side"], figure.place_bricks(group["parts"], np.eye(4))) for group in kit["groups"]]
        split = kind == "minikits" and len(groups) == 1
        if split:
            bricks = groups[0][1]
            # the site's axes, in which up is up
            corners = [np.sort(np.array(each[:2]) @ FLIP, axis=0) for each in bricks]
            groups = [(side, [bricks[at] for at in part]) for side, part in minikits.split(corners)]
        bones = {"minikit": (None, np.eye(4))}
        for number, (_, bricks) in enumerate(groups, 1):
            if not bricks:
                raise ValueError(f"LDraw has no model of any brick in group {number}")
            bones[f"group-{number}"] = ("minikit", np.eye(4))
            for _, _, file, colour, matrix, prints, _ in bricks:
                figure.add(f"group-{number}", file, colour, matrix, prints=prints)
        size = figure.write(os.path.join(OUT, kind), name, bones)
        about = {**({"sides": [side for side, _ in groups]} if kind == "minikits" else {}), "bricks": sum(len(bricks) for _, bricks in groups), "notes": figure.notes, "authors": sorted(figure.authors)}
        return name, about, {"split": split, "sizes": [len(bricks) for _, bricks in groups], "size": size}
    except Exception as error:  # one bad minikit must not stop the others
        return name, None, f"{type(error).__name__}: {error}"


# more than this is a large download for something shown this small
MANY_BRICKS = 150


def build_minikits(kind="minikits"):
    with open(os.path.join(ROOT, f"{kind.removesuffix('s')}-plan.json"), encoding="utf8") as f:
        plan = json.load(f)
    folder = os.path.join(OUT, kind)
    os.makedirs(folder, exist_ok=True)
    index_path = os.path.join(folder, "index.json")
    index = {}
    if os.path.isfile(index_path):
        with open(index_path, encoding="utf8") as f:
            index = json.load(f)
    failed = 0
    with Pool(min(6, os.cpu_count() or 1)) as pool:
        for name, about, how in pool.imap(build_minikit, [(name, kit, plan, kind) for name, kit in plan["minikits"].items()]):
            if about is None:
                # what there was of it stays
                failed += 1
                print(f"  {name}: {how}")
                continue
            index[name] = about
            lacking = sorted({note["part"] for note in about["notes"]})
            grouped = f" in ten groups of {' '.join(map(str, how['sizes']))}" if kind == "minikits" else ""
            print(f"  {name}: {about['bricks']} bricks{grouped}; {how['size'] // 1024} kB{'; without ' + ', '.join(lacking) if lacking else ''}")
            if how["split"]:
                print("    No submodel has a number, so the groups were made by height, from the floor up")
            if about["bricks"] > MANY_BRICKS:
                print(f"    More than {MANY_BRICKS} bricks is a lot for its size on the screen: 30 to 70 are enough")
    with open(index_path, "w", encoding="utf8") as f:
        # only those that still have a list of parts, a line for each
        kept = [(name, index[name]) for name in sorted(index) if name in plan["all"]]
        f.write("{\n" + ",\n".join(json.dumps(name) + ":" + json.dumps(entry, ensure_ascii=False, separators=(",", ":")) for name, entry in kept) + "\n}\n")
    for name in model_names(folder):
        if name not in plan["all"]:
            remove_model(folder, name)
    print(f"{len(plan['minikits']) - failed} of {len(plan['minikits'])} {kind} done")
    sys.exit(1 if failed else 0)


def main():
    if sys.argv[1:2] == ["--items"]:
        return build_items()
    if sys.argv[1:2] == ["--minikits"]:
        return build_minikits()
    if sys.argv[1:2] == ["--canisters"]:
        return build_minikits("canisters")
    with open(os.path.join(ROOT, "plan.json"), encoding="utf8") as f:
        plan = json.load(f)
    if sys.argv[1:2] == ["--textures"]:
        for figure_id in sys.argv[2:]:
            sheets((figure_id, plan))
        return
    ids = sys.argv[1:] or list(plan["figures"])
    os.makedirs(OUT, exist_ok=True)
    index_path = os.path.join(OUT, "index.json")
    index = {}
    if os.path.isfile(index_path):
        with open(index_path, encoding="utf8") as f:
            index = json.load(f)
        names = index["authors"]
        index = {key: entry | ({"authors": [names[n] for n in entry["authors"]]} if "authors" in entry else {}) for key, entry in index["figures"].items()}
    failed = 0
    with Pool(min(6, os.cpu_count() or 1)) as pool:
        for figure_id, result in pool.imap(build, [(figure_id, plan) for figure_id in ids]):
            index[figure_id] = result
            if "error" in result:
                failed += 1
                print(f"  {figure_id}: {result['error']}")
                continue
            if "flat" in result:
                print(f"  {figure_id}: keeps its picture; {result['flat']}")
                continue
            words = {"standIn": "stand-in", "missing": "missing", "plain": "without print"}
            notes = [f"{words[n['kind']]}: {n['part']}" for n in result["notes"] if n["kind"] in words]
            print(f"  {figure_id}: {result['triangles']} triangles, {result['size'] // 1024} kB{'; ' if notes else ''}{', '.join(notes)}")
    with open(index_path, "w", encoding="utf8") as f:
        # each author once, and the figures by number; a line for each figure
        names = sorted({name for entry in index.values() for name in entry.get("authors", [])})
        lines = [
            json.dumps(key) + ":" + json.dumps(entry | ({"authors": [names.index(name) for name in entry["authors"]]} if "authors" in entry else {}), separators=(",", ":"))
            for key, entry in sorted(index.items())
        ]
        f.write('{"authors":' + json.dumps(names) + ',"figures":{\n' + ",\n".join(lines) + "\n}}\n")
    print(f"{len(ids) - failed} of {len(ids)} figures done")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
