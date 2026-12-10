# -*- coding: utf-8 -*-
"""Geometrie procedurale du kit PLAGE (bmesh). Metres, Z en haut, graines fixes.

Principe : toutes les faces sont orientees explicitement (parametre `want` =
direction vers l'exterieur), donc pas de recalcul de normales hasardeux sur
les feuilles et les toiles (surfaces minces a double face reelle).
Indices de matieres (par objet) : voir la liste passee a objet_depuis_bm.
"""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix, noise
import formes as FV

TAU = math.tau
ZUP = Vector((0, 0, 1))


# ---------------------------------------------------------------- outils ----
def face(bm, vs, want, mat=0):
    p0, p1, p2 = vs[0].co, vs[1].co, vs[2].co
    n = (p1 - p0).cross(p2 - p0)
    if n.dot(want) < 0:
        vs = vs[::-1]
    try:
        f = bm.faces.new(vs)
    except ValueError:
        return None
    f.material_index = mat
    return f


def slab(bm, o, i, mat=0, bords=True):
    """Plaque mince : grille exterieure o[r][j] et grille interieure i[r][j]."""
    R, C = len(o), len(o[0])
    vo = [[bm.verts.new(p) for p in r] for r in o]
    vi = [[bm.verts.new(p) for p in r] for r in i]
    for r in range(R - 1):
        for j in range(C - 1):
            c = (o[r][j] + o[r + 1][j + 1]) / 2 - (i[r][j] + i[r + 1][j + 1]) / 2
            face(bm, [vo[r][j], vo[r][j + 1], vo[r + 1][j + 1], vo[r + 1][j]], c, mat)
            face(bm, [vi[r][j], vi[r][j + 1], vi[r + 1][j + 1], vi[r + 1][j]], -c, mat)
    if bords:
        for j in range(C - 1):
            face(bm, [vo[0][j], vo[0][j + 1], vi[0][j + 1], vi[0][j]], o[0][j] - o[1][j], mat)
            face(bm, [vo[R - 1][j], vo[R - 1][j + 1], vi[R - 1][j + 1], vi[R - 1][j]],
                 o[R - 1][j] - o[R - 2][j], mat)
        for r in range(R - 1):
            face(bm, [vo[r][0], vo[r + 1][0], vi[r + 1][0], vi[r][0]], o[r][0] - o[r][1], mat)
            face(bm, [vo[r][C - 1], vo[r + 1][C - 1], vi[r + 1][C - 1], vi[r][C - 1]],
                 o[r][C - 1] - o[r][C - 2], mat)


def box(bm, c, ex, ey, ez, mat=0):
    """Boite centree en c, demi-axes ex, ey, ez (vecteurs)."""
    axes = (ex, ey, ez)
    vs = {}
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1):
                vs[(sx, sy, sz)] = bm.verts.new(c + ex * sx + ey * sy + ez * sz)
    cyc = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    for ax in range(3):
        o1, o2 = [a for a in range(3) if a != ax]
        for s in (-1, 1):
            quad = []
            for (p, q) in cyc:
                k = [0, 0, 0]
                k[ax], k[o1], k[o2] = s, p, q
                quad.append(vs[tuple(k)])
            face(bm, quad, axes[ax] * s, mat)


def tube(bm, pts, radii, n=8, mat=0, caps=(False, True), rot=0.0, squash=(1.0, 1.0),
         jit=None, loop=False):
    """Tube le long d'une courbe (transport parallele). Renvoie les anneaux."""
    pts = [Vector(p) for p in pts]
    m = len(pts)
    T = []
    for k in range(m):
        if loop:
            a, b = pts[(k - 1) % m], pts[(k + 1) % m]
        else:
            a, b = pts[max(k - 1, 0)], pts[min(k + 1, m - 1)]
        T.append((b - a).normalized())
    ref = Vector((0, 0, 1)) if abs(T[0].z) < 0.9 else Vector((1, 0, 0))
    u = T[0].cross(ref).normalized()
    v = T[0].cross(u)
    rings = []
    for k in range(m):
        if k > 0:
            u = (u - T[k] * u.dot(T[k])).normalized()
            v = T[k].cross(u)
        ring = []
        for i in range(n):
            a = rot + i * TAU / n
            r = radii[k] * (jit(k, i) if jit else 1.0)
            ring.append(bm.verts.new(pts[k] + (u * math.cos(a) * squash[0] +
                                               v * math.sin(a) * squash[1]) * r))
        rings.append(ring)
    segs = list(range(m - 1)) + ([m - 1] if loop else [])
    for k in segs:
        a, b = rings[k], rings[(k + 1) % m]
        for i in range(n):
            j = (i + 1) % n
            face(bm, [a[i], a[j], b[j], b[i]], a[i].co - pts[k], mat)
    if not loop:
        if caps[0]:
            face(bm, rings[0][::-1], -T[0], mat)
        if caps[1]:
            face(bm, rings[-1], T[-1], mat)
    return rings, T


