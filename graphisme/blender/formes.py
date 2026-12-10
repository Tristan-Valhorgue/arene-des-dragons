# -*- coding: utf-8 -*-
"""Geometrie procedurale du kit volcan (bmesh). Unites : metres, Z en haut.

Chaque fonction renvoie un objet Blender deja nomme, avec ses materiaux
sources (pour la cuisson). Graines fixes : le resultat est reproductible.
"""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix

TAU = math.tau


# ---------------------------------------------------------------- outils ----
def objet_depuis_bm(bm, nom, mats):
    me = bpy.data.meshes.new(nom)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(nom, me)
    bpy.context.scene.collection.objects.link(ob)
    for m in mats:
        me.materials.append(m)
    return ob


def aretes_vives(bm, angle_deg):
    """Ombrage lisse + aretes vives au-dela de angle_deg (facettes nettes)."""
    lim = math.radians(angle_deg)
    for f in bm.faces:
        f.smooth = True
    for e in bm.edges:
        if len(e.link_faces) == 2:
            e.smooth = e.calc_face_angle(0.0) < lim
        else:
            e.smooth = False


def anneaux(bm, rings, chapeau=None, mat=0):
    """Relie des anneaux de meme taille (sens trigo vu de dessus) par des quads.
    chapeau : None = pas de dessus ; sinon liste d'anneaux interieurs puis un
    centre (dernier element = point) pour un dessus casse a facettes."""
    vr = [[bm.verts.new(p) for p in r] for r in rings]
    n = len(rings[0])
    faces = []
    for a, b in zip(vr, vr[1:]):
        for i in range(n):
            j = (i + 1) % n
            faces.append(bm.faces.new((a[i], a[j], b[j], b[i])))
    if chapeau is not None:
        interieurs, centre = chapeau
        prec = vr[-1]
        for r in interieurs:
            cur = [bm.verts.new(p) for p in r]
            for i in range(n):
                j = (i + 1) % n
                faces.append(bm.faces.new((prec[i], prec[j], cur[j], cur[i])))
            prec = cur
        c = bm.verts.new(centre)
        for i in range(n):
            faces.append(bm.faces.new((prec[i], prec[(i + 1) % n], c)))
    for f in faces:
        f.material_index = mat
    # coutures UV : une verticale + le tour du bas et du haut (depliage propre
    # en une bande par colonne, au lieu de dizaines de petits ilots)
    for a, b in zip(vr, vr[1:]):
        e = bm.edges.get((a[0], b[0]))
        if e:
            e.seam = True
    for r in (vr[0], vr[-1]):
        for i in range(n):
            e = bm.edges.get((r[i], r[(i + 1) % n]))
            if e:
                e.seam = True
    return faces


def couper_sol(bm, z=0.0):
    geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
    bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-5, plane_co=(0, 0, z),
                           plane_no=(0, 0, 1), clear_inner=True)


def appliquer_modifs(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev)
    ancien = ob.data
    ob.modifiers.clear()
    ob.data = me
    bpy.data.meshes.remove(ancien)
    return ob


