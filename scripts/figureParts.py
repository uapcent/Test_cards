"""Lists the parts of the finished 3D figures that the creator (#/creator) puts together, and draws an icon of each.

    python scripts/figureParts.py

`npm run figures-3d` runs it after building, and `npm run figures-3d -- --parts` only this. It reads
assets/figures_3d/*.glb and writes assets/figures_3d/parts/: index.json, and <slot>-<id>.webp for each part, drawn
by itemIcons.py. A part goes by the BrickLink ID of a figure that has it, and stays with that one for as long as it does,
since saved characters and links name it. Only icons of parts that changed are drawn again, and the same models always
give the same files. See docs/figures-3d.md.
"""
import collections
import functools
import glob
import hashlib
import json
import os
import re
import sys
from multiprocessing import Pool

import numpy as np
import yaml

from itemIcons import draw, open_model, shapes_of, together, turned
from models import model_names

FIGURES = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "figures_3d")
PARTS = os.path.join(FIGURES, "parts")
INDEX = os.path.join(PARTS, "index.json")
FACES = os.path.join(os.path.dirname(os.path.dirname(FIGURES)), "data", "faces.yaml")
SLOTS = ["headgear", "head", "torso", "back", "legs"]

# the joints of an ordinary minifigure, each where it hangs from the one before. A skeleton's arms are elsewhere, and
# somebody with four has more of them: nothing else would fit either
JOINTS = {
    "torso": (0, 0, 0), "head": (0, 0.6, 0), "hips": (0, -0.8, 0), "legR": (0, -0.3, 0), "legL": (0, -0.3, 0),
    "armR": (-0.389, -0.223, 0), "armL": (0.387, -0.222, 0), "handR": (-0.125, -0.475, 0.238), "handL": (0.125, -0.475, 0.25),
}
SECOND_ARMS = {"armR2", "armL2"}
# battle droids: a single piece that is all torso, though it has the joints. See also src/lib/three/grips.js. And
# General Grievous, whose joints are his own
DROIDS = {"sw0001c", "sw0300", "sw0515"}
# how wide, high and deep a plain head is; any other was made in the shape of somebody
HEAD = (0.64, 0.7, 0.64)
# made for legs far taller than any other: on them it would lie deep under the floor
LEFT_OUT = {("back", "tlm029")}  # Lord Business's cape

# how much headgear and what is on the torso may cut into each other: 95% of the real figures that wear
# both stay below. It is the share of the smaller one's surface, on a grid with cells of this size
CLASH = 0.12
CELL = 0.05
# each triangle is looked at in so many places along a side
STEPS = 6

FRONT = turned("x", 10) @ turned("y", -22)
BEHIND = turned("x", 10) @ turned("y", 158)
# a head whose other face is in front
TURNED = FRONT @ turned("y", 180)


def slot_of(piece):
    """What is loose on the head or the torso has a slot of its own. "head-1" is a hat, and "head" the head"""
    bone, _, loose = piece.partition("-")
    if bone == "head":
        return "headgear" if loose else "head"
    if bone == "torso":
        return "back" if loose else "torso"
    return "legs" if bone in ("hips", "legR", "legL") else "torso"


@functools.cache
def raised():
    """{figure: how far up its head is, in LDraw units}, from the builder"""
    with open(os.path.join(FIGURES, "index.json"), encoding="utf8") as f:
        return {figure: entry["raised"] for figure, entry in json.load(f)["figures"].items() if "raised" in entry}


def print_of(shapes):
    """The same for two parts only if they look the same in every way"""
    whole = hashlib.md5()
    for _, corners, colours, places, printed, material in shapes:
        # a rounded -0.0 is other bytes than 0.0
        for numbers, digits in ((corners, 3), (colours, 2), (places, 3)):
            whole.update((np.round(numbers, digits) + 0.0).tobytes())
        whole.update(printed or b"")
        looks = material.get("pbrMetallicRoughness", {})
        whole.update(json.dumps([looks.get("metallicFactor", 1), looks.get("roughnessFactor", 1), looks.get("baseColorFactor", [1, 1, 1, 1])[3], material.get("alphaMode", "OPAQUE")]).encode())
    return whole.hexdigest()


def split(figure):
    """The parts of a figure, {slot: (print, shapes)}, or why it has none to give"""
    if figure in DROIDS:
        return figure, "a battle droid"
    gltf, binary = open_model(FIGURES, figure)
    places = {node.get("name"): node.get("translation", (0, 0, 0)) for node in gltf["nodes"]}
    if SECOND_ARMS & places.keys() or not all(name in places and np.allclose(places[name], place, atol=0.002) for name, place in JOINTS.items()):
        return figure, "other joints"
    # all as if no head were raised: the same head is one part, and src/lib/three/figures.js raises it for what is around the
    # neck. That goes down as far here, so that it cuts into a hat as much as it does there
    down = np.array([0, raised().get(figure, 0) / 40, 0])
    parts = collections.defaultdict(list)
    for shape in shapes_of(gltf, binary):
        # a shape of several materials hangs from its piece, under a name of its own
        piece = next(name for name in reversed(shape[0]) if name.split("-")[0] in JOINTS)
        slot = slot_of(piece)
        if slot in ("head", "headgear", "back") and down.any():
            shape = (shape[0], shape[1] - down, *shape[2:])
        parts[slot].append(shape)
    if not {"head", "torso", "legs"} <= parts.keys():
        return figure, "no head, torso or legs of its own"
    return figure, {slot: (print_of(shapes), shapes) for slot, shapes in parts.items()}


