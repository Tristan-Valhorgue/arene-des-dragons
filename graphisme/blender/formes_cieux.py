# -*- coding: utf-8 -*-
"""Geometrie + shaders de cuisson du kit CIEUX (marbre blanc, or, iles flottantes).

Unites : metres, Z en haut (converti en Y haut a l'export). Graines fixes.
Importe (sans les modifier) quelques outils de formes.py / matieres.py.
Emplacements de matiere communs a tous les objets (ordre fixe) :
  0 marbre  1 or  2 ile (roche + herbe)  3 lueur (braises, flammes)  4 obelisque (marbre + lignes d'or lumineuses)
  5 roche (marbre brut, plus sale)
"""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix
import formes as F
import matieres as M

TAU = math.tau
MARBRE, OR, ILE, LUEUR, OBELISQUE, ROCHE = range(6)


# ====================================================================== outils
def nouvel_objet(bm, nom, mats):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    F.aretes_vives(bm, 24)
    return F.objet_depuis_bm(bm, nom, mats)


def verser(bm, src, matrice=None):
    """Ajoute le contenu de src dans bm (apres transformation) puis libere src."""
    if matrice is not None:
        bmesh.ops.transform(src, matrix=matrice, verts=src.verts[:])
    me = bpy.data.meshes.new("tmp")
    src.to_mesh(me)
    src.free()
    bm.from_mesh(me)
    bpy.data.meshes.remove(me)


def revolution(bm, profil, n, flutes=0, graine=0, haut="plat", cap_bas=False, seam=True):
    """Solide de revolution. profil = liste de dicts/tuples (r, z, mat, p) :
       p = dict facultatif : d = profondeur des cannelures (fraction de r), jit = bruit en z,
       pente = (amplitude, azimut) d'une casse en biais.
       La bande entre l'anneau precedent et celui-ci prend la matiere 'mat'.
       haut : 'plat' (disque ferme en eventail), 'casse' (eventail dont le centre est plus bas), None."""
    rng = random.Random(graine)
    anneaux = []
    mats = []
    for (r, z, mat, p) in profil:
        d = p.get("d", 0.0)
        jit = p.get("jit", 0.0)
        pente = p.get("pente")
        pts = []
        for i in range(n):
            th = i * TAU / n
            k = 1.0
            if flutes and d:
                k = 1.0 - (0.0 if (i % 3) == 0 else d * 0.92)
            zz = z
            if jit:
                zz += rng.uniform(-jit, jit)
            if pente:
                zz += pente[0] * math.cos(th - pente[1])
            pts.append(bm.verts.new((math.cos(th) * r * k, math.sin(th) * r * k, zz)))
        anneaux.append(pts)
        mats.append(mat)
    faces = []
    for a, b, m in zip(anneaux, anneaux[1:], mats[1:]):
        for i in range(n):
            j = (i + 1) % n
            try:
                f = bm.faces.new((a[i], a[j], b[j], b[i]))
            except ValueError:
                continue
            f.material_index = m
            faces.append(f)
    dernier = anneaux[-1]
    if haut:
        zc = sum(v.co.z for v in dernier) / n
        if haut == "casse":
            zc -= 0.12
        c = bm.verts.new((0.02, -0.03, zc))
        for i in range(n):
            f = bm.faces.new((dernier[i], dernier[(i + 1) % n], c))
            f.material_index = profil[-1][2]
    if cap_bas:
        premier = anneaux[0]
        zc = sum(v.co.z for v in premier) / n
        c = bm.verts.new((0, 0, zc))
        for i in range(n):
            f = bm.faces.new((premier[(i + 1) % n], premier[i], c))
            f.material_index = profil[0][2]
    if seam:
        for a, b in zip(anneaux, anneaux[1:]):
            e = bm.edges.get((a[0], b[0]))
            if e:
                e.seam = True
        for r_ in (anneaux[0], anneaux[-1]):
            for i in range(n):
                e = bm.edges.get((r_[i], r_[(i + 1) % n]))
                if e:
                    e.seam = True
    return anneaux


def section8(a, b, c):
    """Rectangle chanfreine a 8 points, sens trigo."""
    return [(a, -b + c), (a, b - c), (a - c, b), (-a + c, b),
            (-a, b - c), (-a, -b + c), (-a + c, -b), (a - c, -b)]


