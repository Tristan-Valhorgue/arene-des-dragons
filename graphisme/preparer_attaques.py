"""Découpe les planches d'icônes d'attaques (Gemini) en icônes pour le jeu.

Originaux (hors dépôt) : qg/img_dragon/attaques/planche-NN.(jpeg|jpg|png|webp)
Ordre des cases : graphisme/attaques.json → planches[] = {id, grille "3x3"|"3x2" (colonnes x lignes), cases: [[dragon, n], …]}
                  (n = 1 attaque de base, 2 compétence à recharge, 3 ultime ; cases lues de gauche à droite, de haut en bas)
Sorties : img/attaques/<dragon>-<n>.webp (carré 160 px)
          essais/planche-attaques.jpg (toutes les icônes présentes, avec le nom du dragon et de l'attaque : à contrôler à l'œil)
Réécrit à la fin la ligne « const ATT='…'; » de attaques.js d'après les fichiers PRÉSENTS dans img/attaques/
(pas seulement ceux de ce passage : une planche absente ne retire pas les icônes déjà faites).

Découpage : les cases sont séparées par des bandes noires. On mesure, pour chaque colonne (puis chaque ligne) de pixels,
la part de pixels plus clairs que le fond ; les bandes presque vides entre les cases sont les gouttières. On garde,
près de chaque séparation attendue (partage égal), la bande vide la plus proche ; sans bande trouvée : partage égal
(signalé).
Dans chaque case : rectangle de ce qui n'est pas noir (= bord extérieur du cadre), puis on rentre de RETRAIT (part du côté,
réglable par --retrait 0.12) pour ne garder que la peinture ; le jeu dessine lui-même un bord uniforme.
Toute planche dont la grille détectée ne colle pas à « grille » est signalée à la fin.

Lancer depuis arene-des-dragons/ :  python graphisme/preparer_attaques.py [planche-01 …] [--source DOSSIER] [--retrait 0.12]
"""
import io, json, os, re, sys
from PIL import Image, ImageDraw, ImageFont, ImageOps

sys.stdout.reconfigure(errors="replace")
ICI = os.path.dirname(os.path.abspath(__file__))
JEU = os.path.dirname(ICI)
ORIG = os.path.join(os.path.dirname(JEU), "img_dragon", "attaques")
SORTIE = os.path.join(JEU, "img", "attaques")
PLANCHE = os.path.join(JEU, "essais", "planche-attaques.jpg")
TAILLE, QUALITE = 160, 86
RETRAIT = 0.12  # part du côté du cadre retirée de chaque bord (planche-01 : bordure bronze ≈ 6,5 %, coins ornés jusqu’à ≈ 11,8 %)
                # 0.12 = plus aucun bout de cadre ; plus petit = plus de peinture, des pointes de coins restent
EXT = (".jpeg", ".jpg", ".png", ".webp")

args = sys.argv[1:]
if "--source" in args:
    i = args.index("--source"); ORIG = os.path.abspath(args[i + 1]); del args[i:i + 2]
if "--retrait" in args:
    i = args.index("--retrait"); RETRAIT = float(args[i + 1]); del args[i:i + 2]
choix = set(args)
conf = json.load(io.open(os.path.join(ICI, "attaques.json"), encoding="utf-8"))
NOMS = {d["id"]: (d["nom"], {a["n"]: a["nom"] for a in d["attaques"]}) for d in conf["dragons"]}


def profil(m, axe):
    """Part (0..1) de pixels « non noirs » par colonne (axe 0) ou par ligne (axe 1) du masque m (L, 0/255)."""
    w, h = m.size
    p = m.resize((w, 1) if axe == 0 else (1, h), Image.BOX)
    return [v / 255 for v in p.tobytes()]


def bandes_vides(p, seuil):
    """Liste des [début, fin) où le profil reste sous le seuil."""
    r, d = [], None
    for i, v in enumerate(p + [1]):
        if v < seuil and d is None: d = i
        elif v >= seuil and d is not None: r.append((d, i)); d = None
    return r