def mound(bm, cx, cy, rx, ry, h, mat, rng, seg=12, rings=3, rot=0.0):
    """Petit monticule de sable : bord pose au sol (z = 0,003)."""
    c = bm.verts.new((cx, cy, h))
    prev = None
    ring_v = []
    for k in range(1, rings + 1):
        f = k / rings
        rr = []
        for i in range(seg):
            a = i * TAU / seg + rng.uniform(-0.08, 0.08) + rot
            rad = f * rng.uniform(0.9, 1.08)
            z = h * (1 - f ** 2.2) * rng.uniform(0.85, 1.1) if k < rings else 0.003
            rr.append(bm.verts.new((cx + math.cos(a) * rx * rad, cy + math.sin(a) * ry * rad, z)))
        ring_v.append(rr)
    for i in range(seg):
        j = (i + 1) % seg
        face(bm, [c, ring_v[0][i], ring_v[0][j]], ZUP, mat)
    for k in range(rings - 1):
        for i in range(seg):
            j = (i + 1) % seg
            face(bm, [ring_v[k][i], ring_v[k + 1][i], ring_v[k + 1][j], ring_v[k][j]], ZUP, mat)


def finir(bm, nom, mats, angle=28, couper=True, recalc=False):
    if couper:
        FV.couper_sol(bm)
    if recalc:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    FV.aretes_vives(bm, angle)
    return FV.objet_depuis_bm(bm, nom, mats)


def rot3(ax, ang):
    return Matrix.Rotation(ang, 3, ax)


# --------------------------------------------------------------- palmiers ---
def feuille(bm, base, az, L, e, dr, W, mat, C=9, epais=0.03, zig=True):
    """Palme : fine lame en V (nervure en haut), double face reelle, bord denteles."""
    R = Vector((math.cos(az), math.sin(az), 0))
    S0 = Vector((-math.sin(az), math.cos(az), 0))
    cs = []
    for j in range(C):
        t = j / (C - 1)
        cs.append(base + R * (L * t * (1 - 0.2 * t)) + Vector((0, 0, e * L * t - dr * L * t * t)))
    o = [[], [], []]
    i = [[], [], []]
    for j in range(C):
        t = j / (C - 1)
        T = (cs[min(j + 1, C - 1)] - cs[max(j - 1, 0)]).normalized()
        S = (S0 - T * S0.dot(T)).normalized()
        N = T.cross(S)
        prof = max(0.10, math.sin(math.pi * min(t * 1.04, 1.0) ** 0.8) ** 0.9)
        w = W * prof * (0.55 if (zig and j % 2 == 1 and j < C - 1) else 1.0)
        fold = 0.38 * w + 0.05 * t
        for r, (sg, dz) in enumerate(((1, -fold), (0, 0.0), (-1, -fold))):
            p = cs[j] + S * (w * sg) + N * dz
            o[r].append(p)
            i[r].append(p - N * epais)
    slab(bm, o, i, mat, bords=False)


