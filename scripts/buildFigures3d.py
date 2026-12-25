"""Builds the 3D figures in assets/figures_3d/ from what fetchFigures3d.js collected in figures-3d/.

  python scripts/buildFigures3d.py [ids...]
  python scripts/buildFigures3d.py --textures ids...   only writes their prints as pictures

Run through `npm run figures-3d`, which fetches first. Each figure becomes one .glb file:
a tree of named bones (torso, head, armR, handR, legR...) with loose parts such as hair as nodes of their own (head-1),
so that the site can pose it. The index.json beside them says how each one turned out. LDraw
measures in units of 0.4 mm with y pointing down and the face looking to -z; a .glb has y
up and the face to +z, and here 40 LDraw units are 1. See docs/figures-3d.md.
"""
import gzip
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
from scipy import ndimage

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


def read_colours():
    """LDraw's colour numbers -> (r, g, b, alpha)"""
    colours = {}
    with open(os.path.join(ROOT, "ldraw", "LDConfig.ldr"), encoding="utf8", errors="ignore") as f:
        for line in f:
            m = re.search(r"!COLOUR\s+\S+\s+CODE\s+(\d+)\s+VALUE\s+#(\w{6})", line)
            if m:
                alpha = re.search(r"ALPHA\s+(\d+)", line)
                rgb = [int(m[2][i : i + 2], 16) / 255 for i in (0, 2, 4)]
                colours[int(m[1])] = (*rgb, int(alpha[1]) / 255 if alpha else 1.0)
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
    for triangle in points.reshape(-1, 6):
        draw.polygon(list(triangle), fill=1)
    return np.asarray(picture) > 0


def find_camera(shot, corners, yaws, pitches, least=0.8):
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
        best = closest([(yaw + a, pitch + b) for a in sideways for b in (-2.5, 0, 2.5)], best)
        # where the part is in the whole photo, without what was filled
        seen = (points @ best["rotation"].T)[:, :2]
        best["shape"] = outline(best["at"] + (seen - best["low"]) * best["scale"], solid.shape[::-1])
    return best if best and best["match"] > least else None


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
        rgb = np.clip(rgb + np.clip(base - np.median(plain, 0), -0.2, 0.2), 0, 1)
    soft = ndimage.gaussian_filter(inside.astype(float), 0.8)[..., None]
    return rgb * soft + base * (1 - soft)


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
    facing = np.abs(normal[:, 2]) > (0.25 if kind == "head" else 0.5)
    low, high = corners[..., 1].min(), corners[..., 1].max()
    shot_of = np.full(len(corners), -1)
    places = np.zeros((len(corners), 3, 2))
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
BRICK_SIDES = {1: ("front", (0, 0, -1), (1, 0, 0)), 2: ("back", (0, 0, 1), (-1, 0, 0)), 3: ("right", (1, 0, 0), (0, 0, 1)), 4: ("left", (-1, 0, 0), (0, 0, -1))}


def brick_side(corners, side):
    """The triangles of a brick's flat side, where each corner is on it from 0 to 1, and its size"""
    _, outwards, right = BRICK_SIDES[side]
    away, across = corners @ np.array(outwards, float), corners @ np.array(right, float)
    # y points down, and what is above 0 are the studs
    height = corners[..., 1].max()
    on = (away > away.max() - 0.05).all(1)
    left, width = across[on].min(), np.ptp(across[on])
    places = np.stack([(across - left) / width, corners[..., 1] / height], -1)
    return on, np.clip(places, 0, 1), (width, height)