def prisme(bm, niveaux, cap_haut=True, cap_bas=True, pointe=None, seam=True):
    """Pile de sections rectangulaires chanfreinees : niveaux = [(z, a, b, c, mat), ...].
       La bande sous un niveau prend la matiere de ce niveau. pointe=(z) ferme en pyramide."""
    rings = []
    mats = []
    for (z, a, b, c, m) in niveaux:
        rings.append([bm.verts.new((x, y, z)) for (x, y) in section8(a, b, min(c, a * .45, b * .45))])
        mats.append(m)
    for r0, r1, m in zip(rings, rings[1:], mats[1:]):
        for i in range(8):
            j = (i + 1) % 8
            try:
                f = bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
            except ValueError:
                continue
            f.material_index = m
    if pointe is not None:
        top = bm.verts.new((0, 0, pointe))
        for i in range(8):
            f = bm.faces.new((rings[-1][i], rings[-1][(i + 1) % 8], top))
            f.material_index = mats[-1]
    elif cap_haut:
        f = bm.faces.new(rings[-1])
        f.material_index = mats[-1]
    if cap_bas:
        f = bm.faces.new(rings[0][::-1])
        f.material_index = mats[0]
    if seam:
        for r0, r1 in zip(rings, rings[1:]):
            e = bm.edges.get((r0[0], r1[0]))
            if e:
                e.seam = True
        for r_ in (rings[0], rings[-1]):
            for i in range(8):
                e = bm.edges.get((r_[i], r_[(i + 1) % 8]))
                if e:
                    e.seam = True
    return rings


def plaque(bm, pts2d, epaisseur, mat, z0=0.0):
    """Polygone convexe extrude (face avant en z=z0+epaisseur, cotes), plan XY."""
    bas = [bm.verts.new((x, y, z0)) for x, y in pts2d]
    haut = [bm.verts.new((x, y, z0 + epaisseur)) for x, y in pts2d]
    n = len(pts2d)
    f = bm.faces.new(haut)
    f.material_index = mat
    for i in range(n):
        j = (i + 1) % n
        f = bm.faces.new((bas[i], bas[j], haut[j], haut[i]))
        f.material_index = mat


def soleil(bm, rayons=12, r_disque=0.26, r_long=0.62, r_court=0.44, ep=0.04):
    """Emblème : disque d'or a 14 cotes + rayons triangulaires, dans le plan XY, face avant +Z."""
    pts = [(r_disque * math.cos(i * TAU / 14), r_disque * math.sin(i * TAU / 14)) for i in range(14)]
    plaque(bm, pts, ep, OR)
    for k in range(rayons):
        a = k * TAU / rayons
        L = r_long if k % 2 == 0 else r_court
        w = 0.085 if k % 2 == 0 else 0.07
        r0 = r_disque * 0.9
        p = [(r0 * math.cos(a - w / (r0)), r0 * math.sin(a - w / r0)),
             (r0 * math.cos(a + w / r0), r0 * math.sin(a + w / r0)),
             (L * math.cos(a), L * math.sin(a))]
        plaque(bm, p, ep * 0.8, OR)


# ===================================================================== colonnes
def profil_colonne(h, k, d, haut_x=1.0, tronque=None):
    """Profil d'une colonne cannelee ; h = hauteur totale visee, k = echelle du rayon.
       Socle a degres, fut a entasis, collier d'or, chapiteau evase, abaque a liseré d'or."""
    P = lambda **kw: kw
    s = h / 6.1
    pr = []
    pr += [(0.78 * k, 0.0, MARBRE, P()), (0.78 * k, 0.20 * s, MARBRE, P()),
           (0.68 * k, 0.26 * s, MARBRE, P()), (0.68 * k, 0.34 * s, MARBRE, P()),
           (0.57 * k, 0.40 * s, MARBRE, P()), (0.57 * k, 0.43 * s, OR, P()),
           (0.51 * k, 0.50 * s, MARBRE, P())]
    bas_fut = 0.58 * s
    haut_fut = 5.12 * s if tronque is None else tronque
    pr += [(0.46 * k, bas_fut, MARBRE, P()), (0.455 * k, bas_fut + 0.04, MARBRE, P(d=d)),
           (0.457 * k, bas_fut + (haut_fut - bas_fut) * 0.38, MARBRE, P(d=d)),
           (0.44 * k, bas_fut + (haut_fut - bas_fut) * 0.78, MARBRE, P(d=d)),
           (0.40 * k, haut_fut - 0.04, MARBRE, P(d=d))]
    return pr, haut_fut


def chapiteau(k, s):
    P = lambda **kw: kw
    return [(0.40 * k, 5.16 * s, MARBRE, P()), (0.45 * k, 5.20 * s, OR, P()),
            (0.45 * k, 5.32 * s, OR, P()), (0.40 * k, 5.36 * s, MARBRE, P()),
            (0.47 * k, 5.46 * s, MARBRE, P()), (0.60 * k, 5.63 * s, MARBRE, P()),
            (0.68 * k, 5.78 * s, MARBRE, P()), (0.80 * k, 5.82 * s, MARBRE, P()),
            (0.80 * k, 5.96 * s, MARBRE, P()), (0.82 * k, 5.97 * s, OR, P()),
            (0.82 * k, 6.08 * s, OR, P()), (0.78 * k, 6.10 * s, MARBRE, P())]


