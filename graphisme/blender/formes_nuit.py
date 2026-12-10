# -*- coding: utf-8 -*-
"""Geometrie procedurale du kit NUIT (ruines gothiques, cristaux violets).

Metres, Z en haut. Graines fixes. Reutilise (sans les modifier) les fonctions
de formes.py (volcan) pour les roches et les arbres.

Calque de couleur 'bloc' (sert seulement a la cuisson, retire avant l'export) :
  R = ton de la pierre (0 sombre .. 1 clair, ou luminosite d'un cristal)
  G = masque de runes (faces larges seulement)
  B = joint lumineux (rainure violette entre deux pierres)
"""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

import formes as V  # volcan : coque, tailler, chanfreiner, fendre, roche, arbre...

TAU = math.tau
M_PIERRE, M_CRISTAL = 0, 1


# ------------------------------------------------------------------ outils ---
class Bati:
    """bmesh + calque 'bloc'."""

    def __init__(self):
        self.bm = bmesh.new()
        self.lay = self.bm.loops.layers.float_color.new("bloc")

    def face(self, verts, tone, rune=0.0, joint=0.0, mat=M_PIERRE):
        f = self.bm.faces.new(verts)
        f.material_index = mat
        for l in f.loops:
            l[self.lay] = (tone, rune, joint, 1.0)
        return f

    def v(self, x, y, z):
        return self.bm.verts.new((x, y, z))

    def fermer(self, nom, mats, angle=24):
        """Cave le sol, normales vers l'exterieur, aretes vives, objet."""
        bm = self.bm
        V.couper_sol(bm)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        V.aretes_vives(bm, angle)
        return V.objet_depuis_bm(bm, nom, mats)


def centre(verts):
    return sum((v.co for v in verts), Vector()) / len(verts)


def bloc(B, pts, y0, y1, c=0.05, tone=0.5, rng=None, double=False, joint=0.0,
         topjag=0.0, rune=0.0, jit=0.012, mat=M_PIERRE):
    """Bloc taille : polygone (x,z) extrude de y0 a y1, face avant (y0) en
    retrait chanfreine (+ face arriere si double). Renvoie ses sommets."""
    rng = rng or random
    n = len(pts)
    P = [[x + rng.uniform(-jit, jit), z + rng.uniform(-jit, jit)] for x, z in pts]
    if topjag:
        zmax = max(p[1] for p in P)
        for p in P:
            if p[1] > zmax - 0.15:
                p[1] -= rng.uniform(0, topjag)
    cx = sum(p[0] for p in P) / n
    cz = sum(p[1] for p in P) / n
    I = []
    for p in P:
        dx, dz = cx - p[0], cz - p[1]
        d = math.hypot(dx, dz) or 1.0
        k = min(c, d * 0.4) / d
        I.append((p[0] + dx * k, p[1] + dz * k))
    new = []

    def ring(pp, y, jy=0.0):
        r = [B.v(x, y - rng.uniform(0, jy), z) for x, z in pp]
        new.extend(r)
        return r

    f_in = ring(I, y0, 0.012)
    f_out = ring(P, y0 + c)
    if double:
        b_out = ring(P, y1 - c)
        b_in = ring(I, y1, 0.0)
        for v_ in b_in:
            v_.co.y += rng.uniform(0, 0.012)
    else:
        b_out = ring(P, y1)
        b_in = None
    nn = list(range(n))
    B.face(f_in, tone, rune)
    for i in nn:
        j = (i + 1) % n
        B.face((f_in[i], f_in[j], f_out[j], f_out[i]), tone * 0.9, 0.0, joint)
        B.face((f_out[i], f_out[j], b_out[j], b_out[i]), tone, 0.0, 0.0)
        if double:
            B.face((b_out[i], b_out[j], b_in[j], b_in[i]), tone * 0.9, 0.0, joint)
    B.face(b_in if double else b_out, tone, rune if double else 0.0)
    return new