# ------------------------------------------------------------- basalte -----
def colonne_hex(bm, rng, cx, cy, r, h, pente, casse, pench):
    """Une colonne hexagonale : joints horizontaux creuses, sommet incline,
    chanfrein, un coin arrache. pench = (dx, dy) cisaillement (inclinaison)."""
    rot = rng.uniform(-0.12, 0.12)
    coins = [r * rng.uniform(0.9, 1.08) for _ in range(6)]
    ang = [rot + i * TAU / 6 + rng.uniform(-0.06, 0.06) for i in range(6)]
    dirp = rng.uniform(0, TAU)
    dx, dy = math.cos(dirp), math.sin(dirp)

    def anneau(z, k=1.0, dz=None, dr=None):
        pts = []
        for i in range(6):
            rr = coins[i] * k * (dr[i] if dr else 1.0)
            x, y = math.cos(ang[i]) * rr, math.sin(ang[i]) * rr
            zz = z + (dz[i] if dz else 0.0)
            pts.append(Vector((cx + x + pench[0] * zz, cy + y + pench[1] * zz, zz)))
        return pts

    rings = [anneau(0.0)]
    # joints (colonnes en troncons comme dans la peinture)
    z = rng.uniform(0.7, 1.3)
    while z < h - 1.0:
        k = rng.uniform(0.985, 1.02)
        rings += [anneau(z - 0.035), anneau(z, 0.88), anneau(z + 0.035, k)]
        coins = [c * k for c in coins]
        z += rng.uniform(0.8, 1.4)
    # sommet incline + casse : quelques coins plus bas
    dz = [min(pente, 0.6) * (math.cos(ang[i]) * dx + math.sin(ang[i]) * dy) * r for i in range(6)]
    if casse:
        i0 = rng.randrange(6)
        for k_, prof in ((0, rng.uniform(0.15, 0.35)), (1, rng.uniform(0.05, 0.2))):
            dz[(i0 + k_) % 6] -= prof
    rings.append(anneau(h - 0.07, dz=dz))
    dz2 = [d + 0.07 for d in dz]
    sommet = anneau(h - 0.07, 0.86, dz=dz2)
    cz = h + sum(dz) / 6 + rng.uniform(-0.03, 0.06)
    centre = Vector((cx + pench[0] * cz, cy + pench[1] * cz, cz))
    anneaux(bm, rings, chapeau=([sommet], centre))


def basalte(nom, mats, graine, hauteurs, couche=False):
    rng = random.Random(graine)
    bm = bmesh.new()
    r = 0.36
    pas = r * math.sqrt(3) * 1.05
    # positions en nid d'abeille autour du centre
    pos = [(0, 0)] + [(pas * math.cos(a), pas * math.sin(a))
                      for a in [math.pi / 6 + i * TAU / 6 for i in range(6)]]
    pos += [(pas * math.sqrt(3) * math.cos(a), pas * math.sqrt(3) * math.sin(a))
            for a in (0.0, math.radians(240))]
    for (x, y), h in zip(pos, hauteurs):
        pench = (rng.uniform(-0.035, 0.035), rng.uniform(-0.035, 0.035))
        colonne_hex(bm, rng, x + rng.uniform(-0.02, 0.02), y + rng.uniform(-0.02, 0.02),
                    r * rng.uniform(0.92, 1.05), h, rng.uniform(0.25, 0.7),
                    rng.random() < 0.7, pench)
    if couche:
        # troncon tombe, couche au pied du groupe
        rng2 = random.Random(graine + 7)
        bm2 = bmesh.new()
        colonne_hex(bm2, rng2, 0, 0, 0.3, 1.1, 0.5, True, (0, 0))
        bmesh.ops.rotate(bm2, verts=bm2.verts, cent=(0, 0, 0),
                         matrix=Matrix.Rotation(math.radians(86), 3, 'Y'))
        bmesh.ops.rotate(bm2, verts=bm2.verts, cent=(0, 0, 0),
                         matrix=Matrix.Rotation(math.radians(-35), 3, 'Z'))
        bmesh.ops.translate(bm2, verts=bm2.verts, vec=(0.55, -1.05, 0.27))
        me = bpy.data.meshes.new("tmp"); bm2.to_mesh(me); bm2.free()
        bm.from_mesh(me); bpy.data.meshes.remove(me)
    couper_sol(bm)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    aretes_vives(bm, 24)
    return objet_depuis_bm(bm, nom, [mats["basalte"]])


# --------------------------------------------------------------- pilier ----
def section(a, b, c):
    """Rectangle chanfreine (8 points, sens trigo)."""
    return [(a, -b + c), (a, b - c), (a - c, b), (-a + c, b),
            (-a, b - c), (-a, -b + c), (-a + c, -b), (a - c, -b)]