def colonne_a(mats):
    bm = bmesh.new()
    pr, hf = profil_colonne(6.1, 1.0, 0.14)
    pr += chapiteau(1.0, 1.0)
    revolution(bm, pr, 24, flutes=True, haut="plat", cap_bas=False)
    return nouvel_objet(bm, "colonne_a", mats)


def colonne_b(mats):
    """Colonne brisee ~3 m (cassure en biais) + tambour couche + eclats."""
    bm = bmesh.new()
    pr, hf = profil_colonne(6.1, 1.0, 0.14, tronque=2.55)
    pr.append((0.40, 2.55, MARBRE, dict(d=0.14, jit=0.07, pente=(0.28, 0.8))))
    revolution(bm, pr, 24, flutes=True, haut="casse", graine=4)
    # tambour couche
    b2 = bmesh.new()
    dr = [(0.455, 0.0, MARBRE, dict(d=0.14)), (0.46, 0.04, MARBRE, dict(d=0.14)),
          (0.455, 0.55, MARBRE, dict(d=0.14)), (0.45, 1.06, MARBRE, dict(d=0.14)),
          (0.44, 1.12, MARBRE, {})]
    revolution(b2, dr, 24, flutes=True, haut="plat", cap_bas=True, seam=True)
    m = Matrix.Translation((1.35, -1.55, 0.456)) @ Matrix.Rotation(math.radians(24), 4, 'Z') @ \
        Matrix.Rotation(math.radians(90), 4, 'Y')
    verser(bm, b2, m)
    # eclats de marbre
    rng = random.Random(77)
    for i, (px, py, s) in enumerate(((-0.95, -0.9, 0.3), (0.45, 0.95, 0.24))):
        e = F.eclat(random.Random(90 + i), s)
        F.chanfreiner(e, 0.02)
        for f in e.faces:
            f.material_index = MARBRE
        bmesh.ops.rotate(e, verts=e.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(rng.uniform(0, 6), 3, 'Z'))
        bmesh.ops.translate(e, verts=e.verts, vec=(px, py, 0))
        verser(bm, e)
    return nouvel_objet(bm, "colonne_b", mats)


# ======================================================================= arche
def arche_a(mats):
    bm = bmesh.new()
    xc = 2.45
    # stylobate (dalle) sous les deux colonnes
    prisme(bm, [(0.0, 3.75, 1.05, 0.12, MARBRE), (0.12, 3.75, 1.05, 0.12, MARBRE),
                (0.14, 3.60, 0.95, 0.08, MARBRE), (0.28, 3.60, 0.95, 0.08, MARBRE)])
    for sx in (-xc, xc):
        b2 = bmesh.new()
        # colonnes simplifiees (18 pts, 6 cannelures)
        P = lambda **kw: kw
        k = 1.12
        pr = [(0.80 * k, 0.0, MARBRE, P()), (0.80 * k, 0.16, MARBRE, P()), (0.60 * k, 0.24, MARBRE, P()),
              (0.60 * k, 0.28, OR, P()),
              (0.47 * k, 0.34, MARBRE, P(d=.13)),
              (0.47 * k, 2.2, MARBRE, P(d=.13)), (0.43 * k, 3.95, MARBRE, P(d=.13)),
              (0.41 * k, 3.99, MARBRE, P()), (0.48 * k, 4.03, OR, P()), (0.48 * k, 4.12, OR, P()),
              (0.52 * k, 4.24, MARBRE, P()), (0.74 * k, 4.30, MARBRE, P()),
              (0.78 * k, 4.42, MARBRE, P())]
        revolution(b2, pr, 18, flutes=True, haut="plat")
        verser(bm, b2, Matrix.Translation((sx, 0, 0.28)))
    # entablement : architrave + frise + corniche, posé sur les colonnes (pile de sections 'longueur x profondeur')
    niv = [(4.50, 3.55, 0.70, 0.06, MARBRE), (4.50 + 0.78, 3.55, 0.70, 0.06, MARBRE),
           (4.50 + 0.80, 3.72, 0.80, 0.07, MARBRE), (4.50 + 0.88, 3.72, 0.80, 0.07, MARBRE),
           (4.50 + 0.90, 3.90, 0.92, 0.06, MARBRE), (4.50 + 1.04, 3.90, 0.92, 0.06, MARBRE),
           (4.50 + 1.06, 3.0, 0.75, 0.06, MARBRE), (4.50 + 1.24, 3.0, 0.75, 0.06, MARBRE),
           (4.50 + 1.26, 2.3, 0.62, 0.06, MARBRE), (4.50 + 1.50, 2.3, 0.62, 0.06, MARBRE),
           (4.50 + 1.52, 1.5, 0.5, 0.05, MARBRE), (4.50 + 1.70, 1.5, 0.5, 0.05, MARBRE)]
    prisme(bm, niv)
    for sgn in (-1, 1):
        rot = Matrix.Rotation(math.radians(-90 if sgn > 0 else 90), 4, 'X')
        sol = bmesh.new()
        soleil(sol, rayons=12, r_disque=0.15, r_long=0.33, r_court=0.24, ep=0.035)
        verser(bm, sol, Matrix.Translation((0, sgn * 0.70, 4.5 + 0.39)) @ rot)
        for zz, yy, hw in ((0.07, 0.70, 3.3), (0.70, 0.70, 3.3), (0.84, 0.80, 3.6), (1.28, 0.62, 2.2)):
            strip = bmesh.new()
            plaque(strip, [(-hw, -0.04), (hw, -0.04), (hw, 0.04), (-hw, 0.04)], 0.03, OR)
            verser(bm, strip, Matrix.Translation((0, sgn * yy, 4.5 + zz)) @ rot)
    return nouvel_objet(bm, "arche_a", mats)