def poser_bloc(verts, rot, pos_xy, sink=0.03):
    """Couche un bloc : rotation (rx, ry, rz), pose au sol en (x, y)."""
    c = centre(verts)
    M = (Matrix.Rotation(rot[2], 3, 'Z') @ Matrix.Rotation(rot[1], 3, 'Y')
         @ Matrix.Rotation(rot[0], 3, 'X'))
    for v in verts:
        v.co = M @ (v.co - c)
    zmin = min(v.co.z for v in verts)
    off = Vector((pos_xy[0], pos_xy[1], -zmin - sink))
    for v in verts:
        v.co += off


def rect(x0, x1, z0, z1):
    return [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]


def tambour(B, z0, z1, r, rot=0.0, off=(0.0, 0.0), tone=0.5, rng=None, c=0.05,
            rune=0.0, joint=0.0, haut_irregulier=0.0, lean=(0.0, 0.0), n=8,
            base_k=0.92):
    """Tambour octogonal de colonne : biseaute en haut et en bas.
    haut_irregulier > 0 : sommet brise (pente + eclats)."""
    rng = rng or random
    cz = []
    ang = [rot + i * TAU / n + rng.uniform(-0.03, 0.03) for i in range(n)]
    rad = [r * rng.uniform(0.97, 1.03) for _ in range(n)]
    ptop = [0.0] * n
    if haut_irregulier:
        d = rng.uniform(0, TAU)
        for i in range(n):
            ptop[i] = haut_irregulier * (0.5 + 0.5 * math.cos(ang[i] - d)) + rng.uniform(-0.12, 0.05) * haut_irregulier
        ptop[rng.randrange(n)] += haut_irregulier * 0.45

    def pt(i, z, k=1.0, dz=0.0):
        zz = z + dz
        return B.v(off[0] + lean[0] * zz + math.cos(ang[i]) * rad[i] * k,
                   off[1] + lean[1] * zz + math.sin(ang[i]) * rad[i] * k, zz)

    bas0 = [pt(i, z0, base_k) for i in range(n)]
    bas1 = [pt(i, z0 + c) for i in range(n)]
    if haut_irregulier:
        top1 = [pt(i, z1 - c, 1.0, -ptop[i]) for i in range(n)]
        top2 = [pt(i, z1, 0.86, -ptop[i] + c * 0.6) for i in range(n)]
        ct = Vector((off[0] + lean[0] * z1, off[1] + lean[1] * z1,
                     z1 - sum(ptop) / n + rng.uniform(0.0, 0.1)))
    else:
        top1 = [pt(i, z1 - c) for i in range(n)]
        top2 = [pt(i, z1, base_k) for i in range(n)]
        ct = None
    B.face(bas0[::-1], tone * 0.8)
    for i in range(n):
        j = (i + 1) % n
        B.face((bas0[i], bas0[j], bas1[j], bas1[i]), tone * 0.9, 0, joint)
        B.face((bas1[i], bas1[j], top1[j], top1[i]), tone, rune, 0)
        B.face((top1[i], top1[j], top2[j], top2[i]), tone * 0.9, 0, joint)
    if ct is not None:
        cv = B.v(*ct)
        for i in range(n):
            B.face((top2[i], top2[(i + 1) % n], cv), tone * 1.05)
    else:
        B.face(top2, tone * 1.05)


def pyramide(B, xc, yc, z0, hw, h, tone, rng, tronque=0.0):
    """Pinacle : prisme carre + pointe."""
    pts = [(-hw, -hw), (hw, -hw), (hw, hw), (-hw, hw)]
    b = [B.v(xc + x, yc + y, z0) for x, y in pts]
    m = [B.v(xc + x, yc + y, z0 + h * 0.55) for x, y in pts]
    k = 0.8
    for i in range(4):
        j = (i + 1) % 4
        B.face((b[i], b[j], m[j], m[i]), tone)
    pas = [B.v(xc + x * k, yc + y * k, z0 + h * 0.58) for x, y in pts]
    for i in range(4):
        j = (i + 1) % 4
        B.face((m[i], m[j], pas[j], pas[i]), tone * 0.9, 0, 0)
    if tronque:
        t = [B.v(xc + x * 0.35 + rng.uniform(-0.02, 0.02), yc + y * 0.35,
                 z0 + h - tronque * (0.5 + 0.5 * (i % 2))) for i, (x, y) in enumerate(pts)]
        for i in range(4):
            j = (i + 1) % 4
            B.face((pas[i], pas[j], t[j], t[i]), tone * 1.05)
        B.face(t, tone * 1.1)
    else:
        tip = B.v(xc, yc, z0 + h)
        for i in range(4):
            B.face((pas[i], pas[(i + 1) % 4], tip), tone * 1.05)


