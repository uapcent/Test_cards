"""The hoses of the 3D figures: from a thing in the hand to what its owner has on the back, like
Condiment King's from his guns to his bottles. The arms move, so a hose cannot be a stiff piece. Here LDraw's whip,
which is what LEGO uses, is laid out straight, and the site bends it between its two ends (src/lib/three/hoses.js).
"""
import numpy as np

# LDraw's whip, 88704: a handle upwards from 0, then thinner and thinner in a bend, and an end as thick
# as a handle. In LDraw's units, as it is drawn there
WHIP = "88704"
HANDLE = 24
END = np.array([21.145, -32.802])
END_LONG = 8
END_WAY = np.array([1, 1]) / np.sqrt(2)
# a piece of a bent hose is never longer than this
STEP = 5


def middle_line(points):
    """The middles of the rings it is made of, from the handle to its end. Each ring has one corner straight above
    its middle, and that is its highest"""
    high = np.unique(points[(points[:, 1] < -HANDLE - 0.5) & (points[:, 2] > 1.98) & ((points[:, :2] - END) @ END_WAY < -0.5)].round(3), axis=0)
    line = [np.array([0.0, -HANDLE])]
    left = [one[:2] for one in high if not any(other[2] > one[2] + 0.1 and np.linalg.norm(other[:2] - one[:2]) < 2.2 for other in high)]
    while left:
        nearest = min(range(len(left)), key=lambda at: np.linalg.norm(left[at] - line[-1]))
        line.append(left.pop(nearest))
    return np.array([*line, END])


def straight(corners):
    """The whip's triangles with the bend taken out, from 0 up along -y, and how long it is"""
    points = corners.reshape(-1, 3)
    line = middle_line(points)
    along = HANDLE + np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))])
    ways = np.gradient(line, axis=0)
    ways /= np.linalg.norm(ways, axis=1, keepdims=True)
    # the handle and the end are straight already
    ways[0], ways[-1] = (0, -1), END_WAY
    laid = points.copy()
    bent = points[:, 1] < -HANDLE - 0.01
    nearest = np.linalg.norm(points[bent, None, :2] - line[None], axis=2).argmin(1)
    from_end = (points[bent, :2] - END) @ END_WAY
    nearest = np.where(from_end > -0.01, len(line) - 1, nearest)
    beside = points[bent, :2] - line[nearest]
    # to the right of the way it goes
    across = np.stack([-ways[nearest, 1], ways[nearest, 0]], 1)
    offset = (beside * across).sum(1)
    laid[bent, 0] = offset
    laid[bent, 1] = -along[nearest] - np.where(nearest == len(line) - 1, np.maximum(from_end, 0), 0)
    return laid.reshape(-1, 3, 3), along[-1] + END_LONG