# ======================================================================= iles
def ile(nom, mats, graine, R, prof, n=22, dessus="blocs"):
    """Ile flottante : dessus herbeux plat (z >= 0), roche suspendue (z < 0).
       Origine = centre du dessous de la surface herbeuse (z = 0)."""
    rng = random.Random(graine)
    # contour irrégulier commun a tous les anneaux (grandes ondulations)
    ph = [rng.uniform(0, TAU) for _ in range(3)]

    def ondul(i, amp):
        t = i * TAU / n
        return 1 + amp * (0.55 * math.sin(2 * t + ph[0]) + 0.3 * math.sin(3 * t + ph[1]) + 0.25 * math.sin(5 * t + ph[2]))

    cm = [1 + rng.uniform(-0.2, 0.2) for _ in range(n)]  # aretes verticales communes a tous les anneaux
    k = prof / 3.6
    niveaux = [  # (fraction de R, z, jitter radial, jitter z)
        (1.00, 0.10, 0.03, 0.03),
        (1.02, -0.14, 0.06, 0.05),
        (0.95, -0.55 * k, 0.10, 0.10),
        (0.80, -1.05 * k, 0.10, 0.10),   # gradin
        (0.82, -1.30 * k, 0.12, 0.12),   # petit surplomb
        (0.58, -1.85 * k, 0.14, 0.18),
        (0.40, -2.45 * k, 0.16, 0.2),
        (0.22, -3.0 * k, 0.16, 0.22),
    ]
    bm = bmesh.new()
    rings = []
    # dessus : dome plat a deux anneaux
    haut = [(0.50, 0.36, 0.08, 0.07), (0.86, 0.22, 0.05, 0.05)]
    for fr, z, jr, jz in haut + niveaux:
        pts = []
        for i in range(n):
            t = i * TAU / n
            prof_k = max(0.0, -z / prof) * 1.6
            r = R * fr * ondul(i, 0.14 if fr > .3 else 0.1) * (1 + rng.uniform(-jr, jr)) * (1 + (cm[i] - 1) * prof_k)
            pts.append(bm.verts.new((math.cos(t) * r, math.sin(t) * r, z + rng.uniform(-jz, jz))))
        rings.append(pts)
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            f = bm.faces.new((a[i], a[j], b[j], b[i]))
            f.material_index = ILE
    # pointe : eventail vers un sommet bas decale
    last = rings[-1]
    tip = bm.verts.new((rng.uniform(-.2, .2) * R * 0.3, rng.uniform(-.2, .2) * R * 0.3, -prof))
    for i in range(n):
        f = bm.faces.new((last[i], last[(i + 1) % n], tip))
        f.material_index = ILE
    # dessus : eventail
    top = bm.verts.new((0.05, 0.0, 0.46))
    for i in range(n):
        f = bm.faces.new((rings[0][i], rings[0][(i + 1) % n], top))
        f.material_index = ILE
    # coutures : boucle a la levre (herbe/roche) + une verticale
    for i in range(n):
        e = bm.edges.get((rings[3][i], rings[3][(i + 1) % n]))
        if e:
            e.seam = True
    for a_, b_ in zip(rings[3:], rings[4:]):
        e = bm.edges.get((a_[0], b_[0]))
        if e:
            e.seam = True
    e = bm.edges.get((rings[-1][0], tip))
    if e:
        e.seam = True
    # petits blocs de roche accroches sous l'ile (eclats pendus)
    for i in range(3):
        a = rng.uniform(0, TAU)
        s = rng.uniform(0.18, 0.3) * R / 2
        e_ = F.coque(rng, s, s * .8, s * 1.4, 9)
        F.tailler(e_, rng, 1)
        for f in e_.faces:
            f.material_index = ILE
        px, py = math.cos(a) * R * .65, math.sin(a) * R * .65
        bmesh.ops.translate(e_, verts=e_.verts, vec=(px, py, -prof * rng.uniform(.28, .5)))
        verser(bm, e_)
    # decor sur le dessus
    if dessus == "blocs":
        for i, (px, py, s) in enumerate(((-0.6, 0.5, 0.4), (0.5, -0.4, 0.3), (0.2, 0.7, 0.2))):
            b = F.coque(random.Random(graine + i), s, s * .8, s * .6, 12)
            F.tailler(b, random.Random(graine + i), 3)
            zmin = min(v.co.z for v in b.verts)
            bmesh.ops.translate(b, verts=b.verts, vec=(px * R / 2, py * R / 2, -zmin + 0.16))
            for f in b.faces:
                f.material_index = MARBRE
            verser(bm, b)
    else:
        b2 = bmesh.new()
        P = lambda **kw: kw
        pr = [(0.5, 0.0, MARBRE, P()), (0.5, 0.12, MARBRE, P()), (0.42, 0.18, MARBRE, P()),
              (0.34, 0.24, OR, P()), (0.34, 0.3, MARBRE, P(d=.14)), (0.33, 0.9, MARBRE, P(d=.14)),
              (0.30, 1.25, MARBRE, P(d=.08, jit=0.07, pente=(0.2, 0.5)))]
        revolution(b2, pr, 18, flutes=True, haut="casse", graine=3)
        verser(bm, b2, Matrix.Translation((-0.25 * R / 2, 0.15 * R / 2, 0.2)))
        for i, (px, py, s) in enumerate(((0.55, -0.35, 0.32), (0.2, 0.65, 0.2))):
            b = F.coque(random.Random(graine + i + 9), s, s * .8, s * .6, 12)
            F.tailler(b, random.Random(graine + i + 9), 3)
            zmin = min(v.co.z for v in b.verts)
            bmesh.ops.translate(b, verts=b.verts, vec=(px * R / 2, py * R / 2, -zmin + 0.16))
            for f in b.faces:
                f.material_index = MARBRE
            verser(bm, b)
    return nouvel_objet(bm, nom, mats)


