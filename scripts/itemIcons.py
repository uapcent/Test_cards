"""Draws the icon of each thing a 3D figure can hold, from its finished model.

    python scripts/itemIcons.py              every item
    python scripts/itemIcons.py katana mug   only these
    python scripts/itemIcons.py --minikits   those of the minikits, all or by name
    python scripts/itemIcons.py --canisters  those of the canisters their pieces come in

`npm run held-items` runs it after building, and `npm run minikits` for those. It reads assets/figures_3d/items/<item>.glb and writes
<item>.webp beside it, for the pickers on #/figures-3d and #/creator; one without a model any more goes. Only numpy
and Pillow are needed. It is a small renderer of its own: each triangle is filled in turn, and the nearest wins.
figureParts.py draws with it too.
The same model always gives the same file.
"""
import glob
import io
import json
import os
import struct
import sys
from multiprocessing import Pool

import numpy as np
from PIL import Image

from models import model_names, read_model

FIGURES = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "figures_3d")
ITEMS = os.path.join(FIGURES, "items")
SIZE = 96
# minikits are shown larger, on #/minikits
KITS = os.path.join(FIGURES, "minikits")
CANISTERS = os.path.join(FIGURES, "canisters")
KIT_SIZE = 256
# drawn this many times larger and then made smaller, for smooth edges
FINER = 3
# how much of the icon the item takes
FILLS = 0.9
# so many times longer than wide, it is laid on the diagonal, or it would be a thin line
LONG = 1.9
LIGHT = np.array([-0.45, 0.7, 0.6]) / np.linalg.norm([-0.45, 0.7, 0.6])

TYPES = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
WIDTHS = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}


def turned(axis, degrees):
    c, s = np.cos(np.radians(degrees)), np.sin(np.radians(degrees))
    return np.array({
        "x": [[1, 0, 0], [0, c, -s], [0, s, c]],
        "y": [[c, 0, s], [0, 1, 0], [-s, 0, c]],
        "z": [[c, -s, 0], [s, c, 0], [0, 0, 1]],
    }[axis])


