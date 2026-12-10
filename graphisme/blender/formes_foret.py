# -*- coding: utf-8 -*-
"""Geometrie + materiaux de cuisson du kit FORET (Blender 5.3, Z en haut, metres).

Reutilise les outils du kit volcan (formes.py : anneaux, aretes_vives...) sans
les modifier. Graines fixes : resultat reproductible.
"""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix, noise
import formes as fv      # kit volcan (lecture seule)
import matieres as mv    # kit volcan (lecture seule) : classe Arbre = cablage de noeuds

TAU = math.tau


# ============================================================ outils ========
def ajouter(bm, b2):
    """Fusionne le bmesh b2 dans bm (garde matieres et coutures)."""
    me = bpy.data.meshes.new("tmp")
    b2.to_mesh(me)
    b2.free()
    bm.from_mesh(me)
    bpy.data.meshes.remove(me)


def bruiter(bm, amp, freq, graine, zmin=0.05):
    off = Vector((graine * 7.31, graine * 3.17, graine * 1.73))
    for v in bm.verts:
        p = v.co * freq + off
        d = Vector((noise.noise(p), noise.noise(p + Vector((31.4, 0, 0))),
                    noise.noise(p + Vector((0, 17.7, 5.0)))))
        if v.co.z < zmin:
            d.z = 0.0
        v.co += d * amp


def finir(bm, ang=28):
    fv.couper_sol(bm)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    fv.aretes_vives(bm, ang)
    return bm


def pt(i, N, e, sx, sy, flute=0.0):
    a = i * TAU / N
    c, s = math.cos(a), math.sin(a)
    k = (abs(c) ** e + abs(s) ** e) ** (-1.0 / e)
    f = 1.0 - flute * (i % 2)
    return c * k * sx * f, s * k * sy * f


def ferme_fond(bm):
    bord = [e for e in bm.edges if e.is_boundary]
    if bord:
        bmesh.ops.holes_fill(bm, edges=bord)


# ==================================================== colonnes / piles ======
def pile(bm, rng, cx, cy, sx, sy, e, N, flute, blocs, socle=True, bandes=(),
         chap=False, casse=0.0, lean=0.0, z0=0.0, base_k=1.0):
    """Pile de blocs (fut rond cannele ou pilier carre) : socle a degres,
    joints creux, decalages entre blocs, bandes gravees, chapiteau, sommet brise."""
    rings = []
    dec = [0.0, 0.0, 0.0]
    pivot = 0.5
    L = Matrix.Rotation(math.radians(lean), 3, 'Y')

    def A(z, k=1.0, ee=None, fl=None, dz=None, ec=None):
        ee = e if ee is None else ee
        fl = flute if fl is None else fl
        cr, sr = math.cos(dec[2]), math.sin(dec[2])
        pts = []
        for i in range(N):
            x, y = pt(i, N, ee, sx * k, sy * k, fl)
            if ec and i in ec:
                x *= ec[i]; y *= ec[i]
            x, y = x * cr - y * sr + dec[0] + cx, x * sr + y * cr + dec[1] + cy
            p = Vector((x, y, z0 + z + (dz[i] if dz else 0.0)))
            if lean and z > pivot:
                p = L @ (p - Vector((cx, cy, z0 + pivot))) + Vector((cx, cy, z0 + pivot))
            pts.append(p)
        return pts

    z = 0.0
    if socle:
        kk = 1.6 * base_k
        rings += [A(0, kk, 8, 0), A(0.26, kk, 8, 0), A(0.29, kk * 0.94, 8, 0),
                  A(0.31, kk * 0.84, 8, 0), A(0.5, kk * 0.84, 8, 0),
                  A(0.53, kk * 0.74, 8, 0), A(0.55, kk * 0.72, 8, 0),
                  A(0.55, 1.16, 2.4, 0), A(0.62, 1.12, 2.0, 0), A(0.72, 1.0, e, 0)]
        z = 0.72
    else:
        rings += [A(0, 1.12 * base_k), A(0.12, 1.12 * base_k), A(0.16, 1.0)]
        z = 0.16
    for bi, hb in enumerate(blocs):
        zz0 = z
        if bi in bandes and hb > 0.7:
            for zb in (zz0 + hb * 0.2,):
                rings += [A(zb - 0.03), A(zb - 0.015, 1.07, fl=0), A(zb + 0.1, 1.07, fl=0),
                          A(zb + 0.115)]
            zc = zz0 + hb * 0.62
            rings += [A(zc - 0.02), A(zc, 0.93), A(zc + 0.06, 0.93), A(zc + 0.08)]
        z = zz0 + hb
        if bi < len(blocs) - 1:
            ec = {rng.randrange(N): rng.uniform(0.85, 0.92) for _ in range(2)}
            rings += [A(z - 0.05, 1.0, ec=ec), A(z - 0.01, 0.92)]
            dec = [dec[0] + rng.uniform(-0.03, 0.03), dec[1] + rng.uniform(-0.03, 0.03),
                   dec[2] + rng.uniform(-0.06, 0.06)]
            rings += [A(z + 0.01, 0.92), A(z + 0.05, 1.0, ec={rng.randrange(N): 0.9})]
    ktop, etop = 1.0, e
    if chap:
        rings += [A(z), A(z + 0.02, 0.88, 2, 0), A(z + 0.16, 1.0, 2, 0),
                  A(z + 0.4, 1.38, 3, 0), A(z + 0.44, 1.52, 8, 0), A(z + 0.68, 1.52, 8, 0)]
        z += 0.68
        ktop, etop = 1.52, 8
    # sommet brise
    dirp = rng.uniform(0, TAU)
    dx, dy = math.cos(dirp), math.sin(dirp)
    dz = []
    for i in range(N):
        x, y = pt(i, N, etop, 1.0, 1.0, 0)
        dz.append(casse * (x * dx + y * dy) + rng.uniform(-0.1, 0.06) * (0.3 + casse * 2))
    if casse > 0:
        i0 = rng.randrange(N)
        dz[i0] -= 0.3 * casse * 2
        dz[(i0 + 1) % N] -= 0.15 * casse * 2
        lim = min(0.65, hb_last(blocs) * 0.5)
        dz = [max(d, -lim) for d in dz]
    haut = A(z, ktop, etop, 0 if chap else None, dz=dz)
    cxm = sum(p.x for p in haut) / N
    cym = sum(p.y for p in haut) / N
    inter = [Vector((cxm + (p.x - cxm) * 0.55, cym + (p.y - cym) * 0.55,
                     p.z + rng.uniform(-0.04, 0.12) * (0.3 + casse * 2))) for p in haut]
    centre = Vector((cxm, cym, sum(p.z for p in haut) / N + rng.uniform(0, 0.1) * (casse > 0)))
    rings.append(haut)
    propres = [rings[0]]
    for r in rings[1:]:
        if max((a - b).length for a, b in zip(r, propres[-1])) > 1e-4:
            propres.append(r)
    fv.anneaux(bm, propres, chapeau=([inter], centre))
    return z