def coupes(p, n, nom, notes):
    """Bornes [a, b) des n cases le long d'un axe, d'après le profil p."""
    L = len(p)
    pleins = [i for i, v in enumerate(p) if v >= 0.04]
    if not pleins:
        notes.append(f"{nom} : planche vide ?"); return [(round(i * L / n), round((i + 1) * L / n)) for i in range(n)]
    x0, x1 = pleins[0], pleins[-1] + 1  # contenu, marges retirées
    pas = (x1 - x0) / n
    # gouttière : bande presque vide (moins de 2 % de pixels clairs), assez large, à l'intérieur du contenu
    vides = [(a, b) for a, b in bandes_vides(p, 0.02) if a > x0 + pas * 0.15 and b < x1 - pas * 0.15 and b - a >= max(2, L * 0.004)]
    bornes, egal = [x0], 0
    for i in range(1, n):
        cible = x0 + i * pas
        proches = [(abs((a + b) / 2 - cible), a, b) for a, b in vides if abs((a + b) / 2 - cible) < pas * 0.3]
        if proches:
            _, a, b = min(proches); bornes += [a, b]
        else:
            # pas de bande vide : creux du profil près de la séparation attendue, sinon partage égal
            lo, hi = int(cible - pas * 0.15), int(cible + pas * 0.15)
            m = min(range(lo, hi), key=lambda j: p[j])
            if p[m] < 0.25:
                bornes += [m, m + 1]
            else:
                bornes += [round(cible), round(cible)]; egal += 1
    bornes.append(x1)
    cases = [(bornes[2 * i], bornes[2 * i + 1]) for i in range(n)]
    if egal: notes.append(f"{nom} : {egal} séparation(s) sur {n - 1} non trouvée(s), partage égal")
    # bandes vides supplémentaires larges au milieu des cases = la grille réelle a peut-être plus de cases
    groupes = sum(1 for i, ab in enumerate(vides) if i == 0 or ab[0] - vides[i - 1][1] > pas * 0.1)  # bandes voisines = une seule
    if groupes != n - 1: notes.append(f"{nom} : {groupes} bande(s) noire(s) nette(s) entre les cases, {n - 1} attendue(s)")
    t = [b - a for a, b in cases]
    if max(t) > 1.2 * min(t): notes.append(f"{nom} : cases inégales ({min(t)} à {max(t)} px)")
    return cases


def cadre(case, seuil):
    """Rectangle du cadre extérieur d'une case (tout ce qui n'est pas noir), ou toute la case."""
    m = ImageOps.grayscale(case).point(lambda v: 255 if v > seuil else 0)
    bb = m.getbbox()
    if not bb or (bb[2] - bb[0]) < case.size[0] * 0.5 or (bb[3] - bb[1]) < case.size[1] * 0.5:
        return (0, 0) + case.size
    return bb