def ile_a(mats):
    return ile("ile_a", mats, 5, 2.3, 3.6, 22, "blocs")


def ile_b(mats):
    return ile("ile_b", mats, 12, 1.8, 3.0, 20, "colonne")


# ===================================================================== obelisque
def obelisque_a(mats):
    bm = bmesh.new()
    niv = [(0.0, 0.98, 0.98, 0.10, MARBRE), (0.22, 0.98, 0.98, 0.10, MARBRE),
           (0.24, 0.84, 0.84, 0.08, MARBRE), (0.50, 0.84, 0.84, 0.08, MARBRE),
           (0.52, 0.70, 0.70, 0.07, MARBRE), (0.80, 0.70, 0.70, 0.07, MARBRE),
           (0.82, 0.50, 0.50, 0.06, OBELISQUE), (5.00, 0.29, 0.29, 0.04, OBELISQUE),
           (5.05, 0.31, 0.31, 0.02, OR), (5.14, 0.31, 0.31, 0.02, OR)]
    prisme(bm, niv, pointe=5.75)
    return nouvel_objet(bm, "obelisque_a", mats)


# ======================================================================= brasero
def flamme(bm, cx, cy, z0, h, r, graine, mat=LUEUR):
    """Langue de feu : 3 anneaux de 5 points qui s'affinent et se courbent, pointe recourbee."""
    rng = random.Random(graine)
    n = 5
    lean = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), 0)).normalized() * h * 0.22
    anneaux_ = []
    for fz, fr, fl in ((0.0, 1.0, 0.0), (0.38, 0.78, 0.25), (0.72, 0.42, 0.7)):
        rot = rng.uniform(0, 1.2)
        anneaux_.append([bm.verts.new((cx + math.cos(i * TAU / n + rot) * r * fr + lean.x * fl,
                                        cy + math.sin(i * TAU / n + rot) * r * fr + lean.y * fl,
                                        z0 + h * fz)) for i in range(n)])
    tip = bm.verts.new((cx + lean.x * 1.5, cy + lean.y * 1.5, z0 + h))
    for a_, b_ in zip(anneaux_, anneaux_[1:]):
        for i in range(n):
            j = (i + 1) % n
            f = bm.faces.new((a_[i], a_[j], b_[j], b_[i]))
            f.material_index = mat
    for i in range(n):
        f = bm.faces.new((anneaux_[-1][i], anneaux_[-1][(i + 1) % n], tip))
        f.material_index = mat