def hb_last(blocs):
    return blocs[-1]


def tambour(rng, R, h, N=14):
    """Un bloc de colonne seul (a poser couche)."""
    b = bmesh.new()
    pile(b, rng, 0, 0, R, R, 2.0, N, 0.05, [h], socle=False, casse=0.05)
    return b


def tube(pts, radii, sides, mat=1, fin=True):
    bm = bmesh.new()
    n = len(pts)
    t = (pts[1] - pts[0]).normalized()
    u = t.cross(Vector((0, 0, 1)))
    if u.length < 0.2:
        u = t.cross(Vector((1, 0, 0)))
    u.normalize()
    rings = []
    for k in range(n):
        if k < n - 1:
            t = (pts[k + 1] - pts[k]).normalized()
        u = (u - t * u.dot(t)).normalized()
        v = t.cross(u)
        rings.append([pts[k] + (math.cos(i * TAU / sides) * u + math.sin(i * TAU / sides) * v) * radii[k]
                      for i in range(sides)])
    fv.anneaux(bm, rings, chapeau=([], pts[-1] + t * radii[-1] * 0.8) if fin else None, mat=mat)
    return bm


def feuilles(rng, pts, normale, n, taille=1.0, mat=1):
    """Petites feuilles opaques (losanges) posees sur la liane, tournees vers l'exterieur."""
    bm = bmesh.new()
    for _ in range(n):
        k = rng.randrange(len(pts))
        p = pts[k]
        nd = normale(p).normalized()
        ref = Vector((0, 0, 1)) if abs(nd.z) < 0.9 else Vector((1, 0, 0))
        e1 = nd.cross(ref).normalized()
        e2 = nd.cross(e1)
        phi = rng.uniform(0, TAU)
        ax = math.cos(phi) * e1 + math.sin(phi) * e2
        sd = nd.cross(ax)
        l = rng.uniform(0.13, 0.2) * taille
        w = l * rng.uniform(0.55, 0.7)
        c = p + nd * 0.025
        vs = [c - ax * l * 0.1, c + sd * w / 2 + ax * l * 0.4 + nd * 0.025,
              c + ax * l + nd * 0.05, c - sd * w / 2 + ax * l * 0.4 + nd * 0.025]
        nrm = (vs[1] - vs[0]).cross(vs[2] - vs[0])
        if nrm.dot(nd) < 0:
            vs = vs[::-1]
        f = bm.faces.new([bm.verts.new(q) for q in vs])
        f.material_index = mat
    return bm