# ------------------------------------------------------------ arche ruinee ---
def pol_gauche(a, hs, r, th):
    return (a + r * math.cos(th), hs + r * math.sin(th))


def pol_droite(a, hs, r, th):
    return (-a - r * math.cos(th), hs + r * math.sin(th))


def bande_arc(B, rng, a, hs, r0, r1, n, depth, cote, garder, tone0, joint_p=0.0,
              topjag_fin=0.0):
    """Voussoirs d'une bande d'arc brise. cote = -1 gauche / +1 droit.
    garder : nombre de voussoirs conserves a partir du pied (n = tous)."""
    pol = pol_gauche if cote < 0 else pol_droite

    def th_end(r):
        return math.acos(-a / r)

    # repartition irreguliere des joints
    fr = [0.0]
    for i in range(1, n):
        fr.append(i / n + rng.uniform(-0.12, 0.12) / n)
    fr.append(1.0)
    for i in range(garder):
        f0, f1 = fr[i], fr[i + 1]

        def th(r, f):
            return math.pi + f * (th_end(r) - math.pi)

        q = [pol(a, hs, r0, th(r0, f0)), pol(a, hs, r1, th(r1, f0)),
             pol(a, hs, r1, th(r1, f1)), pol(a, hs, r0, th(r0, f1))]
        if cote > 0:
            q = q[::-1]
        bloc(B, q, -depth / 2, depth / 2, 0.05, tone0 + rng.uniform(-0.18, 0.18), rng,
             double=True, joint=joint_p if rng.random() < 0.35 else 0.0)


def arche(graine=5):
    """Arc brise en ruine (~6 m) : deux contreforts, arc a deux bandes,
    moitie droite effondree, pinacle, debris au sol."""
    rng = random.Random(graine)
    B = Bati()
    a, hs = 1.5, 2.6
    Ri = 2 * a
    R1, R2 = Ri + 0.32, Ri + 0.32 + 0.30
    # --- arc : bande interieure (en saillie) + bande exterieure
    bande_arc(B, rng, a, hs, Ri, R1, 6, 1.02, -1, 6, 0.55, 1.0)
    bande_arc(B, rng, a, hs, R1, R2, 5, 0.82, -1, 5, 0.45, 1.0)
    # moitie droite : seulement le pied, le reste est tombe
    bande_arc(B, rng, a, hs, Ri, R1, 6, 1.02, +1, 4, 0.5)
    bande_arc(B, rng, a, hs, R1, R2, 5, 0.82, +1, 3, 0.42)
    # --- contreforts (gauche entier, droit brise)
    for cote, nb, jag in ((-1, 5, 0.0), (1, 5, 0.0)):
        x_in = a * cote
        x_out = (a + 0.95) * cote
        xs = sorted((x_in, x_out))
        # plinthe
        pl = (a + 1.15) * cote
        xp = sorted((pl, (a - 0.15) * cote))
        bloc(B, rect(xp[0], xp[1], -0.15, 0.28), -0.68, 0.68, 0.07, 0.35, rng, True)
        z = 0.28
        h_c = (hs - 0.28) / 5
        for k in range(nb):
            z1 = z + h_c
            top = jag if k == nb - 1 else 0.0
            if rng.random() < 0.45 and k % 2:
                m = rng.uniform(0.35, 0.6)
                xm = xs[0] + (xs[1] - xs[0]) * m
                bloc(B, rect(xs[0], xm, z, z1), -0.5, 0.5, 0.045,
                     0.4 + rng.uniform(-0.2, 0.2), rng, True, 0.0, top)
                bloc(B, rect(xm, xs[1], z, z1), -0.5, 0.5, 0.045,
                     0.4 + rng.uniform(-0.2, 0.2), rng, True, 0.0, top)
            else:
                bloc(B, rect(xs[0], xs[1], z, z1), -0.5, 0.5, 0.05,
                     0.4 + rng.uniform(-0.2, 0.2), rng, True,
                     1.0 if rng.random() < 0.25 else 0.0, top)
            z = z1
    # --- pinacle sur l'epaule du contrefort gauche
    xp = -(a + 0.775)
    for (hw, z0, h, t) in ((0.17, hs, 0.55, 0.45), (0.15, hs + 0.55, 0.5, 0.5)):
        bloc(B, rect(xp - hw, xp + hw, z0, z0 + h), -hw, hw, 0.035, t, rng, True)
    pyramide(B, xp, 0.0, hs + 1.05, 0.13, 0.85, 0.55, rng)
    # --- debris au sol : voussoirs et blocs tombes
    deb = [
        (rect(-0.42, 0.42, 0, 0.5), (0.2, 0.3, 0.7), (2.1, 0.9)),
        ([(-0.35, 0), (0.35, 0), (0.28, 0.62), (-0.28, 0.62)], (1.3, 0.5, 2.2), (1.35, -1.25)),
        (rect(-0.38, 0.38, 0, 0.42), (0.0, 0.2, 0.4), (-2.4, 1.15)),
        (rect(-0.25, 0.25, 0, 0.3), (0.5, 0.4, 0.1), (0.4, -1.4)),
        (rect(-0.3, 0.3, 0, 0.36), (1.2, 0.1, 0.9), (3.0, 0.2)),
    ]
    for pts, rot, pos in deb:
        vs = bloc(B, pts, -0.38, 0.38, 0.045, 0.4 + rng.uniform(-0.15, 0.15), rng, True)
        poser_bloc(vs, rot, pos)
    return B.fermer("ruine_a", [V.bpy.data.materials["src_pierre_ruine"]])