def palmier(nom, mats, graine, ht, lx, lz, nfr, lfr, larg, secs=0, noix=4, r0=0.27):
    """mats = [tronc, feuille, feuille seche, noix]"""
    rng = random.Random(graine)
    bm = bmesh.new()
    NN = 8

    def P(f):
        return Vector((lx * f * f + 0.18 * math.sin(f * 3.4), lz * f * f + 0.12 * math.sin(f * 2.6 + 1),
                       ht * f))

    pts, rad = [], []
    for k in range(-1, 2 * NN + 1):
        f = max(k, 0) / (2 * NN) if k >= 0 else -0.02
        p = P(f)
        if k < 0:
            p = Vector((p.x, p.y, -0.35))
        r = (r0 - 0.095 * f) * (1 + 0.55 * math.exp(-f * 11))
        r *= (1.07 if k % 2 == 0 else 0.93) if k > 0 else 1.0
        pts.append(p)
        rad.append(r)
    tube(bm, pts, rad, n=8, mat=mats and 0, caps=(False, True), rot=0.2,
         jit=lambda k, i: 1.0 + 0.04 * math.sin(k * 2.1 + i * 1.7))
    top = P(1.0)
    # palmes vertes (en couronne, retombantes)
    for j in range(nfr):
        a = j / nfr * TAU + rng.uniform(-0.22, 0.22)
        L = rng.uniform(*lfr)
        e = rng.uniform(0.22, 0.5) if j % 3 else rng.uniform(0.5, 0.8)
        dr = rng.uniform(0.55, 0.95) if j % 3 else rng.uniform(0.6, 0.8)
        feuille(bm, top + Vector((0, 0, rng.uniform(-0.05, 0.05))), a, L, e, dr,
                larg * rng.uniform(0.9, 1.12), 1)
    # jeune pousse dressee au centre
    feuille(bm, top, rng.uniform(0, TAU), lfr[0] * 0.62, 1.05, 0.5, larg * 0.6, 1, C=6)
    # palmes seches qui pendent sous la couronne
    for j in range(secs):
        a = rng.uniform(0, TAU)
        feuille(bm, top - Vector((0, 0, 0.12)), a, lfr[0] * 0.95, -0.05, 0.8,
                larg * 0.55, 2, C=7)
    # noix de coco
    for j in range(noix):
        a = j / max(noix, 1) * TAU + 0.5
        c = top + Vector((math.cos(a) * 0.2, math.sin(a) * 0.2, -0.3 - 0.05 * (j % 2)))
        tube(bm, [c + Vector((0, 0, 0.14)), c + Vector((0, 0, 0.05)), c - Vector((0, 0, 0.05)),
                  c - Vector((0, 0, 0.14))], [0.025, 0.13, 0.13, 0.025], n=6, mat=3,
             caps=(True, True))
    return finir(bm, nom, mats, angle=45)


# ------------------------------------------------------------ epave coque ---
LONG = 5.0


def hull_pt(s, u, side):
    b = 1.25 * (1 - s ** 2.4) ** 0.7
    zg = 1.7 + 1.1 * s ** 2.5
    zk = 1.5 * s ** 4
    return Vector((LONG * s, side * b * max(u, 0.0) ** 0.55, zk + (zg - zk) * u))


def hull_n(s, u, side):
    e = 0.01
    a = hull_pt(min(s + e, 1), u, side) - hull_pt(max(s - e, 0), u, side)
    b = hull_pt(s, min(u + e, 1), side) - hull_pt(s, max(u - e, 0), side)
    n = a.cross(b).normalized()
    p = hull_pt(s, u, side)
    zg = 1.7 + 1.1 * s ** 2.5
    zk = 1.5 * s ** 4
    w = p - Vector((p.x, 0, zk + 0.6 * (zg - zk)))
    return n if n.dot(w) >= 0 else -n