# =================================================================== piliers ==
def pilier(nom, mats, graine, blocs, chap, casse, lean, bandes, lierre, fut=None):
    rng = random.Random(graine)
    bm = bmesh.new()
    N = 16
    ztop = pile(bm, rng, 0, 0, 0.5, 0.5, 2.0, N, 0.055, blocs, True, bandes, chap, casse, lean)
    if fut:
        for (px, py, rz, rx, h) in fut:
            b = tambour(rng, 0.46, h)
            ferme_fond(b)
            bmesh.ops.rotate(b, verts=b.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(rx), 3, 'Y'))
            bmesh.ops.rotate(b, verts=b.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(rz, 3, 'Z'))
            bmesh.ops.translate(b, verts=b.verts, vec=(px, py, 0.44))
            ajouter(bm, b)
        # eclats
        for i, (px, py, s) in enumerate(((-0.95, -0.5, 0.2), (0.4, 1.05, 0.15))):
            e_ = fv.eclat(random.Random(graine + 5 + i), s)
            bmesh.ops.translate(e_, verts=e_.verts, vec=(px, py, 0))
            ajouter(bm, e_)
    bruiter(bm, 0.012, 3.0, graine)
    finir(bm)
    if lierre:
        # liane qui monte en spirale autour du fut
        pts, ray = [], []
        n = lierre["n"]
        a0 = rng.uniform(0, TAU)
        for k in range(n + 1):
            t = k / n
            z = 0.74 + t * (lierre["haut"] - 0.74)
            a = a0 + t * lierre["tours"] * TAU + 0.35 * math.sin(t * 17)
            r = 0.535 + 0.02 * math.sin(t * 29)
            pts.append(Vector((math.cos(a) * r, math.sin(a) * r, z)))
            ray.append(0.034 * (1.0 - 0.55 * t))
        ajouter(bm, tube(pts, ray, 3))
        ajouter(bm, feuilles(rng, pts, lambda p: Vector((p.x, p.y, 0.15)), lierre["feuilles"]))
    return fv.objet_depuis_bm(bm, nom, mats)


# ===================================================================== arche ==
def bloc_conv(pts, rng, jit=0.02, bev=0.035):
    b = bmesh.new()
    vs = [b.verts.new(Vector(p) + Vector((rng.uniform(-jit, jit), rng.uniform(-jit, jit),
                                          rng.uniform(-jit, jit)))) for p in pts]
    bmesh.ops.convex_hull(b, input=vs)
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    bmesh.ops.dissolve_limit(b, angle_limit=math.radians(2), verts=b.verts[:], edges=b.edges[:])
    vives = [ed for ed in b.edges if len(ed.link_faces) == 2]
    bmesh.ops.bevel(b, geom=vives, offset=bev, offset_type='OFFSET', segments=1,
                    profile=0.5, affect='EDGES', clamp_overlap=True)
    return b


def voussoir(rng, zc, ri, ro, th0, th1, hy, jit=0.02):
    pts = []
    for th in (th0, th1):
        for r in (ri, ro):
            for y in (-hy, hy):
                pts.append((r * math.cos(math.radians(th)), y, zc + r * math.sin(math.radians(th))))
    return bloc_conv(pts, rng, jit)


def arche(nom, mats, graine):
    rng = random.Random(graine)
    bm = bmesh.new()
    zc, ri, ro, hy = 3.0, 1.38, 2.12, 0.46
    xc = -(ri + ro) / 2
    # pilier gauche entier
    pile(bm, rng, xc, 0, (ro - ri) / 2, hy, 8, 12, 0, [0.78, 0.9, 0.78], True, (), False, 0.0)
    # pilier droit brise
    pile(bm, rng, -xc, 0, (ro - ri) / 2, hy, 8, 12, 0, [0.8, 0.85], True, (), False, 0.3, lean=-4.0)
    # claveaux restants cote gauche (de 180 deg vers le sommet)
    for k in range(6):
        th0 = 180 - 20 * k - 0.5
        th1 = th0 - 19
        b = voussoir(rng, zc, ri, ro, th1, th0, hy)
        if k == 3:  # un claveau a glisse
            bmesh.ops.translate(b, verts=b.verts, vec=(0.05, -0.1, -0.06))
        ajouter(bm, b)
    # claveaux tombes au sol
    for k, (px, py, rot) in enumerate(((1.45, -1.25, 0.5), (0.35, -1.55, 2.4))):
        b = voussoir(rng, 0, ri, ro, -10, 10, hy * 0.95, 0.03)
        bmesh.ops.translate(b, verts=b.verts, vec=(-(ri + ro) / 2, 0, 0))
        bmesh.ops.rotate(b, verts=b.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(rot, 3, 'Z'))
        zmin = min(v.co.z for v in b.verts)
        bmesh.ops.translate(b, verts=b.verts, vec=(px, py, -zmin - 0.02))
        ajouter(bm, b)
    bruiter(bm, 0.012, 3.0, graine)
    finir(bm)
    # liane sur la face avant (y < 0)
    pts, ray = [], []
    n = 20
    for k in range(n + 1):
        t = k / n
        if t < 0.4:
            u = t / 0.4
            p = Vector((xc + 0.22 * math.sin(u * 7), -hy - 0.02, 0.3 + u * 2.7))
        else:
            u = (t - 0.4) / 0.6
            th = math.radians(180 - u * 95)
            rr = (ri + ro) / 2 + 0.1 * math.sin(u * 9)
            p = Vector((rr * math.cos(th), -hy - 0.02, zc + rr * math.sin(th)))
        pts.append(p)
        ray.append(0.034 * (1 - 0.5 * t))
    # elle pend a l'extremite
    for k in range(1, 6):
        p = pts[-1] + Vector((0.05 * k, 0, -0.17 * k))
        pts.append(p); ray.append(0.016)
    ajouter(bm, tube(pts, ray, 3))
    ajouter(bm, feuilles(rng, pts, lambda p: Vector((0.0, -1.0, 0.1)), 20))
    return fv.objet_depuis_bm(bm, nom, mats)