def pilier(nom, mats, graine, blocs, penche_deg=0.0, casse=0.35, couche=False):
    """Pilier sculpte en ruine : socle a degres, futs en blocs decales separes
    par des joints creux, bandes gravees, coins ecornes, sommet brise."""
    rng = random.Random(graine)
    bm = bmesh.new()
    sec = section(0.42, 0.34, 0.07)
    rings = []
    decal = [0.0, 0.0, 0.0]  # dx, dy, rotation du bloc courant

    lean = Matrix.Rotation(math.radians(penche_deg), 4, 'Y')
    pivot_z = 0.5

    def anneau(z, k=1.0, ecorne=None):
        pts = []
        cr, sr = math.cos(decal[2]), math.sin(decal[2])
        for i, (x, y) in enumerate(sec):
            kk = k
            if ecorne and i in ecorne:
                kk *= ecorne[i]
            x, y = x * kk, y * kk
            x, y = x * cr - y * sr + decal[0], x * sr + y * cr + decal[1]
            p = Vector((x, y, z))
            if z > pivot_z and penche_deg:
                p = lean @ (p - Vector((0, 0, pivot_z))) + Vector((0, 0, pivot_z))
            pts.append(p)
        return pts

    # socle a deux degres
    rings += [anneau(0.0, 1.38), anneau(0.28, 1.38), anneau(0.30, 1.30),
              anneau(0.33, 1.18), anneau(0.48, 1.18), anneau(0.50, 1.08), anneau(0.52, 1.0)]
    z = 0.52
    for bi, hb in enumerate(blocs):
        z0 = z
        # bandes gravees sur certains blocs
        if bi % 2 == 1 and hb > 0.8:
            for zb in (z0 + hb * 0.22, z0 + hb * 0.22 + 0.16):
                rings += [anneau(zb - 0.025), anneau(zb, 0.95), anneau(zb + 0.025)]
        # collier sculpte (bande en relief) sur le dernier bloc entier
        if bi == len(blocs) - 2 and hb > 0.8:
            zc = z0 + hb * 0.55
            rings += [anneau(zc - 0.09), anneau(zc - 0.07, 1.06), anneau(zc + 0.07, 1.06),
                      anneau(zc + 0.09)]
        z = z0 + hb
        if bi < len(blocs) - 1:
            # coins ecornes juste sous le joint
            ec = {rng.randrange(8): rng.uniform(0.82, 0.9) for _ in range(2)}
            rings += [anneau(z - 0.16), anneau(z - 0.04, 1.0, ec), anneau(z, 0.9)]
            decal = [decal[0] + rng.uniform(-0.03, 0.03), decal[1] + rng.uniform(-0.03, 0.03),
                     decal[2] + rng.uniform(-0.05, 0.05)]
            ec = {rng.randrange(8): rng.uniform(0.84, 0.92)}
            rings += [anneau(z + 0.0, 0.9), anneau(z + 0.04, 1.0, ec)]
    # sommet brise : pente + casse + facettes
    dirp = rng.uniform(0, TAU)
    dx, dy = math.cos(dirp), math.sin(dirp)
    dz = []
    for (x, y) in sec:
        dz.append(casse * (x * dx + y * dy) + rng.uniform(-0.12, 0.05))
    i0 = rng.randrange(8)
    dz[i0] -= 0.35
    dz[(i0 + 1) % 8] -= 0.2
    lim = min(0.6, blocs[-1] * 0.45)
    dz = [max(d, -lim) for d in dz]
    haut = anneau(z)
    for i in range(8):
        haut[i] = haut[i] + Vector((0, 0, dz[i]))
    rings.append(haut)
    # anneau interieur casse
    cx = sum(p.x for p in haut) / 8
    cy = sum(p.y for p in haut) / 8
    inter = []
    for i, p in enumerate(haut):
        q = Vector((cx + (p.x - cx) * 0.55, cy + (p.y - cy) * 0.55,
                    p.z + rng.uniform(-0.05, 0.14)))
        inter.append(q)
    centre = Vector((cx, cy, sum(p.z for p in haut) / 8 + rng.uniform(0.0, 0.12)))
    # supprime les anneaux de meme hauteur consecutifs identiques (pas de face nulle)
    propres = [rings[0]]
    for r in rings[1:]:
        if max((a - b).length for a, b in zip(r, propres[-1])) > 1e-4:
            propres.append(r)
    anneaux(bm, propres, chapeau=([inter], centre))
    if couche:
        # bloc tombe au pied + deux eclats
        b2 = bmesh.new()
        s2 = section(0.40, 0.33, 0.07)
        pts = []
        for zz, k in ((-0.38, 0.92), (-0.34, 1.0), (0.34, 1.0), (0.38, 0.92)):
            pts.append([Vector((x * k, y * k, zz)) for x, y in s2])
        anneaux(b2, pts, chapeau=None)
        b2.verts.ensure_lookup_table()
        b2.faces.new([b2.verts[i] for i in range(8)][::-1])
        b2.faces.new([b2.verts[24 + i] for i in range(8)])
        for v in b2.verts:
            v.co.x += rng.uniform(-0.03, 0.03); v.co.z += rng.uniform(-0.03, 0.03)
        bmesh.ops.rotate(b2, verts=b2.verts, cent=(0, 0, 0),
                         matrix=Matrix.Rotation(math.radians(80), 3, 'X'))
        bmesh.ops.rotate(b2, verts=b2.verts, cent=(0, 0, 0),
                         matrix=Matrix.Rotation(math.radians(25), 3, 'Z'))
        bmesh.ops.translate(b2, verts=b2.verts, vec=(0.85, -0.95, 0.31))
        me = bpy.data.meshes.new("tmp"); b2.to_mesh(me); b2.free()
        bm.from_mesh(me); bpy.data.meshes.remove(me)
        for i, (px, py, s) in enumerate(((-0.75, -0.7, 0.28), (0.2, -1.2, 0.2))):
            e = eclat(random.Random(graine + 11 + i), s)
            bmesh.ops.translate(e, verts=e.verts, vec=(px, py, 0))
            me = bpy.data.meshes.new("tmp"); e.to_mesh(me); e.free()
            bm.from_mesh(me); bpy.data.meshes.remove(me)
    couper_sol(bm)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    aretes_vives(bm, 24)
    return objet_depuis_bm(bm, nom, [mats["pilier"]])


