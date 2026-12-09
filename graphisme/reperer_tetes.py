"""Planches quadrillées pour relever la position de la tête des illustrations qui n'en ont pas encore.

Chaque image est affichée avec une grille tous les 10 % (lignes plus claires à 50 %) : lire le centre de la tête
et l'écrire dans dragons.json / ennemis.json ("tete": [x, y], fractions de l'image).
Sorties : essais/tetes-1.jpg, tetes-2.jpg, ...   Lancer : python graphisme/reperer_tetes.py [tous]
"""
import io, json, os, sys
from PIL import Image, ImageDraw, ImageFont

ICI = os.path.dirname(os.path.abspath(__file__))
JEU = os.path.dirname(ICI)
ORIG = os.path.join(os.path.dirname(JEU), "img_dragon")
tous = "tous" in sys.argv
L = []
for fichier, cle, prefixe in (("dragons.json", "dragons", "dragon"), ("ennemis.json", "ennemis", "ennemi")):
    for x in json.load(io.open(os.path.join(ICI, fichier), encoding="utf-8"))[cle]:
        src = os.path.join(ORIG, f"{prefixe}-{x['id']}.jpeg")
        if os.path.exists(src) and (tous or "tete" not in x):
            L.append((x["id"], src, x.get("tete")))
try:
    f = ImageFont.truetype("C:/Windows/Fonts/segoeuib.ttf", 20)
    f2 = ImageFont.truetype("C:/Windows/Fonts/segoeui.ttf", 12)
except Exception:
    f = f2 = ImageFont.load_default()
tw, th, cols, par = 300, 400, 4, 8
for n in range(0, len(L), par):
    lot = L[n:n + par]
    rows = (len(lot) + cols - 1) // cols
    pl = Image.new("RGB", (cols * (tw + 8), rows * (th + 36)), (10, 10, 14))
    dr = ImageDraw.Draw(pl)
    for i, (ident, src, tete) in enumerate(lot):
        ox, oy = (i % cols) * (tw + 8), (i // cols) * (th + 36) + 30
        pl.paste(Image.open(src).convert("RGB").resize((tw, th), Image.LANCZOS), (ox, oy))
        for k in range(1, 10):
            c = (255, 255, 255) if k == 5 else (255, 255, 0)
            dr.line((ox + tw * k // 10, oy, ox + tw * k // 10, oy + th), fill=c, width=1)
            dr.line((ox, oy + th * k // 10, ox + tw, oy + th * k // 10), fill=c, width=1)
            dr.text((ox + tw * k // 10 + 2, oy + 1), str(k), font=f2, fill=(255, 255, 255))
            dr.text((ox + 2, oy + th * k // 10 + 1), str(k), font=f2, fill=(255, 255, 255))
        if tete:
            cx, cy = ox + tete[0] * tw, oy + tete[1] * th
            dr.ellipse((cx - 6, cy - 6, cx + 6, cy + 6), outline=(255, 0, 255), width=3)
        dr.text((ox + 4, oy - 28), ident, font=f, fill=(255, 209, 102))
    nom = f"tetes-{n // par + 1}.jpg"
    pl.save(os.path.join(JEU, "essais", nom), quality=88)
    print(nom, ":", " ".join(i for i, _, _ in lot))
print(len(L), "images à repérer")