def epave_a(nom, mats, graine):
    """mats = [bois a, bois b, bois c, sable]. Proue d'un petit bateau couche."""
    rng = random.Random(graine)
    bm = bmesh.new()
    M = (Matrix.Translation((0, 0, -0.78)) @ Matrix.Rotation(-0.1, 4, 'Y')
         @ Matrix.Rotation(0.4, 4, 'X'))
    M3 = M.to_3x3()
    UE = [0, .15, .30, .44, .58, .72, .86, 1.0]
    s_top = {}
    for side in (1, -1):
        for k in range(7):
            base_start = rng.uniform(0.0, 0.16) + (k / 6.0) * rng.uniform(0.0, 0.55)
            if side == -1:
                base_start *= 0.75
            sl, sh = base_start, base_start + rng.uniform(-0.07, 0.07)
            sl, sh = max(sl, 0.0), max(sh, 0.0)
            if k == 6:
                s_top[side] = min(sl, sh)
            ro, ri = [], []
            for r, (u, s0) in enumerate(((UE[k], sl), (UE[k + 1], sh))):
                a, b = [], []
                for j in range(7):
                    s = s0 + (0.965 - s0) * j / 6
                    P = hull_pt(s, u, side)
                    n = hull_n(s, u, side)
                    off = 0.028 * (k % 2)
                    a.append(M @ (P + n * off))
                    b.append(M @ (P + n * (off - 0.065)))
                ro.append(a)
                ri.append(b)
            if max(p.z for row in ro for p in row) < 0.06:
                continue
            slab(bm, ro, ri, mat=(k + (side > 0)) % 3)
    # quille / etrave
    stem = [M @ hull_pt(s, 0, 1) for s in (0.5, 0.68, 0.82, 0.92, 0.97)]
    stem += [M @ Vector((LONG * 0.985, 0, 1.95)), M @ Vector((LONG * 0.99, 0, 2.45)),
             M @ Vector((LONG * 0.99, 0, 2.82))]
    tube(bm, stem, [0.11] * len(stem), n=4, mat=2, rot=math.pi / 4, caps=(False, True),
         squash=(1.0, 1.1))
    # lisses de bastingage
    for side in (1, -1):
        s0 = max(s_top[side], 0.1)
        ss = [s0 + (0.95 - s0) * j / 6 for j in range(7)]
        pts = [M @ (hull_pt(s, 1.0, side) + Vector((0, 0, 0.03))) for s in ss]
        tube(bm, pts, [0.075] * 7, n=4, mat=0, rot=math.pi / 4, caps=(True, True))
    # membrures (cotes interieures), certaines cassees cote haut
    for s, cut in ((0.13, 0.5), (0.30, 0.75), (0.47, 0.3), (0.64, 1.0), (0.80, 0.6)):
        pts = []
        for t in (-1, -.75, -.5, -.3, -.12, 0, .12, .3, .5, .75, 1):
            if t > cut:
                continue
            u = abs(t)
            P = hull_pt(s, u, 1 if t >= 0 else -1)
            zc = 1.5 * s ** 4 + 0.6 * ((1.7 + 1.1 * s ** 2.5) - 1.5 * s ** 4)
            inward = (Vector((P.x, 0, zc)) - P).normalized() * 0.115
            pts.append(M @ (P + inward))
        if len(pts) > 2:
            tube(bm, pts, [0.065] * len(pts), n=4, mat=2, rot=math.pi / 4, caps=(True, True))
    # bancs
    for s, part in ((0.4, 1.0), (0.64, 0.5)):
        b = 1.25 * (1 - s ** 2.4) ** 0.7
        yv = b * 0.55 ** 0.55 * 0.92
        zc = 1.5 * s ** 4 + 0.55 * ((1.7 + 1.1 * s ** 2.5) - 1.5 * s ** 4)
        cy = -yv * (1 - part) if part < 1 else 0.0
        box(bm, M @ Vector((LONG * s, cy, zc)), M3 @ Vector((0, yv * part, 0)),
            M3 @ Vector((0.15, 0, 0)), M3 @ Vector((0, 0, 0.03)), mat=1)
    # sable pousse dans la coque et autour
    mound(bm, 2.3, 0.0, 3.3, 1.8, 0.3, 3, rng, seg=14, rings=3)
    mound(bm, 0.4, -0.5, 1.5, 1.1, 0.4, 3, rng, seg=9, rings=2)
    return finir(bm, nom, mats, angle=30)