# ---------------------------------------------------------- mur a fenetre ---
def mur_fenetre(graine=12):
    """Pan de mur (~4,2 m) avec une fenetre en arc brise vide, sommet en
    escalier, contrefort, gravats."""
    rng = random.Random(graine)
    B = Bati()
    ep = 0.72
    xc, a, hs, zb = -0.15, 0.5, 1.8, 1.2
    tj = 0.3  # largeur jambage / bande d'arc
    Ro = 2 * a + tj
    z_apex_o = hs + math.sqrt(Ro * Ro - a * a)
    z_apex_i = hs + math.sqrt(3) * a

    def hw_ext(z):
        """demi-largeur de l'ouverture (cadre compris) a la hauteur z."""
        if z <= hs:
            return a + tj
        if z >= z_apex_o:
            return 0.0
        return math.sqrt(Ro * Ro - (z - hs) ** 2) - a

    # cadre : jambages
    for s in (-1, 1):
        x0, x1 = sorted((xc + s * a, xc + s * (a + tj)))
        z = zb
        for zz in (zb + 0.3, hs):
            bloc(B, rect(x0, x1, z, zz), -0.45, 0.45, 0.04, 0.5 + rng.uniform(-.15, .15),
                 rng, True, 1.0 if (s > 0 and z == zb) else 0.0)
            z = zz
    # cadre : arc (une bande de voussoirs, 5 par cote)
    for cote in (-1, 1):
        pol = pol_gauche if cote < 0 else pol_droite

        def te(r):
            return math.acos(-a / r)
        n = 4
        for i in range(n):
            f0, f1 = i / n, (i + 1) / n
            q = [pol(a, hs, 2 * a, math.pi + f0 * (te(2 * a) - math.pi)),
                 pol(a, hs, Ro, math.pi + f0 * (te(Ro) - math.pi)),
                 pol(a, hs, Ro, math.pi + f1 * (te(Ro) - math.pi)),
                 pol(a, hs, 2 * a, math.pi + f1 * (te(2 * a) - math.pi))]
            q = [(x + xc + (0 if cote < 0 else 0), z) for x, z in q]
            if cote > 0:
                q = q[::-1]
            bloc(B, q, -0.45, 0.45, 0.04, 0.55 + rng.uniform(-.15, .15), rng, True,
                 1.0 if (cote < 0 and i == 1) else 0.0)
    # appui de fenetre
    bloc(B, rect(xc - a - tj - 0.1, xc + a + tj + 0.1, zb - 0.14, zb), -0.5, 0.5, 0.04,
         0.62, rng, True)
    # mur : assises de 0,6 m
    zs = [-0.15, 0.6, 1.2, 1.8, 2.4, 3.0, 3.6, 4.2]
    xl0, xr0 = -1.95, 1.9
    droite = [xr0, xr0, xr0, 1.55, 1.05, 0.5, -0.75]
    gauche = [xl0, xl0, xl0, xl0, xl0, xl0 + 0.1, xl0 + 0.15]
    for k in range(len(zs) - 1):
        z0, z1 = zs[k], zs[k + 1]
        xl, xr = gauche[k], droite[k]
        # limites de l'ouverture
        if z0 >= zb - 1e-6 and z0 < z_apex_o - 1e-6:
            h0, h1 = hw_ext(z0 + 1e-6), hw_ext(z1)
        else:
            h0 = h1 = None
        runs = []
        if h0 is None:
            runs.append((xl, xr if xr is not None else xl, 'plein'))
        else:
            runs.append((xl, 'g', (h0, h1)))
            if xr is not None:
                runs.append(('d', xr, (h0, h1)))
        for run in runs:
            if run[2] == 'plein':
                xa0, xa1, xb0, xb1 = run[0], run[1], run[0], run[1]
                if xr is None:
                    continue
                L0, R0 = xl, xr
                # bloc(s) de bord a bord, tailles irregulieres
                cuts = [L0]
                while cuts[-1] < R0 - 0.5:
                    cuts.append(min(R0, cuts[-1] + rng.uniform(0.7, 1.15)))
                if cuts[-1] < R0:
                    cuts[-1] = R0
                for i in range(len(cuts) - 1):
                    bloc(B, rect(cuts[i], cuts[i + 1], z0, z1), -ep / 2, ep / 2, 0.05,
                         0.38 + rng.uniform(-0.2, 0.22), rng, True,
                         0.8 if rng.random() < 0.12 else 0.0,
                         0.3 if (k >= 4 and i == len(cuts) - 2) else 0.0)
            elif run[0] == xl and run[1] == 'g':
                h0_, h1_ = run[2]
                # cote gauche de l'ouverture : de xl a (xc - hw)
                e0, e1 = xc - h0_, xc - h1_
                cuts = [xl]
                span = e0 - xl
                nb = max(1, round(span / 0.95))
                for i in range(1, nb):
                    cuts.append(xl + span * i / nb + rng.uniform(-0.08, 0.08))
                for i in range(nb):
                    xa = cuts[i]
                    xb = cuts[i + 1] if i + 1 < nb else None
                    if xb is None:
                        q = [(xa, z0), (e0, z0), (e1, z1), (xa, z1)]
                    else:
                        q = rect(xa, xb, z0, z1)
                    bloc(B, q, -ep / 2, ep / 2, 0.05, 0.38 + rng.uniform(-0.2, 0.22),
                         rng, True, 0.0, 0.3 if k >= 5 else 0.0)
            else:
                h0_, h1_ = run[2]
                e0, e1 = xc + h0_, xc + h1_
                span = xr - e0
                if span < 0.25:
                    continue
                nb = max(1, round(span / 0.95))
                cuts = [e0 + span * i / nb + (rng.uniform(-0.08, 0.08) if 0 < i else 0)
                        for i in range(nb + 1)]
                for i in range(nb):
                    if i == 0:
                        q = [(e0, z0), (cuts[1], z0), (cuts[1], z1), (e1, z1)]
                    else:
                        q = rect(cuts[i], cuts[i + 1], z0, z1)
                    bloc(B, q, -ep / 2, ep / 2, 0.05, 0.38 + rng.uniform(-0.2, 0.22),
                         rng, True, 0.0, 0.35 if i == nb - 1 else 0.0)
    # clef d'arc au dessus : assise 3,0-3.6 gauche/droite se rejoignent (deja gere)
    # contrefort a l'extremite gauche (3 assises en saillie)
    for k, (z0, z1) in enumerate(((-0.15, 0.6), (0.6, 1.3), (1.3, 2.0))):
        bloc(B, rect(xl0 - 0.34, xl0 + 0.1, z0, z1), -0.62, 0.62, 0.05,
             0.34 + rng.uniform(-0.12, 0.12), rng, True)
    bloc(B, [(xl0 - 0.34, 2.0), (xl0 + 0.1, 2.0), (xl0 + 0.1, 2.5), (xl0 - 0.05, 2.5)],
         -0.62, 0.62, 0.04, 0.4, rng, True)
    # gravats : blocs tombes
    deb = [
        (rect(-0.4, 0.4, 0, 0.45), (0.1, 0.3, 0.6), (1.6, -1.2)),
        (rect(-0.3, 0.3, 0, 0.38), (1.1, 0.2, 0.2), (-0.7, -1.3)),
        (rect(-0.45, 0.45, 0, 0.3), (0.2, 0.2, 1.2), (2.6, 0.9)),
        (rect(-0.25, 0.25, 0, 0.3), (0.4, 0.9, 0.4), (-1.7, 1.2)),
    ]
    for pts, rot, pos in deb:
        vs = bloc(B, pts, -0.34, 0.34, 0.04, 0.4 + rng.uniform(-0.15, 0.15), rng, True)
        poser_bloc(vs, rot, pos)
    return B.fermer("ruine_b", [V.bpy.data.materials["src_pierre_ruine"]])