# ==================================================================== roches ==
def galet(rng, sx, sy, sz, sub, lump, nplans, rotz=0.0):
    b = bmesh.new()
    bmesh.ops.create_icosphere(b, subdivisions=sub, radius=1.0)
    off = Vector((rng.uniform(0, 50), rng.uniform(0, 50), rng.uniform(0, 50)))
    for v in b.verts:
        p = v.co.copy()
        d = 1.0 + lump * noise.noise(p * 1.25 + off) + 0.45 * lump * noise.noise(p * 3.1 + off + Vector((9, 9, 9)))
        v.co = Vector((p.x * sx * d, p.y * sy * d, p.z * sz * d))
    for _ in range(nplans):
        n = Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0.5, 0.5))).normalized()
        sup = max(v.co.dot(n) for v in b.verts)
        geom = b.verts[:] + b.edges[:] + b.faces[:]
        bmesh.ops.bisect_plane(b, geom=geom, dist=1e-5, plane_co=n * sup * rng.uniform(0.72, 0.85),
                               plane_no=n, clear_outer=True)
        ferme_fond(b)
    bmesh.ops.rotate(b, verts=b.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(rotz, 3, 'Z'))
    return b


def roche(nom, mats, graine, specs):
    """specs : liste de (px, py, sx, sy, sz, sub, lump, nplans, rotz)"""
    rng = random.Random(graine)
    bm = bmesh.new()
    for (px, py, sx, sy, sz, sub, lump, npl, rz) in specs:
        b = galet(rng, sx, sy, sz, sub, lump, npl, rz)
        zmin = min(v.co.z for v in b.verts)
        bmesh.ops.translate(b, verts=b.verts, vec=(px, py, -zmin - sz * 0.38))
        fv.couper_sol(b)
        ferme_fond(b)
        ajouter(bm, b)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    fv.aretes_vives(bm, 40)
    return fv.objet_depuis_bm(bm, nom, mats)


# ===================================================================== souche ==
def souche(nom, mats, graine):
    rng = random.Random(graine)
    bm = bmesh.new()
    N = 24
    R0, H1 = 0.78, 1.15
    a0 = rng.uniform(0, TAU)
    roots = [(a0 + i * TAU / 5 + rng.uniform(-0.3, 0.3), rng.uniform(0.5, 0.85), rng.uniform(0.26, 0.38))
             for i in range(5)]
    zs = [-0.25, 0.0, 0.16, 0.34, 0.58, 0.85, H1]

    def da(a, b):
        d = (a - b + math.pi) % TAU - math.pi
        return d

    rings = []
    for z in zs:
        t = max(z, 0) / H1
        f = math.exp(-(z) / 0.55)
        pts = []
        for i in range(N):
            a = i * TAU / N
            r = R0 * (1.0 - 0.12 * t) * (1 + 0.05 * math.sin(2 * a + 0.7))
            r += R0 * 0.22 * f
            for (ar, ln, w) in roots:
                r += R0 * ln * f * math.exp(-(da(a, ar) / w) ** 2)
            r *= 1 + 0.045 * (i % 2)
            pts.append(Vector((math.cos(a) * r, math.sin(a) * r, z)))
        rings.append(pts)
    # sommet brise et creux
    top = rings[-1]
    a_br = rng.uniform(0, TAU)
    haut = []
    for i, p in enumerate(top):
        a = i * TAU / N
        dz = 0.14 * math.cos(a - a_br) + rng.uniform(-0.03, 0.03)
        haut.append(Vector((p.x, p.y, p.z + dz)))
    i_s = rng.randrange(N)
    haut[i_s].z += 0.14  # une esquille sur le bord
    haut[(i_s + 1) % N].z += 0.06
    rings.append(haut)
    cx = sum(p.x for p in haut) / N
    cy = sum(p.y for p in haut) / N
    inter = [Vector((cx + (p.x - cx) * 0.6, cy + (p.y - cy) * 0.6, p.z - 0.07 + rng.uniform(-0.015, 0.015))) for p in haut]
    centre = Vector((cx, cy, sum(p.z for p in haut) / N - 0.1))
    nring = len(rings) - 1
    fv.anneaux(bm, rings, chapeau=([inter], centre))
    for f in bm.faces[nring * N:]:
        f.material_index = 1  # bois coupe (cernes)
    bruiter(bm, 0.022, 2.4, graine)
    finir(bm)
    return fv.objet_depuis_bm(bm, nom, mats)