# ---------------------------------------------------------- epave : mat -----
def epave_b(nom, mats, graine):
    """mats = [bois a, bois b, sable, voile, corde]. Mat casse, voile en lambeaux."""
    rng = random.Random(graine)
    bm = bmesh.new()
    lean = Vector((0.36, 0.1, 1)).normalized()
    H = 5.6
    base0 = Vector((0, 0, -0.45))
    NP = 11
    pts = [base0 + lean * (H * k / (NP - 1)) for k in range(NP)]
    rad = [0.2 - 0.075 * (k / (NP - 1)) + (0.012 if k % 2 else 0) for k in range(NP)]
    rings, T = tube(bm, pts, rad, n=8, mat=0, caps=(False, True), rot=0.2,
                    jit=lambda k, i: 1.0 + 0.05 * math.sin(k * 1.9 + i * 2.3))
    for i, v in enumerate(rings[-1]):
        v.co += lean * (0.3 * (1 if i % 2 else -0.4) * rng.uniform(0.3, 1.0) + 0.1)
    # echardes au sommet casse
    top = pts[-1]
    for a in (0.5, 2.7, 4.4):
        d = Vector((math.cos(a), math.sin(a), 0)) * 0.05
        tube(bm, [top + d - lean * 0.15, top + d + lean * 0.25, top + d * 0.2 + lean * 0.6],
             [0.045, 0.03, 0.006], n=3, mat=0, caps=(False, False))
    # vergue (traverse) glissee, cassee a un bout
    m = pts[7]
    dy = Vector((-0.3, 1, 0)).normalized()
    d = (dy + Vector((0, 0, -0.33))).normalized()
    yard = [m + d * (-1.45 + 3.4 * k / 5) + Vector((0.12, 0, 0.0)) for k in range(6)]
    tube(bm, yard, [0.075, 0.07, 0.065, 0.06, 0.055, 0.045], n=6, mat=0, caps=(True, True))
    # voile roulee le long de la vergue, avec ligatures
    lo = []
    for k in range(10):
        t = k / 9
        p = m + d * (-1.2 + 2.75 * t) + Vector((0.12, 0, -0.16 - 0.13 * math.sin(math.pi * t)))
        lo.append(p)
    tube(bm, lo, [0.2 * (0.95 + 0.1 * rng.random()) * (0.55 + 0.45 * math.sin(math.pi * (k + 0.3) / 10.0))
                  for k in range(10)], n=8, mat=3, caps=(True, True))
    for k in (2, 5, 7):
        p, q = lo[k], lo[k] + d * 0.05
        rr = 0.2 * (0.55 + 0.45 * math.sin(math.pi * (k + 0.3) / 10.0)) + 0.025
        tube(bm, [p, q], [rr, rr], n=8, mat=4, caps=(False, False))
    # lambeau de toile qui pend
    nrm = d.cross(ZUP).normalized()
    C, Rr = 7, 4
    o = [[] for _ in range(Rr)]
    i_ = [[] for _ in range(Rr)]
    for j in range(C):
        t = 0.12 + 0.84 * j / (C - 1)
        top_p = m + d * (-1.2 + 2.75 * t) + Vector((0.12, 0, -0.26 - 0.1 * math.sin(math.pi * t)))
        ln = 2.1 * (0.55 + 0.45 * math.sin(math.pi * (j + 0.4) / C)) * rng.uniform(0.75, 1.1)
        if j == C - 1:
            ln *= 0.5
        for r in range(Rr):
            v = r / (Rr - 1)
            vv = v + (0.06 if r == Rr - 1 else 0)
            p = top_p + Vector((0, 0, -ln * vv)) + nrm * (0.14 * math.sin(j * 1.3 + r * 1.9) * v)
            p.z = max(p.z, 0.06)
            o[r].append(p)
            i_[r].append(p - nrm * 0.022)
    slab(bm, o, i_, mat=3, bords=True)
    # corde
    rp = [top - lean * 0.2, top + Vector((0.3, -0.35, -0.5)), Vector((0.8, -0.8, 2.4)),
          Vector((1.25, -1.35, 1.5)), Vector((1.7, -1.7, 0.7)), Vector((2.15, -1.95, 0.25)),
          Vector((2.7, -2.0, 0.05)), Vector((3.1, -1.7, 0.05)), Vector((3.2, -1.3, 0.05))]
    tube(bm, rp, [0.05] * len(rp), n=4, mat=4, caps=(True, True), rot=math.pi / 4)
    # restes de pont autour du pied
    for k, (a, ln, dz) in enumerate(((0.3, 0.8, 0.05), (1.5, 0.65, 0.09), (2.5, 0.9, 0.04),
                                     (3.7, 0.6, 0.08), (4.8, 0.75, 0.05))):
        c = Vector((math.cos(a) * 0.55, math.sin(a) * 0.55, dz))
        r3 = rot3('Z', a + 1.57 + rng.uniform(-0.3, 0.3)) @ rot3('Y', rng.uniform(-0.14, 0.14))
        box(bm, c, r3 @ Vector((ln * 0.5, 0, 0)), r3 @ Vector((0, 0.085, 0)),
            r3 @ Vector((0, 0, 0.032)), mat=k % 2)
    mound(bm, 0, 0, 1.25, 1.15, 0.26, 2, rng, seg=10, rings=2)
    return finir(bm, nom, mats, angle=30)