# ---------- writing a .glb ----------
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

    def material(self, alpha=1.0, texture=None):
        key = (round(alpha, 2), id(texture) if texture is not None else None)
        if key not in self.materials:
            entry = {"pbrMetallicRoughness": {"metallicFactor": 0, "roughnessFactor": 0.35}, "doubleSided": True}
            if alpha < 1:
                entry["alphaMode"] = "BLEND"
                entry["pbrMetallicRoughness"]["baseColorFactor"] = [1, 1, 1, max(0.45, alpha)]
            if texture is not None:
                picture = io.BytesIO()
                Image.fromarray((texture * 255).round().astype("uint8")).save(picture, "WEBP", quality=90, method=6)
                self.json.setdefault("images", []).append({"bufferView": self.view(picture.getvalue()), "mimeType": "image/webp"})
                self.json.setdefault("samplers", [{"magFilter": 9729, "minFilter": 9987, "wrapS": 33071, "wrapT": 33071}])
                self.json.setdefault("textures", []).append(
                    {"sampler": 0, "extensions": {"EXT_texture_webp": {"source": len(self.json["images"]) - 1}}}
                )
                for list_name in ("extensionsUsed", "extensionsRequired"):
                    if "EXT_texture_webp" not in self.json[list_name]:
                        self.json[list_name].append("EXT_texture_webp")
                entry["pbrMetallicRoughness"]["baseColorTexture"] = {"index": len(self.json["textures"]) - 1}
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

    def save(self, path):
        self.data.extend(b"\0" * (-len(self.data) % 4))
        self.json["buffers"] = [{"byteLength": len(self.data)}]
        text = json.dumps({k: v for k, v in self.json.items() if v != []}, separators=(",", ":")).encode()
        text += b" " * (-len(text) % 4)
        whole = struct.pack("<III", 0x46546C67, 2, 28 + len(text) + len(self.data))
        whole += struct.pack("<II", len(text), 0x4E4F534A) + text
        whole += struct.pack("<II", len(self.data), 0x004E4942) + self.data
        with open(path, "wb") as f:
            # without the time, so that a model that did not change is the same file
            f.write(gzip.compress(whole, 9, mtime=0))


def linear(rgb):
    """Vertex colours are stored as light, not as screen values"""
    rgb = np.asarray(rgb)
    return np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)