# ----------------------------------------------------------------- pilier ----
def pilier(graine=7):
    """Colonne gothique brisee (~4,6 m) : plinthe, base, 4 tambours dont un a
    runes, sommet brise, chapiteau tombe."""
    rng = random.Random(graine)
    B = Bati()
    # plinthe carree a deux degres
    bloc(B, rect(-0.88, 0.88, -0.1, 0.38), -0.88, 0.88, 0.08, 0.3, rng, True)
    bloc(B, rect(-0.72, 0.72, 0.38, 0.68), -0.72, 0.72, 0.06, 0.34, rng, True, 0.6)
    lean = (math.tan(math.radians(1.4)), math.tan(math.radians(-0.8)))
    tambour(B, 0.68, 0.95, 0.8, 0.2, (0, 0), 0.32, rng, 0.06, lean=(0, 0))
    z = 0.95
    specs = [(1.05, 0.0, 0.5, 0.58), (1.2, 1.0, 0.46, 0.57), (0.95, 0.0, 0.55, 0.57)]
    for i, (hh, rune, tone, r) in enumerate(specs):
        off = (rng.uniform(-0.03, 0.03), rng.uniform(-0.03, 0.03))
        tambour(B, z, z + hh, r, rng.uniform(-0.1, 0.1), off, tone + rng.uniform(-.06, .06),
                rng, 0.05, rune=rune, joint=1.0 if i == 1 else 0.0, lean=lean)
        z += hh
    # tambour sommital brise
    tambour(B, z, z + 0.85, 0.56, 0.1, (0.04, -0.03), 0.5, rng, 0.05,
            haut_irregulier=0.55, lean=lean, joint=0.0)
    # chapiteau / tambour tombe au pied
    n0 = len(B.bm.verts)
    tambour(B, 0.0, 0.55, 0.52, 0.1, (0, 0), 0.5, rng, 0.05, haut_irregulier=0.2)
    vs = list(B.bm.verts)[n0:]
    poser_bloc(vs, (math.radians(84), 0.0, math.radians(-30)), (1.35, -1.15), sink=0.02)
    # eclats
    for (dx, dy, s, rr) in ((-1.2, -0.9, 0.22, 0.3), (0.5, 1.5, 0.18, 1.3)):
        vs = bloc(B, rect(-s, s, 0, s * 1.2), -s * 0.9, s * 0.9, 0.04, 0.45, rng, False)
        poser_bloc(vs, (0.3, rr, 0.5), (dx, dy), 0.02)
    return B.fermer("pilier_a", [V.bpy.data.materials["src_pierre_pilier"]])


