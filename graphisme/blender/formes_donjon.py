# -*- coding: utf-8 -*-
"""Geometrie procedurale du kit DONJON (pierre sombre taillee, fer rouille,
braises, torches, runes froides). Metres, Z en haut, face avant = -Y.

Calque de couleur 'bloc' (sert seulement a la cuisson, retire avant l'export) :
  R = ton (pierre, bois, os) ou chaleur (feu : 0 braise sombre .. 1 blanc) ou
      intensite (lueur froide)
  G = masque de runes (faces larges)    B = joint lumineux (inutilise ici)
Matieres (indices de face) : 0 pierre, 1 fer, 2 feu, 3 bois (fil vertical), 4 os, 5 lueur froide, 6 bois (fil horizontal).
"""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix

import formes as V
import formes_nuit as N

TAU = math.tau
P, FER, FEU, BOIS, OS, FROID, BOIS_H = range(7)


# ------------------------------------------------------------------ outils ---
class Bati(N.Bati):
    def __init__(self):
        super().__init__()
        self.cur = P

    def face(self, verts, tone, rune=0.0, joint=0.0, mat=None):
        f = self.bm.faces.new(verts)
        f.material_index = self.cur if mat is None else mat
        for l in f.loops:
            l[self.lay] = (tone, rune, joint, 1.0)
        return f

    def face_g(self, verts, tones, mat=None, rune=0.0):
        """Face dont chaque coin a sa valeur (degrade de chaleur d'une flamme)."""
        f = self.bm.faces.new(verts)
        f.material_index = self.cur if mat is None else mat
        for l, t in zip(f.loops, tones):
            l[self.lay] = (t, rune, 0.0, 1.0)
        return f

    def fermer(self, nom, mats, angle=46):
        bm = self.bm
        V.couper_sol(bm)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        self.cacher(bm)
        V.aretes_vives(bm, angle)
        return V.objet_depuis_bm(bm, nom, mats)

    @staticmethod
    def cacher(bm):
        """Supprime les faces entierement enfouies dans un autre volume (contacts entre
        blocs) : moins de triangles et moins de surface a texturer. Une face n'est
        retiree que si son centre ET ses coins (rapproches du centre) sont enfouis."""
        from mathutils.bvhtree import BVHTree
        bm.normal_update()
        bvh = BVHTree.FromBMesh(bm)

        def enfoui(p, n):
            hit = bvh.ray_cast(p + n * 0.004, n)
            return hit[0] is not None and hit[1].dot(n) > 0
        tuer = []
        for f in bm.faces:
            if f.material_index in (FEU, FROID):
                continue
            n = f.normal
            if n.z < -0.9:      # dessous plats : jamais vus d'une camera qui regarde d'en haut
                tuer.append(f)
                continue
            c = f.calc_center_median()
            if not enfoui(c, n):
                continue
            ok = True
            for v in f.verts:
                if not enfoui(c.lerp(v.co, 0.55), n):
                    ok = False
                    break
            if ok:
                tuer.append(f)
        bmesh.ops.delete(bm, geom=tuer, context='FACES')


def adopter(B, bm, tone, rng, var, mat, rune_dir, rune, joint=0.0, bord=1.12):
    vm = {v: B.v(*v.co) for v in bm.verts}
    bm.normal_update()
    for f in bm.faces:
        t = tone + rng.uniform(-var, var)
        r = 0.0
        if rune_dir is not None and f.normal.dot(rune_dir) > 0.92 and f.calc_area() > 0.03:
            r = rune
        if f.calc_area() < 0.012 or (rune_dir is None and f.calc_area() < 0.02):
            t *= bord
        B.face([vm[v] for v in f.verts], t, r, joint, mat)
    nv = list(vm.values())
    bm.free()
    return nv


def boite(B, x0, x1, y0, y1, z0, z1, c=0.04, tone=0.5, rng=None, rune_dir=None, rune=1.0,
          joint=0.0, jit=0.006, mat=None, var=0.06, top_drop=0.0):
    """Bloc taille chanfreine, petites irregularites. Renvoie ses sommets."""
    rng = rng or random.Random(3)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x = x0 + (x1 - x0) * (v.co.x + 0.5)
        v.co.y = y0 + (y1 - y0) * (v.co.y + 0.5)
        v.co.z = z0 + (z1 - z0) * (v.co.z + 0.5)
    c = min(c, 0.45 * min(x1 - x0, y1 - y0, z1 - z0))
    if c > 0.004:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=c, offset_type='OFFSET', segments=1,
                        profile=0.5, affect='EDGES', clamp_overlap=True)
    for v in bm.verts:
        v.co += Vector((rng.uniform(-jit, jit), rng.uniform(-jit, jit), rng.uniform(-jit, jit)))
        if top_drop and v.co.z > z1 - 0.03:
            v.co.z -= rng.uniform(0, top_drop)
    return adopter(B, bm, tone, rng, var, mat, rune_dir, rune, joint)


def xf(verts, M=None, t=(0, 0, 0), pivot=(0, 0, 0)):
    pv = Vector(pivot)
    for v in dict.fromkeys(verts):
        p = v.co - pv
        if M is not None:
            p = M @ p
        v.co = p + pv + Vector(t)


def rot(rx=0.0, ry=0.0, rz=0.0):
    return (Matrix.Rotation(rz, 3, 'Z') @ Matrix.Rotation(ry, 3, 'Y')
            @ Matrix.Rotation(rx, 3, 'X'))


def bloc_poly(B, pts, y0, y1, c, tone, rng, joint=0.0, rune=0.0, mat=None, jit=0.01, var=0.06):
    """Polygone (x,z) extrude en Y, face avant chanfreinee (voussoirs...)."""
    if mat is not None:
        B.cur = mat
    t = tone + rng.uniform(-var, var)
    r = N.bloc(B, pts, y0, y1, c, t, rng, double=True, joint=joint, rune=rune, jit=jit)
    B.cur = P
    return r


def mur(B, x0, x1, z0, z1, y0, y1, c=0.04, tone=0.45, rng=None, rune=False, mat=None, var=0.06,
        jit=0.006):
    """Bloc (x,z) extrude en Y avec chanfrein sur les faces avant / arriere (28 triangles)."""
    rng = rng or random.Random(3)
    return bloc_poly(B, N.rect(x0, x1, z0, z1), y0, y1, c, tone, rng, rune=1.0 if rune else 0.0,
                     mat=mat, jit=jit, var=var)


def tour(B, profil, n=8, c=(0.0, 0.0), rot0=0.0, tone=0.5, mat=None, rng=None, jit=0.0,
         sq=(1.0, 1.0), cap=(True, True), attr=None, flute=None, drop=None, heat=None,
         tonevar=0.0):
    """Surface de revolution autour de Z. profil = [(rayon, z), ...] de bas en haut.
    attr(k) -> (ton, rune, joint) pour le troncon k ; heat(k) -> ton par anneau.
    drop : liste (par sommet) retranchee a l'anneau du haut (sommet brise)."""
    rng = rng or random.Random(2)
    rings = []
    for k, (r, z) in enumerate(profil):
        if r < 1e-6:
            v = B.v(c[0], c[1], z)
            rings.append([v] * n)
            continue
        ring = []
        for i in range(n):
            a = rot0 + i * TAU / n
            rr = r * (flute if (flute and i % 2) else 1.0)
            zz = z - (drop[i] if (drop and k == len(profil) - 1) else 0.0)
            ring.append(B.v(c[0] + math.cos(a) * rr * sq[0] + rng.uniform(-jit, jit),
                            c[1] + math.sin(a) * rr * sq[1] + rng.uniform(-jit, jit),
                            zz + rng.uniform(-jit, jit)))
        rings.append(ring)
    faces = []
    for k in range(len(rings) - 1):
        a, b = rings[k], rings[k + 1]
        for i in range(n):
            j = (i + 1) % n
            vs = [a[i], a[j], b[j], b[i]]
            u = []
            idx = []
            for q, vv in enumerate(vs):
                if vv not in u:
                    u.append(vv)
                    idx.append(q)
            if len(u) < 3:
                continue
            if heat is not None:
                tn = [heat(k) if q < 2 else heat(k + 1) for q in idx]
                faces.append(B.face_g(u, tn, mat))
            else:
                t, ru, jo = attr(k) if attr else (tone + rng.uniform(-tonevar, tonevar), 0.0, 0.0)
                faces.append(B.face(u, t, ru, jo, mat))
    if cap[0] and profil[0][0] > 1e-6:
        B.face(rings[0][::-1], tone * 0.8, 0, 0, mat)
    if cap[1] and profil[-1][0] > 1e-6:
        B.face(rings[-1], tone * 1.05, 0, 0, mat)
    return [v for r in rings for v in r]


