"""Prépare les décors peints du jeu à partir des originaux Gemini.

Originaux (hors dépôt) : qg/img_dragon/decors/<monde>-fond.jpeg (panorama d'horizon, 16:9)
                         qg/img_dragon/decors/<monde>-sol.jpeg  (sol de l'arène vu de dessus, carré)
Réglages par monde : graphisme/decors.json
Sorties : img/decors/<monde>-fond.webp, <monde>-sol.webp, <monde>-sol-lueur.webp
Réécrit à la fin la ligne « const FOND=…,SOL=…,LUEUR=…; » en haut de decors.js.

Lancer depuis arene-des-dragons/ :  python graphisme/preparer_decors.py
"""
import io, json, os, re
from PIL import Image, ImageFilter, ImageChops

ICI = os.path.dirname(os.path.abspath(__file__))
JEU = os.path.dirname(ICI)
ORIG = os.path.join(os.path.dirname(JEU), "img_dragon", "decors")
SORTIE = os.path.join(JEU, "img", "decors")
os.makedirs(SORTIE, exist_ok=True)
conf = json.load(io.open(os.path.join(ICI, "decors.json"), encoding="utf-8"))["mondes"]

fond, sol, lueur, poids = {}, [], {}, 0
for nom, c in conf.items():
    # --- panorama : on garde une bande horizontale [haut, bas] de l'image, l'horizon est à « horizon » (fractions depuis le haut)
    f = os.path.join(ORIG, c.get("fond_fichier", nom + "-fond.jpeg"))
    if os.path.exists(f) and "fond" in c:
        im = Image.open(f).convert("RGB")
        w, h = im.size
        haut, bas, hz = c["fond"]["haut"], c["fond"]["bas"], c["fond"]["horizon"]
        b = im.crop((0, round(haut * h), w, round(bas * h)))
        out = os.path.join(SORTIE, nom + "-fond.webp")
        b.save(out, "WEBP", quality=c["fond"].get("qualite", 84), method=6)
        fond[nom] = [round((bas - hz) / (bas - haut), 3), c["fond"].get("copies", 2)]  # [hauteur de l'horizon dans la bande depuis le bas, nombre de copies en miroir]
        poids += os.path.getsize(out)
        print(f"{nom}-fond : {b.size[0]} x {b.size[1]}, {os.path.getsize(out) // 1024} Ko, [horizon, copies] = {fond[nom]}")
    # --- sol : carré 2048, + image de ce qui brille (lave, cristaux) si « lueur » est réglé
    f = os.path.join(ORIG, c.get("sol_fichier", nom + "-sol.jpeg"))
    if os.path.exists(f) and "sol" in c:
        im = Image.open(f).convert("RGB")
        w, h = im.size
        cote = min(w, h)
        im = im.crop(((w - cote) // 2, (h - cote) // 2, (w - cote) // 2 + cote, (h - cote) // 2 + cote))
        taille = c["sol"].get("taille", 2048)
        s = im.resize((taille, taille), Image.LANCZOS)
        out = os.path.join(SORTIE, nom + "-sol.webp")
        s.save(out, "WEBP", quality=c["sol"].get("qualite", 82), method=6)
        sol.append(nom)
        poids += os.path.getsize(out)
        print(f"{nom}-sol : {taille} px, {os.path.getsize(out) // 1024} Ko")
        L = c["sol"].get("lueur")
        if L:
            # masque : pixels vifs dont la couleur dominante dépasse nettement la couleur opposée (ex. rouge - bleu pour la lave)
            p = im.resize((1024, 1024), Image.LANCZOS)
            r, g, bl = p.split()
            a, o = {"rouge": (r, bl), "bleu": (bl, r), "vert": (g, r), "violet": (bl, g)}[L["couleur"]]
            d = ImageChops.subtract(a, o)
            m = d.point(lambda v: 0 if v < L["seuil"] else min(255, (v - L["seuil"]) * 4)).filter(ImageFilter.GaussianBlur(2))
            gl = Image.composite(p, Image.new("RGB", p.size, 0), m)
            out = os.path.join(SORTIE, nom + "-sol-lueur.webp")
            gl.save(out, "WEBP", quality=70, method=6)
            lueur[nom] = L.get("force", 1)
            poids += os.path.getsize(out)
            print(f"{nom}-sol-lueur : {os.path.getsize(out) // 1024} Ko")

print(f"\n{len(fond)} panoramas, {len(sol)} sols, {poids // 1024} Ko au total")
ligne = (" const FOND=" + json.dumps(fond).replace('"', "").replace(" ", "") + ",SOL=" + json.dumps({k: 1 for k in sol}).replace('"', "").replace(" ", "")
         + ",LUEUR=" + json.dumps(lueur).replace('"', "").replace(" ", "") + ";")
js = os.path.join(JEU, "decors.js")
code = io.open(js, encoding="utf-8", newline="").read()
neuf, n = re.subn(r"(?m)^ const FOND=.*;\r?$", lambda m: ligne + ("\r" if m.group(0).endswith("\r") else ""), code)
assert n == 1, "ligne « const FOND=… » introuvable dans decors.js"
if neuf != code:
    io.open(js, "w", encoding="utf-8", newline="").write(neuf)
print("decors.js :" + ligne)