# ---------------------------------------------------------------- roches ---
def coque(rng, sx, sy, sz, n=20):
    """Enveloppe convexe de points sur un ellipsoide : roche anguleuse."""
    bm = bmesh.new()
    for _ in range(n):
        u = rng.uniform(-1, 1)
        t = rng.uniform(0, TAU)
        s = math.sqrt(1 - u * u)
        k = rng.uniform(0.82, 1.0)
        bm.verts.new((s * math.cos(t) * sx * k, s * math.sin(t) * sy * k, u * sz * k))
    bmesh.ops.convex_hull(bm, input=bm.verts[:])
    # retire les points interieurs eventuels
    lone = [v for v in bm.verts if not v.link_faces]
    bmesh.ops.delete(bm, geom=lone, context='VERTS')
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(4), verts=bm.verts[:],
                             edges=bm.edges[:])
    return bm


def tailler(bm, rng, nplans, prof=(0.62, 0.8), haut=0.25):
    """Tranche la coque par quelques plans aleatoires : grandes faces planes
    de cassure, comme les blocs de basalte de la peinture."""
    for _ in range(nplans):
        n = Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(haut, 0.5))).normalized()
        sup = max(v.co.dot(n) for v in bm.verts)
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-5, plane_co=n * sup * rng.uniform(*prof),
                               plane_no=n, clear_outer=True)
        bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary])
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(3), verts=bm.verts[:],
                             edges=bm.edges[:])


def eclat(rng, s):
    bm = coque(rng, s, s * 0.8, s * 0.6, 12)
    zmin = min(v.co.z for v in bm.verts)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, -zmin - s * 0.15))
    couper_sol(bm)
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary])
    return bm


def chanfreiner(bm, largeur):
    vives = [e for e in bm.edges if len(e.link_faces) == 2
             and e.calc_face_angle(0) > math.radians(20)]
    bmesh.ops.bevel(bm, geom=vives, offset=largeur, offset_type='OFFSET',
                    segments=1, profile=0.5, affect='EDGES', clamp_overlap=True)