# ======================================================================= tronc ==
def tronc(nom, mats, graine):
    rng = random.Random(graine)
    bm = bmesh.new()
    N = 14
    L, r0 = 4.1, 0.5
    xs = [0.0, 0.12, 0.35, 0.65, 1.0, 1.4, 1.8, 2.2, 2.6, 3.0, 3.4, 3.75, L]
    a0 = rng.uniform(0, TAU)
    lobes = [(a0 + i * TAU / 4 + rng.uniform(-0.3, 0.3), rng.uniform(0.4, 0.8)) for i in range(4)]
    rings = []
    for x in xs:
        base = r0 * (1.0 - 0.18 * x / L) * (1 + 0.05 * math.sin(x * 2.1))
        fl = math.exp(-x / 0.35)
        yc = 0.1 * math.sin(x * 1.1 + 0.5)
        pts = []
        for i in range(N):
            a = i * TAU / N
            r = base * (1 + 0.05 * (i % 2))
            for (ar, ln) in lobes:
                d = (a - ar + math.pi) % TAU - math.pi
                r += base * ln * fl * math.exp(-(d / 0.5) ** 2)
            if x == 0.0:
                r *= 0.7
            zc = base * 0.82
            pts.append(Vector((x, yc + math.cos(a) * r, zc + math.sin(a) * r)))
        rings.append(pts)
    # bout brise
    end = rings[-1]
    for p in end:
        p.x += rng.uniform(-0.28, 0.12)
    cy_ = sum(p.y for p in end) / N
    cz_ = sum(p.z for p in end) / N
    inter = [Vector((p.x - rng.uniform(0.05, 0.22), cy_ + (p.y - cy_) * 0.6, cz_ + (p.z - cz_) * 0.6)) for p in end]
    centre = Vector((L - 0.3, cy_, cz_))
    nring = len(rings) - 1
    fv.anneaux(bm, rings, chapeau=([inter], centre))
    for f in bm.faces[nring * N:]:
        f.material_index = 1
    # bouchon de la base (racines)
    r0r = rings[0]
    c0 = bm.verts.new(sum(r0r, Vector()) / N + Vector((-0.04, 0, 0)))
    # retrouve les sommets du premier anneau
    vs0 = [v for v in bm.verts if abs(v.co.x) < 1e-6]
    vs0.sort(key=lambda v: math.atan2(v.co.z - c0.co.z, v.co.y - c0.co.y))
    for i in range(len(vs0)):
        bm.faces.new((c0, vs0[(i + 1) % len(vs0)], vs0[i]))
    # moignons de branches
    for (x, az, ln, rr) in ((1.3, 70, 0.7, 0.13), (2.4, 125, 0.55, 0.11), (3.2, 15, 0.45, 0.095)):
        base = r0 * (1.0 - 0.18 * x / L)
        a = math.radians(az)
        d = Vector((0.15, math.cos(a) * 0.7, math.sin(a) * 0.7)).normalized()
        yc = 0.1 * math.sin(x * 1.1 + 0.5)
        p0 = Vector((x, yc, base * 0.82)) + Vector((0, math.cos(a), math.sin(a))) * base * 0.8
        pts = [p0 + d * ln * k / 4 for k in range(5)]
        ray = [rr * (1.15 - 0.3 * k / 4) for k in range(5)]
        tb = tube(pts, ray, 6, mat=0, fin=True)
        for f in list(tb.faces)[-6:]:
            f.material_index = 1
        ajouter(bm, tb)
    bruiter(bm, 0.02, 2.6, graine)
    finir(bm)
    return fv.objet_depuis_bm(bm, nom, mats)