def brasero_a(mats):
    bm = bmesh.new()
    P = lambda **kw: kw
    pr = [(0.62, 0.0, MARBRE, P()), (0.62, 0.16, MARBRE, P()), (0.50, 0.22, MARBRE, P()),
          (0.50, 0.30, MARBRE, P()), (0.38, 0.38, MARBRE, P()), (0.35, 0.50, MARBRE, P(d=.14)),
          (0.34, 1.10, MARBRE, P(d=.14)), (0.38, 1.16, MARBRE, P()), (0.40, 1.20, OR, P()),
          (0.52, 1.26, MARBRE, P()), (0.52, 1.34, MARBRE, P())]
    revolution(bm, pr, 18, flutes=True, haut="plat")
    b2 = bmesh.new()
    # vasque doree : pied, panse, levre, interieur, braises
    bol = [(0.16, 1.34, OR, P()), (0.13, 1.42, OR, P()), (0.20, 1.50, OR, P()), (0.18, 1.55, OR, P()),
           (0.40, 1.64, OR, P()), (0.60, 1.82, OR, P()), (0.66, 1.94, OR, P()), (0.69, 1.97, OR, P()),
           (0.64, 1.99, OR, P()), (0.58, 1.95, OR, P()), (0.46, 1.80, OR, P()), (0.40, 1.76, LUEUR, P())]
    revolution(b2, bol, 18, haut="plat")
    verser(bm, b2)
    for i, (cx, cy, h, r) in enumerate(((0, 0, 0.8, 0.26), (0.2, 0.06, 0.55, 0.17), (-0.17, 0.12, 0.52, 0.16),
                                         (0.02, -0.22, 0.46, 0.15), (-0.2, -0.12, 0.38, 0.12))):
        flamme(bm, cx, cy, 1.74, h, r, i)
    return nouvel_objet(bm, "brasero_a", mats)


# ======================================================================== roches
def roche_marbre(nom, mats, graine, sx, sy, sz, plans=5, multi=None, mat=ROCHE):
    rng = random.Random(graine)
    if multi:
        bm = bmesh.new()
        for (px, py, rz, s, h) in multi:
            b = F.coque(rng, s, s * rng.uniform(.6, .9), h, 16)
            F.tailler(b, rng, 4, prof=(0.55, 0.78), haut=0.15)
            bmesh.ops.rotate(b, verts=b.verts, cent=(0, 0, 0),
                             matrix=Matrix.Rotation(rz, 3, 'Z') @ Matrix.Rotation(rng.uniform(-.3, .3), 3, 'X'))
            zmin = min(v.co.z for v in b.verts)
            bmesh.ops.translate(b, verts=b.verts, vec=(px, py, -zmin - h * 0.2))
            F.couper_sol(b)
            bmesh.ops.holes_fill(b, edges=[e for e in b.edges if e.is_boundary])
            F.chanfreiner(b, 0.03)
            verser(bm, b)
    else:
        bm = F.coque(rng, sx, sy, sz, 22)
        F.tailler(bm, rng, plans, prof=(0.6, 0.8), haut=0.3)
        F.chanfreiner(bm, 0.04)
        zmin = min(v.co.z for v in bm.verts)
        bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, -zmin - sz * 0.25))
        F.couper_sol(bm)
        bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary])
    for f in bm.faces:
        f.material_index = mat
    return nouvel_objet(bm, nom, mats)


def roche_a(mats):
    ob = roche_marbre("roche_a", mats, 31, 1.3, 1.0, 0.95)
    return ob


def roche_b(mats):
    ob = roche_marbre("roche_b", mats, 47, 0, 0, 0,
                      multi=[(-0.35, 0.05, 0.4, 0.62, 0.42), (0.55, -0.2, 1.4, 0.45, 0.5),
                             (0.15, 0.62, 2.4, 0.33, 0.22), (-0.2, -0.62, 0.9, 0.22, 0.16)])
    return ob


# ===================================================================== shaders
def _nouveau(nom):
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    return m, M.Arbre(m)


def _sortie(a, couleur, emission=None, force=1.0):
    p = a.n["Principled BSDF"]
    a.lier(couleur, p.inputs["Base Color"])
    if emission is not None:
        a.lier(emission, p.inputs["Emission Color"])
        p.inputs["Emission Strength"].default_value = force
    else:
        p.inputs["Emission Color"].default_value = (0, 0, 0, 1)
        p.inputs["Emission Strength"].default_value = 0.0
    p.inputs["Roughness"].default_value = 0.85
    cible = a.noeud("ShaderNodeTexImage")
    cible.name = "CIBLE"