def carre(case, bb, retrait):
    """Carré centré dans le cadre bb, rentré de « retrait » (part du côté) pour enlever la bordure peinte."""
    w, h = bb[2] - bb[0], bb[3] - bb[1]
    c = round(min(w, h) * (1 - 2 * retrait))
    cx, cy = (bb[0] + bb[2]) // 2, (bb[1] + bb[3]) // 2
    return case.crop((cx - c // 2, cy - c // 2, cx - c // 2 + c, cy - c // 2 + c))


os.makedirs(SORTIE, exist_ok=True)
alertes, faites, temoin = [], 0, []
for pl in conf["planches"]:
    if choix and pl["id"] not in choix: continue
    f = next((os.path.join(ORIG, pl["id"] + e) for e in EXT if os.path.exists(os.path.join(ORIG, pl["id"] + e))), None)
    if not f: continue
    im = Image.open(f).convert("RGB")
    W, H = im.size
    cols, lignes = map(int, pl["grille"].lower().split("x"))
    g = ImageOps.grayscale(im)
    hist = g.histogram()
    fond, acc = 0, 0
    for v, k in enumerate(hist):  # niveau du fond = 5e centile de la luminosité
        acc += k
        if acc >= W * H * 0.05: fond = v; break
    seuil = fond + 28
    m = g.point(lambda v: 255 if v > seuil else 0)
    notes = []
    cx = coupes(profil(m, 0), cols, "colonnes", notes)
    cy = coupes(profil(m, 1), lignes, "lignes", notes)
    if len(pl["cases"]) != cols * lignes: notes.append(f"{len(pl['cases'])} cases dans attaques.json pour une grille {pl['grille']}")
    for k, (did, n) in enumerate(pl["cases"]):
        x, y = cx[k % cols], cy[k // cols]
        case = im.crop((x[0], y[0], x[1], y[1]))
        bb = cadre(case, seuil)
        ic = carre(case, bb, RETRAIT)
        if not temoin or temoin[0] == pl["id"]:  # première planche du passage : versions avec / sans cadre pour la planche de contrôle
            if not temoin: temoin[:] = [pl["id"], [], []]
            temoin[1].append(carre(case, bb, 0).resize((TAILLE, TAILLE), Image.LANCZOS)); temoin[2].append(ic.resize((TAILLE, TAILLE), Image.LANCZOS))
        ic.resize((TAILLE, TAILLE), Image.LANCZOS).save(os.path.join(SORTIE, f"{did}-{n}.webp"), "WEBP", quality=QUALITE, method=6)
        faites += 1
    print(f"{pl['id']} : {W} x {H}, grille {pl['grille']}, colonnes {[b - a for a, b in cx]} px, lignes {[b - a for a, b in cy]} px"
          + ("" if not notes else "  <- À VÉRIFIER"))
    for n in notes: print("   ", n)
    if notes: alertes.append(pl["id"])

# --- ce qui existe vraiment dans img/attaques/
ordre = {d["id"]: i for i, d in enumerate(conf["dragons"])}
pres = sorted((fn[:-5] for fn in os.listdir(SORTIE) if re.fullmatch(r"[a-z0-9]+-[123]\.webp", fn)),
              key=lambda s: (ordre.get(s.rsplit("-", 1)[0], 999), s))
print(f"\n{faites} icônes découpées ; {len(pres)} icônes présentes dans img/attaques/")
if alertes: print("Planches à contrôler (grille détectée différente) : " + ", ".join(alertes))

# --- planche de contrôle
if pres:
    try: font = ImageFont.truetype("arial.ttf", 13); fontb = ImageFont.truetype("arialbd.ttf", 13)
    except OSError: font = fontb = ImageFont.load_default()
    C, LH, NC = 176, 40, 9
    nl = (len(pres) + NC - 1) // NC
    haut = (2 * (C + 6) + 30) * ((len(temoin[1]) + NC - 1) // NC) if temoin else 0
    out = Image.new("RGB", (NC * C, haut + nl * (C + LH)), (24, 18, 40))
    d = ImageDraw.Draw(out)
    if temoin:
        y = 0
        for k in range(0, len(temoin[1]), NC):
            d.text((8, y + 6), f"{temoin[0]} : avec cadre (en haut) / sans cadre, retrait {RETRAIT} (en bas)", fill=(255, 255, 255), font=fontb)
            for j in range(k, min(k + NC, len(temoin[1]))):
                out.paste(temoin[1][j], ((j - k) * C + 8, y + 26)); out.paste(temoin[2][j], ((j - k) * C + 8, y + 26 + C + 6))
            y += 2 * (C + 6) + 30
    for i, s in enumerate(pres):
        did, n = s.rsplit("-", 1)
        x, y = (i % NC) * C, haut + (i // NC) * (C + LH)
        out.paste(Image.open(os.path.join(SORTIE, s + ".webp")).convert("RGB"), (x + 8, y + 8))
        nom, att = NOMS.get(did, (did, {}))
        d.text((x + 8, y + C - 6), f"{nom} {n}", fill=(255, 209, 102), font=fontb)
        d.text((x + 8, y + C + 10), att.get(int(n), "?")[:24], fill=(230, 230, 240), font=font)
    out.save(PLANCHE, quality=88)
    print("Planche de contrôle :", PLANCHE)
elif os.path.exists(PLANCHE):
    os.remove(PLANCHE)

# --- table de attaques.js
ligne = " const ATT='" + " ".join(pres) + "';"
js = os.path.join(JEU, "attaques.js")
code = io.open(js, encoding="utf-8", newline="").read()
neuf, n = re.subn(r"(?m)^ const ATT='[^'\n]*';\r?$", lambda mm: ligne + ("\r" if mm.group(0).endswith("\r") else ""), code)
assert n == 1, "ligne « const ATT='…'; » introuvable dans attaques.js"
if neuf != code:
    io.open(js, "w", encoding="utf-8", newline="").write(neuf)
print("attaques.js : const ATT=… (" + str(len(pres)) + " icônes)")
