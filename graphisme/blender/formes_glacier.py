# -*- coding: utf-8 -*-
"""Geometrie procedurale du kit GLACIER (bmesh). Metres, Z en haut, graines fixes.

Reutilise (par import, sans les modifier) les outils de formes.py : coque, tailler,
chanfreiner, pilier, roche, couper_sol, aretes_vives, objet_depuis_bm.
Indices de matiere par objet : voir construire_tout().
"""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix
import formes as F

TAU = math.tau


def fusionner(bm, autre, mat=None):
    if mat is not None:
        for f in autre.faces:
            f.material_index = mat
    me = bpy.data.meshes.new("tmp")
    autre.to_mesh(me)
    autre.free()
    bm.from_mesh(me)
    bpy.data.meshes.remove(me)


def bande(bm, rings, bas=None, haut=None, mat=0):
    """Anneaux de meme taille relies par des quads ; bas / haut = points de
    fermeture (ventail de triangles) ou None."""
    vr = [[bm.verts.new(p) for p in r] for r in rings]
    n = len(rings[0])
    for a, b in zip(vr, vr[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i])).material_index = mat
    if bas is not None:
        c = bm.verts.new(bas)
        for i in range(n):
            bm.faces.new((vr[0][(i + 1) % n], vr[0][i], c)).material_index = mat
    if haut is not None:
        c = bm.verts.new(haut)
        for i in range(n):
            bm.faces.new((vr[-1][i], vr[-1][(i + 1) % n], c)).material_index = mat


def cyl(bm, rng, p0, p1, r0, r1, n=8, segs=3, mat=0, jit=0.08, bout=0.0, pointe=False):
    p0, p1 = Vector(p0), Vector(p1)
    d = p1 - p0
    z = d.normalized()
    ref = Vector((1, 0, 0)) if abs(z.x) < 0.9 else Vector((0, 1, 0))
    u = z.cross(ref).normalized()
    v = z.cross(u).normalized()
    rings = []
    for s in range(segs + 1):
        t = s / segs
        c = p0 + d * t
        r = r0 + (r1 - r0) * t
        rings.append([c + (u * math.cos(j * TAU / n) + v * math.sin(j * TAU / n))
                      * r * rng.uniform(1 - jit, 1 + jit) for j in range(n)])
    bande(bm, rings, bas=p0 - z * bout, haut=(p1 + z * (bout + (r1 * 2 if pointe else 0))), mat=mat)


def finir(bm, angle=30, plat=False):
    F.couper_sol(bm)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if plat:
        for f in bm.faces:
            f.smooth = False
    else:
        F.aretes_vives(bm, angle)


# --------------------------------------------------------------- glace -----
def spire(bm, rng, cx, cy, r, h, lx, ly, n=6, mat=0):
    """Un cristal : prisme facette dont le haut s'amincit en pointe biseautee."""
    a0 = rng.uniform(0, TAU)
    ang = [a0 + i * TAU / n + rng.uniform(-0.2, 0.2) for i in range(n)]
    rad = [r * rng.uniform(0.82, 1.15) for _ in range(n)]
    niv = [(-0.4, 1.0, 0.0), (0.0, 1.0, 0.0), (0.42, 0.97, rng.uniform(0.05, 0.12)),
           (0.74, 0.68, rng.uniform(-0.1, 0.1)), (0.9, 0.36, rng.uniform(-0.1, 0.1))]
    rings = []
    for zf, k, tw in niv:
        z = h * zf
        rings.append([Vector((cx + lx * z + math.cos(a + tw) * rr * k,
                              cy + ly * z + math.sin(a + tw) * rr * k, z))
                      for a, rr in zip(ang, rad)])
    sx, sy = rng.uniform(-0.25, 0.25) * r, rng.uniform(-0.25, 0.25) * r
    apex = Vector((cx + lx * h + sx, cy + ly * h + sy, h))
    bande(bm, rings, haut=apex, mat=mat)