def fendre(bm, normale, ecart):
    """Coupe la roche en deux par un plan ; les faces de coupe = lave (mat 1)."""
    n = Vector(normale).normalized()
    b2 = bm.copy()
    res = []
    for b, garder_dessus in ((bm, True), (b2, False)):
        geom = b.verts[:] + b.edges[:] + b.faces[:]
        bmesh.ops.bisect_plane(b, geom=geom, dist=1e-5, plane_co=(0, 0, 0),
                               plane_no=n, clear_inner=garder_dessus,
                               clear_outer=not garder_dessus)
        bord = [e for e in b.edges if e.is_boundary]
        r = bmesh.ops.holes_fill(b, edges=bord)
        for f in r["faces"]:
            f.material_index = 1
            # leger creux du coeur de lave
        sens = 1 if garder_dessus else -1
        bmesh.ops.translate(b, verts=b.verts, vec=n * ecart * 0.5 * sens)
        res.append(b)
    me = bpy.data.meshes.new("tmp"); res[1].to_mesh(me); res[1].free()
    bm.from_mesh(me); bpy.data.meshes.remove(me)
    return bm


def roche(nom, mats, graine, sx, sy, sz, fente=None, n=22, multi=None):
    rng = random.Random(graine)
    if multi:
        bm = bmesh.new()
        for (px, py, rz, s, h) in multi:
            b = coque(rng, s, s * rng.uniform(0.6, 0.85), h, 16)
            tailler(b, rng, 3)
            bmesh.ops.rotate(b, verts=b.verts, cent=(0, 0, 0),
                             matrix=Matrix.Rotation(rz, 3, 'Z') @
                             Matrix.Rotation(rng.uniform(-0.25, 0.25), 3, 'X'))
            zmin = min(v.co.z for v in b.verts)
            bmesh.ops.translate(b, verts=b.verts, vec=(px, py, -zmin - h * 0.25))
            couper_sol(b)
            bmesh.ops.holes_fill(b, edges=[e for e in b.edges if e.is_boundary])
            chanfreiner(b, 0.025)
            me = bpy.data.meshes.new("tmp"); b.to_mesh(me); b.free()
            bm.from_mesh(me); bpy.data.meshes.remove(me)
    else:
        bm = coque(rng, sx, sy, sz, n)
        tailler(bm, rng, 5)
        if fente:
            chanfreiner(bm, 0.035)
            bm = fendre(bm, fente, 0.07)
        else:
            chanfreiner(bm, 0.035)
        zmin = min(v.co.z for v in bm.verts)
        bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, -zmin - sz * 0.3))
        couper_sol(bm)
        bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    aretes_vives(bm, 22)
    return objet_depuis_bm(bm, nom, [mats["roche"], mats["lave"]])