def _marbre_couleur(a, vec, clair=1.0, sale=0.0, veines=1.0, ao=0.7):
    k = clair
    grand = a.bruit(vec, 1.1, 4.0, 0.55).outputs["Fac"]
    fin = a.bruit(vec, 8.0, 3.0, 0.6).outputs["Fac"]
    v = a.plage(a.math('ADD', a.math('MULTIPLY', grand, 0.8), a.math('MULTIPLY', fin, 0.3)), 0.35, 0.85)
    col = a.rampe(v, [(0.0, (0.62 * k, 0.60 * k, 0.58 * k)), (0.5, (0.78 * k, 0.76 * k, 0.72 * k)),
                      (1.0, (0.93 * k, 0.91 * k, 0.86 * k))])
    # veines grises (fines, continues)
    vec2 = a.coord(echelle=(1, 1, 1), deform=0.9, force=0.5)
    n1 = a.bruit(vec2, 1.0, 6.0, 0.6).outputs["Fac"]
    d = a.math('ABSOLUTE', a.math('SUBTRACT', n1, 0.5))
    vein = a.plage(d, 0.002, 0.016, 1.0, 0.0)
    col = a.melange(a.math('MULTIPLY', vein, 0.8 * veines), col, (0.34, 0.33, 0.33))
    # veines dorees plus rares
    n2 = a.bruit(vec2, 2.4, 5.0, 0.6).outputs["Fac"]
    d2 = a.math('ABSOLUTE', a.math('SUBTRACT', n2, 0.55))
    vein2 = a.plage(d2, 0.002, 0.016, 1.0, 0.0)
    zone = a.plage(a.bruit(vec2, 0.7, 1.0, 0.5).outputs["Fac"], 0.45, 0.6)
    col = a.melange(a.math('MULTIPLY', a.math('MULTIPLY', vein2, zone), 0.75 * veines), col, (0.62, 0.42, 0.12))
    if sale:
        s = a.plage(a.bruit(vec, 2.6, 3.0, 0.55).outputs["Fac"], 0.5, 0.75)
        col = a.melange(a.math('MULTIPLY', s, sale), col, (0.36, 0.30, 0.25))
    return col


def mat_marbre(nom="src_marbre", clair=1.0, sale=0.0, veines=1.0, creux=True):
    m, a = _nouveau(nom)
    vec = a.coord(deform=1.0, force=0.2)
    col = _marbre_couleur(a, vec, clair, sale, veines)
    # lichen/poussiere douce sur les dessus
    col = a.melange(a.math('MULTIPLY', a.haut(), 0.12), col, (0.95, 0.9, 0.82))
    col = a._mul(col, a.plage(a.ao(0.7), 0.0, 1.0, 0.55, 1.0))
    _sortie(a, col)
    return m


def mat_or():
    m, a = _nouveau("src_or")
    vec = a.coord()
    n = a.bruit(vec, 5.0, 3.0, 0.6).outputs["Fac"]
    v = a.plage(n, 0.3, 0.75)
    col = a.rampe(v, [(0.0, (0.40, 0.20, 0.02)), (0.5, (0.68, 0.38, 0.05)), (1.0, (0.93, 0.62, 0.13))])
    col = a._mul(col, a.plage(a.ao(0.4), 0.0, 1.0, 0.55, 1.0))
    # leger halo d'emission pour que l'or reste or dans l'ombre
    emis = a.melange(1.0, (0, 0, 0), (0.07, 0.03, 0.002))
    _sortie(a, col, emis)
    return m


def mat_ile():
    m, a = _nouveau("src_ile")
    vec = a.coord(deform=1.4, force=0.22)
    strata = a.coord(echelle=(1.6, 1.6, 4.5), deform=1.0, force=0.12)
    v = a.plage(a.bruit(strata, 1.6, 5.0, 0.6).outputs["Fac"], 0.3, 0.8)
    roche = a.rampe(v, [(0.0, (0.11, 0.07, 0.05)), (0.5, (0.30, 0.19, 0.13)), (1.0, (0.50, 0.34, 0.25))])
    # fissures
    fis = a.fissures(vec, 1.5, 0.07)
    roche = a.melange(a.math('MULTIPLY', fis, 0.3), roche, (0.06, 0.04, 0.035))
    # lueur rose des nuages sur les dessous : clair en bas
    # herbe : au-dessus d'une hauteur irreguliere
    gz = a.math('ADD', a.hauteur(), a.math('MULTIPLY', a.bruit(a.coord(echelle=(2, 2, 2)), 3.0, 2.0, 0.5).outputs["Fac"], 0.45))
    herbe_fac = a.plage(gz, -0.05, 0.05)
    hv = a.plage(a.bruit(vec, 3.5, 4.0, 0.6).outputs["Fac"], 0.3, 0.75)
    herbe = a.rampe(hv, [(0.0, (0.11, 0.19, 0.05)), (0.5, (0.19, 0.29, 0.09)), (1.0, (0.31, 0.41, 0.16))])
    # mousse sur les dessus des rochers (hors herbe)
    roche = a.melange(a.math('MULTIPLY', a.haut(), 0.5), roche, (0.09, 0.17, 0.045))
    col = a.melange(herbe_fac, roche, herbe)
    col = a._mul(col, a.plage(a.ao(0.5), 0.0, 1.0, 0.5, 1.0))
    _sortie(a, col)
    return m


