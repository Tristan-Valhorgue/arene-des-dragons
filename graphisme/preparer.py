"""Prépare les illustrations pour le jeu à partir des originaux Gemini.

Originaux : qg/img_dragon/dragon-<id>.jpeg et ennemi-<id>.jpeg (1752 x 2336).
Sorties   : arene-des-dragons/img/dragons/<id>.webp     (carte, 900 x 1200)
            arene-des-dragons/img/dragons/<id>-pp.webp  (portrait rond, 256 x 256, centré sur la tête)
            arene-des-dragons/img/dragons/<id>-bd.webp  (bandeau large 640 x 300, centré sur la tête)
            arene-des-dragons/essais/planche-dragons.jpg et planche-ennemis.jpg (planches de contrôle)
Les ennemis vont dans le même dossier img/dragons/ (le jeu ne connaît qu'un dossier d'illustrations).
La position de la tête est dans dragons.json et ennemis.json ("tete": [x, y] en fraction de l'image) ;
pour la relever : python graphisme/reperer_tetes.py (planches quadrillées dans essais/).
Lancer : python graphisme/preparer.py   (depuis arene-des-dragons/)
"""
import io, json, os, sys
from PIL import Image, ImageDraw, ImageFont

ICI = os.path.dirname(os.path.abspath(__file__))
JEU = os.path.dirname(ICI)
ORIG = os.path.join(os.path.dirname(JEU), "img_dragon")
SORTIE = os.path.join(JEU, "img", "dragons")
os.makedirs(SORTIE, exist_ok=True)

d = json.load(io.open(os.path.join(ICI, "dragons.json"), encoding="utf-8"))
e = json.load(io.open(os.path.join(ICI, "ennemis.json"), encoding="utf-8"))
faits = []
for x in [dict(y, _p="dragon") for y in d["dragons"]] + [dict(y, _p="ennemi") for y in e["ennemis"]]:
    src = os.path.join(ORIG, f"{x['_p']}-{x['id']}.jpeg")
    if not os.path.exists(src):
        continue
    im = Image.open(src).convert("RGB")
    w, h = im.size
    im.resize((900, 1200), Image.LANCZOS).save(os.path.join(SORTIE, f"{x['id']}.webp"), quality=82, method=6)
    fx, fy = x.get("tete", [0.45, 0.27])
    c = int(w * 0.40)
    gx = min(max(int(fx * w - c / 2), 0), w - c)
    gy = min(max(int(fy * h - c / 2), 0), h - c)
    im.crop((gx, gy, gx + c, gy + c)).resize((256, 256), Image.LANCZOS).save(
        os.path.join(SORTIE, f"{x['id']}-pp.webp"), quality=86, method=6)
    bw = int(w * 0.94)
    bh = int(bw * 300 / 640)
    bx = min(max(int(fx * w - bw / 2), 0), w - bw)
    by = min(max(int((fy + 0.05) * h - bh / 2), 0), h - bh)
    im.crop((bx, by, bx + bw, by + bh)).resize((640, 300), Image.LANCZOS).save(
        os.path.join(SORTIE, f"{x['id']}-bd.webp"), quality=80, method=6)
    faits.append(x)

# planches de contrôle : carte + portrait rond + nom
try:
    f = ImageFont.truetype("C:/Windows/Fonts/segoeuib.ttf", 19)
except Exception:
    f = ImageFont.load_default()
COUL = {"C": (200, 200, 210), "R": (110, 170, 255), "E": (200, 130, 255), "L": (255, 209, 102)}


def planche(liste, nom):
    if not liste:
        return None
    tw, th, cols = 240, 320, 8
    rows = (len(liste) + cols - 1) // cols
    pl = Image.new("RGB", (cols * tw, rows * (th + 34)), (18, 12, 36))
    dr = ImageDraw.Draw(pl)
    for i, x in enumerate(liste):
        ox, oy = (i % cols) * tw, (i // cols) * (th + 34)
        carte = Image.open(os.path.join(SORTIE, f"{x['id']}.webp")).resize((tw, th), Image.LANCZOS)
        pl.paste(carte, (ox, oy + 34))
        pp = Image.open(os.path.join(SORTIE, f"{x['id']}-pp.webp")).resize((84, 84), Image.LANCZOS)
        masque = Image.new("L", (84, 84), 0)
        ImageDraw.Draw(masque).ellipse((0, 0, 83, 83), fill=255)
        pl.paste(pp, (ox + tw - 90, oy + 34 + th - 90), masque)
        dr.ellipse((ox + tw - 92, oy + 34 + th - 92, ox + tw - 5, oy + 34 + th - 5), outline=COUL[x["rarete"]], width=3)
        dr.text((ox + 6, oy + 5), x["nom"], font=f, fill=COUL[x["rarete"]])
    pl.save(os.path.join(JEU, "essais", nom), quality=86)
    return pl.size


pd = planche([x for x in faits if x["_p"] == "dragon"], "planche-dragons.jpg")
pe = planche([x for x in faits if x["_p"] == "ennemi"], "planche-ennemis.jpg")
poids = sum(os.path.getsize(os.path.join(SORTIE, n)) for n in os.listdir(SORTIE))
print(sum(x["_p"] == "dragon" for x in faits), "dragons et", sum(x["_p"] == "ennemi" for x in faits), "ennemis prêts,",
      round(poids / 1024), "Ko au total, planches", pd, pe)
sans = [x["id"] for x in faits if "tete" not in x]
if sans:
    print("ATTENTION, tête non repérée (portrait approximatif) :", " ".join(sans))
# à recopier dans index.html (const ARTS) : identifiant et hauteur de la tête en %
print("ARTS :", " ".join(f"{x['id']}:{round(x.get('tete', [0.45, 0.27])[1] * 100)}" for x in faits))
