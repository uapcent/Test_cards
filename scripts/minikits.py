"""Splits a model built from bricks into the ten groups of a minikit, for a file whose ten submodels nobody named.

It goes by height, so it knows nothing of a wheel or a door: it is for trying a model out. Naming the submodels in
Stud.io is the better way (scripts/lib/studio.js, and "Minikits" in docs/figures-3d.md).
"""
import numpy as np

GROUPS = 10
# a group whose middle is this far from the model's, as a share of its size, comes from that side
ASIDE = 0.22


def split(bricks):
    """`bricks` are pairs of a lowest and a highest corner, x to the right, y up and z to the front.
    Gives ten (side, [which bricks]), in the order they are put on"""
    if len(bricks) < GROUPS:
        raise ValueError(f"a minikit needs at least {GROUPS} bricks, and LDraw has {len(bricks)} of these")
    bricks = np.asarray(bricks, float)
    low, high = bricks[:, 0].min(0), bricks[:, 1].max(0)
    away = (bricks.mean(1) - (low + high) / 2) / np.maximum(high - low, 1e-6)
    # from the floor up; those of the same height from back to front and from left to right. Rounded, or
    # a hair's breadth would decide
    order = sorted(range(len(bricks)), key=lambda at: tuple(away[at][[1, 2, 0]].round(3)))
    groups = []
    for number in range(GROUPS):
        start, end = (int(share * len(bricks) / GROUPS + 0.5) for share in (number, number + 1))
        part = order[start:end]
        x, _, z = away[part].mean(0)
        if max(abs(x), abs(z)) > ASIDE:
            side = ("left" if x < 0 else "right") if abs(x) > abs(z) else ("back" if z < 0 else "front")
        else:
            side = "above" if number else "below"
        groups.append((side, part))
    return groups