def mat_lueur():
    m, a = _nouveau("src_lueur")
    vec = a.coord()
    h = a.plage(a.hauteur(), 1.74, 2.55)
    n = a.bruit(vec, 6.0, 2.0, 0.5).outputs["Fac"]
    t = a.math('ADD', a.math('MULTIPLY', h, 0.7), a.math('MULTIPLY', n, 0.35))
    e = a.rampe(a.plage(t, 0.1, 1.0), [(0.0, (1.0, 0.10, 0.0)), (0.5, (1.0, 0.26, 0.01)), (1.0, (1.0, 0.48, 0.04))])
    col = a.rampe(a.plage(t, 0.1, 1.0), [(0.0, (0.25, 0.04, 0.0)), (1.0, (0.40, 0.12, 0.01))])
    _sortie(a, col, e, 1.0)
    return m


def mat_obelisque():
    m, a = _nouveau("src_obelisque")
    vec = a.coord(deform=1.0, force=0.2)
    col = _marbre_couleur(a, vec, 1.0, 0.0, 0.8)
    g = a.noeud("ShaderNodeNewGeometry")
    sn = a.noeud("ShaderNodeSeparateXYZ")
    a.lier(g.outputs["Normal"], sn.inputs[0])
    nx = a.math('ABSOLUTE', sn.outputs["X"])
    ny = a.math('ABSOLUTE', sn.outputs["Y"])
    tc = a.noeud("ShaderNodeTexCoord")
    ps = a.noeud("ShaderNodeSeparateXYZ")
    a.lier(tc.outputs["Object"], ps.inputs[0])
    # coordonnee horizontale le long de la face : u = x sur les faces +-Y, y sur les faces +-X
    u = a.math('ADD', a.math('MULTIPLY', ps.outputs["X"], ny), a.math('MULTIPLY', ps.outputs["Y"], nx))
    z = ps.outputs["Z"]
    au = a.math('ABSOLUTE', u)
    # largeur locale de la face (affinement du fut)
    ech = a.math('SUBTRACT', 1.0, a.math('MULTIPLY', a.plage(z, 0.8, 5.0), 0.42))
    un = a.math('DIVIDE', au, ech)
    # ligne verticale centrale (largeur ~ 7 cm)
    ligne = a.plage(un, 0.035, 0.065, 1.0, 0.0)
    # chevrons : V repetes
    t = a.math('DIVIDE', a.math('SUBTRACT', z, a.math('MULTIPLY', un, 0.9)), 0.55)
    tf = a.math('ABSOLUTE', a.math('SUBTRACT', t, a.math('ROUND', t)))
    chev = a.plage(tf, 0.05, 0.095, 1.0, 0.0)
    # seulement sur les bandes laterales (|u| > 0.13) et entre z 1.1 et 4.3
    lat = a.plage(un, 0.12, 0.16)
    bornes = a.math('MULTIPLY', a.plage(z, 1.0, 1.15), a.plage(z, 4.5, 4.3, 0.0, 1.0))
    bornes = a.math('MULTIPLY', a.plage(z, 1.0, 1.15), a.plage(z, 4.0, 3.85))
    chev = a.math('MULTIPLY', a.math('MULTIPLY', chev, lat), bornes)
    # cercle solaire en haut de la face (z=4.45)
    r = a.math('POWER', a.math('ADD', a.math('MULTIPLY', un, un), a.math('MULTIPLY', a.math('SUBTRACT', z, 4.45), a.math('SUBTRACT', z, 4.45))), 0.5)
    cerc = a.plage(a.math('ABSOLUTE', a.math('SUBTRACT', r, 0.13)), 0.025, 0.045, 1.0, 0.0)
    # bague a la base du fut
    bague = a.plage(a.math('ABSOLUTE', a.math('SUBTRACT', z, 1.0)), 0.025, 0.045, 1.0, 0.0)
    haut_mat = a.plage(z, 0.8, 0.9)  # pas de lignes sur le socle
    tot = a.math('MULTIPLY', a.math('MAXIMUM', a.math('MAXIMUM', ligne, chev), a.math('MAXIMUM', cerc, bague)), haut_mat)
    tot = a.math('MULTIPLY', tot, a.plage(z, 4.9, 4.8, 0.0, 1.0))  # s'arrete avant l'or du sommet
    col = a.melange(tot, col, (0.55, 0.36, 0.08))
    emis = a.melange(tot, (0, 0, 0), (1.0, 0.46, 0.04))
    col = a._mul(col, a.plage(a.ao(0.7), 0.0, 1.0, 0.55, 1.0))
    _sortie(a, col, emis, 1.0)
    return m


def creer():
    return [mat_marbre("src_marbre"), mat_or(), mat_ile(), mat_lueur(), mat_obelisque(),
            mat_marbre("src_roche", clair=0.9, sale=0.35, veines=0.9)]


def construire_tout(mats):
    return [colonne_a(mats), colonne_b(mats), arche_a(mats), ile_a(mats), ile_b(mats),
            obelisque_a(mats), brasero_a(mats), roche_a(mats), roche_b(mats)]