# -------------------------------------------------------------------- stele --
def stele(graine=4):
    """Pierre dressee penchee, face gravee de runes, sommet en ogive ebrechee."""
    rng = random.Random(graine)
    B = Bati()
    poly = [(-0.62, 0.0), (0.62, 0.0), (0.6, 1.75), (0.36, 2.32), (0.02, 2.62),
            (-0.3, 2.34), (-0.34, 2.2), (-0.62, 1.82)]
    n0 = len(B.bm.verts)
    bloc(B, poly, -0.2, 0.2, 0.065, 0.5, rng, True, 0.0, 0.0, rune=1.0, jit=0.008)
    vs = list(B.bm.verts)[n0:]
    # penche (autour de Y) et enfonce
    M = Matrix.Rotation(math.radians(9), 3, 'Y')
    p0 = Vector((0, 0, 0.35))
    for v in vs:
        v.co = M @ (v.co - p0) + p0
    zmin = min(v.co.z for v in vs)
    for v in vs:
        v.co.z -= zmin + 0.0 - 0.0
        v.co.z -= 0.12
    # petit bloc de calage + pierres au pied
    for (dx, dy, w, h, rr) in ((0.7, -0.35, 0.32, 0.26, 0.3), (-0.55, 0.45, 0.26, 0.2, 1.1),
                               (0.15, 0.6, 0.2, 0.18, 0.2)):
        v2 = bloc(B, [(-w, 0), (w, 0), (w * 0.8, h), (-w * 0.7, h * 0.9)], -w, w, 0.045,
                  0.4, rng, False)
        poser_bloc(v2, (0.2, rr, rr), (dx, dy), 0.02)
    return B.fermer("stele_a", [V.bpy.data.materials["src_pierre_stele"]])


