"""The cloth of the 3D figures, close up: brushed wool and a coarse knit, drawn here and not photographed.

`weave: wool` or `weave: knit` on a part in scripts/figures3d.yaml uses them (buildFigures3d.py). Each is a square that
repeats, TILE LDraw units wide: how light each point is next to the colour of the cloth, and which way it faces."""
import functools
import math

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter

SIZE = 256
TILE = 25.6
# drawn larger and made smaller, for smooth edges
FINER = 3


def _blur(a, much):
    return gaussian_filter(a, much, mode="wrap")


def _threads(seed, count, length, width, curl, shade):
    """Short curly threads on top of each other, over the edges and back in on the other side"""
    random = np.random.default_rng(seed)
    side = SIZE * FINER
    picture = Image.new("F", (side, side), shade(0.0, 0.5))
    pen = ImageDraw.Draw(picture)
    for number in range(count):
        x, y = random.uniform(0, side, 2)
        way, bend = random.uniform(0, 2 * math.pi), random.normal(0, curl)
        steps = max(3, int(random.uniform(0.5, 1.3) * length * FINER / 4))
        line = [(x, y)]
        for _ in range(steps):
            way += bend + random.normal(0, curl)
            x, y = x + 4 * math.cos(way), y + 4 * math.sin(way)
            line.append((x, y))
        value = shade(number / count, random.uniform())
        xs, ys = zip(*line)
        for over in (-side, 0, side):
            for down in (-side, 0, side):
                if max(xs) + over > -9 and min(xs) + over < side + 9 and max(ys) + down > -9 and min(ys) + down < side + 9:
                    pen.line([(a + over, b + down) for a, b in line], fill=value, width=max(1, round(width * FINER)), joint="curve")
    return np.asarray(picture.resize((SIZE, SIZE), Image.BOX), float)


def _noise(seed, much):
    a = _blur(np.random.default_rng(seed).normal(size=(SIZE, SIZE)), much)
    return a / a.std()


def _facing(height, steep):
    """Which way each point of a surface faces, as the colours of a normal map"""
    across = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * steep
    down = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * steep
    way = np.stack([-across, down, np.ones_like(height)], -1)
    return way / np.linalg.norm(way, axis=-1, keepdims=True) / 2 + 0.5


def _wool():
    # deep down it is dark, and a few pale hairs lie on top
    light = _threads(3, 9000, 13, 1.1, 0.14, lambda depth, luck: 0.62 + 0.28 * depth + 0.3 * luck * depth + (0.3 if luck > 0.97 else 0))
    light = (0.65 * light + 0.35 * _blur(light, 1.2)) * (1 + 0.05 * _noise(4, 12) + 0.04 * _noise(5, 3))
    return light / light.mean(), np.zeros_like(light), _facing(_blur(light, 0.8) + 0.035 * _noise(6, 4), 2.2)


def _knit():
    # rows of loops, no two the same, and light that comes through between them
    rows, loops = 16, 20
    y, x = np.mgrid[0:SIZE, 0:SIZE] / SIZE
    x = x + 0.008 * _noise(11, 5)
    y = y + 0.006 * _noise(12, 5)
    row = np.floor(y * rows)
    along = x * loops + 0.5 * (row % 2)
    u, v = along % 1 - 0.5, (y * rows) % 1 - 0.5
    # each loop is two strands that lean towards each other
    strand = np.maximum(*(np.exp(-(((u - side * (0.2 - 0.16 * v)) / 0.17) ** 2) - (v / 0.42) ** 4) for side in (1, -1)))
    fuzz = _threads(13, 4500, 9, 1.0, 0.3, lambda depth, luck: luck)
    light = 0.3 + strand * 0.35 + 1.5 * fuzz**2
    luck = np.random.default_rng(14).uniform(size=(rows, loops + 1))[(row % rows).astype(int), np.floor(along % loops).astype(int)]
    holes = np.exp(-((u / 0.15) ** 2) - ((v + 0.3) / 0.2) ** 2) * np.clip(luck * 1.6 - 0.5, 0, 1)
    return light / light.mean(), holes, _facing(_blur(0.45 * strand + 1.1 * fuzz, 0.8), 1.5)


WEAVES = {"wool": _wool, "knit": _knit}
# how much of the light that comes through is seen
THROUGH = 0.2
# the loose hairs along its edges: how many for each unit, how long and how wide
HAIRS = {"wool": (1.7, 1.5, 0.17), "knit": (1.3, 1.1, 0.26)}


@functools.cache
def weave(kind, colour):
    """The picture of a cloth in a colour (r, g, b, as on the screen), and the one of which way it faces"""
    light, holes, facing = WEAVES[kind]()
    dark = np.array(colour[:3]) ** 2.2
    seen = dark * light[..., None]
    seen = seen + (THROUGH - seen).clip(0) * holes[..., None]
    return seen.clip(0, 1) ** (1 / 2.2), facing


def _edges(corners):
    """Where a cloth ends: from and to, out from it, and the triangle it is the edge of. Its two sides and the strip between
    them are one shape, so an edge is where that turns sharply"""
    faces = np.cross(corners[:, 1] - corners[:, 0], corners[:, 2] - corners[:, 0])
    faces /= np.linalg.norm(faces, axis=1, keepdims=True) + 1e-9
    beside = {}
    for number, triangle in enumerate(np.round(corners, 2).tolist()):
        for one, other in ((0, 1), (1, 2), (2, 0)):
            beside.setdefault(tuple(sorted((tuple(triangle[one]), tuple(triangle[other])))), []).append(number)
    found = [(*ends, pair) for ends, pair in beside.items() if len(pair) == 1 or faces[pair[0]] @ faces[pair[1]] < 0.5]
    start, end = (np.array([each[at] for each in found]).reshape(-1, 3) for at in (0, 1))
    out = np.array([faces[pair].sum(0) for *_, pair in found]).reshape(-1, 3)
    return start, end, out / (np.linalg.norm(out, axis=1, keepdims=True) + 1e-9), np.array([pair[0] for *_, pair in found], int)


def hairs(kind, corners):
    """Loose hairs that stand off a cloth: thin triangles, how they face, and from which triangle of the cloth each comes"""
    many, length, width = HAIRS[kind]
    start, end, out, beside = _edges(corners)
    long = np.linalg.norm(end - start, axis=1)
    random = np.random.default_rng(21)
    of = random.choice(len(start), int(long.sum() * many), p=long / long.sum())
    root = start[of] + (end - start)[of] * random.uniform(size=(len(of), 1))
    up, lean = out[of], random.normal(size=(len(of), 3))
    way = up + 0.8 * lean / np.linalg.norm(lean, axis=1, keepdims=True)
    way *= length * random.uniform(0.35, 1, (len(of), 1)) / np.linalg.norm(way, axis=1, keepdims=True)
    wide = np.cross(way, lean)
    wide *= width / 2 / (np.linalg.norm(wide, axis=1, keepdims=True) + 1e-9)
    return np.stack([root - wide, root + wide, root + way], 1), np.repeat(up[:, None], 3, 1), beside[of]


def laid(corners, normals):
    """Where each corner is on the cloth. Each triangle gets it from the side it faces most"""
    faces = np.abs(normals.mean(1)).argmax(1)
    across = np.array([[2, 1], [0, 2], [0, 1]])[faces]
    return np.take_along_axis(corners, across[:, None, :].repeat(3, 1), 2) / TILE
