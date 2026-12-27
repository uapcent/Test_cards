"""How often headgear and what is on the torso cut into each other. Run parts.py first.
    python clashes.py <project> <out>"""
import pickle, sys
import numpy as np
who, parts, _ = pickle.load(open(sys.argv[2] + "/parts.pkl", "rb"))

def cells(shapes, size=.05, n=6):
    """The cells of a grid that the surface goes through"""
    corners = np.concatenate([s[1] for s in shapes])
    w = np.array([(i / n, j / n, 1 - i / n - j / n) for i in range(n + 1) for j in range(n + 1 - i)])
    g = np.floor((np.einsum("wk,tkd->twd", w, corners).reshape(-1, 3) + 10) / size).astype(np.int64)
    return np.unique(g[:, 0] * 1_000_000 + g[:, 1] * 1000 + g[:, 2])

share = lambda a, b: len(np.intersect1d(a, b, assume_unique=True)) / min(len(a), len(b))
over = {h: cells(s) for h, s in parts["headgear"].items()}
back = {h: cells(s) for h, s in parts["back"].items()}
real = [share(over[w["headgear"]], back[w["back"]]) for w in who.values() if "headgear" in w and "back" in w]
rng = np.random.default_rng(1)
mixed = np.array([share(over[a], back[b]) for a, b in zip(rng.choice(list(over), 6000), rng.choice(list(back), 6000))])
limit = np.percentile(real, 95)
print(f"{len(real)} real figures, 95% of them below {limit:.3f}; {(mixed > limit).mean():.0%} of random pairs are above it")