def placed(node):
    """A node's own matrix"""
    if "matrix" in node:
        return np.array(node["matrix"], float).reshape(4, 4).T
    x, y, z, w = node.get("rotation", [0, 0, 0, 1])
    matrix = np.eye(4)
    matrix[:3, :3] = np.array([
        [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
        [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
        [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
    ]) * np.array(node.get("scale", [1, 1, 1]))
    matrix[:3, 3] = node.get("translation", [0, 0, 0])
    return matrix


def open_model(folder, name):
    """What a model says of itself, and its numbers and pictures"""
    data = read_model(folder, name)
    length = struct.unpack("<I", data[12:16])[0]
    return json.loads(data[20:20 + length]), data[28 + length:]


def shapes_of(gltf, binary):
    """Every shape of an open model, one after another: the nodes it hangs from by name, its triangles, their colours
    (linear), where their corners are on its picture, that picture as it is in the file or None, and its material"""

    def numbers(index):
        accessor = gltf["accessors"][index]
        view = gltf["bufferViews"][accessor["bufferView"]]
        kind, width = np.dtype(TYPES[accessor["componentType"]]), WIDTHS[accessor["type"]]
        start = view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
        stride = view.get("byteStride") or kind.itemsize * width
        found = np.ndarray((accessor["count"], width), kind, binary, start, (stride, kind.itemsize))
        return found / np.iinfo(kind).max if accessor.get("normalized") else found.astype(float)

    def picture(index):
        texture = gltf["textures"][index]
        source = texture.get("source", texture.get("extensions", {}).get("EXT_texture_webp", {}).get("source"))
        view = gltf["bufferViews"][gltf["images"][source]["bufferView"]]
        start = view.get("byteOffset", 0)
        return binary[start:start + view["byteLength"]]

    def walk(index, above, names):
        node = gltf["nodes"][index]
        matrix = above @ placed(node)
        names = (*names, node.get("name") or "")
        for shape in gltf["meshes"][node["mesh"]]["primitives"] if "mesh" in node else []:
            at = numbers(shape["attributes"]["POSITION"])
            order = numbers(shape["indices"]).astype(int).ravel() if "indices" in shape else np.arange(len(at))
            material = gltf["materials"][shape["material"]] if "material" in shape else {}
            looks = material.get("pbrMetallicRoughness", {})
            colour = np.tile(np.array(looks.get("baseColorFactor", [1, 1, 1, 1]), float)[:3], (len(at), 1))
            if "COLOR_0" in shape["attributes"]:
                colour = colour * numbers(shape["attributes"]["COLOR_0"])[:, :3]
            place, printed = np.zeros((len(at), 2)), None
            if "baseColorTexture" in looks and "TEXCOORD_0" in shape["attributes"]:
                place, printed = numbers(shape["attributes"]["TEXCOORD_0"]), picture(looks["baseColorTexture"]["index"])
            corners = ((matrix[:3, :3] @ at.T).T + matrix[:3, 3])[order].reshape(-1, 3, 3)
            yield names, corners, colour[order].reshape(-1, 3, 3).mean(1), place[order].reshape(-1, 3, 2), printed, material
        for child in node.get("children", []):
            yield from walk(child, matrix, names)

    for root in gltf["scenes"][gltf.get("scene", 0)]["nodes"]:
        yield from walk(root, np.eye(4), ())


def together(shapes):
    """Several shapes as one, for draw(): triangles, colours, places, which picture each has (or -1), and the pictures"""
    corners, colours, places, which, pictures = [], [], [], [], []
    for _, corner, colour, place, printed, _ in shapes:
        if printed is not None:
            pictures.append(np.asarray(Image.open(io.BytesIO(printed)).convert("RGB")) / 255)
        corners.append(corner)
        colours.append(colour)
        places.append(place)
        which.append(np.full(len(corner), -1 if printed is None else len(pictures) - 1))
    return np.concatenate(corners), np.concatenate(colours), np.concatenate(places), np.concatenate(which), pictures


def clearness(shapes):
    """How much of what is behind it each triangle hides, from 0 to 1, for draw()"""
    return np.concatenate([np.full(len(corner), material["pbrMetallicRoughness"]["baseColorFactor"][3] if material.get("alphaMode") == "BLEND" else 1.0) for _, corner, _, _, _, material in shapes])


def best_side(points):
    """The turn that brings the broad side to the front, and what is long on the diagonal"""
    extent = np.ptp(points, axis=0)
    turn = turned("y", -22) @ turned("y", 90 if extent[2] > extent[0] * 1.15 else 0)
    wide, high = np.ptp(points @ turn.T, axis=0)[:2]
    tilt = -45 if high > LONG * wide else 45 if wide > LONG * high else 0
    return turned("x", 14) @ turned("z", tilt) @ turn


def draw(corners, colours, places, which, pictures, view=None, size=SIZE, hides=None):
    """`view` is the turn it is seen with; without one, whatever shows it best. With `hides`, from clearness(), clear
    plastic is seen through"""
    side = size * FINER
    seen = corners @ (best_side(corners.reshape(-1, 3)) if view is None else view).T
    low, high = seen[..., :2].min((0, 1)), seen[..., :2].max((0, 1))
    scale = side * FILLS / max(high - low)
    x = (seen[..., 0] - (low[0] + high[0]) / 2) * scale + side / 2
    y = side / 2 - (seen[..., 1] - (low[1] + high[1]) / 2) * scale
    z = seen[..., 2] * scale

    facing = np.cross(seen[:, 1] - seen[:, 0], seen[:, 2] - seen[:, 0])
    facing /= np.linalg.norm(facing, axis=1, keepdims=True) + 1e-9
    facing *= np.where(facing[:, 2:] < 0, -1, 1)
    shade = 0.38 + 0.72 * np.clip(facing @ LIGHT, 0, 1)
    plain = np.clip(colours, 0, 1) ** (1 / 2.2)

    image, covered, depth = np.zeros((side, side, 3)), np.zeros((side, side)), np.full((side, side), -np.inf)
    # what is clear comes last, from the back to the front, over what is already there
    order = range(len(corners)) if hides is None else np.lexsort((z.mean(1), hides < 1))
    for i in order:
        left, right = max(int(x[i].min()), 0), min(int(x[i].max()) + 2, side)
        top, bottom = max(int(y[i].min()), 0), min(int(y[i].max()) + 2, side)
        (ax, bx, cx), (ay, by, cy) = x[i], y[i]
        area = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if left >= right or top >= bottom or abs(area) < 1e-9:
            continue
        rows, columns = np.mgrid[top:bottom, left:right] + 0.5
        a = ((by - cy) * (columns - cx) + (cx - bx) * (rows - cy)) / area
        b = ((cy - ay) * (columns - cx) + (ax - cx) * (rows - cy)) / area
        share = np.stack([a, b, 1 - a - b], -1)
        near = share @ z[i]
        box = np.s_[top:bottom, left:right]
        inside = (share >= -1e-6).all(-1) & (near > depth[box])
        if not inside.any():
            continue
        colour = plain[i]
        if which[i] >= 0:
            sheet = pictures[which[i]]
            u, v = (share[inside] @ places[i]).T
            if places[i].min() < -0.5 or places[i].max() > 1.5:
                # cloth, whose picture repeats
                u, v = u % 1, v % 1
            height, width = sheet.shape[:2]
            colour = colour * sheet[np.clip((v * height).astype(int), 0, height - 1), np.clip((u * width).astype(int), 0, width - 1)]
        colour = np.clip(colour * shade[i] + 0.04, 0, 1)
        if hides is not None and hides[i] < 1:
            # a share of it, since both the near and the far wall are seen
            much = hides[i] * 0.45
            under = covered[box][inside][:, None]
            over = much + under * (1 - much)
            image[box][inside] = (colour * much + image[box][inside] * under * (1 - much)) / over
            covered[box][inside] = over[:, 0]
            continue
        depth[box][inside] = near[inside]
        image[box][inside] = colour
        covered[box][inside] = 1

    fine = np.dstack([image, covered]).reshape(size, FINER, size, FINER, 4).mean((1, 3))
    fine[..., :3] /= np.maximum(fine[..., 3:], 1e-6)
    return Image.fromarray((np.clip(fine, 0, 1) * 255).round().astype(np.uint8), "RGBA")


def draw_item(name):
    try:
        # its hose is only there for who can connect it
        shapes = [shape for shape in shapes_of(*open_model(ITEMS, name)) if shape[0][0] != "hose"]
        draw(*together(shapes)).save(os.path.join(ITEMS, f"{name}.webp"), "WEBP", quality=82, method=6)
        return name, None
    except Exception as error:  # one bad item must not stop the others
        return name, f"{type(error).__name__}: {error}"


def draw_kit(name):
    """From the front, the left and a little above, as it stands in the gallery"""
    try:
        view = turned("x", 18) @ turned("y", -30)
        draw(*together(shapes_of(*open_model(KITS, name))), view=view, size=KIT_SIZE).save(os.path.join(KITS, f"{name}.webp"), "WEBP", quality=82, method=6)
        return name, None
    except Exception as error:  # one bad minikit must not stop the others
        return name, f"{type(error).__name__}: {error}"


def draw_canister(name):
    """From the front and a little above, as it hangs in the air after it fell out of a pack"""
    try:
        view = turned("x", 14) @ turned("y", -24)
        shapes = list(shapes_of(*open_model(CANISTERS, name)))
        draw(*together(shapes), view=view, size=KIT_SIZE, hides=clearness(shapes)).save(os.path.join(CANISTERS, f"{name}.webp"), "WEBP", quality=88, method=6)
        return name, None
    except Exception as error:  # one bad canister must not stop the others
        return name, f"{type(error).__name__}: {error}"


def main():
    folder, draw_one = (KITS, draw_kit) if "--minikits" in sys.argv[1:] else (CANISTERS, draw_canister) if "--canisters" in sys.argv[1:] else (ITEMS, draw_item)
    models = set(model_names(folder))
    for path in glob.glob(os.path.join(folder, "*.webp")):
        if os.path.basename(path)[:-len(".webp")] not in models:
            os.remove(path)
    asked = [name for name in sys.argv[1:] if not name.startswith("--")] or sorted(models)
    names = [name for name in asked if name in models]
    for name in sorted(set(asked) - models):
        print(f"  {name}: has no model to draw")
    failed = 0
    with Pool(min(6, os.cpu_count() or 1)) as pool:
        for name, problem in pool.imap(draw_one, names):
            if problem:
                failed += 1
                print(f"  {name}: {problem}")
    print(f"{len(names) - failed} of {len(names)} icons drawn")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
