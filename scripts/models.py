"""Where the finished 3D models are on disk, for the scripts that write and read them.

A model is a plain .glb. Git stores only what changed between two versions of one, but of a compressed file it has
to store all of it again, so the site's build compresses them instead (scripts/lib/models.js). Those from before that
are .glb.gz, and each becomes a .glb the first time it is built differently. See "Size" in docs/figures-3d.md.
"""
import glob
import gzip
import os

PLAIN, PACKED = ".glb", ".glb.gz"


def model_names(folder):
    """The names of all models in a folder, without their endings"""
    return sorted({os.path.basename(path)[:-len(ending)] for ending in (PLAIN, PACKED) for path in glob.glob(os.path.join(folder, "*" + ending))})


def read_model(folder, name):
    """The bytes of a model, unpacked, or None without one"""
    for ending, opener in ((PLAIN, open), (PACKED, gzip.open)):
        path = os.path.join(folder, name + ending)
        if os.path.isfile(path):
            with opener(path, "rb") as f:
                return f.read()
    return None


def write_model(folder, name, whole):
    """Saves a model, and says how large it is to download. One that did not change keeps the file it has"""
    if read_model(folder, name) != whole:
        with open(os.path.join(folder, name + PLAIN), "wb") as f:
            f.write(whole)
        packed = os.path.join(folder, name + PACKED)
        if os.path.exists(packed):
            os.remove(packed)
    return len(gzip.compress(whole, 9, mtime=0))


def remove_model(folder, name):
    for ending in (PLAIN, PACKED):
        path = os.path.join(folder, name + ending)
        if os.path.exists(path):
            os.remove(path)