def socle(bm, rng, sx, sy, sz, z0=-0.02):
    b = F.coque(rng, sx, sy, sz, 16)
    F.tailler(b, rng, 3, prof=(0.7, 0.85))
    zmin = min(v.co.z for v in b.verts)
    bmesh.ops.translate(b, verts=b.verts, vec=(0, 0, -zmin * 0 + z0))
    F.couper_sol(b)
    bmesh.ops.holes_fill(b, edges=[e for e in b.edges if e.is_boundary])
    F.chanfreiner(b, 0.03)
    fusionner(bm, b, mat=1)


def glace(nom, mats, graine, liste, socle_dim):
    """liste : (x, y, rayon, hauteur, pente_x, pente_y, nb_cotes)."""
    rng = random.Random(graine)
    bm = bmesh.new()
    socle(bm, rng, *socle_dim)
    for (x, y, r, h, lx, ly, n) in liste:
        spire(bm, rng, x, y, r, h, lx, ly, n)
    finir(bm, plat=True)
    return F.objet_depuis_bm(bm, nom, [mats["glace"], mats["roche"]])


# --------------------------------------------------------------- sapin -----
def etage(bm, rng, z0, R, th, N, tw):
    ang = [tw + j * TAU / N + rng.uniform(-0.12, 0.12) for j in range(N)]
    rj = [R * (1.0 if j % 2 == 0 else 0.62) * rng.uniform(0.88, 1.1) for j in range(N)]
    zr = [z0 - (0.16 * th if j % 2 == 0 else -0.08 * th) for j in range(N)]

    def P(k, z, j):
        return Vector((math.cos(ang[j]) * rj[j] * k, math.sin(ang[j]) * rj[j] * k, z))
    r_ = []
    r_.append([P(0.10, z0 + 0.12 * th, j) for j in range(N)])
    r_.append([P(0.55, z0 + 0.12 * th + 0.02 * th * rng.uniform(-1, 1), j) for j in range(N)])
    r_.append([P(1.0, zr[j], j) for j in range(N)])
    r_.append([P(0.58, z0 + th * 0.55, j) for j in range(N)])
    r_.append([P(0.13, z0 + th * 0.98, j) for j in range(N)])
    bande(bm, r_, bas=Vector((0, 0, z0 + 0.04 * th)), haut=Vector((0, 0, z0 + th * 1.1)), mat=0)


def sapin(nom, mats, graine, H, Rb, nt, N, penche=(0.0, 0.0)):
    rng = random.Random(graine)
    bm = bmesh.new()
    for i in range(nt):
        f = i / (nt - 1)
        z0 = H * (0.14 + 0.66 * f)
        R = Rb * (1 - 0.8 * f ** 0.92) + 0.18
        th = H * 0.17 * (1 - 0.25 * f)
        etage(bm, rng, z0, R, th, N, i * 0.5)
    cyl(bm, rng, (0, 0, -0.4), (0, 0, H * 0.45), 0.3, 0.13, n=8, segs=3, mat=1, jit=0.1)
    # flèche de tête : petite pointe sombre au-dessus du dernier étage
    top = H * (0.14 + 0.66) + H * 0.17 * 0.75 * 1.1
    cyl(bm, rng, (0, 0, top - 0.2), (0, 0, top + H * 0.07), 0.08, 0.02, n=6, segs=1, mat=1, jit=0.05)
    # inclinaison légère
    for v in bm.verts:
        v.co.x += penche[0] * max(v.co.z, 0) ** 1.4 * 0.15
        v.co.y += penche[1] * max(v.co.z, 0) ** 1.4 * 0.15
    finir(bm, angle=34)
    return F.objet_depuis_bm(bm, nom, [mats["aiguilles"], mats["bois"]])


# --------------------------------------------------------------- rocher ----
def rocher(nom, mats, graine, sx, sy, sz, nplans=9):
    rng = random.Random(graine)
    bm = F.coque(rng, sx, sy, sz, 28)
    F.tailler(bm, rng, nplans, prof=(0.62, 0.82), haut=0.35)
    F.chanfreiner(bm, 0.03)
    zmin = min(v.co.z for v in bm.verts)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, -zmin - sz * 0.28))
    F.couper_sol(bm)
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    F.aretes_vives(bm, 20)
    return F.objet_depuis_bm(bm, nom, [mats["roche"]])