def corners_of(shapes):
    return np.concatenate([corners for _, corners, *_ in shapes])


def is_plain(shapes):
    return np.allclose(np.ptp(corners_of(shapes).reshape(-1, 3), axis=0), HEAD, atol=0.03)


def cells(shapes):
    """The cells of a grid that a part's surface goes through, each as one number"""
    weights = np.array([(i, j, STEPS - i - j) for i in range(STEPS + 1) for j in range(STEPS + 1 - i)]) / STEPS
    points = np.einsum("wk,tkd->twd", weights, corners_of(shapes)).reshape(-1, 3)
    x, y, z = np.floor((points + 10) / CELL).astype(np.int64).T
    return np.unique(x * 1_000_000 + y * 1000 + z)


def clashes(headgear, back):
    """{what is on the torso: [the headgear it cuts into]}"""
    over, under = ({name: cells(shapes) for name, shapes in parts.items()} for parts in (headgear, back))
    if not over or not under:
        return {}
    shared = np.intersect1d(np.concatenate([*over.values()]), np.concatenate([*under.values()]))
    # which part goes through which of the cells that matter; the product counts what two have in common
    through = [np.array([np.isin(shared, each, assume_unique=True) for each in found.values()], np.float32) for found in (over, under)]
    common = through[1] @ through[0].T
    sizes = np.minimum.outer([len(each) for each in under.values()], [len(each) for each in over.values()])
    names = list(over)
    return {name: [names[at] for at in np.flatnonzero(row)] for name, row in zip(under, common / sizes > CLASH)}


def by_id(figure):
    """sw0002 before sw0010, and sw0010 before sw0010a"""
    return [(int(each), "") if each.isdigit() else (-1, each) for each in re.findall(r"\d+|\D+", figure)]


def list_parts(figures, before):
    """{slot: {id: (entry for the index, shapes)}}"""
    found = {slot: collections.defaultdict(list) for slot in SLOTS}
    for figure in sorted(figures, key=by_id):
        for slot, (look, _) in figures[figure].items():
            found[slot][look].append(figure)
    listed = {}
    for slot in SLOTS:
        parts = {}
        for look, owners in found[slot].items():
            if any((slot, owner) in LEFT_OUT for owner in owners):
                continue
            # the name it had, if that figure still has it
            name = next((owner for owner in owners if owner in before.get(slot, {})), owners[0])
            parts[name] = ({"figures": owners, "look": look[:8]}, figures[name][slot][1])
        listed[slot] = {name: parts[name] for name in sorted(parts, key=by_id)}
    for entry, shapes in listed["head"].values():
        # nobody wears anything on a head like Yoda's
        if not is_plain(shapes) and not any("headgear" in figures[owner] for owner in entry["figures"]):
            entry["bare"] = True
    shapes = {slot: {name: part[1] for name, part in listed[slot].items()} for slot in ("headgear", "back")}
    for name, cut in clashes(shapes["headgear"], shapes["back"]).items():
        if cut:
            listed["back"][name][0]["clashes"] = cut
    return listed


def icon_of(slot, name):
    return os.path.join(PARTS, f"{slot}-{name}.webp")


def draw_part(job):
    slot, name, shapes, front = job
    draw(*together(shapes), BEHIND if slot == "back" else TURNED if front == 2 else FRONT).save(icon_of(slot, name), "WEBP", quality=82, method=6)
    return slot


def main():
    before = {}
    if os.path.isfile(INDEX):
        with open(INDEX, encoding="utf8") as f:
            before = json.load(f)
    with Pool(min(6, os.cpu_count() or 1)) as pool:
        split_up = dict(pool.imap(split, model_names(FIGURES)))
        figures = {figure: parts for figure, parts in split_up.items() if not isinstance(parts, str)}
        listed = list_parts(figures, before)
        with open(FACES, encoding="utf8") as f:
            faces = yaml.safe_load(f) or {}
        for name, (entry, _) in listed["head"].items():
            if faces.get(name, {}).get("front") == 2:
                entry["front"] = 2
        os.makedirs(PARTS, exist_ok=True)
        icons = {icon_of(slot, name) for slot in SLOTS for name in listed[slot]}
        for path in glob.glob(os.path.join(PARTS, "*.webp")):
            if path not in icons:
                os.remove(path)
        jobs = [
            (slot, name, shapes, entry.get("front"))
            for slot in SLOTS
            for name, (entry, shapes) in listed[slot].items()
            if any(before.get(slot, {}).get(name, {}).get(key) != entry.get(key) for key in ("look", "front")) or not os.path.isfile(icon_of(slot, name))
        ]
        drawn = collections.Counter(pool.imap(draw_part, jobs, chunksize=4))
    # last, so that a stopped run draws again what it had not drawn. A line for each part
    lines = [
        json.dumps(slot) + ":{\n" + ",\n".join(json.dumps(name) + ":" + json.dumps(entry, separators=(",", ":")) for name, (entry, _) in listed[slot].items()) + "\n}"
        for slot in SLOTS
    ]
    with open(INDEX, "w", encoding="utf8", newline="\n") as f:
        f.write("{\n" + ",\n".join(lines) + "\n}\n")
    print(f"{sum(map(len, listed.values()))} parts of {len(figures)} figures: {', '.join(f'{len(listed[slot])} {slot}' for slot in SLOTS)}")
    print(f"{drawn.total()} icons drawn")


if __name__ == "__main__":
    main()
