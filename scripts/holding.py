"""Lays things for the hands of the 3D figures around the hole of a hand; used by buildFigures3d.py.

LDraw draws each part around a point of its own, so nothing says where a sword is held. But
every LEGO handle is a bar 8 units thick, and every hand and clip has a hole of that size.
So the bar is looked for in the triangles, and laid along y at the origin; the site puts that in
the hand (src/lib/three/grips.js). The items are in scripts/held-items.yaml. All of it is in
LDraw's units: y points down, the front is -z.
"""
import math

import numpy as np

RADIUS = 4.0
# LDraw draws a circle with 16 corners, or 8 or 48 where it wants to be coarse or fine
SIDES = (16, 48, 8)
AXES = np.eye(3)


def bars(corners, least=1.5):
    """Every round bar or hole of RADIUS along x, y or z, the longest first:
    { axis, centre, low, high, length }, with low and high along the axis"""
    found = []
    edges = np.stack([corners[:, [0, 1]], corners[:, [1, 2]], corners[:, [2, 0]]], 1)
    along = edges[:, :, 1] - edges[:, :, 0]
    lengths = np.linalg.norm(along, axis=2)
    cross = np.cross(corners[:, 1] - corners[:, 0], corners[:, 2] - corners[:, 0])
    normals = cross / (np.linalg.norm(cross, axis=1, keepdims=True) + 1e-9)
    for axis in range(3):
        others = [each for each in range(3) if each != axis]
        beside = np.abs(normals[:, axis]) < 0.02
        for sides in SIDES:
            chord = 2 * RADIUS * math.sin(math.pi / sides)
            middle = RADIUS * math.cos(math.pi / sides)
            # one edge of each facet lies across the bar, and is as long as a side of the circle
            fits = beside[:, None] & (np.abs(lengths - chord) < 0.04 * chord + 0.01) & (np.abs(along[:, :, axis]) < 0.02)
            faces, which = np.nonzero(fits)
            if len(faces) < 3:
                continue
            middles = edges[faces, which].mean(1)[:, others]
            outward = normals[faces][:, others]
            low, high = corners[faces, :, axis].min(1), corners[faces, :, axis].max(1)
            # the middle of the circle is on one side or the other: a bar, or a hole
            votes = np.concatenate([middles - middle * outward, middles + middle * outward])
            low, high, facing = np.tile(low, 2), np.tile(high, 2), np.arctan2(np.tile(outward[:, 1], 2), np.tile(outward[:, 0], 2))
            _, groups = np.unique(np.round(votes / 0.25), axis=0, return_inverse=True)
            groups = groups.ravel()
            for group in range(groups.max() + 1):
                centre = votes[groups == group].mean(0)
                near = np.linalg.norm(votes - centre, axis=1) < 0.2
                # a corner rounded off is part of a circle too: a bar goes at least a third of the way
                turned = len(np.unique(np.round(facing[near] / (2 * math.pi / sides)))) / sides
                if turned < 0.3:
                    continue
                for start, end in joined(low[near], high[near]):
                    if end - start < least:
                        continue
                    place = np.zeros(3)
                    place[others], place[axis] = centre, (start + end) / 2
                    if not any(each["axis"] == axis and np.linalg.norm(each["centre"] - place) < 1 for each in found):
                        found.append({"axis": axis, "centre": place, "low": start, "high": end, "length": end - start})
    return sorted(found, key=lambda each: -each["length"])


def joined(low, high, gap=0.6):
    """The stretches of a line that are covered, small gaps apart"""
    stretches = []
    for start, end in sorted(zip(low, high)):
        if stretches and start <= stretches[-1][1] + gap:
            stretches[-1][1] = max(stretches[-1][1], end)
        else:
            stretches.append([start, end])
    return stretches


def direction(axis, sign=1.0):
    return AXES[axis] * sign


def frame(up, front):
    """The turn that brings up to -y and front to -z"""
    y, z = -up, -(front - up * (front @ up))
    z = z / np.linalg.norm(z)
    m = np.eye(4)
    m[:3, :3] = np.stack([np.cross(y, z), y, z])
    return m


def shifted(offset):
    m = np.eye(4)
    m[:3, 3] = offset
    return m


def turned(degrees):
    """About x, y and z, in that order, as in figures3d.yaml"""
    m = np.eye(4)
    for axis, angle in enumerate(degrees):
        c, s = math.cos(math.radians(angle)), math.sin(math.radians(angle))
        i, j = ((1, 2), (2, 0), (0, 1))[axis]
        one = np.eye(4)
        one[i, i] = one[j, j] = c
        one[i, j], one[j, i] = -s, s
        m = one @ m
    return m


def moved(matrix, corners):
    return corners @ matrix[:3, :3].T + matrix[:3, 3]