def loft(B, rings, tone=0.5, mat=None, caps=(True, True), tones=None, rng=None, var=0.0,
         rune_rings=None, boucle=False):
    """rings : liste d'anneaux (listes de Vector, meme nombre de points)."""
    rng = rng or random.Random(4)
    vr = [[B.v(*p) for p in r] for r in rings]
    if boucle:
        vr[-1] = vr[0]
        caps = (False, False)
    n = len(vr[0])
    for k in range(len(vr) - 1):
        a, b = vr[k], vr[k + 1]
        for i in range(n):
            j = (i + 1) % n
            vs = [a[i], a[j], b[j], b[i]]
            u = []
            for vv in vs:
                if vv not in u:
                    u.append(vv)
            if len(u) < 3:
                continue
            rn = 1.0 if (rune_rings and k in rune_rings) else 0.0
            if tones is not None:
                f = B.face_g(u, [tones[k], tones[k], tones[k + 1], tones[k + 1]][:len(u)],
                             mat, rune=rn)
            else:
                B.face(u, tone + rng.uniform(-var, var), rn, 0.0, mat)
    if caps[0] and len(set(vr[0])) > 2:
        B.face(vr[0][::-1], (tones[0] if tones else tone) * 0.9, 0, 0, mat)
    if caps[1] and len(set(vr[-1])) > 2:
        B.face(vr[-1], (tones[-1] if tones else tone), 0, 0, mat)
    return [v for r in vr for v in r]


def frame(tang):
    t = Vector(tang).normalized()
    ref = Vector((0, 0, 1)) if abs(t.z) < 0.92 else Vector((1, 0, 0))
    u = t.cross(ref).normalized()
    w = t.cross(u).normalized()
    return t, u, w


def tube(B, path, rad, n=6, ratio=(1.0, 1.0), tone=0.5, mat=None, rng=None, caps=(True, True),
         tones=None, rot0=0.0, var=0.0, jit=0.0, up=None, boucle=False):
    """Tube le long d'un chemin (liste de points), rayons (liste ou nombre).
    up : vecteur de reference pour orienter l'ovale."""
    rng = rng or random.Random(5)
    pts = [Vector(p) for p in path]
    m = len(pts)
    if not isinstance(rad, (list, tuple)):
        rad = [rad] * m
    rings = []
    for k, p in enumerate(pts):
        a = pts[max(k - 1, 0)]
        b = pts[min(k + 1, m - 1)]
        t = (b - a)
        if t.length < 1e-9:
            t = Vector((0, 0, 1))
        t = t.normalized()
        ref = Vector(up) if up is not None else (Vector((0, 0, 1)) if abs(t.z) < 0.92
                                                    else Vector((1, 0, 0)))
        u = t.cross(ref).normalized()
        w = t.cross(u).normalized()
        r = rad[k]
        ring = []
        for i in range(n):
            an = rot0 + i * TAU / n
            q = p + u * (math.cos(an) * r * ratio[0]) + w * (math.sin(an) * r * ratio[1])
            if jit:
                q += Vector((rng.uniform(-jit, jit), rng.uniform(-jit, jit), rng.uniform(-jit, jit)))
            ring.append(q)
        rings.append(ring)
    return loft(B, rings, tone, mat, caps, tones, rng, var, boucle=boucle)


def courbe(pts, par=6):
    """Catmull-Rom : points de controle -> chemin lisse."""
    P_ = [Vector(p) for p in pts]
    ext = [P_[0] * 2 - P_[1]] + P_ + [P_[-1] * 2 - P_[-2]]
    out = []
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        for s in range(par):
            t = s / par
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                              + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    out.append(P_[-1])
    return out


def ellipsoide(B, c, rad, n=10, m=6, tone=0.5, mat=None, rng=None, jit=0.0, M=None, var=0.0):
    """Ellipsoide (poles en haut et en bas)."""
    rng = rng or random.Random(6)
    rings = []
    for k in range(1, m):
        ph = math.pi * k / m
        r = math.sin(ph)
        z = math.cos(ph)
        ring = []
        for i in range(n):
            a = i * TAU / n + (k % 2) * TAU / n * 0.5
            p = Vector((math.cos(a) * r * rad[0], math.sin(a) * r * rad[1], z * rad[2]))
            p += Vector((rng.uniform(-jit, jit), rng.uniform(-jit, jit), rng.uniform(-jit, jit)))
            if M is not None:
                p = M @ p
            ring.append(p + Vector(c))
        rings.append(ring)
    top = Vector((0, 0, rad[2]))
    bot = Vector((0, 0, -rad[2]))
    if M is not None:
        top, bot = M @ top, M @ bot
    top += Vector(c)
    bot += Vector(c)
    rings.insert(0, [top] * n)
    rings.append([bot] * n)
    return loft(B, rings, tone, mat, (False, False), None, rng, var)


# ================================================================== PILIERS ===
def pilier_a(graine=7):
    """Colonne cannelee (~4,5 m) : socle a deux degres, base, fut a bagues,
    chapiteau evase, abaque ; runes froides sur le fut."""
    rng = random.Random(graine)
    B = Bati()
    boite(B, -0.95, 0.95, -0.95, 0.95, 0.0, 0.38, 0.07, 0.32, rng)
    boite(B, -0.78, 0.78, -0.78, 0.78, 0.38, 0.62, 0.05, 0.36, rng)
    prof = [(0.66, 0.62), (0.68, 0.7), (0.58, 0.82), (0.55, 0.95),     # base
            (0.55, 1.6), (0.62, 1.66), (0.62, 1.78), (0.55, 1.84),     # 1re bague
            (0.52, 3.0), (0.59, 3.06), (0.59, 3.18), (0.52, 3.24),     # 2e bague
            (0.5, 3.5), (0.62, 3.72), (0.78, 3.92), (0.84, 4.1)]       # chapiteau

    def attr(k):
        t = 0.46 + (k % 3) * 0.04
        rune = 1.0 if k in (4, 5) else 0.0
        return (t, rune, 0.0)
    tour(B, prof, n=16, rot0=0.1, rng=rng, jit=0.006, flute=0.9, attr=attr)
    boite(B, -0.98, 0.98, -0.98, 0.98, 4.1, 4.42, 0.06, 0.4, rng)
    # eclats au pied
    for (dx, dy, s, rr) in ((1.25, -0.9, 0.2, 0.3), (-1.2, 0.95, 0.16, 1.3)):
        vs = boite(B, -s, s, -s, s, 0, s * 1.1, 0.04, 0.4, rng)
        xf(vs, rot(0.2, rr, rr), (dx, dy, 0.02))
    return B.fermer("pilier_a", [])