# ---------------------------------------------------------------- tronc ----
def tronc(nom, mats, graine):
    rng = random.Random(graine)
    bm = bmesh.new()
    pts = [Vector((-1.9, 0.0, 0.40)), Vector((-0.6, 0.12, 0.44)), Vector((0.8, -0.1, 0.41)),
           Vector((1.9, 0.05, 0.34))]
    rr = [0.42, 0.44, 0.40, 0.31]
    for a, b, r0, r1 in zip(pts, pts[1:], rr, rr[1:]):
        cyl(bm, rng, a, b, r0, r1, n=12, segs=3, mat=0, jit=0.12, bout=0.0)
    # souches de branches
    for (x, y, dy, L) in ((-0.8, 0.28, 1.0, 0.7), (0.9, -0.22, -1.0, 0.55), (0.1, 0.3, 0.6, 0.45)):
        p0 = Vector((x, y * 0.6, 0.45))
        d = Vector((rng.uniform(-0.15, 0.2), dy, rng.uniform(0.25, 0.7))).normalized()
        cyl(bm, rng, p0, p0 + d * L, 0.11, 0.06, n=6, segs=1, mat=0, jit=0.1, pointe=True)
    finir(bm, angle=42)
    return F.objet_depuis_bm(bm, nom, [mats["bois"]])


# ---------------------------------------------------------------- tout -----
def construire_tout(mats):
    m_rochers = {"roche": mats["roche"], "lave": mats["roche"], "pilier": mats["ruine"]}
    ob = []
    ob.append(glace("glace_a", mats, 7, [
        (0.0, 0.0, 0.62, 5.2, 0.03, 0.02, 6),
        (0.75, 0.25, 0.42, 3.7, 0.18, 0.05, 6),
        (-0.55, 0.6, 0.38, 3.0, -0.14, 0.2, 5),
        (-0.7, -0.45, 0.4, 3.9, -0.2, -0.06, 6),
        (0.3, -0.75, 0.33, 2.4, 0.08, -0.22, 5),
        (1.2, -0.35, 0.27, 1.6, 0.4, -0.1, 5),
        (-1.25, 0.15, 0.25, 1.2, -0.5, 0.05, 5),
        (0.15, 1.0, 0.22, 1.0, 0.1, 0.5, 5),
    ], (1.5, 1.3, 0.3)))
    ob.append(glace("glace_b", mats, 19, [
        (-0.9, 0.1, 0.46, 3.4, -0.28, 0.05, 6),
        (0.0, 0.2, 0.5, 4.4, 0.04, 0.06, 6),
        (0.95, -0.05, 0.4, 3.0, 0.3, -0.04, 6),
        (0.1, -0.7, 0.3, 1.8, 0.1, -0.35, 5),
        (-0.45, 0.8, 0.26, 1.4, -0.1, 0.45, 5),
        (1.5, 0.5, 0.2, 0.9, 0.5, 0.2, 5),
    ], (1.6, 1.0, 0.25)))
    ob.append(sapin("sapin_a", mats, 3, 6.8, 2.15, 7, 14, (0.4, 0.15)))
    ob.append(sapin("sapin_b", mats, 8, 5.4, 1.85, 7, 14, (-0.3, 0.25)))
    ob.append(rocher("roche_a", m_rochers, 31, 1.5, 1.15, 1.0))
    ob.append(rocher("roche_b", m_rochers, 47, 0.95, 0.75, 0.7, 8))
    ob.append(F.roche("roche_c", m_rochers, 53, 0, 0, 0,
                      multi=[(-0.3, 0.05, 0.4, 0.5, 0.36), (0.35, -0.12, 1.4, 0.4, 0.45),
                             (0.05, 0.45, 2.4, 0.3, 0.24)]))
    ob.append(F.pilier("ruine_a", {"pilier": mats["ruine"]}, 5, [1.1, 1.15, 0.85],
                       penche_deg=6, casse=0.5, couche=True))
    ob.append(tronc("tronc_a", mats, 4))
    return ob