# ---------------------------------------------------------------- arbres ---
def squelette(rng, p):
    """Squelette d'arbre mort, structure explicite comme dans la peinture :
    tronc noueux -> 2-3 maitresses branches qui montent en s'ecartant ->
    branches secondaires alternees -> rameaux pointus.
    Renvoie (points, aretes, rayons, indice_racine)."""
    pts, ar, ray = [], [], []

    def ajout(q, r, parent):
        pts.append(q.copy()); ray.append(r)
        i = len(pts) - 1
        if parent is not None:
            ar.append((parent, i))
        return i

    def devier(d, angle_deg, azimut):
        """Tourne d de angle_deg vers l'azimut donne (autour de d)."""
        ref = Vector((0, 0, 1)) if abs(d.z) < 0.9 else Vector((1, 0, 0))
        u = d.cross(ref).normalized()
        v = d.cross(u).normalized()
        ax = u * math.cos(azimut) + v * math.sin(azimut)
        return (Matrix.Rotation(math.radians(angle_deg), 3, ax) @ d).normalized()

    # par niveau : montee (attirance vers le haut), torsion, longueur de segment,
    # positions des fourches le long de la branche
    NIV = p["niveaux"]

    def branche(parent, pos, d, L, r0, r1, prof):
        cfg = NIV[prof]
        n = max(2, round(L / cfg["seg"]))
        seg = L / n
        courbe = Vector((rng.gauss(0, 1), rng.gauss(0, 1), 0)) * cfg["torsion"] * 0.5
        fourches = [t + rng.uniform(-0.06, 0.06) for t in cfg["fourches"]]
        az = rng.uniform(0, TAU)
        idx = parent
        for k in range(1, n + 1):
            t = k / n
            courbe = courbe * 0.75 + Vector((rng.gauss(0, 1), rng.gauss(0, 1),
                                             rng.gauss(0, 0.4))) * cfg["torsion"] * 0.5
            d = (d + courbe + Vector((0, 0, cfg["montee"]))).normalized()
            pos = pos + d * seg
            # rayon : decroissance + petits noeuds
            r = (r0 + (r1 - r0) * t ** cfg["effile"]) * rng.uniform(0.9, 1.1)
            idx = ajout(pos, max(r, 0.011), idx)
            if prof + 1 < len(NIV) and k < n:
                for tf in fourches:
                    if (k - 1) / n < tf <= k / n:
                        az += math.pi * rng.uniform(0.6, 1.4)  # alterne les cotes
                        enf = NIV[prof + 1]
                        cd = devier(d, rng.uniform(*enf["angle"]), az)
                        lc = L * rng.uniform(*enf["long"]) * (1.15 - 0.4 * t)
                        branche(idx, pos, cd, lc, r * enf["ratio"], 0.012, prof + 1)
                        # la branche porteuse s'ecarte un peu (fourche en Y)
                        d = devier(d, enf["contre"], az + math.pi)
        return idx

    racine = ajout(Vector((0, 0, -0.35)), p["r_tronc"] * 1.1, None)
    base = ajout(Vector((0, 0, 0.1)), p["r_tronc"] * 1.12, racine)
    # racines en patte d'oie (contreforts)
    a0 = rng.uniform(0, TAU)
    for i in range(p["racines"]):
        a = a0 + i * TAU / p["racines"] + rng.uniform(-0.3, 0.3)
        lg = rng.uniform(0.5, 0.8)
        m = ajout(Vector((math.cos(a) * lg * 0.42, math.sin(a) * lg * 0.42, 0.06)),
                  p["r_tronc"] * 0.62, base)
        ajout(Vector((math.cos(a) * lg, math.sin(a) * lg, -0.14)), p["r_tronc"] * 0.38, m)
    # tronc
    d0 = Vector((p["penche"][0], p["penche"][1], 1)).normalized()
    pos = Vector((0, 0, 0.1))
    tronc = NIV[0]
    n = max(2, round(p["tronc"] / tronc["seg"]))
    idx = base
    d = d0
    az = rng.uniform(0, TAU)
    courbe = Vector((0, 0, 0))
    for k in range(1, n + 1):
        t = k / n
        courbe = courbe * 0.7 + Vector((rng.gauss(0, 1), rng.gauss(0, 1), 0)) * tronc["torsion"] * 0.5
        d = (d + courbe + Vector((0, 0, tronc["montee"]))).normalized()
        pos = pos + d * (p["tronc"] / n)
        r = p["r_tronc"] + (p["r_haut"] - p["r_tronc"]) * t
        idx = ajout(pos, r * rng.uniform(0.93, 1.07), idx)
        # branches basses (dont une cassee courte)
        for tb, lb in p["basses"]:
            if (k - 1) / n < tb <= k / n:
                az += 2.3
                cd = devier(d, rng.uniform(45, 65), az)
                branche(idx, pos, cd, lb, r * 0.55, 0.03 if lb < 0.7 else 0.012, 2)
    # couronne : maitresses branches
    nb = p["maitresses"]
    for i in range(nb):
        a = az + i * TAU / nb + rng.uniform(-0.4, 0.4)
        cd = devier(d, rng.uniform(*NIV[1]["angle"]), a)
        branche(idx, pos, cd, p["long_maitresse"] * rng.uniform(0.8, 1.1),
                p["r_haut"] * rng.uniform(0.7, 0.85), 0.012, 1)
    return pts, ar, ray, racine