# ---------------------------------------------------------------- cristaux ---
def cristal_unite(B, base, h, r, pench, rng, tone, tors=0.0):
    """Cristal hexagonal : fut legerement conique, 2 troncons, pointe a facettes."""
    ax = Vector((pench[0], pench[1], 1.0)).normalized()
    ref = Vector((1, 0, 0)) if abs(ax.x) < 0.9 else Vector((0, 1, 0))
    u = ax.cross(ref).normalized()
    w = ax.cross(u).normalized()
    rot0 = rng.uniform(0, TAU)

    def ring(t, k, twist):
        pts = []
        for i in range(6):
            an = rot0 + i * TAU / 6 + twist
            kk = k * rng.uniform(0.94, 1.06)
            p = Vector(base) + ax * (h * t) + (u * math.cos(an) + w * math.sin(an)) * r * kk
            pts.append(B.v(*p))
        return pts

    rings = [ring(0.0, 1.08, 0.0), ring(0.45, 1.0, tors * 0.5), ring(0.74, 0.92, tors)]
    cap = ring(0.88, 0.62, tors * 1.2)
    tip = B.v(*(Vector(base) + ax * h + u * rng.uniform(-0.05, 0.05) * r))
    seq = rings + [cap]
    for a_, b_ in zip(seq, seq[1:]):
        for i in range(6):
            j = (i + 1) % 6
            B.face((a_[i], a_[j], b_[j], b_[i]), tone, 0, 0, M_CRISTAL)
    for i in range(6):
        B.face((cap[i], cap[(i + 1) % 6], tip), tone * 1.15, 0, 0, M_CRISTAL)


def roche_socle(B, rng, sx, sy, sz, plans=3):
    bm = V.coque(rng, sx, sy, sz, 16)
    V.tailler(bm, rng, plans, prof=(0.7, 0.85))
    V.chanfreiner(bm, 0.03)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, sz * 0.15))
    V.couper_sol(bm)
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary])
    return bm


def amas(nom, graine, specs, socle, mats):
    """Amas de cristaux sur un socle de roche sombre.
    specs : (x, y, hauteur, rayon, pench_x, pench_y)."""
    rng = random.Random(graine)
    B = Bati()
    rb = roche_socle(B, rng, *socle)
    me = bpy.data.meshes.new("tmp")
    rb.to_mesh(me)
    rb.free()
    B.bm.from_mesh(me)
    bpy.data.meshes.remove(me)
    for f in B.bm.faces:  # tons du socle (faces sans couleur)
        t = 0.32 + rng.uniform(-0.1, 0.12)
        for l in f.loops:
            l[B.lay] = (t, 0.0, 0.0, 1.0)
        f.material_index = M_PIERRE
    # hauteur du socle sous chaque cristal
    bvh = BVHTree.FromBMesh(B.bm)
    for (x, y, h, r, px, py) in specs:
        hit = bvh.ray_cast(Vector((x, y, 6.0)), Vector((0, 0, -1)))
        zb = hit[0].z - 0.18 if hit[0] is not None else -0.1
        cristal_unite(B, (x, y, zb), h, r, (px, py), rng, rng.uniform(0.25, 1.0),
                      tors=rng.uniform(-0.18, 0.18))
    return B.fermer(nom, mats)