# ================================================================ champignons ==
def champi(rng, x0, y0, h, rc, N, lean):
    b = bmesh.new()
    rs = 0.2 * rc + 0.03
    prof = [(rs * 1.5, 0.0), (rs * 1.15, h * 0.2), (rs * 0.95, h * 0.55), (rs * 0.88, h * 0.9),
            (rs * 1.0, h), (rc * 0.45, h - 0.01), (rc * 0.85, h + rc * 0.05),
            (rc * 1.0, h + rc * 0.13), (rc * 1.02, h + rc * 0.2), (rc * 0.93, h + rc * 0.4),
            (rc * 0.72, h + rc * 0.62), (rc * 0.42, h + rc * 0.8), (rc * 0.15, h + rc * 0.9)]
    rot = rng.uniform(0, TAU)
    rings = []
    for (r, z) in prof:
        ring = []
        for i in range(N):
            a = i * TAU / N + rot
            rr = r * (1 + 0.05 * math.sin(i * 2.3 + z * 7)) if r > rs * 1.4 else r
            ring.append(Vector((math.cos(a) * rr + lean[0] * z * z, math.sin(a) * rr + lean[1] * z * z, z)))
        rings.append(ring)
    apex = Vector((lean[0] * (h + rc) ** 2 * 0.98, lean[1] * (h + rc) ** 2 * 0.98, h + rc * 0.93))
    n = len(rings)
    fv.anneaux(b, rings, chapeau=([], apex), mat=0)
    # tige = materiau 1 : les anneaux 0..4 (4 bandes), le reste = chapeau
    for f in b.faces:
        zc = f.calc_center_median().z
        f.material_index = 1 if zc < h - 0.005 else 0
    bmesh.ops.translate(b, verts=b.verts, vec=(x0, y0, 0))
    return b


def champignon(nom, mats, graine):
    rng = random.Random(graine)
    bm = bmesh.new()
    specs = [(0.0, 0.0, 0.5, 0.5, 10, (0.05, 0.02)), (0.72, -0.18, 0.36, 0.36, 10, (-0.12, 0.05)),
             (-0.62, -0.42, 0.28, 0.3, 9, (0.1, -0.06)), (0.3, 0.66, 0.2, 0.23, 8, (-0.05, -0.15)),
             (-0.45, 0.42, 0.14, 0.17, 7, (0.1, 0.1)), (1.0, 0.45, 0.08, 0.11, 6, (0.0, 0.1))]
    for (x, y, h, rc, N, lean) in specs:
        ajouter(bm, champi(rng, x, y, h, rc, N, lean))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    fv.aretes_vives(bm, 55)
    return fv.objet_depuis_bm(bm, nom, mats)


# ============================================================================
#                              MATERIAUX DE CUISSON
# ============================================================================
def _nouveau(nom):
    return mv._nouveau(nom)


def sortie(a, col, emis):
    p = a.n["Principled BSDF"]
    a.lier(col, p.inputs["Base Color"])
    if emis is not None:
        a.lier(emis, p.inputs["Emission Color"])
    else:
        p.inputs["Emission Color"].default_value = (0, 0, 0, 1)
    p.inputs["Emission Strength"].default_value = 1.0
    p.inputs["Roughness"].default_value = 0.85
    cible = a.noeud("ShaderNodeTexImage")
    cible.name = "CIBLE"


def somme(a, *xs):
    r = xs[0]
    for x in xs[1:]:
        r = a.math('ADD', r, x)
    return r


def mousse_sur(a, col, vec, couverture, bas_fort=0.35, haut_fort=0.9):
    """Plaque de mousse : faces vers le ciel, creux (occlusion), pied, bruit."""
    haut = a.haut()
    creux = a.plage(a.ao(0.5), 0.0, 1.0, 1.0, 0.0)
    bas = a.plage(a.hauteur(), 0.1, 1.2, 1.0, 0.0)
    n1 = a.bruit(vec, 2.4, 4.0, 0.6).outputs["Fac"]
    score = somme(a, a.math('MULTIPLY', haut, haut_fort * 0.6), a.math('MULTIPLY', creux, 0.45),
                  a.math('MULTIPLY', bas, bas_fort * 0.8), a.math('MULTIPLY', n1, 2.0),
                  couverture - 0.5 - 1.0)
    masque = a.plage(score, 0.3, 0.55)
    fin = a.plage(a.bruit(vec, 16.0, 3.0, 0.6).outputs["Fac"], 0.3, 0.75)
    mc = a.rampe(fin, [(0.0, (0.02, 0.06, 0.010)), (0.5, (0.045, 0.11, 0.018)), (1.0, (0.10, 0.18, 0.035))])
    return a.melange(masque, col, mc)


