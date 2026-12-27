"""Prototype for the character creator: splits the finished figures into parts, finds the ones that are the same,
draws their icons and puts parts of different figures together. It writes nothing in the project.
    python parts.py <project> <out>"""
import collections, glob, gzip, hashlib, io, json, os, pickle, struct, sys, time
from multiprocessing import Pool
import numpy as np
from PIL import Image
ROOT, OUT = sys.argv[1], sys.argv[2]
sys.path.insert(0, os.path.join(ROOT, "scripts"))
sys.dont_write_bytecode = True
import itemIcons as ii
F = os.path.join(ROOT, "assets", "figures_3d")
BONES = {"torso","head","armR","armL","handR","handL","hips","legR","legL"}
SLOTS = {"head":["head"],"torso":["torso","armR","armL","handR","handL"],"legs":["hips","legR","legL"]}

def slot_of(name):
    """which slot a piece belongs to; loose ones on the head and the torso have slots of their own"""
    bone, _, loose = name.partition("-")
    if bone == "head": return "headgear" if loose else "head"
    if bone == "torso": return "back" if loose else "torso"
    return "legs" if bone in ("hips","legR","legL") else "torso"

def split(path):
    """{slot: [(piece, corners, colours, places, which, pictures)]} in the figure's own space"""
    data = gzip.open(path).read(); n = struct.unpack("<I", data[12:16])[0]
    g, binary = json.loads(data[20:20+n]), data[28+n:]
    names = {x.get("name") for x in g["nodes"]}
    if not {"handL","legL","armL","head"} <= names or "armL2" in names: return None
    def numbers(i):
        a = g["accessors"][i]; v = g["bufferViews"][a["bufferView"]]
        k, w = np.dtype(ii.TYPES[a["componentType"]]), ii.WIDTHS[a["type"]]
        s = v.get("byteOffset",0)+a.get("byteOffset",0); st = v.get("byteStride") or k.itemsize*w
        r = np.ndarray((a["count"],w),k,binary,s,(st,k.itemsize))
        return r/np.iinfo(k).max if a.get("normalized") else r.astype(float)
    def picture(i):
        t = g["textures"][i]; s = t.get("source", t.get("extensions",{}).get("EXT_texture_webp",{}).get("source"))
        v = g["bufferViews"][g["images"][s]["bufferView"]]; o = v.get("byteOffset",0)
        return binary[o:o+v["byteLength"]]
    out = collections.defaultdict(list)
    def walk(i, above, piece):
        node = g["nodes"][i]; m = above @ ii.placed(node); nm = node.get("name") or ""
        if nm.split("-")[0] in BONES: piece = nm
        for p in g["meshes"][node["mesh"]]["primitives"] if "mesh" in node else []:
            at = numbers(p["attributes"]["POSITION"]); order = numbers(p["indices"]).astype(int).ravel() if "indices" in p else np.arange(len(at))
            looks = g["materials"][p["material"]].get("pbrMetallicRoughness",{}) if "material" in p else {}
            col = np.tile(np.array(looks.get("baseColorFactor",[1,1,1,1]),float)[:3],(len(at),1))
            if "COLOR_0" in p["attributes"]: col = col*numbers(p["attributes"]["COLOR_0"])[:,:3]
            place, pic = np.zeros((len(at),2)), None
            if "baseColorTexture" in looks and "TEXCOORD_0" in p["attributes"]:
                pic = picture(looks["baseColorTexture"]["index"]); place = numbers(p["attributes"]["TEXCOORD_0"])
            c = ((m[:3,:3]@at.T).T+m[:3,3])[order].reshape(-1,3,3)
            out[slot_of(piece)].append((piece,c,col[order].reshape(-1,3,3).mean(1),place[order].reshape(-1,3,2),pic))
        for ch in node.get("children",[]): walk(ch,m,piece)
    for r in g["scenes"][g.get("scene",0)]["nodes"]: walk(r,np.eye(4),"")
    return dict(out)

def key(shapes):
    h = hashlib.md5()
    for piece,c,col,pl,pic in shapes:
        h.update(np.round(c,3).tobytes()); h.update(np.round(col,2).tobytes()); h.update(pic or b"")
    return h.hexdigest()[:12]

def flat(shapes):
    pics=[]; which=[]
    for *_,c_pic in [(s[1],s[4]) for s in shapes]: pass
    for s in shapes:
        if s[4] is not None: pics.append(np.asarray(Image.open(io.BytesIO(s[4])).convert("RGB"))/255); which.append(np.full(len(s[1]),len(pics)-1))
        else: which.append(np.full(len(s[1]),-1))
    return np.concatenate([s[1] for s in shapes]),np.concatenate([s[2] for s in shapes]),np.concatenate([s[3] for s in shapes]),np.concatenate(which),pics

FRONT = ii.turned("x",10)@ii.turned("y",-22)
BEHIND = ii.turned("x",10)@ii.turned("y",158)
def render(shapes, size=96, view=FRONT):
    ii.SIZE=size; ii.best_side=lambda p:view
    return ii.draw(*flat(shapes))
def one(path):
    s = split(path)
    return os.path.basename(path)[:-7], s and {k:(key(v),v) for k,v in s.items()}
def icon(job):
    k,slot,shapes=job; b=io.BytesIO(); im=render(shapes,96,BEHIND if slot=="back" else FRONT); im.save(b,"WEBP",quality=82,method=6); return k,b.getvalue()

if __name__=="__main__":
    os.makedirs(OUT,exist_ok=True); t=time.time(); parts=collections.defaultdict(dict); who={}
    with Pool(2) as pool:
        for i,s in pool.imap(one,sorted(glob.glob(F+"/*.glb.gz"))):
            if not s: continue
            who[i]={k:v[0] for k,v in s.items()}
            for k,(h,v) in s.items(): parts[k].setdefault(h,v)
        print(len(who),"figures",{k:len(v) for k,v in parts.items()},f"{time.time()-t:.0f}s")
        t=time.time(); icons={}
        for k,b in pool.imap(icon,[((s,h),s,v) for s,d in parts.items() for h,v in d.items()],chunksize=8): icons[k]=b
    print("icons",len(icons),sum(map(len,icons.values()))//1024,"KB",f"{time.time()-t:.0f}s")
    pickle.dump((who,dict(parts),icons),open(OUT+"/parts.pkl","wb"))