def cristal_a():
    specs = [
        (0.0, 0.05, 2.55, 0.36, 0.10, 0.04),
        (0.55, -0.25, 1.75, 0.28, 0.28, -0.12),
        (-0.55, 0.3, 1.95, 0.30, -0.26, 0.10),
        (0.25, 0.62, 1.15, 0.22, 0.12, 0.34),
        (-0.3, -0.55, 1.05, 0.2, -0.1, -0.38),
        (0.95, 0.15, 0.85, 0.17, 0.45, 0.1),
        (-0.95, -0.1, 0.78, 0.16, -0.5, -0.05),
        (0.1, -0.85, 0.7, 0.15, 0.1, -0.5),
        (0.7, 0.62, 0.55, 0.12, 0.3, 0.3),
        (-0.62, 0.78, 0.5, 0.11, -0.2, 0.3),
    ]
    return amas("cristal_a", 21, specs, (1.15, 1.0, 0.5),
                [V.bpy.data.materials["src_pierre_cristal"], V.bpy.data.materials["src_cristal"]])


def cristal_b():
    specs = [
        (-0.15, 0.0, 3.7, 0.34, -0.06, 0.05),
        (0.5, 0.35, 2.6, 0.3, 0.3, 0.12),
        (-0.62, -0.35, 2.2, 0.27, -0.3, -0.1),
        (0.4, -0.55, 1.5, 0.21, 0.18, -0.3),
        (-0.45, 0.6, 1.3, 0.2, -0.12, 0.3),
        (0.95, -0.1, 1.0, 0.16, 0.5, 0.0),
        (-1.0, 0.2, 0.85, 0.15, -0.55, 0.1),
        (0.05, 0.85, 0.7, 0.13, 0.0, 0.5),
        (0.2, -1.0, 0.6, 0.12, 0.2, -0.5),
    ]
    return amas("cristal_b", 33, specs, (1.0, 0.85, 0.55),
                [V.bpy.data.materials["src_pierre_cristal"], V.bpy.data.materials["src_cristal"]])


# ------------------------------------------------------------ arbres, roche --
NIV = [
    dict(seg=0.34, torsion=0.2, montee=0.38),
    dict(seg=0.34, torsion=0.34, montee=0.22, effile=0.9, fourches=[0.35, 0.7],
         angle=(26, 44), long=(1, 1), ratio=0.8, contre=10),
    dict(seg=0.36, torsion=0.38, montee=0.1, effile=0.8, fourches=[0.55],
         angle=(34, 58), long=(0.4, 0.55), ratio=0.62, contre=10),
    dict(seg=0.34, torsion=0.4, montee=0.04, effile=0.7, fourches=[],
         angle=(30, 55), long=(0.3, 0.4), ratio=0.6, contre=8),
]
ARBRE_A = dict(niveaux=NIV, tronc=2.4, r_tronc=0.3, r_haut=0.18, maitresses=3,
               long_maitresse=2.5, penche=(0.18, 0.06), racines=4,
               basses=[(0.5, 1.0)])
ARBRE_B = dict(niveaux=[dict(NIV[0], torsion=0.3, montee=0.3),
                        dict(NIV[1], torsion=0.42, montee=0.14, angle=(30, 50)),
                        NIV[2], NIV[3]],
               tronc=1.7, r_tronc=0.34, r_haut=0.2, maitresses=2,
               long_maitresse=3.1, penche=(-0.38, 0.12), racines=5,
               basses=[(0.55, 0.5)])


def arbre(nom, graine, p, mat, budget=1150):
    return V.arbre(nom, {"bois": mat}, graine, p, budget=budget)


def roche_a(mat_pierre, mat_cristal):
    return V.roche("roche_a", {"roche": mat_pierre, "lave": mat_cristal}, 61, 1.2, 0.9, 0.72,
                   fente=(0.9, 0.4, 0.2))