def pilier_b(graine=9):
    """Colonne brisee (~2,6 m) : fut qui s'arrete en dents, tambour tombe,
    gravats, fente avec braises froides."""
    rng = random.Random(graine)
    B = Bati()
    boite(B, -0.95, 0.95, -0.95, 0.95, 0.0, 0.34, 0.07, 0.3, rng)
    boite(B, -0.78, 0.78, -0.78, 0.78, 0.34, 0.56, 0.05, 0.34, rng, top_drop=0.04)
    prof = [(0.66, 0.56), (0.68, 0.64), (0.58, 0.76), (0.55, 0.9),
            (0.55, 1.5), (0.62, 1.56), (0.62, 1.68), (0.55, 1.74),
            (0.53, 2.35)]
    drop = [rng.uniform(0.0, 0.2) for _ in range(16)]
    for i in (2, 3, 4):
        drop[i] += 0.25
    drop[10] += 0.38
    attr = lambda k: (0.44 + (k % 3) * 0.04, 1.0 if k == 4 else 0.0, 0.0)
    tour(B, prof, n=16, rot0=0.1, rng=rng, jit=0.01, flute=0.9, attr=attr, drop=drop,
         cap=(True, False))
    # tambour tombe au pied, couche
    vs = tour(B, [(0.5, 0.0), (0.55, 0.06), (0.52, 0.22), (0.5, 0.82), (0.55, 0.9), (0.5, 0.96)],
              n=12, rng=rng, jit=0.008, flute=0.92, tone=0.46)
    xf(vs, rot(math.radians(88), 0, math.radians(-38)), (1.3, -1.25, 0.46))
    for (dx, dy, s, rr) in ((-1.35, -0.8, 0.22, 0.3), (0.5, 1.45, 0.18, 1.3),
                            (-0.9, 1.3, 0.14, 0.6), (1.5, 0.5, 0.15, 0.9)):
        vs = boite(B, -s, s, -s * 0.8, s * 0.8, 0, s * 1.2, 0.04, 0.42, rng)
        xf(vs, rot(0.3, rr, rr), (dx, dy, 0.02))
    return B.fermer("pilier_b", [])