# ---------------------------------------------------------- caisse / tonneau
def caisse_a(nom, mats, graine):
    """mats = [bois a, bois b, sable]"""
    rng = random.Random(graine)
    bm = bmesh.new()
    sx, sy, h = 0.5, 0.4, 0.75
    pa = 0.07
    for (x, y) in ((1, 1), (-1, 1), (-1, -1), (1, -1)):
        box(bm, Vector((x * (sx - pa), y * (sy - pa), h / 2)), Vector((pa, 0, 0)),
            Vector((0, pa, 0)), Vector((0, 0, h / 2)), mat=1)
    zs = (0.14, 0.375, 0.61)
    for z in zs:
        for y in (1, -1):
            box(bm, Vector((0, y * (sy - 0.015), z)), Vector((sx - 0.02, 0, 0)),
                Vector((0, 0.022, 0)), Vector((0, 0, 0.1)), mat=rng.randrange(2))
        for x in (1, -1):
            box(bm, Vector((x * (sx - 0.015), 0, z)), Vector((0.022, 0, 0)),
                Vector((0, sy - 0.02, 0)), Vector((0, 0, 0.1)), mat=rng.randrange(2))
    # planche en diagonale sur la face avant
    ang = math.atan2(0.55, 0.9)
    r3 = rot3('Y', -ang)
    box(bm, Vector((0, -sy - 0.015, 0.375)), r3 @ Vector((0.52, 0, 0)), Vector((0, 0.016, 0)),
        r3 @ Vector((0, 0, 0.065)), mat=1)
    # dessus : planches, une manquante, une de travers
    for k, x in enumerate((-0.34, -0.11, 0.12, 0.35)):
        if k == 2:
            continue
        zl = h + 0.02
        r3 = rot3('Z', 0.12) if k == 3 else Matrix.Identity(3)
        box(bm, Vector((x, 0.0, zl)), r3 @ Vector((0.1, 0, 0)), r3 @ Vector((0, sy + 0.02, 0)),
            Vector((0, 0, 0.022)), mat=k % 2)
    # planche tombee a cote
    r3 = rot3('Z', 0.9) @ rot3('Y', 0.1)
    box(bm, Vector((0.95, -0.6, 0.05)), r3 @ Vector((0.45, 0, 0)), r3 @ Vector((0, 0.1, 0)),
        Vector((0, 0, 0.022)), mat=0)
    # pose : inclinee, a moitie enfoncee
    R = rot3('Z', 0.45) @ rot3('Y', 0.1) @ rot3('X', 0.16)
    for v in bm.verts:
        v.co = R @ v.co + Vector((0, 0, -0.2))
    mound(bm, 0, -0.1, 0.95, 0.85, 0.12, 2, rng, seg=10, rings=2)
    return finir(bm, nom, mats, angle=35)


def tonneau_a(nom, mats, graine):
    """mats = [bois a, bois b, cerclage rouille, sable]"""
    rng = random.Random(graine)
    bm = bmesh.new()
    H = 0.95

    def rr(t):
        return 0.3 + 0.075 * math.sin(math.pi * t) ** 0.8

    ts = [0, 0.025, 0.12, 0.27, 0.42, 0.5, 0.58, 0.73, 0.88, 0.975, 1.0]
    pts = [Vector((0, 0, H * t)) for t in ts]
    rad = [rr(t) * (0.93 if t in (0, 1.0) else 1.0) for t in ts]
    tube(bm, pts, rad, n=12, mat=0, caps=(True, True), rot=0.13,
         jit=lambda k, i: 1.0 + (0.02 if i % 2 else 0.0) + (0.025 * math.sin(i * 5.1 + k) if k % 3 == 1 else 0.0))
    for t in (0.1, 0.26, 0.74, 0.9):
        z = H * t
        r = rr(t) + 0.02
        tube(bm, [Vector((0, 0, z - 0.03)), Vector((0, 0, z)), Vector((0, 0, z + 0.03))],
             [r - 0.004, r + 0.018, r - 0.004], n=12, mat=2, rot=0.13, caps=(False, False))
    # cerclage tombe dans le sable
    ang = [i * TAU / 10 for i in range(10)]
    hoop = [Vector((0.95 + math.cos(a) * 0.3, -0.7 + math.sin(a) * 0.3, 0.04)) for a in ang]
    R = rot3('Z', 0.4)
    tube(bm, hoop, [0.03] * 10, n=4, mat=2, rot=math.pi / 4, loop=True)
    # pose : incline, enfonce
    Rb = rot3('X', 0.2) @ rot3('Y', -0.12)
    for v in bm.verts[:]:
        if v.co.x < 0.5 and v.co.y > -0.45:
            v.co = Rb @ v.co + Vector((0, 0, -0.18))
    mound(bm, 0, 0.05, 0.8, 0.7, 0.1, 3, rng, seg=10, rings=2)
    return finir(bm, nom, mats, angle=24)