def held_by_bar(corners, along=None):
    """Where a part has to go for its handle to be in a hole that runs along y at the origin:
    what is heavier upwards, and what sticks out to the front. Without a handle, None"""
    found = bars(corners)
    if along is not None:
        found = [each for each in found if each["axis"] == "xyz".index(along)] or found
    if not found:
        return None
    # parts are drawn upright and near their handle, so a barrel further off is not mistaken for it
    bar = max(found, key=lambda each: each["length"] - 0.3 * np.linalg.norm(each["centre"]) - (0 if each["axis"] == 1 else 6))
    axis, hold = bar["axis"], bar["centre"].copy()
    areas = np.linalg.norm(np.cross(corners[:, 1] - corners[:, 0], corners[:, 2] - corners[:, 0]), axis=1)
    middles = corners.mean(1)
    weight = (middles * areas[:, None]).sum(0) / areas.sum() - hold
    points = corners.reshape(-1, 3)
    size = np.ptp(points[:, axis])
    leaning = abs(weight[axis]) > 0.06 * size
    up = direction(axis, np.sign(weight[axis]) if leaning else -1.0)
    # a long shaft with something at its end is held below the middle, a staff in the middle
    if leaning and bar["length"] > 30:
        hold = hold - up * bar["length"] * 0.18
    beside = weight - up * (weight @ up)
    if np.linalg.norm(beside) > 1:
        front = beside / np.linalg.norm(beside)
    else:
        spread = middles - hold
        spread = spread - np.outer(spread @ up, up)
        sizes, ways = np.linalg.eigh((spread * areas[:, None]).T @ spread)
        front = ways[:, 2] if sizes[2] > 1.3 * sizes[1] else (direction(2) if axis != 2 else direction(1))
        # flat on both sides: as it was drawn, as far as that goes
        if front @ np.array([0.1, 0.01, 1.0]) > 0:
            front = -front
    return frame(up, front) @ shifted(-hold)


def held_by_edge(corners, middle=False):
    """For what has no handle, such as a tile: upright, its lower edge in the hand, its flat side to
    the front. With middle, that is what is in the hand"""
    points = corners.reshape(-1, 3)
    sizes = np.ptp(points, axis=0)
    thin = int(np.argmin(sizes)) if sizes.min() < 0.6 * np.sort(sizes)[1] else 2
    # what is drawn lying down has its top up, and that becomes the front
    up, front = (direction(2), direction(1, -1)) if thin == 1 else (direction(1, -1), direction(thin, -1))
    m = frame(up, front)
    points = moved(m, corners).reshape(-1, 3)
    low, high = points.min(0), points.max(0)
    centre = (low + high) / 2
    return shifted([-centre[0], -centre[1] if middle else 3 - high[1], -high[2] - 5 if middle else -centre[2]]) @ m


def wrist(matrix):
    """How far a hand has to turn for what it holds to stand upright, in degrees: a shield has its
    handle across, so in a hand that hangs down it lies on its side"""
    across = -matrix[0, 1]
    return round(90 * np.sign(across)) if abs(across) > 0.9 else 0


def put_together(entries, load):
    """The parts of one item, in the hole of a hand: [(matrix, entry, whatever load gave)]. load
    gives a part's triangles first, or None if there is no model of it. An entry says how it goes on
    what is there already:
      nothing          it is what is held
      goes: above      its end on the upper end: a blade on a hilt
      goes: below      the same, at the lower end
      goes: clip       its clip round the upper end: an axe head on its shaft
      goes: side       sticking out to the front at the upper end: the blade of a scythe
      goes: front      out of the front: the flame of a flamethrower
      turn, move       or by hand, from the hole and around the part's own origin
    back: true turns it round, and grip: x, y or z says which way its handle runs"""
    done, whole = [], []
    for entry in entries:
        loaded = load(entry)
        if loaded is None or len(loaded[0]) == 0:
            if not done:
                return []
            continue
        corners, goes = loaded[0], entry.get("goes")
        if "turn" in entry or "move" in entry:
            matrix = shifted(entry.get("move", [0, 0, 0])) @ turned(entry.get("turn", [0, 0, 0]))
        else:
            matrix = held_by_bar(corners, entry.get("grip"))
            if matrix is None or entry.get("middle"):
                matrix = held_by_edge(corners, entry.get("middle", False))
            if entry.get("back"):
                matrix = turned([0, 180, 0]) @ matrix
            if goes and whole:
                there = np.concatenate(whole).reshape(-1, 3)
                own = moved(matrix, corners).reshape(-1, 3)
                top, bottom, nearest = there[:, 1].min(), there[:, 1].max(), there[:, 2].min()
                # an end goes this far into the other, as a bar goes into a hilt
                into = entry.get("into", 8)
                if goes == "above":
                    matrix = shifted([0, top + into - own[:, 1].max(), 0]) @ matrix
                elif goes == "below":
                    matrix = shifted([0, bottom - into + own[:, 1].max(), 0]) @ turned([180, 0, 0]) @ matrix
                elif goes == "clip":
                    matrix = shifted([0, top + into, 0]) @ matrix
                elif goes == "side":
                    matrix = shifted([0, top + into, 6]) @ turned([90, 0, 0]) @ shifted([0, -own[:, 1].max(), 0]) @ matrix
                elif goes == "front":
                    tip = there[there[:, 2] < nearest + 1]
                    matrix = shifted([0, (tip[:, 1].min() + tip[:, 1].max()) / 2, nearest + entry.get("into", 2)]) @ turned([90, 0, 0]) @ shifted([0, -own[:, 1].max(), 0]) @ matrix
                else:
                    raise ValueError(f"goes: {goes} is not a way to put things together")
        whole.append(moved(matrix, corners))
        done.append((matrix, entry, loaded))
    return done