# ===================================================================== ARCHE ===
def arche(graine=11):
    """Arche en plein cintre dans un cadre de pierre (~7 x 6 m), ouverture de
    4 m sur 4,7 m : une creature de 3 m passe dessous. Clef gravee d'une rune."""
    rng = random.Random(graine)
    B = Bati()
    hs, Ri, Ro, W, zt = 2.7, 2.0, 2.62, 3.2, 5.55
    for s in (-1, 1):
        a, b = sorted((s * 1.88, s * (W + 0.22)))
        boite(B, a, b, -0.86, 0.86, 0.0, 0.42, 0.06, 0.3, rng)
        z = 0.42
        for h in (0.5, 0.45, 0.5, 0.42, 0.41):
            z1 = z + h
            xa, xb = sorted((s * Ri, s * W))
            if rng.random() < 0.5:
                xm = xa + (xb - xa) * rng.uniform(0.4, 0.62)
                mur(B, xa, xm, z, z1, -0.7, 0.7, 0.045, 0.42, rng, rune=(z > 1 and rng.random() < 0.3))
                mur(B, xm, xb, z, z1, -0.7, 0.7, 0.045, 0.4, rng)
            else:
                mur(B, xa, xb, z, z1, -0.7, 0.7, 0.045, 0.42, rng)
            z = z1
        a, b = sorted((s * (Ri - 0.12), s * (W + 0.12)))
        mur(B, a, b, hs - 0.2, hs + 0.02, -0.82, 0.82, 0.04, 0.5, rng)   # imposte
    # voussoirs (en plein cintre, 11 + clef)
    N_ = 11
    ang = [math.pi * i / N_ for i in range(N_ + 1)]
    for i in range(N_):
        t0, t1 = ang[i], ang[i + 1]
        cle = (i == N_ // 2)
        q = [(Ri * math.cos(t0), hs + Ri * math.sin(t0)), (Ro * math.cos(t0), hs + Ro * math.sin(t0)),
             (Ro * math.cos(t1), hs + Ro * math.sin(t1)), (Ri * math.cos(t1), hs + Ri * math.sin(t1))]
        if cle:
            q = [(q[0][0], q[0][1]), (q[1][0] * 1.0, q[1][1] + 0.18),
                 (q[2][0], q[2][1] + 0.18), (q[3][0], q[3][1])]
        dep = 0.74 if i % 2 == 0 else 0.68
        bloc_poly(B, q, -dep, dep, 0.05, 0.5 if cle else 0.44, rng,
                  rune=1.0 if cle else 0.0)
    # tympan : secteurs entre le cintre et le rectangle
    th_c = math.atan2(zt - hs, W)
    quad = [0.0, 0.26, 0.55, th_c, 1.1, 1.33, math.pi / 2]
    sect = quad + [math.pi - a for a in quad[::-1][1:]]

    def bord(t):
        co, si = math.cos(t), math.sin(t)
        tt = min(W / abs(co) if abs(co) > 1e-6 else 1e9, (zt - hs) / si if si > 1e-6 else 1e9)
        return (tt * co, hs + tt * si)
    for i in range(len(sect) - 1):
        t0, t1 = sect[i], sect[i + 1]
        q = [(Ro * math.cos(t0), hs + Ro * math.sin(t0)), bord(t0), bord(t1),
             (Ro * math.cos(t1), hs + Ro * math.sin(t1))]
        bloc_poly(B, q, -0.62, 0.62, 0.045, 0.38, rng, jit=0.012)
    # corniche
    for (xa, xb) in ((-W - 0.28, -1.0), (-1.0, 1.1), (1.1, W + 0.28)):
        mur(B, xa, xb, zt, zt + 0.32, -0.86, 0.86, 0.05, 0.48, rng)
    # gravats
    for (dx, dy, s, rr) in ((2.2, -1.5, 0.3, 0.4), (-1.2, -1.9, 0.22, 1.2)):
        vs = boite(B, -s, s, -s * 0.8, s * 0.8, 0, s * 1.1, 0.04, 0.4, rng)
        xf(vs, rot(0.25, rr, rr), (dx, dy, 0.02))
    return B.fermer("arche", [])


# ===================================================================== PORTE ===
def porte(graine=13):
    """Grande porte a deux battants fermee (~5,6 x 5,5 m) : cadre de pierre,
    battants de bois cercles de fer, sceau central lumineux."""
    rng = random.Random(graine)
    B = Bati()
    mur(B, -2.78, 2.78, 0.0, 0.2, -0.62, 0.62, 0.05, 0.3, rng)               # seuil
    for s in (-1, 1):
        z = 0.2
        for h in (1.1, 1.05, 1.1, 1.05):
            xa, xb = sorted((s * 1.98, s * 2.62))
            mur(B, xa, xb, z, z + h, -0.52, 0.52, 0.045, 0.42, rng, rune=(z > 3))
            z += h
    mur(B, -2.62, -0.8, 4.55, 5.12, -0.52, 0.52, 0.05, 0.44, rng)
    mur(B, 0.8, 2.62, 4.55, 5.12, -0.52, 0.52, 0.05, 0.42, rng)
    mur(B, -0.8, 0.8, 4.55, 5.3, -0.58, 0.58, 0.05, 0.5, rng, rune=True)
    mur(B, -2.8, -0.9, 5.12, 5.5, -0.62, 0.62, 0.05, 0.4, rng)
    mur(B, 0.9, 2.8, 5.12, 5.5, -0.62, 0.62, 0.05, 0.4, rng)
    # battants : planches de bois (2 par battant), dans la moitie arriere de l'ouverture
    for s in (-1, 1):
        w = 1.96 / 2
        for k in range(2):
            xa, xb = sorted((s * (0.02 + k * w), s * (0.02 + (k + 1) * w)))
            boite(B, xa + 0.006, xb - 0.006, 0.0, 0.3, 0.2, 4.55, 0.025, 0.5, rng, mat=BOIS, jit=0.003)
        # ferrures : bandes plates + 2 rivets chacune
        for zc in (0.75, 2.3, 3.85):
            boite(B, 0.04 if s > 0 else -1.98, 1.98 if s > 0 else -0.04, -0.04, 0.0, zc - 0.14, zc + 0.14,
                  0.0, 0.5, rng, mat=FER, jit=0.002, var=0.1)
            for xc in (0.7, 1.45):
                vs = tour(B, [(0.07, 0.0), (0.06, 0.03), (0.035, 0.05)], n=4, rot0=math.pi / 4,
                          mat=FER, tone=0.6)
                xf(vs, rot(math.radians(90), 0, 0), (s * xc, -0.04, zc))
        pth = [(s * 0.4 + math.cos(i * TAU / 6) * 0.17, -0.13, 2.1 + math.sin(i * TAU / 6) * 0.17)
               for i in range(7)]
        tube(B, pth, 0.03, 4, mat=FER, tone=0.55, rot0=math.pi / 4, boucle=True)
        boite(B, s * 0.4 - 0.1, s * 0.4 + 0.1, -0.1, -0.03, 2.2, 2.5, 0.0, 0.5, rng, mat=FER)
    # sceau central : disque de fer, anneau lumineux, rayons, coeur (axe local Z -> vers l'avant)
    ctr = (0.0, -0.05, 2.4)
    R90 = rot(math.radians(90), 0, 0)
    for prof, mat_, ton in (([(0.66, 0.0), (0.66, 0.07), (0.6, 0.1), (0.0, 0.1)], FER, 0.5),
                            ([(0.54, 0.08), (0.54, 0.13), (0.41, 0.13), (0.41, 0.08)], FROID, 0.5),
                            ([(0.41, 0.08), (0.41, 0.14), (0.34, 0.14), (0.34, 0.08)], FER, 0.55),
                            ([(0.34, 0.08), (0.34, 0.12), (0.0, 0.17)], FROID, 0.7)):
        vs = tour(B, prof, n=20, mat=mat_, tone=ton)
        xf(vs, R90, ctr)
    for i in range(6):
        a = i * TAU / 6 + 0.26
        vs = boite(B, -0.025, 0.025, 0.4, 0.54, 0.1, 0.15, 0.0, 0.8, rng, mat=FROID, jit=0.0)
        xf(vs, rot(0, 0, a))
        xf(vs, R90, ctr)
    return B.fermer("porte", [])


# ==================================================================== TORCHE ===
def flamme(B, base, hauteur, rayon, rng, n_lang=3, penche=(0.0, 0.0)):
    """Flamme : langues aplaties et ondulees, fermees, chaleur croissante vers la
    pointe (orange a la base, jaune au coeur)."""
    for k in range(n_lang):
        a = k * TAU / n_lang + rng.uniform(0, 1)
        d = 0.0 if k == 0 else rayon * 0.55
        h = hauteur * (1.0 if k == 0 else rng.uniform(0.55, 0.8))
        r0 = rayon * (1.0 if k == 0 else 0.62)
        b0 = Vector(base) + Vector((math.cos(a) * d, math.sin(a) * d, 0.0))
        w = rng.uniform(0, TAU)
        path = []
        rad = []
        for i in range(5):
            t = i / 4
            sway = math.sin(t * 3.0 + w) * rayon * 0.55 * t
            sway2 = math.cos(t * 2.4 + w) * rayon * 0.3 * t
            path.append(b0 + Vector((penche[0] * t * h + sway, penche[1] * t * h + sway2, t * h)))
            rad.append(r0 * (0.55 + 0.9 * math.sin(min(t * 1.5, 1.0) * 1.4)) * (1 - t) ** 0.7 + 0.004)
        tones = [0.28, 0.42, 0.58, 0.72, 0.9]
        tube(B, path, rad, 5, ratio=(1.0, 0.5), mat=FEU, tones=tones, caps=(True, True), rot0=a)


def torche(graine=15):
    """Torche murale (~1,5 m) : plaque de fer au mur (y = 0), bras, coupe,
    baton de bois, tete de chiffon, flamme et braises. Origine en bas de la plaque."""
    rng = random.Random(graine)
    B = Bati()
    boite(B, -0.11, 0.11, -0.04, 0.0, 0.0, 0.8, 0.012, 0.5, rng, mat=FER, jit=0.002)
    boite(B, -0.07, 0.07, -0.09, -0.04, 0.34, 0.5, 0.012, 0.55, rng, mat=FER, jit=0.002)
    for zc in (0.06, 0.74):
        vs = tour(B, [(0.035, 0.0), (0.03, 0.02), (0.012, 0.03)], n=5, mat=FER, tone=0.6)
        xf(vs, rot(math.radians(90), 0, 0), (0, -0.04, zc))
    path = courbe([(0, -0.07, 0.42), (0, -0.2, 0.46), (0, -0.33, 0.58)], 2)
    tube(B, path, 0.032, 5, mat=FER, tone=0.5, rot0=0.3)
    vs = tour(B, [(0.0, 0.0), (0.06, 0.03), (0.11, 0.14), (0.12, 0.2), (0.09, 0.2), (0.0, 0.12)], n=8,
              mat=FER, tone=0.5)
    xf(vs, None, (0, -0.37, 0.58))
    tube(B, [(0, -0.37, 0.64), (0, -0.375, 0.9), (0, -0.38, 1.15)], [0.035, 0.032, 0.04], 5, mat=BOIS,
         tone=0.5, rot0=0.2)
    vs = tour(B, [(0.05, 0.0), (0.09, 0.07), (0.1, 0.14), (0.05, 0.25)], n=7, mat=BOIS, tone=0.2,
              jit=0.005)
    xf(vs, None, (0, -0.38, 1.1))
    vs = tour(B, [(0.0, 0.17), (0.06, 0.15), (0.095, 0.12)], n=8, mat=FEU, tone=0.4, jit=0.008)
    xf(vs, None, (0, -0.37, 0.58))
    flamme(B, (0, -0.38, 1.3), 0.5, 0.1, rng, 2, (0.0, -0.05))
    return B.fermer("torche", [])


# =================================================================== BRASERO ===
def brasero(graine=17):
    """Brasero sur trepied (~1,9 m avec la flamme) : vasque de fer martelee,
    braises, flammes."""
    rng = random.Random(graine)
    B = Bati()
    for i in range(3):
        a = i * TAU / 3 + 0.5
        ca, sa = math.cos(a), math.sin(a)
        path = courbe([(ca * 0.62, sa * 0.62, 0.0), (ca * 0.48, sa * 0.48, 0.45), (ca * 0.3, sa * 0.3, 0.9)], 3)
        tube(B, path, [0.06] + [0.048] * (len(path) - 1), 4, mat=FER, tone=0.5, rot0=a + 0.4)
    ring = [(math.cos(i * TAU / 8) * 0.46, math.sin(i * TAU / 8) * 0.46, 0.42) for i in range(9)]
    tube(B, ring, 0.03, 4, mat=FER, tone=0.5, rot0=math.pi / 4, boucle=True)
    prof = [(0.0, 0.78), (0.24, 0.78), (0.36, 0.88), (0.5, 1.05), (0.6, 1.16), (0.63, 1.3),
            (0.58, 1.3), (0.55, 1.18), (0.38, 0.97), (0.0, 0.9)]
    tour(B, prof, n=12, mat=FER, rng=rng, jit=0.006, tone=0.5, tonevar=0.07)
    for s in (-1, 1):
        path = courbe([(s * 0.6, 0.0, 1.2), (s * 0.78, 0.0, 1.14), (s * 0.68, 0.0, 1.0)], 2)
        tube(B, path, 0.026, 4, mat=FER, tone=0.55, rot0=math.pi / 4)
    tour(B, [(0.0, 1.24), (0.25, 1.22), (0.45, 1.17), (0.56, 1.12)], n=10, mat=FEU, tone=0.4, jit=0.025)
    for (dx, dy, hh, rr, nn, pe) in ((0.0, 0.0, 0.78, 0.2, 3, (0.02, 0)),
                                     (0.25, 0.1, 0.5, 0.11, 2, (0.08, 0.02))):
        flamme(B, (dx, dy, 1.2), hh, rr, rng, nn, pe)
    for i in range(3):
        a = rng.uniform(0, TAU)
        vs = boite(B, -0.07, 0.07, -0.06, 0.06, 0.0, 0.1, 0.0, 0.3, rng, mat=FEU, jit=0.02)
        xf(vs, rot(rng.random(), rng.random(), rng.random()), (math.cos(a) * 0.4, math.sin(a) * 0.4, 1.2))
    return B.fermer("brasero", [])


# ===================================================================== CHAINE ===
def maillon(B, zc, long_, larg, fil, ori, rng):
    """Un maillon de chaine en forme de stade, dans le plan XZ (ori 0) ou YZ (ori 1)."""
    n = 8
    r = larg / 2
    pts = []
    for i in range(n):
        t = i * TAU / n + TAU / 16
        if math.sin(t) >= 0:
            u, v = r * math.cos(t), (long_ / 2 - r) + r * math.sin(t)
        else:
            u, v = r * math.cos(t), -(long_ / 2 - r) + r * math.sin(t)
        pts.append((u, v))
    if ori == 0:
        path = [Vector((u, 0.0, zc + v)) for u, v in pts]
        nrm = Vector((0, 1, 0))
    else:
        path = [Vector((0.0, u, zc + v)) for u, v in pts]
        nrm = Vector((1, 0, 0))
    vr = []
    for k in range(n):
        t = (path[(k + 1) % n] - path[(k - 1) % n]).normalized()
        w = t.cross(nrm).normalized()
        vr.append([B.v(*(path[k] + nrm * (math.cos(q * TAU / 4 + math.pi / 4) * fil)
                         + w * (math.sin(q * TAU / 4 + math.pi / 4) * fil))) for q in range(4)])
    for k in range(n):
        a, b = vr[k], vr[(k + 1) % n]
        for i in range(4):
            j = (i + 1) % 4
            B.face((a[i], a[j], b[j], b[i]), 0.5 + rng.uniform(-0.1, 0.1), 0, 0, FER)


def chaine(graine=19):
    """Chaine qui pend (~3,5 m) : plaque de plafond, 11 maillons, crochet.
    Le bas de la chaine touche le sol, le haut est a 3,5 m."""
    rng = random.Random(graine)
    B = Bati()
    top = 3.5
    boite(B, -0.2, 0.2, -0.2, 0.2, top - 0.06, top + 0.02, 0.015, 0.45, rng, mat=FER, jit=0.003)
    tour(B, [(0.09, top - 0.06), (0.06, top - 0.16), (0.05, top - 0.2)], n=6, mat=FER, tone=0.5)
    long_, larg, fil = 0.31, 0.15, 0.04
    pas = long_ - 2 * fil * 1.1
    z = top - 0.2 - long_ / 2 + 0.03
    for i in range(9):
        maillon(B, z, long_, larg, fil, i % 2, rng)
        z -= pas
    zb = z + pas - long_ / 2
    path = courbe([(0, 0, zb + 0.03), (0, 0, zb - 0.1), (0.1, 0, zb - 0.2), (0.16, 0, zb - 0.1)], 2)
    tube(B, path, [0.05, 0.05, 0.05, 0.05, 0.045, 0.04, 0.025], 5, mat=FER, tone=0.5, rot0=0.4)
    return B.fermer("chaine", [])


# ===================================================================== STATUE ===
def statue(graine=21):
    """Dragon assis en pierre (~3,6 m) sur un socle : torse, cou, tete cornue,
    ailes repliees, queue enroulee, pattes griffues, yeux froids lumineux."""
    rng = random.Random(graine)
    B = Bati()
    # socle
    boite(B, -1.2, 1.2, -1.2, 1.2, 0.0, 0.42, 0.08, 0.3, rng, rune_dir=(0, -1, 0))
    boite(B, -1.02, 1.02, -1.02, 1.02, 0.42, 0.74, 0.06, 0.36, rng)
    zs = 0.74

    def ligne(pts, par=5):
        return courbe(pts, par)
    # ----- torse : de la croupe au cou (le long de la colonne vertebrale)
    colonne = ligne([(0, 0.55, zs + 0.45), (0, 0.5, zs + 0.95), (0, 0.32, zs + 1.55),
                     (0, 0.08, zs + 2.0), (0, -0.1, zs + 2.4), (0, -0.2, zs + 2.8)], 2)
    m = len(colonne)
    t_ = [i / (m - 1) for i in range(m)]
    rad = [0.68 - 0.22 * (x ** 1.2) + 0.1 * math.sin(x * 3.1) for x in t_]
    tube(B, colonne, rad, 8, ratio=(1.0, 0.92), mat=P, tone=0.5, rng=rng, var=0.05,
         up=(1, 0, 0), jit=0.012)
    # ventre / poitrail plus clair : bandes d'ecailles
    # ----- cuisses
    for s in (-1, 1):
        vs = ellipsoide(B, (s * 0.62, 0.4, zs + 0.55), (0.47, 0.66, 0.55), 8, 5, 0.46, P, rng, 0.015,
                        var=0.05)
        # pied arriere
        vs = boite(B, s * 0.62 - 0.28, s * 0.62 + 0.28, -0.35, 0.3, zs, zs + 0.2, 0.05, 0.4, rng)
        for k in (0,):
            path = [(s * 0.62 + k * 0.2, -0.3, zs + 0.12), (s * 0.62 + k * 0.19, -0.5, zs + 0.1),
                    (s * 0.62 + k * 0.2, -0.64, zs + 0.03)]
            tube(B, path, [0.07, 0.05, 0.012], 5, mat=P, tone=0.58, caps=(True, True))
    # ----- pattes avant
    for s in (-1, 1):
        path = ligne([(s * 0.36, 0.1, zs + 1.95), (s * 0.55, -0.22, zs + 1.4), (s * 0.5, -0.4, zs + 0.8),
                      (s * 0.5, -0.55, zs + 0.2)], 2)
        tube(B, path, [0.37, 0.32, 0.28, 0.26] + [0.26] * (len(path) - 4), 7, ratio=(1.1, 1.0), mat=P, tone=0.48,
             rng=rng, var=0.04, up=(1, 0, 0), jit=0.008)
        boite(B, s * 0.5 - 0.27, s * 0.5 + 0.27, -0.95, -0.2, zs, zs + 0.18, 0.05, 0.4, rng)
        for k in (-1, 0, 1):
            path = [(s * 0.5 + k * 0.15, -0.88, zs + 0.1), (s * 0.5 + k * 0.17, -1.04, zs + 0.08),
                    (s * 0.5 + k * 0.18, -1.14, zs + 0.0)]
            tube(B, path, [0.07, 0.05, 0.012], 5, mat=P, tone=0.58, caps=(True, True))
    # ----- tete
    cou = ligne([(0, -0.2, zs + 2.8), (0, -0.28, zs + 3.05), (0, -0.4, zs + 3.2)], 2)
    tete = [(0, -0.35, zs + 3.2), (0, -0.55, zs + 3.2), (0, -0.85, zs + 3.12), (0, -1.1, zs + 3.02),
            (0, -1.3, zs + 2.95)]
    rt = [0.24, 0.3, 0.27, 0.19, 0.12]
    tube(B, [Vector(p) for p in cou[:-1]] + [Vector(p) for p in tete], [0.3] * (len(cou) - 1) + rt, 8,
         ratio=(1.0, 0.9), mat=P, tone=0.5, rng=rng, var=0.04, up=(1, 0, 0), jit=0.006)
    # machoire
    mach = [(0, -0.5, zs + 3.0), (0, -0.85, zs + 2.95), (0, -1.15, zs + 2.9)]
    tube(B, mach, [0.17, 0.13, 0.07], 6, ratio=(1.0, 0.7), mat=P, tone=0.44, up=(1, 0, 0))
    # cornes, arcades, oreilles
    for s in (-1, 1):
        path = courbe([(s * 0.17, -0.45, zs + 3.45), (s * 0.3, -0.25, zs + 3.7),
                       (s * 0.4, 0.1, zs + 3.95), (s * 0.4, 0.45, zs + 4.0)], 2)
        tube(B, path, [0.1, 0.085, 0.07, 0.05] + [0.05] * (len(path) - 5) + [0.01], 5, mat=P,
             tone=0.6, rot0=0.3, caps=(True, True))
        boite(B, s * 0.28 - 0.1, s * 0.28 + 0.1, -0.9, -0.55, zs + 3.28, zs + 3.4, 0.03, 0.55, rng)
        # oeil lumineux
        vs = tour(B, [(0.05, 0.0), (0.05, 0.02), (0.0, 0.03)], n=8, mat=FROID, tone=0.9,
                  cap=(True, True))
        xf(vs, rot(0, math.radians(90) * s, 0), (s * 0.255, -0.72, zs + 3.3))
        # narines
        vs = boite(B, s * 0.05 - 0.025, s * 0.05 + 0.025, -1.42, -1.34, zs + 3.0, zs + 3.07, 0.01,
                   0.12, rng)
    # crete dorsale : petits pics le long de l'echine
    echine = courbe([(0, 0.6, zs + 1.2), (0, 0.7, zs + 1.9), (0, 0.55, zs + 2.45), (0, 0.3, zs + 3.0)], 2)
    for k in range(3):
        q = echine[min(int(k / 2 * (len(echine) - 1)), len(echine) - 1)]
        vs = tour(B, [(0.1, 0.0), (0.07, 0.12), (0.0, 0.32 - 0.02 * k)], n=4, rot0=math.pi / 4,
                  mat=P, tone=0.6, cap=(True, True))
        xf(vs, rot(math.radians(-25 - 3 * k), 0, 0), (0, q.y + 0.05, q.z))
    # ----- ailes repliees dans le dos
    for s in (-1, 1):
        epaule = Vector((s * 0.48, 0.45, zs + 2.0))
        bout = Vector((s * 0.98, 1.15, zs + 3.95))
        S = bout - epaule
        Sn = S.normalized()
        C0 = Vector((s * 0.85, 0.55, -0.25))
        C = (C0 - Sn * C0.dot(Sn)).normalized()
        Nn = Sn.cross(C).normalized()
        Mw = Matrix(((C.x, Nn.x, Sn.x), (C.y, Nn.y, Sn.y), (C.z, Nn.z, Sn.z)))
        L = S.length
        pts = [(0.0, 0.0), (0.03, L), (0.42, L * 0.68), (0.62, L * 0.76), (0.7, L * 0.4),
               (0.98, L * 0.46), (0.82, 0.12), (0.45, 0.0)]
        vs = bloc_poly(B, [(u * 1.3, v) for u, v in pts], -0.06, 0.06, 0.025, 0.46, rng, jit=0.006)
        for v in vs:
            v.co = Mw @ v.co + epaule
        # os du bord d'attaque + nervures
        pth = [epaule + Sn * (L * t) + Vector((0, 0.05 * math.sin(t * 3.14), 0)) for t in (0, 0.25, 0.5, 0.75, 1.0)]
        tube(B, pth, [0.12, 0.1, 0.085, 0.07, 0.03], 6, mat=P, tone=0.58, rot0=0.3, jit=0.004)
        for (u, vv) in ((0.62, 0.76), (0.98, 0.46)):
            a0 = epaule + Sn * (L * 0.06)
            a1 = epaule + C * (u * 1.3) + Sn * (L * vv)
            tube(B, [a0, a0.lerp(a1, 0.5), a1], [0.05, 0.04, 0.02], 5, mat=P, tone=0.56,
                 caps=(True, True))
    # ----- queue enroulee autour du socle
    chemin = courbe([(0, 0.8, zs + 0.3), (0.45, 1.05, zs + 0.2), (0.95, 0.85, zs + 0.15),
                     (1.15, 0.3, zs + 0.13), (1.12, -0.35, zs + 0.12), (0.95, -0.85, zs + 0.11),
                     (0.7, -1.12, zs + 0.11)], 2)
    m = len(chemin)
    tube(B, chemin, [0.3 * (1 - i / (m - 1)) + 0.05 for i in range(m)], 7, ratio=(1, 0.8),
         mat=P, tone=0.48, rng=rng, var=0.04, up=(0, 0, 1), jit=0.006)
    # pointe de queue en fer de lance
    vs = boite(B, -0.07, 0.07, -0.18, 0.18, 0.0, 0.08, 0.02, 0.58, rng)
    xf(vs, rot(0, 0, math.radians(30)), (0.62, -1.18, zs + 0.1))
    bmesh.ops.scale(B.bm, vec=(0.82, 0.82, 0.82), verts=B.bm.verts)
    return B.fermer("statue", [], 52)


# ================================================================== DALLES ===
def _coupe(poly, n, d):
    """Garde la partie de poly (convexe) ou n.p <= d (Sutherland-Hodgman)."""
    out = []
    for i in range(len(poly)):
        a, b = poly[i], poly[(i + 1) % len(poly)]
        da = n[0] * a[0] + n[1] * a[1] - d
        db = n[0] * b[0] + n[1] * b[1] - d
        if da <= 0:
            out.append(a)
        if (da < 0 < db) or (db < 0 < da):
            t = da / (da - db)
            out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    return out


def _reduit(poly, k):
    cx = sum(p[0] for p in poly) / len(poly)
    cy = sum(p[1] for p in poly) / len(poly)
    return [(cx + (x - cx) * k, cy + (y - cy) * k) for x, y in poly]


def dalle(nom, graine, coupes, mat_lueur, rune_dir_top=True):
    """Dalle de sol brisee (~2,4 m) : 3 a 4 morceaux legerement penches, joints
    sombres a lueur de braise (feu) ou rune (froid), eclats."""
    rng = random.Random(graine)
    B = Bati()
    h = 1.2
    carre = [(-h, -h), (h, -h), (h, h), (-h, h)]
    pieces = [carre]
    for (ang, dist) in coupes:
        n = (math.cos(ang), math.sin(ang))
        nxt = []
        for p in pieces:
            for sg in (1, -1):
                q = _coupe(p, (n[0] * sg, n[1] * sg), dist * sg)
                if len(q) >= 3:
                    nxt.append(q)
        pieces = nxt
    # fond sombre lumineux dans les fentes
    B.cur = mat_lueur
    fond = boite(B, -h + 0.05, h - 0.05, -h + 0.05, h - 0.05, 0.0, 0.06, 0.0, 0.5 if mat_lueur == FROID else 0.32,
                 rng, mat=mat_lueur, jit=0.0)
    B.cur = P
    for i, poly in enumerate(pieces):
        poly = _reduit(poly, 0.955)
        cx = sum(p[0] for p in poly) / len(poly)
        cy = sum(p[1] for p in poly) / len(poly)
        ep = rng.uniform(0.22, 0.3)
        c = 0.035
        n = len(poly)
        base = [B.v(x, y, 0.0) for x, y in poly]
        z1 = ep - c
        bas = [B.v(cx + (x - cx) * (1 - c / max(math.hypot(x - cx, y - cy), c * 1.5)),
                   cy + (y - cy) * (1 - c / max(math.hypot(x - cx, y - cy), c * 1.5)), ep)
               for x, y in poly]
        mid = [B.v(x + rng.uniform(-0.01, 0.01), y + rng.uniform(-0.01, 0.01), z1) for x, y in poly]
        tn = 0.42 + rng.uniform(-0.1, 0.12)
        rune = 1.0 if (i == len(pieces) // 2 and rune_dir_top) else 0.0
        for k in range(n):
            j = (k + 1) % n
            B.face((base[k], base[j], mid[j], mid[k]), tn * 0.8)
            B.face((mid[k], mid[j], bas[j], bas[k]), tn * 1.15)
        B.face(bas, tn, rune)
        B.face(base[::-1], tn * 0.7)
        # penche et enfonce un peu
        allv = base + mid + bas
        M = rot(rng.uniform(-0.05, 0.05), rng.uniform(-0.05, 0.05), 0)
        xf(allv, M, (0, 0, rng.uniform(-0.03, 0.05)), pivot=(cx, cy, 0.1))
        for v in allv:
            v.co.z = max(v.co.z, 0.0)
    # eclats
    for k in range(3):
        s = rng.uniform(0.05, 0.11)
        x = rng.choice((-1, 1)) * rng.uniform(0.2, 1.1)
        y = rng.choice((-1, 1)) * rng.uniform(0.2, 1.1)
        vs = boite(B, -s, s, -s * 0.8, s * 0.8, 0, s * 1.1, 0.02, 0.4, rng)
        xf(vs, rot(rng.random(), rng.random(), rng.random()), (x, y, 0.2 + s * 0.2))
        for v in vs:
            v.co.z = max(v.co.z, 0.0)
    return B.fermer(nom, [])


def dalle_a():
    return dalle("dalle_a", 31, [(0.35, 0.1), (1.9, -0.2), (2.7, 0.5)], FEU)


def dalle_b():
    return dalle("dalle_b", 37, [(1.2, 0.0), (0.2, -0.25), (2.3, 0.45)], FROID)


# =================================================================== COFFRE ===
def coffre(graine=23):
    """Coffre de bois cercle de fer (~1,25 x 0,8 x 0,9 m), couvercle bombe,
    serrure, anses."""
    rng = random.Random(graine)
    B = Bati()
    W, D, H = 0.62, 0.4, 0.5
    # socle de fer (pieds)
    for sx in (-1, 1):
        for sy in (-1, 1):
            boite(B, sx * W - 0.08 if sx < 0 else sx * W - 0.12, sx * W + 0.12 if sx > 0 else sx * W + 0.08,
                  sy * D - 0.08 if sy < 0 else sy * D - 0.12, sy * D + 0.12 if sy > 0 else sy * D + 0.08,
                  0.0, 0.1, 0.02, 0.5, rng, mat=FER, jit=0.002)
    # planches du corps (face avant / arriere en 3 planches, cotes en 2)
    for sy in (-1, 1):
        for k in range(3):
            z0 = 0.08 + k * (H - 0.08) / 3
            boite(B, -W, W, sy * D - (0.05 if sy < 0 else -0.0) - (0 if sy < 0 else 0.05),
                  sy * D + (0.0 if sy < 0 else 0.0) , z0 + 0.004, z0 + (H - 0.08) / 3 - 0.004, 0.012,
                  0.46, rng, mat=BOIS_H, jit=0.002) if False else None
    boite(B, -W, W, -D, D, 0.08, H, 0.025, 0.46, rng, mat=BOIS_H, jit=0.003)
    # rainures de planches (bandes legerement en saillie)
    for k in range(1, 3):
        z = 0.08 + k * (H - 0.08) / 3
        boite(B, -W - 0.004, W + 0.004, -D - 0.012, D + 0.012, z - 0.008, z + 0.008, 0.004, 0.2, rng,
              mat=BOIS_H, jit=0.0)
    # couvercle : demi-cylindre le long de X
    pts = []
    for i in range(10):
        a = math.pi * i / 9
        pts.append((D * math.cos(a), 0.34 * math.sin(a)))
    def anneau(x, k=1.0, dz=0.0):
        return [Vector((x, -py * k if False else py * k, H + pz * k + dz)) for py, pz in pts]
    rings = [[Vector((-W - 0.02, py, H + pz)) for py, pz in pts],
             [Vector((W + 0.02, py, H + pz)) for py, pz in pts]]
    loft(B, rings, 0.5, BOIS_H, (True, True), rng=rng, var=0.05)
    # cerclages de fer : 3 sur le corps, 3 sur le couvercle
    for xc in (-0.46, 0.0, 0.46):
        if xc == 0.0:
            continue
        boite(B, xc - 0.055, xc + 0.055, -D - 0.025, D + 0.025, 0.0, H + 0.02, 0.012, 0.5, rng, mat=FER,
              jit=0.002)
        r2 = []
        for sx in (xc - 0.055, xc + 0.055):
            r2.append([Vector((sx, py * 1.07, H + pz * 1.09)) for py, pz in pts])
        loft(B, r2, 0.52, FER, (True, True), rng=rng, var=0.06)
    # serrure
    boite(B, -0.1, 0.1, -D - 0.045, -D, 0.2, 0.44, 0.015, 0.55, rng, mat=FER, jit=0.002)
    boite(B, -0.06, 0.06, -D - 0.075, -D - 0.04, 0.24, 0.4, 0.012, 0.6, rng, mat=FER, jit=0.0)
    vs = tour(B, [(0.022, 0.0), (0.022, 0.01), (0.0, 0.015)], n=6, mat=FROID, tone=0.8, cap=(True, True))
    xf(vs, rot(math.radians(90), 0, 0), (0, -D - 0.075, 0.33))
    # anses laterales
    for s in (-1, 1):
        path = courbe([(s * (W + 0.02), -0.1, 0.34), (s * (W + 0.1), -0.1, 0.32), (s * (W + 0.1), 0.1, 0.32),
                       (s * (W + 0.02), 0.1, 0.34)], 3)
        tube(B, path, 0.022, 4, mat=FER, tone=0.55, rot0=math.pi / 4)
    # charniere arriere
    for xc in (-0.46, 0.46):
        boite(B, xc - 0.06, xc + 0.06, D, D + 0.03, H - 0.05, H + 0.1, 0.0, 0.5, rng, mat=FER)
    # ornement : trois pointes sur le couvercle avant
    return B.fermer("coffre", [])


# =================================================================== GRILLE ===
def grille(graine=25):
    """Herse de fer (~3,9 x 4,6 m) : barres a pointes, traverses, rivets,
    poutre de levage en haut."""
    rng = random.Random(graine)
    B = Bati()
    B.cur = FER
    n = 11
    Wd = 1.75
    for i in range(n):
        x = -Wd + 2 * Wd * i / (n - 1)
        top = 4.3
        w = 0.05
        zs = 0.55
        b = [B.v(x + dx * w + rng.uniform(-0.004, 0.004), dy * w, zs) for dx, dy in
             ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        t = [B.v(x + dx * w, dy * w, top) for dx, dy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        tip = B.v(x, 0.0, rng.uniform(0.0, 0.05))
        for k in range(4):
            j = (k + 1) % 4
            B.face((b[k], b[j], t[j], t[k]), 0.5 + rng.uniform(-0.08, 0.08))
            B.face((b[j], b[k], tip), 0.6)
        B.face(t, 0.5)
    for z in (0.9, 1.9, 2.9, 3.8):
        boite(B, -Wd - 0.12, Wd + 0.12, -0.075, 0.075, z - 0.06, z + 0.06, 0.012, 0.48, rng, mat=FER, jit=0.003)
        for i in range(0, n, 2):
            x = -Wd + 2 * Wd * i / (n - 1)
            vs = tour(B, [(0.045, 0.0), (0.04, 0.025), (0.02, 0.04)], n=4, rot0=math.pi / 4, mat=FER,
                      tone=0.62, cap=(True, True))
            xf(vs, rot(math.radians(90), 0, 0), (x, -0.075, z))
    # cadre : montants + poutre du haut
    for s in (-1, 1):
        boite(B, s * (Wd + 0.1) - 0.09, s * (Wd + 0.1) + 0.09, -0.12, 0.12, 0.45, 4.55, 0.02, 0.45, rng,
              mat=FER, jit=0.003)
    boite(B, -Wd - 0.3, Wd + 0.3, -0.16, 0.16, 4.3, 4.62, 0.025, 0.42, rng, mat=FER, jit=0.003)
    for s in (-1, 1):
        path = courbe([(s * 0.9, 0.0, 4.62), (s * 0.9, 0.0, 4.78), (s * 0.5, 0.0, 4.85), (s * 0.15, 0.0, 4.8)], 4)
        tube(B, path, 0.032, 4, mat=FER, tone=0.5, rot0=math.pi / 4)
    # petites pointes de la poutre
    return B.fermer("grille", [])


# ================================================================ ESCALIER ===
def escalier(graine=27):
    """Escalier de pierre use (~3,6 m de large) : 6 marches qui montent vers le
    fond (+Y), donc qui descendent vers l'avant (-Y) ; joues laterales, une marche
    fendue ou luit la braise."""
    rng = random.Random(graine)
    B = Bati()
    nm = 6
    h = 0.23
    prof = 0.6
    L = nm * prof
    for k in range(nm):
        z1 = h * (k + 1)
        y0 = -L / 2 + k * prof
        xm = rng.uniform(-0.5, 0.5)
        for (xa_, xb_) in ((-1.45, xm), (xm, 1.45)):
            mur(B, xa_, xb_, 0.0, z1, y0, y0 + prof, 0.04, 0.42 + rng.uniform(-0.05, 0.05), rng)
        # contre-marche gravee d'une rune
        if k in (2, 4):
            boite(B, -0.55, 0.55, y0 - 0.004, y0 + 0.01, z1 - h + 0.04, z1 - 0.03, 0.0, 0.5, rng,
                  rune_dir=(0, -1, 0), jit=0.0)
    for s in (-1, 1):
        xa, xb = sorted((s * 1.45, s * 1.85))
        for k in range(nm):
            z1 = h * (k + 1) + 0.38
            y0 = -L / 2 + k * prof
            mur(B, xa, xb, 0.0, z1, y0, y0 + prof, 0.05, 0.34 + rng.uniform(-0.04, 0.06), rng)
    # fente avec braise sur la 3e marche
    k = 3
    z1 = h * (k + 1)
    y0 = -L / 2 + k * prof
    boite(B, 0.3, 0.55, y0 + 0.12, y0 + prof - 0.1, z1 - 0.01, z1 + 0.004, 0.0, 0.5, rng, mat=FEU, jit=0.0)
    for (dx, dy, s, rr) in ((1.0, -L / 2 - 0.4, 0.18, 0.4), (-1.1, -L / 2 - 0.3, 0.14, 1.2)):
        vs = boite(B, -s, s, -s * 0.8, s * 0.8, 0, s * 1.1, 0.03, 0.4, rng)
        xf(vs, rot(0.25, rr, rr), (dx, dy, 0.02))
    return B.fermer("escalier", [])


# ================================================================ OSSEMENTS ===
def os_long(B, L, r, rng, n=5):
    prof = [(r * 1.8, 0.0), (r * 1.2, r * 2.4), (r, r * 3.5), (r, L - r * 3.5), (r * 1.2, L - r * 2.4),
            (r * 1.8, L)]
    return tour(B, prof, n=n, mat=OS, tone=0.55, rng=rng, jit=0.002, tonevar=0.05)


def crane(B, rng, echelle=1.0):
    k = echelle
    vs = ellipsoide(B, (0, 0, 0.0), (0.105 * k, 0.125 * k, 0.1 * k), 9, 5, 0.6, OS, rng, 0.004, var=0.05)
    # museau et machoire
    vs += ellipsoide(B, (0, -0.11 * k, -0.04 * k), (0.07 * k, 0.07 * k, 0.05 * k), 7, 4, 0.55, OS, rng, 0.003)
    vs += tube(B, [(0, -0.2 * k, -0.07 * k), (0, -0.08 * k, -0.095 * k), (0, 0.0, -0.08 * k)],
               [0.05 * k, 0.06 * k, 0.05 * k], 5, ratio=(1.0, 0.55), mat=OS, tone=0.5, up=(1, 0, 0))
    # orbites : disques sombres
    for s in (-1, 1):
        d = tour(B, [(0.034 * k, 0.0), (0.03 * k, 0.012 * k), (0.0, 0.01 * k)], n=7, mat=OS, tone=0.02)
        xf(d, rot(math.radians(-90), 0, 0), (s * 0.05 * k, -0.118 * k, 0.015 * k))
        vs += d
    # dents
    for i in range(5):
        x = -0.035 * k + i * 0.0175 * k
        d = tour(B, [(0.009 * k, 0.0), (0.005 * k, 0.02 * k), (0.0, 0.026 * k)], n=4, rot0=math.pi / 4,
                 mat=OS, tone=0.8)
        xf(d, rot(math.radians(180), 0, 0), (x, -0.185 * k, -0.07 * k))
        vs += d
    return vs


def ossements(graine=29):
    """Tas d'ossements (~1,3 m) : crane, cotes, os longs, vertebres, phalanges."""
    rng = random.Random(graine)
    B = Bati()
    vs = crane(B, rng, 1.5)
    xf(vs, rot(0.25, 0.15, math.radians(40)), (0.2, -0.15, 0.2))
    for i in range(2):
        y = -0.05 + i * 0.22
        pth = [Vector((math.cos(a) * (0.32 - 0.03 * abs(i - 1.5)), y, 0.06 + math.sin(a) * 0.26 + 0.05))
               for a in [math.radians(a_) for a_ in (-60, -20, 25, 70, 115)]]
        tube(B, pth, [0.024, 0.027, 0.025, 0.02, 0.01], 4, mat=OS, tone=0.55, rng=rng, up=(0, 1, 0), rot0=0.3)
    for i in range(3):
        d = tour(B, [(0.045, 0.0), (0.05, 0.025), (0.042, 0.06)], n=6, mat=OS, tone=0.58, rng=rng, jit=0.003)
        xf(d, rot(math.radians(90), 0, 0.3 * i), (-0.12, -0.12 + i * 0.1, 0.045))
    for (L, r, ang, pos) in ((0.55, 0.027, 0.4, (-0.55, 0.3, 0.04)), (0.5, 0.025, -0.7, (0.5, 0.45, 0.04)),
                             (0.42, 0.022, 1.3, (0.1, -0.55, 0.03)), (0.34, 0.02, 2.1, (-0.45, -0.38, 0.03))):
        vs = os_long(B, L, r, rng)
        xf(vs, rot(math.radians(90), 0, ang), (pos[0], pos[1], pos[2] + r * 1.9))
    for i in range(2):
        vs = os_long(B, rng.uniform(0.07, 0.1), 0.011, rng, 4)
        xf(vs, rot(math.radians(90), 0, rng.uniform(0, TAU)), (rng.uniform(-0.8, 0.8), rng.uniform(-0.7, 0.7), 0.02))
    return B.fermer("ossements", [])