def arbre(nom, mats, graine, p, budget=2350):
    rng = random.Random(graine)
    pts, ar, ray, racine = squelette(rng, p)
    bm = bmesh.new()
    sk = bm.verts.layers.skin.verify()
    vs = [bm.verts.new(q) for q in pts]
    for (a, b) in ar:
        bm.edges.new((vs[a], vs[b]))
    for v, r in zip(vs, ray):
        v[sk].radius = (r, r)
    vs[racine][sk].use_root = True
    ob = objet_depuis_bm(bm, nom, [mats["bois"]])
    s = ob.modifiers.new("peau", 'SKIN')
    s.use_smooth_shade = True
    s.branch_smoothing = 0.6
    ob.modifiers.new("lisse", 'SUBSURF').levels = 1
    appliquer_modifs(ob)
    # coupe sous le sol (bas du tronc et bouts de racines enterres)
    bm = bmesh.new(); bm.from_mesh(ob.data)
    couper_sol(bm)
    bm.to_mesh(ob.data); bm.free()
    tris = sum(len(pl.vertices) - 2 for pl in ob.data.polygons)
    if tris > budget:
        d = ob.modifiers.new("allege", 'DECIMATE')
        d.ratio = budget / tris * 0.98
        d.use_collapse_triangulate = False
        appliquer_modifs(ob)
    for pl in ob.data.polygons:
        pl.use_smooth = True
    print(nom, "aretes squelette", len(ar))
    return ob


NIVEAUX = [
    dict(seg=0.3, torsion=0.12, montee=0.45),                                  # tronc
    dict(seg=0.3, torsion=0.22, montee=0.30, effile=0.9, fourches=[0.3, 0.55, 0.8],
         angle=(22, 38), long=(1, 1), ratio=0.8, contre=8),                      # maitresses
    dict(seg=0.3, torsion=0.28, montee=0.16, effile=0.8, fourches=[0.5, 0.85],
         angle=(32, 52), long=(0.42, 0.58), ratio=0.62, contre=10),              # secondaires
    dict(seg=0.26, torsion=0.3, montee=0.08, effile=0.7, fourches=[],
         angle=(30, 55), long=(0.28, 0.4), ratio=0.6, contre=8),                 # rameaux
]
ARBRE_A = dict(niveaux=NIVEAUX, tronc=2.3, r_tronc=0.27, r_haut=0.17, maitresses=3,
               long_maitresse=2.7, penche=(0.1, 0.04), racines=4,
               basses=[(0.45, 1.1), (0.72, 0.35)])
ARBRE_B = dict(niveaux=[dict(NIVEAUX[0], torsion=0.2, montee=0.35),
                        dict(NIVEAUX[1], torsion=0.32, montee=0.2, angle=(28, 45)),
                        dict(NIVEAUX[2], torsion=0.35), NIVEAUX[3]],
               tronc=1.5, r_tronc=0.31, r_haut=0.2, maitresses=2,
               long_maitresse=3.0, penche=(-0.3, 0.1), racines=5,
               basses=[(0.55, 0.45)])


def construire_tout(mats):
    objets = [
        basalte("basalte_a", mats, 11, [4.4, 3.6, 2.9, 4.0, 2.6, 3.3, 3.1, 2.0, 1.2]),
        basalte("basalte_b", mats, 23, [3.4, 2.7, 3.9, 2.5, 3.0, 1.4, 0.0][:6], couche=True),
        pilier("pilier_a", mats, 5, [1.15, 1.25, 1.1, 1.2], casse=0.45),
        pilier("pilier_b", mats, 9, [1.0, 1.1, 0.8], penche_deg=11, casse=0.6, couche=True),
        arbre("arbre_a", mats, 3, ARBRE_A),
        arbre("arbre_b", mats, 8, ARBRE_B),
        roche("roche_a", mats, 31, 1.25, 0.95, 0.85, fente=(1.0, 0.35, 0.25)),
        roche("roche_b", mats, 47, 0.75, 0.6, 0.55, fente=(0.3, 1.0, -0.2)),
        roche("roche_c", mats, 53, 0, 0, 0, multi=[(-0.25, 0.05, 0.4, 0.42, 0.28),
                                                   (0.3, -0.12, 1.4, 0.32, 0.36),
                                                   (0.05, 0.38, 2.4, 0.25, 0.18)]),
    ]
    return objets