def pierre(nom, k=1.0, mousse=0.6, teinte=(0.22, 0.215, 0.185)):
    m, a = _nouveau(nom)
    vec = a.coord(deform=1.0, force=0.15)
    grand = a.bruit(vec, 1.1, 4.0, 0.55).outputs["Fac"]
    fin = a.bruit(vec, 9.0, 3.0, 0.6).outputs["Fac"]
    v = a.plage(a.math('ADD', a.math('MULTIPLY', grand, 0.7), a.math('MULTIPLY', fin, 0.4)), 0.35, 0.85)
    col = a.rampe(v, [(0.0, (teinte[0] * 0.45 * k, teinte[1] * 0.45 * k, teinte[2] * 0.45 * k)),
                      (0.5, (teinte[0] * k, teinte[1] * k, teinte[2] * k)),
                      (1.0, (teinte[0] * 1.6 * k, teinte[1] * 1.55 * k, teinte[2] * 1.5 * k))])
    chaud = a.plage(a.bruit(vec, 1.8, 2.0, 0.5).outputs["Fac"], 0.55, 0.7)
    col = a.melange(a.math('MULTIPLY', chaud, 0.45), col, (0.33 * k, 0.26 * k, 0.15 * k))
    lich = a.plage(a.bruit(vec, 4.5, 2.0, 0.6).outputs["Fac"], 0.6, 0.68)
    col = a.melange(a.math('MULTIPLY', lich, 0.7), col, (0.32, 0.34, 0.15))
    fis = a.math('MULTIPLY', a.fissures(vec, 1.2, 0.06),
                 a.plage(a.bruit(vec, 0.6, 1.0, 0.5).outputs["Fac"], 0.42, 0.48))
    col = a.melange(a.math('MULTIPLY', fis, 0.45), col, (0.04, 0.038, 0.032))
    col = mousse_sur(a, col, vec, mousse)
    col = a._mul(col, a.plage(a.ao(0.6), 0.0, 1.0, 0.45, 1.0))
    sortie(a, col, None)
    return m


def ecorce(nom, etire, mousse):
    m, a = _nouveau(nom)
    vec = a.coord(echelle=etire, deform=1.6, force=0.1)
    v = a.plage(a.bruit(vec, 1.6, 5.0, 0.6).outputs["Fac"], 0.3, 0.75)
    col = a.rampe(v, [(0.0, (0.04, 0.027, 0.018)), (0.5, (0.11, 0.075, 0.045)), (1.0, (0.21, 0.15, 0.095))])
    sill = a.fissures(a.coord(echelle=(etire[0] * 0.6, etire[1] * 0.6, etire[2] * 0.6)), 2.4, 0.13)
    col = a.melange(a.math('MULTIPLY', sill, 0.9), col, (0.012, 0.008, 0.006))
    gris = a.plage(a.bruit(vec, 2.0, 2.0, 0.5).outputs["Fac"], 0.6, 0.72)
    col = a.melange(a.math('MULTIPLY', gris, 0.5), col, (0.26, 0.24, 0.2))
    col = mousse_sur(a, col, a.coord(), mousse, 0.5, 0.95)
    col = a._mul(col, a.plage(a.ao(0.5), 0.0, 1.0, 0.4, 1.0))
    sortie(a, col, None)
    return m


def bois_coupe(nom, axe, decal):
    m, a = _nouveau(nom)
    vec = a.coord(deform=2.0, force=0.05)
    mp = a.noeud("ShaderNodeMapping")
    a.lier(a.noeud("ShaderNodeTexCoord").outputs["Object"], mp.inputs["Vector"])
    mp.inputs["Location"].default_value = decal
    w = a.noeud("ShaderNodeTexWave", wave_type='RINGS', rings_direction=axe, wave_profile='SIN')
    a.lier(mp.outputs["Vector"], w.inputs["Vector"])
    w.inputs["Scale"].default_value = 5.5
    w.inputs["Distortion"].default_value = 3.0
    w.inputs["Detail"].default_value = 2.0
    cern = w.outputs["Fac"]
    col = a.rampe(a.plage(cern, 0.2, 0.8), [(0.0, (0.55, 0.38, 0.2)), (1.0, (0.30, 0.17, 0.08))])
    pourri = a.plage(a.bruit(vec, 2.0, 3.0, 0.6).outputs["Fac"], 0.5, 0.7)
    col = a.melange(a.math('MULTIPLY', pourri, 0.6), col, (0.05, 0.035, 0.02))
    col = a._mul(col, a.plage(a.ao(0.5), 0.0, 1.0, 0.5, 1.0))
    sortie(a, col, None)
    return m


def lierre():
    m, a = _nouveau("src_lierre")
    vec = a.coord()
    v = a.plage(a.bruit(vec, 8.0, 3.0, 0.6).outputs["Fac"], 0.3, 0.8)
    col = a.rampe(v, [(0.0, (0.02, 0.10, 0.012)), (0.5, (0.06, 0.20, 0.025)), (1.0, (0.16, 0.34, 0.05))])
    col = a._mul(col, a.plage(a.ao(0.3), 0.0, 1.0, 0.6, 1.0))
    sortie(a, col, None)
    return m