# ---------- putting a figure together ----------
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
        self.palette = palette
        self.pieces = {}
        self.notes = []
        self.authors = set()
        self.triangles = 0
        # every side of a part that has or could have a print: name, part, side, picture
        self.sheets = []

    def note(self, part, kind, text, **more):
        self.notes.append({"part": part["id"], "name": part["name"], "kind": kind, "text": text, **more})

    def colour(self, brick_link):
        for ours, theirs in self.plan["colours"].values():
            if ours == brick_link:
                return self.palette[theirs]
        raise ValueError(f"BrickLink's colour {brick_link} is not in scripts/figures3d.yaml")

    def named_colour(self, name, otherwise):
        # "Lime", but also "Lime Double" and "Flat Silver Prosthetic / Cybernetic"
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

    def add(self, bone, file, colour, matrix=None, prints=None, loose=False):
        corners, colours, missing = self.load(file, colour)
        if missing:
            self.notes.append({"part": file, "name": file, "kind": "missing", "text": f"files not on ldraw.org: {', '.join(sorted(missing))}"})
        if len(corners) == 0:
            return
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
        if matrix is not None:
            corners = corners @ matrix[:3, :3].T + matrix[:3, 3]
            normals = normals @ matrix[:3, :3].T
        self.triangles += len(corners)
        self.pieces.setdefault(bone, []).append((loose, (corners @ FLIP * SCALE, normals @ FLIP, colours, shot_of, places, textures)))

    def photo_print(self, part, kind, colour, corners, yaws, pitches, least=0.8):
        """A print from BrickLink's photo, or None, with a note either way"""
        rgb = open_photo(part["id"])
        shots, cameras, best = None, None, 0
        by_hand = self.plan["parts"].get(part["id"], {}).get("photoAt")
        if by_hand and rgb is not None:
            whole = np.ones(rgb.shape[:2], bool)
            shots = [
                {"rgb": rgb, "solid": whole, "middle": x, "top": top, "bottom": low, "left": max(0, int(x - (low - top) * 0.45)), "right": int(x + (low - top) * 0.45)}
                for x, top, low in by_hand
            ]
        for separate in SEPARATORS if rgb is not None and not shots else []:
            if separate is by_rows and best > 0:
                break
            found = find_shots(rgb, kind, colour, separate, self.plan["parts"].get(part["id"], {}).get("photoBottom"))
            if not found:
                continue
            if kind == "torso":
                shots = found
                break
            views = [find_camera(shot, corners, [yaw + 180 * index for yaw in yaws], pitches, least) for index, shot in enumerate(found)]
            if not all(views):
                continue
            # a second shot is worth a slightly worse outline
            score = min(view["match"] for view in views) + 0.05 * len(views)
            if score > best:
                shots, cameras, best = found, views, score
            if best > 1:
                break
        found = len(shots or [])
        cameras = list(cameras or [None] * found)
        textures = [print_texture(shot, colour, camera) for shot, camera in zip(shots or [], cameras)]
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
        matches = [camera["match"] for camera in cameras[:found] if camera]
        self.note(part, "photo", text, **({"match": round(float(min(matches)), 2)} if matches else {}))
        return {"kind": kind, "shots": shots[:sides], "cameras": cameras[:sides], "textures": textures[:sides]}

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
            for found in re.finditer(r"/\s*([A-Z][\w\- ]*?) Hand(s| Left| Right)\b", name):
                if found[2] in ("s", f" {side}"):
                    hands[bone] = self.named_colour(found[1], colour)
        for bone, arm_file in (("R", "3818.dat"), ("L", "3819.dat")):
            self.add(f"arm{bone}", arm_file, arms[bone])
            self.add(f"hand{bone}", "3820.dat", hands[bone])

    def head(self, part, colour, file):
        prints = None
        if not file:
            corners, _, _ = self.load("3626c.dat", colour)
            prints = self.photo_print(part, "head", colour, corners, [0], range(0, 31, 3))
        self.add("head", file or "3626c.dat", colour, prints=prints)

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
            self.add(bone, file, colours[bone], prints=piece)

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
        on_head = re.search(r"Hair|Headgear|Visor|Hat\b|Helmet|Head\b|Bandana", part["name"])
        prints = None
        if fix.get("photo"):
            corners = self.load(files[0], colour)[0] @ matrix[:3, :3].T
            # chosen by hand, so a rougher match will do
            prints = self.photo_print({**part, "id": fix["photo"]}, "head", colour, corners, range(-60, 61, 10), range(0, 41, 5), 0.7)
            if prints:
                prints["turned"] = matrix[:3, :3]
        elif fix.get("plainShape"):
            self.note(part, "plain", "LDraw has it without this print only")
        # hair, hats, masks and armour come off; a skull or a rib cage is the bone itself
        loose = not re.search(r"Head,|Skeleton|Lower Body|Brick, Round|Legs Mech|Torso Mech|Arm Mech|Leg Mech|Slope 65|^Cone", part["name"])
        bone = fix.get("on") or ("hips" if skirt else "head" if on_head else "torso")
        for place in fix.get("at", [[0, 0, 0]]):
            self.add(bone, files[0], colour, move(*place) @ matrix, prints, loose)
        for extra in fix.get("also", []):
            self.add(extra.get("on", bone), extra["file"], self.named_colour(extra.get("colour", ""), colour), placing(extra), loose=loose)
        return None

    def build(self, parts, own=None):
        skeleton = any(re.match(r"(93060|60115|6260)", part["id"]) for part in parts)
        for part in parts:
            fix = {**self.plan["parts"][part["id"]], **(own or {}).get(part["id"], {})}
            files = fix["files"]
            colour = self.colour(part["colour"])
            if part["id"].startswith("973"):
                self.torso(part, colour, files[0] if files else None)
            elif part["id"].startswith("3626"):
                self.head(part, colour, files[0] if files else None)
            elif part["id"].startswith("970"):
                self.legs(part, colour, files)
            else:
                self.other(part, colour, fix, files, skeleton)
        return SKELETON if skeleton else MINIFIGURE

    def assemble(self, figure_id):
        """The whole figure, from its part list, from the bricks of its own build, or from both"""
        own = self.plan["notes"].get(figure_id) or {}
        bricks = self.plan.get("builds", {}).get(figure_id)
        limbs = own.get("limbs")
        bones = self.bricks(bricks, own.get("facing", 0)) if bricks and not limbs else self.build(self.plan["figures"][figure_id], own.get("parts"))
        if limbs:
            self.limbs(bricks or [], limbs, bones)
        for extra in own.get("add", []):
            self.add(extra.get("on", "torso"), extra["file"], self.named_colour(extra["colour"], None), placing(extra), loose=True)
        return bones

    def brick_print(self, name, file, colour):
        """The print of a brick that LDraw lacks: a picture of each side, drawn by hand or None"""
        part = {"id": name, "name": f"{file[:-4]} with the print {name}"}
        corners, _, _ = self.load(file, colour)
        sides = []
        for side, (words, _, _) in BRICK_SIDES.items():
            texture = fixed_print(f"{name}-{side}")
            if texture is not None:
                sides.append((side, texture))
            elif side > 1:
                continue
            _, _, (width, height) = brick_side(corners, side)
            blank = np.ones((round(height * 20), round(width * 20), 3)) * np.array(colour[:3])
            self.sheets.append({"name": f"{name}-{side}", "part": part["name"], "side": words, "source": "blank" if texture is None else "fixed", "picture": blank if texture is None else texture})
        if sides:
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
        for _, _, file, colour, matrix, prints in sorted(placed_bricks, key=lambda each: -each[1][1]):
            self.add("torso", file, colour, move(-middle[0], 0, -middle[2]) @ matrix, prints=prints, loose=True)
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
            for _, _, file, colour, matrix, prints in sorted(inside, key=lambda each: -each[1][1]):
                self.add(place["on"], file, colour, matrix, prints=prints, loose=True)

    def place_bricks(self, bricks, where):
        """Each brick's lowest and highest corner, file, colour, matrix and prints"""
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
                placed_bricks.append((points.min(0), points.max(0), brick["file"], colour, matrix, prints))
            else:
                self.note({"id": brick["file"], "name": brick["file"]}, "missing", "LDraw has no model of it")
        return placed_bricks

    def write(self, path, bones):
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
            fixed = [piece for loose, piece in pieces if not loose]
            for number, piece in enumerate([piece for loose, piece in pieces if loose]):
                extras.append((name, f"{name}-{number + 1}", piece))
            if children:
                node["children"] = children
            self.mesh(glb, node, fixed)
            glb.json["nodes"].append(node)
        # what can come off is a node of its own, so that a figure can be built piece by piece
        for bone, name, piece in extras:
            glb.json["nodes"][names.index(bone)].setdefault("children", []).append(len(glb.json["nodes"]))
            glb.json["nodes"].append({"name": name})
            self.mesh(glb, glb.json["nodes"][-1], [piece])
        glb.save(path)

    def mesh(self, glb, node, pieces):
        primitives = self.primitives(glb, pieces)
        if primitives:
            glb.json["meshes"].append({"primitives": primitives})
            node["mesh"] = len(glb.json["meshes"]) - 1

    @staticmethod
    def primitives(glb, pieces):
        primitives, plain = [], []
        for corners, normals, colours, shot_of, places, textures in pieces:
            for index, texture in enumerate(textures):
                on = shot_of == index
                if on.any():
                    primitives.append(glb.primitive(corners[on], normals[on], uv=places[on], texture=texture))
            on = shot_of < 0
            plain.append((corners[on], normals[on], colours[on]))
        if plain:
            corners, normals, colours = (np.concatenate(column) for column in zip(*plain))
            for alpha in np.unique(colours[:, 3]):
                on = colours[:, 3] == alpha
                primitives.append(glb.primitive(corners[on], normals[on], linear(colours[on, :3]), alpha=float(alpha)))
        return primitives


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
    path = os.path.join(OUT, f"{figure_id}.glb.gz")
    if own.get("flat"):
        if os.path.exists(path):
            os.remove(path)
        return figure_id, {"flat": own["flat"]}
    try:
        figure = Figure(plan, read_colours())
        bones = figure.assemble(figure_id)
        figure.write(path, bones)
        return figure_id, {
            "rig": "skeleton" if bones is SKELETON else "bricks" if bones is BRICKS else "minifigure",
            "notes": figure.notes,
            "authors": sorted(figure.authors),
            "triangles": figure.triangles,
            "size": os.path.getsize(path),
        }
    except Exception as error:  # one bad figure must not stop the others
        return figure_id, {"error": f"{type(error).__name__}: {error}"}


def main():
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
