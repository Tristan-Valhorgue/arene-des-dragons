# -*- coding: utf-8 -*-
"""Relit models/donjon.glb (sans Blender) et verifie le contrat des kits de decor :
noms, une primitive par objet, attributs, indices 16 bits, non entrelace, origine au
sol, une matiere, deux textures JPEG 1024 / 512, pas d'extension, taille, triangles.
Usage : python graphisme/blender/verifier_donjon.py  (ecrit aussi essais/blender/donjon/verif_glb.txt)
"""
import json, os, struct, io, sys
import numpy as np
from PIL import Image

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.abspath(os.path.join(ICI, "..", ".."))
GLB = os.path.join(RACINE, "models", "donjon.glb")
SORTIE = os.path.join(RACINE, "essais", "blender", "donjon", "verif_glb.txt")
ATTENDUS = ["pilier_a", "pilier_b", "arche", "porte", "torche", "brasero", "chaine", "statue",
            "dalle_a", "dalle_b", "coffre", "grille", "escalier", "ossements"]

d = open(GLB, "rb").read()
out, bad = [], []


def ok(cond, msg):
    out.append(("OK   " if cond else "ECHEC ") + msg)
    if not cond:
        bad.append(msg)


assert struct.unpack("<I", d[:4])[0] == 0x46546C67 and struct.unpack("<I", d[4:8])[0] == 2
o, J, B = 12, None, None
while o + 8 <= len(d):
    n, t = struct.unpack("<II", d[o:o + 8])
    if t == 0x4E4F534A:
        J = json.loads(d[o + 8:o + 8 + n])
    elif t == 0x004E4942:
        B = o + 8
    o += 8 + n
ok(not J.get("extensionsUsed"), "aucune extension (pas de Draco / meshopt)")
ok(len(d) <= 800 * 1000, f"taille {len(d)} octets (limite 800 000)")
noms = [nd["name"] for nd in J["nodes"]]
ok(sorted(noms) == sorted(ATTENDUS), f"14 noeuds attendus presents : {sorted(noms)}")
ok(len(J["materials"]) == 1, "une seule matiere")
m = J["materials"][0]
pbr = m["pbrMetallicRoughness"]
ok(abs(pbr.get("roughnessFactor", 1) - 0.85) < 1e-3 and pbr.get("metallicFactor", 1) == 0, "rugosite 0,85, metal 0")
ok(m.get("emissiveFactor") == [1.0, 1.0, 1.0] and "emissiveTexture" in m, "texture de lueur presente, facteur 1")
tailles = {}
for im in J["images"]:
    v = J["bufferViews"][im["bufferView"]]
    img = Image.open(io.BytesIO(d[B + v.get("byteOffset", 0):B + v.get("byteOffset", 0) + v["byteLength"]]))
    tailles[im["name"]] = (img.format, img.size)
ok(tailles.get("atlas_couleur") == ("JPEG", (1024, 1024)), f"couleur {tailles.get('atlas_couleur')}")
ok(tailles.get("atlas_emission") == ("JPEG", (512, 512)), f"lueur {tailles.get('atlas_emission')}")
TY = {5126: np.float32, 5123: np.uint16}
NB = {"SCALAR": 1, "VEC2": 2, "VEC3": 3}


def acc(i):
    a = J["accessors"][i]
    v = J["bufferViews"][a["bufferView"]]
    ok_ = not v.get("byteStride") and not a.get("sparse")
    T = TY[a["componentType"]]
    start = B + v.get("byteOffset", 0) + a.get("byteOffset", 0)
    arr = np.frombuffer(d, T, a["count"] * NB[a["type"]], start).reshape(a["count"], -1)
    return arr, ok_, a


total = 0
for nd in J["nodes"]:
    me = J["meshes"][nd["mesh"]]
    p = me["primitives"]
    ok(len(p) == 1, f"{nd['name']}: une primitive")
    p = p[0]
    ok(set(p["attributes"]) == {"POSITION", "NORMAL", "TEXCOORD_0"}, f"{nd['name']}: POSITION / NORMAL / TEXCOORD_0")
    pos, o1, _ = acc(p["attributes"]["POSITION"])
    nor, o2, _ = acc(p["attributes"]["NORMAL"])
    uv, o3, _ = acc(p["attributes"]["TEXCOORD_0"])
    idx, o4, ai = acc(p["indices"])
    ok(o1 and o2 and o3 and o4 and ai["componentType"] == 5123, f"{nd['name']}: indices 16 bits, non entrelace")
    t = len(idx) // 3
    total += t
    xs, ys, zs = pos[:, 0], pos[:, 1], pos[:, 2]
    ok(abs(ys.min()) < 1e-4, f"{nd['name']}: pose au sol (Y min = {ys.min():+.4f})")
    ok(set(nd) <= {"name", "mesh", "translation"}, f"{nd['name']}: noeud avec translation seulement")
    cx, cz = (xs.min() + xs.max()) / 2, (zs.min() + zs.max()) / 2
    out.append(f"     {nd['name']:10s} {t:5d} tri   haut {ys.max():.2f} m   larg {xs.max()-xs.min():.2f} m   "
               f"prof {zs.max()-zs.min():.2f} m   centre base ({cx:+.2f}, {cz:+.2f})   "
               f"normales {'ok' if abs(np.linalg.norm(nor, axis=1) - 1).max() < 0.02 else 'NON UNITAIRES'}")
ok(total <= 14000, f"{total} triangles au total (limite 14 000, objectif 12 000)")
txt = "\n".join(out)
print(txt)
open(SORTIE, "w", encoding="utf-8").write(txt + "\n")
sys.exit(1 if bad else 0)