def chapeau_champi():
    m, a = _nouveau("src_chapeau")
    vec = a.coord()
    v = a.plage(a.bruit(vec, 3.0, 3.0, 0.6).outputs["Fac"], 0.3, 0.8)
    col = a.rampe(v, [(0.0, (0.35, 0.035, 0.008)), (0.5, (0.65, 0.11, 0.015)), (1.0, (0.85, 0.22, 0.03))])
    vor = a.noeud("ShaderNodeTexVoronoi", feature='F1')
    a.lier(vec, vor.inputs["Vector"])
    vor.inputs["Scale"].default_value = 13.0
    taches = a.plage(vor.outputs["Distance"], 0.3, 0.2, 0.0, 1.0)
    g = a.noeud("ShaderNodeNewGeometry")
    s = a.noeud("ShaderNodeSeparateXYZ")
    a.lier(g.outputs["Normal"], s.inputs[0])
    dessus = a.plage(s.outputs["Z"], 0.2, 0.55)
    dessous = a.plage(s.outputs["Z"], -0.1, -0.45)
    col = a.melange(a.math('MULTIPLY', taches, dessus), col, (0.75, 0.66, 0.48))
    # lamelles : cream, stries radiales
    stries = a.plage(a.bruit(a.coord(echelle=(9, 9, 2)), 3.0, 1.0, 0.5).outputs["Fac"], 0.3, 0.7)
    lam = a.rampe(stries, [(0.0, (0.42, 0.34, 0.17)), (1.0, (0.62, 0.52, 0.3))])
    col = a.melange(dessous, col, lam)
    col = a._mul(col, a.plage(a.ao(0.3), 0.0, 1.0, 0.55, 1.0))
    # lueur douce sous le chapeau
    glow = a.melange(a.math('MULTIPLY', dessous, 0.75), (0, 0, 0), (0.22, 0.6, 0.3))
    sortie(a, col, glow)
    return m


def tige_champi():
    m, a = _nouveau("src_tige")
    vec = a.coord(echelle=(4, 4, 1))
    v = a.plage(a.bruit(vec, 4.0, 3.0, 0.6).outputs["Fac"], 0.3, 0.8)
    col = a.rampe(v, [(0.0, (0.34, 0.29, 0.17)), (1.0, (0.62, 0.56, 0.38))])
    bas = a.plage(a.hauteur(), 0.0, 0.2, 1.0, 0.0)
    col = a.melange(a.math('MULTIPLY', bas, 0.7), col, (0.09, 0.07, 0.03))
    col = a._mul(col, a.plage(a.ao(0.3), 0.0, 1.0, 0.45, 1.0))
    glow = a.melange(0.0, (0, 0, 0), (0.1, 0.3, 0.15))
    sortie(a, col, None)
    return m


def creer():
    return {
        "pilier": pierre("src_pilier", 1.0, 0.6, (0.30, 0.275, 0.21)),
        "arche": pierre("src_arche", 1.0, 0.65, (0.29, 0.27, 0.21)),
        "roche": pierre("src_roche", 0.9, 0.75, (0.23, 0.225, 0.19)),
        "bois_souche": ecorce("src_ecorce_s", (5.0, 5.0, 1.3), 0.55),
        "bois_tronc": ecorce("src_ecorce_t", (1.3, 5.0, 5.0), 0.75),
        "coupe_souche": bois_coupe("src_coupe_s", 'Z', (0, 0, 0)),
        "coupe_tronc": bois_coupe("src_coupe_t", 'X', (0, 0, -0.4)),
        "lierre": lierre(),
        "chapeau": chapeau_champi(),
        "tige": tige_champi(),
    }


def construire_tout(mats):
    M = mats
    return [
        pilier("pilier_a", [M["pilier"], M["lierre"]], 5, [0.95, 1.05, 0.95, 0.8], True, 0.0, 0.0,
               (1,), dict(n=30, haut=4.5, tours=2.4, feuilles=32)),
        pilier("pilier_b", [M["pilier"], M["lierre"]], 9, [0.9, 0.95, 0.7], False, 0.4, 7.0, (0,),
               None, fut=[(0.95, -0.8, 0.7, 88, 0.95)]),
        arche("arche_a", [M["arche"], M["lierre"]], 17),
        roche("roche_a", [M["roche"]], 31, [(0, 0, 1.45, 1.15, 0.95, 4, 0.14, 4, 0.4)]),
        roche("roche_b", [M["roche"]], 47, [(0, 0, 0.9, 0.7, 0.62, 4, 0.16, 3, 1.2)]),
        roche("roche_c", [M["roche"]], 53, [(-0.3, 0.05, 0.5, 0.42, 0.34, 3, 0.15, 2, 0.4),
                                            (0.32, -0.12, 0.36, 0.3, 0.3, 3, 0.15, 2, 1.4),
                                            (0.02, 0.45, 0.26, 0.22, 0.2, 3, 0.15, 1, 2.4)]),
        souche("souche_a", [M["bois_souche"], M["coupe_souche"]], 21),
        tronc("tronc_a", [M["bois_tronc"], M["coupe_tronc"]], 14),
        champignon("champignon_a", [M["chapeau"], M["tige"]], 8),
    ]