# ---------------------------------------------------------------- tronc -----
def tronc_a(nom, mats, graine):
    """mats = [bois blanchi, sable]"""
    rng = random.Random(graine)
    bm = bmesh.new()
    NP = 13
    L = 3.5
    pts = [Vector((L * k / (NP - 1), 0.1 * math.sin(k * 0.6), 0.27 + 0.05 * math.sin(k * 0.45)))
           for k in range(NP)]
    rad = [(0.3 - 0.07 * k / (NP - 1)) * (1.0 + 0.06 * math.sin(k * 2.7)) for k in range(NP)]
    rings, T = tube(bm, pts, rad, n=8, mat=0, caps=(True, False), rot=0.2,
                    jit=lambda k, i: 1.0 + 0.07 * math.sin(i * 3.3 + k * 1.3))
    for i, v in enumerate(rings[-1]):
        v.co.x += (0.22 if i % 2 else -0.05)
    bm.faces.new(rings[-1][::-1]).material_index = 0
    # racines du bout renverse
    for k, (a, ln) in enumerate(((0.4, 0.6), (1.9, 0.5), (3.3, 0.65), (4.8, 0.45))):
        d = Vector((-0.6, math.cos(a), math.sin(a) * 0.55)).normalized()
        p0 = pts[0] + Vector((0.05, math.cos(a) * 0.12, math.sin(a) * 0.1))
        p1 = p0 + d * ln * 0.55 + Vector((0, 0, -0.05))
        p2 = p0 + d * ln + Vector((0, 0, -0.12))
        tube(bm, [p0, p1, p2], [0.12, 0.08, 0.03], n=5, mat=0, caps=(False, True))
    # moignon de branche
    tube(bm, [pts[5] + Vector((0, 0, 0.2)), pts[5] + Vector((0.08, 0.1, 0.5)),
              pts[5] + Vector((0.12, 0.16, 0.78))], [0.085, 0.065, 0.045], n=5, mat=0,
         caps=(False, True))
    mound(bm, 1.5, 0.0, 2.3, 0.6, 0.1, 1, rng, seg=12, rings=2)
    return finir(bm, nom, mats, angle=34)


# ---------------------------------------------------------------- roches ----
def roche_lisse(nom, mats, graine, sx, sy, sz, bruit=0.3, strates=0.05, ico=3,
                enfoncer=0.22, petit=None):
    """Roche usee par les vagues : ellipsoide bosselee, strates, base enterree."""
    rng = random.Random(graine)
    off = Vector((rng.uniform(0, 50), rng.uniform(0, 50), rng.uniform(0, 50)))
    bm = bmesh.new()

    def un(bm, sx, sy, sz, off, bruit, ox=0, oy=0, oz=0):
        r = bmesh.ops.create_icosphere(bm, subdivisions=ico, radius=1.0)
        vs = [v for v in r["verts"]]
        for v in vs:
            p = v.co.copy()
            k = (1 + bruit * noise.noise(p * 1.25 + off) + 0.4 * bruit * noise.noise(p * 2.9 + off * 2)
                 + strates * math.sin(p.z * 9.0 + 1.0))
            q = Vector((p.x * sx * k, p.y * sy * k, p.z * sz * k))
            if q.z < -0.25 * sz:  # fond aplati
                q.z = -0.25 * sz - (q.z + 0.25 * sz) * 0.15
            # haut un peu aplati et surplomb leger
            q.x += 0.1 * sx * p.z * noise.noise(off)
            v.co = q + Vector((ox, oy, oz))
        return vs

    un(bm, sx, sy, sz, off, bruit)
    if petit:
        px, py, s2 = petit
        un(bm, s2 * 1.2, s2, s2 * 0.8, off + Vector((9, 3, 1)), bruit, px, py, -0.1 * sz)
    zmin = min(v.co.z for v in bm.verts)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, -zmin - enfoncer * sz * 1.6))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return finir(bm, nom, mats, angle=40, recalc=True)
