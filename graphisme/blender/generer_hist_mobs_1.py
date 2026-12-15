# -*- coding: utf-8 -*-
"""Générateur Blender 5.3 V5 PBR 1024x1024 (Normal + Roughness + Cavity AO + UV tri-planaires) :
Lot 1 des 6 nouveaux mobs d'Histoire (Glace, Abysses & Forêt Maudite) :
1. hist_spectre_givre.glb   : Spectre de Givre
2. hist_harfang_astral.glb  : Harfang Spectral
3. hist_noye_lanterne.glb   : Noyé Porte-Lanterne
4. hist_crabe_cuirasse.glb  : Crabe Cuirassé
5. hist_mante_ronces.glb    : Mante des Ronces
6. hist_myconide_spores.glb : Myconide des Spores

Export : models/ennemis_aaa/<id>.glb (face vers +Z en glTF / -Y dans Blender, pieds à Z=0, hauteur 1.85m-2.35m).
"""
import bpy
import bmesh
import math
import os
import sys
from mathutils import Vector, Euler

OUT_DIR = r"c:\Users\T\Documents\qg\arene-des-dragons\models\ennemis_aaa"
TEX_DIR = r"c:\Users\T\Documents\qg\arene-des-dragons\graphisme\blender\tex_pbr_10"
os.makedirs(OUT_DIR, exist_ok=True)
IMG_CACHE = {}


# ==================== PIPELINE V5 PBR 1024x1024 ====================
def clear_scene():
    IMG_CACHE.clear()
    bpy.ops.wm.read_factory_settings(use_empty=True)


def load_tex(fname, non_color=False):
    key = (fname, non_color)
    if key in IMG_CACHE and IMG_CACHE[key].name in bpy.data.images:
        return IMG_CACHE[key]
    p = os.path.join(TEX_DIR, fname)
    if not os.path.exists(p):
        return None
    img = bpy.data.images.load(p, check_existing=True)
    if non_color:
        img.colorspace_settings.name = "Non-Color"
    IMG_CACHE[key] = img
    return img


def hex_rgb(h):
    h = h.lstrip("#")
    return tuple((int(h[i:i + 2], 16) / 255.0) ** 2.2 for i in (0, 2, 4))


def fbm(x, y, z, freq=5.0, seed=0.0):
    s1 = math.sin(x * freq + seed) * math.cos(y * freq * 1.13 + seed * 0.7) * math.sin(z * freq * 0.91 - seed)
    s2 = math.sin(x * freq * 2.13 - z * freq * 1.71 + seed * 1.3) * 0.50
    s3 = math.cos(y * freq * 3.71 + x * freq * 2.93 - seed * 0.5) * 0.25
    return (s1 + s2 + s3) / 1.75


def make_mat(name, col, rough=0.58, metal=0.0, emit=None, emit_str=0.0, tex_kind=None, nrm_str=1.5):
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = min(0.82, metal)

    if tex_kind is None and not (emit and emit_str > 1.5):
        nl = name.lower()
        if any(k in nl for k in ("fur", "mane", "beard", "feather", "plume")):
            tex_kind = "fur"
        elif any(k in nl for k in ("skin", "scale", "croc", "flesh", "cap", "chitin")):
            tex_kind = "skin"
        elif any(k in nl for k in ("wood", "bark", "haft", "thorn", "fung")):
            tex_kind = "wood"
        elif any(k in nl for k in ("stone", "coral", "sand", "bone", "barn", "beak")):
            tex_kind = "stone"
        elif any(k in nl for k in ("ice", "crys", "glass", "jelly", "astral")):
            tex_kind = "ice"
        elif any(k in nl for k in ("steel", "metal", "gold", "brass", "copper", "rust", "armor", "blade", "slate")):
            tex_kind = "metal"
        elif any(k in nl for k in ("cloth", "coat", "robe", "leather", "cape", "hat", "kelp", "shroud")):
            tex_kind = "cloth"

    vc = nt.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 1.0
    mix.inputs["A"].default_value = (*col, 1.0)
    nt.links.new(vc.outputs["Color"], mix.inputs["B"])
    nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])

    if tex_kind:
        im_n = load_tex(f"{tex_kind}_nrm.png", True)
        im_r = load_tex(f"{tex_kind}_rgh.png", True)
        if im_n:
            tn = nt.nodes.new("ShaderNodeTexImage")
            tn.image = im_n
            nm = nt.nodes.new("ShaderNodeNormalMap")
            nm.inputs["Strength"].default_value = nrm_str
            nt.links.new(tn.outputs["Color"], nm.inputs["Color"])
            nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
        if im_r:
            tr = nt.nodes.new("ShaderNodeTexImage")
            tr.image = im_r
            nt.links.new(tr.outputs["Color"], bsdf.inputs["Roughness"])

    if emit and emit_str > 0:
        bsdf.inputs["Emission Color"].default_value = (*emit, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emit_str
    return m


def paint_cavity(ob, tint_fn=None, ao_min=0.38, ao_max=1.16, seed=1.0):
    me = ob.data
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.verts.ensure_lookup_table()
    bm.normal_update()
    cav = {}
    for v in bm.verts:
        if not v.link_edges:
            cav[v.index] = 0.0
            continue
        acc = 0.0
        for e in v.link_edges:
            dv = e.other_vert(v).co - v.co
            l = dv.length
            if l > 1e-5:
                acc += dv.dot(v.normal) / l
        cav[v.index] = -acc / len(v.link_edges)
    bm.free()

    if "Col" not in me.color_attributes:
        me.color_attributes.new(name="Col", type="BYTE_COLOR", domain="CORNER")
    ca = me.color_attributes["Col"]
    verts = me.vertices
    zs = [v.co.z for v in verts]
    zmin = min(zs) if zs else 0.0
    dz = max(1e-4, (max(zs) if zs else 1.0) - zmin)
    for poly in me.polygons:
        for li in poly.loop_indices:
            vi = me.loops[li].vertex_index
            v = verts[vi]
            co, n = v.co, v.normal
            tz = (co.z - zmin) / dz
            nup = max(-1.0, min(1.0, n.z)) * 0.5 + 0.5
            c_val = max(-0.5, min(0.5, cav.get(vi, 0.0) * 1.9))
            micro = fbm(co.x, co.y, co.z, 20.0, seed) * 0.11
            s = max(0.28, min(1.22, ao_min + (ao_max - ao_min) * (0.28 * tz + 0.72 * nup) + c_val + micro))
            r, g, b = s, s, s
            if tint_fn:
                tr, tg, tb = tint_fn(co, n, tz)
                r, g, b = r * tr, g * tg, b * tb
            ca.data[li].color = (max(0.0, min(1.0, r)), max(0.0, min(1.0, g)), max(0.0, min(1.0, b)), 1.0)


def add_bm(name, bm, mat, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=True, seed=1.0, tint_fn=None, sub=1):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if sub > 0 and len(bm.faces) < 2400:
        bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=sub, smooth=0.35 if smooth else 0.0, use_grid_fill=True)
    bm.normal_update()
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.location, ob.rotation_euler, ob.scale = loc, rot, scale
    if mat:
        ob.data.materials.append(mat)
    paint_cavity(ob, tint_fn=tint_fn, seed=seed)
    return ob


# ==================== OUTILS DE SCULPTURE PROCÉDURALE ====================
def mk_sphere(name, r, mat, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), seg=24, ring=16, sculpt=0.0, freq=7.0, seed=1.0, smooth=True, tint_fn=None, sub=1):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=ring, radius=r)
    if sculpt > 0:
        for v in bm.verts:
            v.co *= 1.0 + fbm(v.co.x / max(r, 0.05), v.co.y / max(r, 0.05), v.co.z / max(r, 0.05), freq, seed) * sculpt
    return add_bm(name, bm, mat, loc, rot, scale, smooth=smooth, seed=seed, tint_fn=tint_fn, sub=sub)


def mk_box(name, sx, sy, sz, mat, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.14, segs=2, arch_y=0.0, smooth=True, seed=1.0, sub=1, tint_fn=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    if arch_y:
        bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=2, use_grid_fill=True)
    for v in bm.verts:
        nx = v.co.x * 2.0
        v.co.x *= sx
        v.co.y *= sy
        v.co.z *= sz
        if arch_y:
            v.co.y += (1.0 - nx * nx) * arch_y
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(sx, sy, sz) * bevel, segments=segs, affect="EDGES", clamp_overlap=True)
    return add_bm(name, bm, mat, loc, rot, smooth=smooth, seed=seed, tint_fn=tint_fn, sub=sub)


def mk_cyl(name, r1, r2, h, mat, loc=(0, 0, 0), rot=(0, 0, 0), seg=22, rings=6, bulge=0.0, sculpt=0.0, flute=0.0, flute_n=8, smooth=True, seed=1.0, sub=1, tint_fn=None):
    bm = bmesh.new()
    rv_all = []
    for j in range(rings + 1):
        t = j / rings
        z = -h * 0.5 + h * t
        r = r1 * (1.0 - t) + r2 * t
        if bulge:
            r *= 1.0 + math.sin(t * math.pi) * bulge
        rv = []
        for i in range(seg):
            a = 2.0 * math.pi * i / seg
            rr = r
            if sculpt:
                rr *= 1.0 + fbm(math.cos(a), math.sin(a), t * 4.0, 5.5, seed) * sculpt
            if flute:
                rr *= 1.0 + math.sin(a * flute_n + seed) * flute
            rv.append(bm.verts.new((math.cos(a) * max(0.004, rr), math.sin(a) * max(0.004, rr), z)))
        rv_all.append(rv)
    for j in range(rings):
        for i in range(seg):
            ni = (i + 1) % seg
            bm.faces.new((rv_all[j][i], rv_all[j][ni], rv_all[j + 1][ni], rv_all[j + 1][i]))
    bm.faces.new(list(reversed(rv_all[0])))
    bm.faces.new(rv_all[-1])
    return add_bm(name, bm, mat, loc, rot, smooth=smooth, seed=seed, tint_fn=tint_fn, sub=sub)


def mk_limb(name, p1, p2, r1, r2, mat, seg=18, bulge=0.14, sculpt=0.0, flute=0.0, sub=1, seed=1.0):
    v1, v2 = Vector(p1), Vector(p2)
    dv = v2 - v1
    if dv.length < 1e-4:
        return None
    q = Vector((0, 0, 1)).rotation_difference(dv.normalized())
    return mk_cyl(name, r1, r2, dv.length, mat, loc=(v1 + v2) * 0.5, rot=q.to_euler(), seg=seg, rings=6, bulge=bulge, sculpt=sculpt, flute=flute, seed=seed, sub=sub)


def mk_crystal(name, r, h, mat, loc=(0, 0, 0), rot=(0, 0, 0), sides=6, tip_ratio=0.72, sub=0, tint_fn=None):
    bm = bmesh.new()
    top = bm.verts.new((0, 0, h * tip_ratio))
    bot = bm.verts.new((0, 0, -h * (1.0 - tip_ratio)))
    ring = [bm.verts.new((
        math.cos(2 * math.pi * i / sides) * r * (0.86 + 0.24 * (i % 2)),
        math.sin(2 * math.pi * i / sides) * r * (0.86 + 0.24 * (i % 2)),
        0.0,
    )) for i in range(sides)]
    for i in range(sides):
        ni = (i + 1) % sides
        bm.faces.new((ring[i], ring[ni], top))
        bm.faces.new((ring[ni], ring[i], bot))
    return add_bm(name, bm, mat, loc, rot, smooth=False, sub=sub, tint_fn=tint_fn)


def mk_tube(name, pts_r, mat, seg=12, ridge=0.0, aspect=1.0, sub=1, smooth=True, seed=1.0, tint_fn=None):
    """Tube à transport parallèle (sans torsion lors des virages brusques)."""
    bm = bmesh.new()
    rings = []
    n = len(pts_r)
    side_prev = None
    for idx, (pt, rad) in enumerate(pts_r):
        p = Vector(pt)
        tang = (Vector(pts_r[min(n - 1, idx + 1)][0]) - Vector(pts_r[max(0, idx - 1)][0])).normalized()
        if side_prev is None:
            up = Vector((0, 0, 1)) if abs(tang.z) < 0.92 else Vector((1, 0, 0))
            side = tang.cross(up).normalized()
        else:
            proj = side_prev - tang * side_prev.dot(tang)
            if proj.length > 1e-4:
                side = proj.normalized()
            else:
                up = Vector((0, 0, 1)) if abs(tang.z) < 0.92 else Vector((1, 0, 0))
                side = tang.cross(up).normalized()
        side_prev = side
        up2 = side.cross(tang).normalized()
        r = rad * (1.0 + math.sin(idx * 2.4) * ridge)
        ring = []
        for i in range(seg):
            a = 2.0 * math.pi * i / seg
            off = (side * math.cos(a) + up2 * (math.sin(a) * aspect)) * max(0.004, r)
            ring.append(bm.verts.new(p + off))
        rings.append(ring)
    for j in range(n - 1):
        for i in range(seg):
            ni = (i + 1) % seg
            bm.faces.new((rings[j][i], rings[j][ni], rings[j + 1][ni], rings[j + 1][i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return add_bm(name, bm, mat, smooth=smooth, seed=seed, tint_fn=tint_fn, sub=sub)


def mk_robe(name, r_top, r_bot, h, z_mid, mat, seg=36, folds=8, tatter=0.10, seed=1.0, sub=1, tint_fn=None, tilt_y=0.0):
    bm = bmesh.new()
    rings = []
    for j in range(11):
        t = j / 10.0
        z = z_mid + h * (0.5 - t)
        r = r_top * (1.0 - t) + r_bot * t
        rv = []
        for i in range(seg):
            a = 2.0 * math.pi * i / seg
            fold = 1.0 + math.sin(a * folds + seed) * 0.12 * (t ** 0.85)
            dz = -abs(math.sin(a * (folds * 0.65) + seed * 2.0)) * tatter * (t ** 2)
            rv.append(bm.verts.new((
                math.cos(a) * r * fold,
                math.sin(a) * r * fold * 0.90 + (0.5 - t) * tilt_y,
                z + dz,
            )))
        rings.append(rv)
    for j in range(10):
        for i in range(seg):
            ni = (i + 1) % seg
            bm.faces.new((rings[j][i], rings[j][ni], rings[j + 1][ni], rings[j + 1][i]))
    return add_bm(name, bm, mat, seed=seed, tint_fn=tint_fn, sub=sub)


def mk_blade_arc(name, pts_wt, plane_n, mat, sub=1, smooth=False, seed=1.0, tint_fn=None):
    """Lame courbée à section hexagonale tranchante (dos épais -> arête -> tranchant)."""
    bm = bmesh.new()
    nrm = Vector(plane_n).normalized()
    rings = []
    n = len(pts_wt)
    for idx, (pt, w, th) in enumerate(pts_wt):
        p = Vector(pt)
        tang = (Vector(pts_wt[min(n - 1, idx + 1)][0]) - Vector(pts_wt[max(0, idx - 1)][0])).normalized()
        out_dir = tang.cross(nrm)
        if out_dir.length < 1e-4:
            out_dir = Vector((0, 1, 0))
        out_dir.normalize()
        # Profil 6 points : dos (-w*0.18), flancs (+th), tranchant (+w*0.82)
        prof = [
            p - out_dir * (w * 0.18),
            p + out_dir * (w * 0.16) + nrm * th,
            p + out_dir * (w * 0.85),
            p + out_dir * (w * 0.16) - nrm * th,
        ]
        rings.append([bm.verts.new(q) for q in prof])
    for j in range(n - 1):
        for i in range(4):
            ni = (i + 1) % 4
            bm.faces.new((rings[j][i], rings[j][ni], rings[j + 1][ni], rings[j + 1][i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return add_bm(name, bm, mat, smooth=smooth, seed=seed, tint_fn=tint_fn, sub=sub)


def mk_flat_vane(name, p_base, p_tip, width, arch=0.06, thick=0.012, up_hint=(0, 0, 1), serrate=0.0, mat=None, segs=8, sub=1, seed=1.0, tint_fn=None):
    """Plume ou aile-feuille sculptée 3D à nervure centrale et courbure aérodynamique."""
    bm = bmesh.new()
    v0, v1 = Vector(p_base), Vector(p_tip)
    axis = v1 - v0
    length = axis.length
    if length < 1e-4:
        return None
    fwd = axis / length
    uh = Vector(up_hint)
    side = fwd.cross(uh)
    if side.length < 1e-4:
        side = fwd.cross(Vector((0, 1, 0)))
    side.normalize()
    up = side.cross(fwd).normalized()

    rings = []
    for j in range(segs + 1):
        t = j / segs
        # Profil largeur : base étroite -> plein milieu -> pointe effilée
        w = width * (0.22 + 0.88 * math.sin(min(1.0, t * 1.05) * math.pi * 0.85)) * (1.0 - 0.86 * (t ** 2.4))
        if serrate > 0 and 0.12 < t < 0.92:
            w *= 1.0 + serrate * math.sin(t * 28.0)
        th = thick * (1.0 - 0.78 * t)
        camber = math.sin(t * math.pi) * arch
        p = v0 + axis * t + up * camber
        pts = [
            p - side * w - up * (th * 0.25),
            p - side * (w * 0.36) + up * (th * 0.75),
            p + up * (th * 1.35),
            p + side * (w * 0.36) + up * (th * 0.75),
            p + side * w - up * (th * 0.25),
            p - up * (th * 0.70),
        ]
        rings.append([bm.verts.new(q) for q in pts])
    for j in range(segs):
        for i in range(6):
            ni = (i + 1) % 6
            bm.faces.new((rings[j][i], rings[j][ni], rings[j + 1][ni], rings[j + 1][i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return add_bm(name, bm, mat, smooth=True, seed=seed, tint_fn=tint_fn, sub=sub)


def mk_barnacle(name, r_base, r_top, h, mat, loc=(0, 0, 0), rot=(0, 0, 0), sides=8, seed=1.0):
    """Balane volcanique côtelée à cratère creux (AO marquée)."""
    bm = bmesh.new()
    rings = []
    specs = [
        (0.0, r_base, 1.0, 0.18),
        (h * 0.55, r_base * 0.78 + r_top * 0.22, 1.0, 0.16),
        (h, r_top, 1.0, 0.14),
        (h * 0.96, r_top * 0.62, 1.0, 0.04),
        (h * 0.38, r_top * 0.34, 1.0, 0.02),
    ]
    for z, rad, _, rib in specs:
        rv = []
        for i in range(sides):
            a = 2.0 * math.pi * i / sides
            rr = rad * (1.0 + rib * (1 if i % 2 == 0 else -1))
            rv.append(bm.verts.new((math.cos(a) * rr, math.sin(a) * rr, z)))
        rings.append(rv)
    for j in range(len(rings) - 1):
        for i in range(sides):
            ni = (i + 1) % sides
            bm.faces.new((rings[j][i], rings[j][ni], rings[j + 1][ni], rings[j + 1][i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return add_bm(name, bm, mat, loc=loc, rot=rot, smooth=False, seed=seed, sub=0)


def mk_chain_link(name, r_maj, r_min, wire_r, mat, loc=(0, 0, 0), rot=(0, 0, 0), seg_u=14, seg_v=7, seed=1.0):
    """Maillon de chaîne ovale fermé."""
    bm = bmesh.new()
    rings = []
    for i in range(seg_u):
        a = 2.0 * math.pi * i / seg_u
        c_pt = Vector((math.cos(a) * r_maj, 0.0, math.sin(a) * r_min))
        tang = Vector((-math.sin(a) * r_maj, 0.0, math.cos(a) * r_min)).normalized()
        out = tang.cross(Vector((0, 1, 0))).normalized()
        rv = []
        for j in range(seg_v):
            b = 2.0 * math.pi * j / seg_v
            rv.append(bm.verts.new(c_pt + (out * math.cos(b) + Vector((0, 1, 0)) * math.sin(b)) * wire_r))
        rings.append(rv)
    for i in range(seg_u):
        ni = (i + 1) % seg_u
        for j in range(seg_v):
            nj = (j + 1) % seg_v
            bm.faces.new((rings[i][j], rings[ni][j], rings[ni][nj], rings[i][nj]))
    return add_bm(name, bm, mat, loc=loc, rot=rot, smooth=True, seed=seed, sub=0)


def mk_kelp(name, pts_w, mat, waves=3.0, thick=0.008, seed=1.0, tint_fn=None, sub=1):
    """Ruban d'algue ondulé épais et fermé."""
    bm = bmesh.new()
    rings = []
    n = len(pts_w)
    for idx, (pt, hw) in enumerate(pts_w):
        t = idx / max(1, n - 1)
        p = Vector(pt)
        tang = (Vector(pts_w[min(n - 1, idx + 1)][0]) - Vector(pts_w[max(0, idx - 1)][0])).normalized()
        side = tang.cross(Vector((0, 1, 0)))
        if side.length < 1e-4:
            side = tang.cross(Vector((1, 0, 0)))
        side.normalize()
        nrm = side.cross(tang).normalized()
        w = hw * (1.0 + 0.25 * math.sin(t * waves * 2.0 * math.pi + seed))
        wave_off = nrm * (math.sin(t * waves * math.pi + seed) * 0.028)
        pc = p + wave_off
        pts = [
            pc - side * w,
            pc + nrm * thick,
            pc + side * w,
            pc - nrm * thick,
        ]
        rings.append([bm.verts.new(q) for q in pts])
    for j in range(n - 1):
        for i in range(4):
            ni = (i + 1) % 4
            bm.faces.new((rings[j][i], rings[j][ni], rings[j + 1][ni], rings[j + 1][i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return add_bm(name, bm, mat, smooth=True, seed=seed, tint_fn=tint_fn, sub=sub)


def export_glb(filename, target_height):
    objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if len(objs) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = os.path.splitext(filename)[0]
    # Construit face +Y en Blender -> rotation pi autour de Z => -Y en Blender = +Z en glTF
    ob.rotation_euler = (0.0, 0.0, math.pi)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    zs = [v.co.z for v in ob.data.vertices]
    xs = [v.co.x for v in ob.data.vertices]
    ys = [v.co.y for v in ob.data.vertices]
    sc = target_height / max(1e-4, max(zs) - min(zs))
    cx, cy, zmin = (min(xs) + max(xs)) * 0.5, (min(ys) + max(ys)) * 0.5, min(zs)
    for v in ob.data.vertices:
        v.co.x = (v.co.x - cx) * sc
        v.co.y = (v.co.y - cy) * sc
        v.co.z = (v.co.z - zmin) * sc
    me = ob.data
    uv_layer = me.uv_layers.new(name="UVMap") if not me.uv_layers else me.uv_layers.active
    uv_data, verts = uv_layer.data, me.vertices
    for poly in me.polygons:
        nx, ny, nz = abs(poly.normal.x), abs(poly.normal.y), abs(poly.normal.z)
        for li in poly.loop_indices:
            co = verts[me.loops[li].vertex_index].co
            uv_data[li].uv = (co.x * 0.85, co.y * 0.85) if (nz >= nx and nz >= ny) else ((co.y * 0.85, co.z * 0.85) if nx >= ny else (co.x * 0.85, co.z * 0.85))
    ob.data.update()
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="JPEG",
        export_image_quality=86,
    )
    print(f"[OK] {filename}: {len(ob.data.polygons)} polys, {os.path.getsize(path) / 1024.0:.1f} KB")


# ==================== 1. SPECTRE DE GIVRE ====================
def build_spectre_givre():
    clear_scene()
    m_shroud = make_mat("cloth_shroud", (1.0, 1.0, 1.0), rough=0.68, tex_kind="cloth")
    m_frost_cloth = make_mat("cloth_frost", hex_rgb("#8fd8ff"), rough=0.45, emit=hex_rgb("#3cb4ff"), emit_str=0.40, tex_kind="cloth")
    m_ice = make_mat("ice_scythe", hex_rgb("#8fd8ff"), rough=0.10, metal=0.18, emit=hex_rgb("#48c8ff"), emit_str=0.80, tex_kind="ice")
    m_ice_core = make_mat("ice_core", hex_rgb("#ccf4ff"), rough=0.06, metal=0.12, emit=hex_rgb("#48e6ff"), emit_str=2.2, tex_kind="ice")
    m_bone = make_mat("stone_frost", hex_rgb("#b8d8ee"), rough=0.46, tex_kind="stone")
    m_eye = make_mat("glow_eye", hex_rgb("#a6ffff"), rough=0.05, emit=hex_rgb("#00eeff"), emit_str=4.5)

    c_deep = hex_rgb("#1e3a5f")
    c_frost = hex_rgb("#8fd8ff")

    def shroud_tint(co, n, tz):
        # Dégradé abyssal #1e3a5f -> lambeaux glacés #8fd8ff vers les pointes inférieures et le haut
        k = max(0.0, min(1.0, (0.30 - tz) / 0.30)) * 0.85 + max(0.0, min(1.0, (tz - 0.72) / 0.28)) * 0.55
        k = min(1.0, k)
        return (
            c_deep[0] * (1.0 - k) + c_frost[0] * k,
            c_deep[1] * (1.0 - k) + c_frost[1] * k,
            c_deep[2] * (1.0 - k) + c_frost[2] * k,
        )

    # Manteau spectral flottant en lambeaux (les pointes inférieures effleurent Z=0)
    mk_robe("shroud_outer", 0.24, 0.62, 1.44, 0.78, m_shroud, seg=36, folds=10, tatter=0.28, seed=2.2, tint_fn=shroud_tint)
    mk_robe("shroud_frost", 0.27, 0.48, 0.96, 1.10, m_frost_cloth, seg=28, folds=8, tatter=0.22, seed=4.5)
    # Rubans de givre tourbillonnants donnant la sensation de lévitation
    for k in range(5):
        a0 = k * (2.0 * math.pi / 5.0)
        pts = []
        for s in range(9):
            t = s / 8.0
            ang = a0 + t * 2.5
            rad = 0.46 - t * 0.20 + math.sin(t * 4.0) * 0.05
            pts.append(((math.cos(ang) * rad, math.sin(ang) * rad, 0.06 + t * 1.18), 0.055 * (1.0 - t * 0.55)))
        mk_tube(f"wisp_{k}", pts, m_frost_cloth if k % 2 == 0 else m_ice, seg=8, aspect=0.45, sub=1)

    # Torse émacié + cage thoracique gelée + coeur glacial lumineux
    mk_cyl("torso", 0.16, 0.25, 0.58, m_shroud, loc=(0, 0.03, 1.48), bulge=0.08, seed=3.1, tint_fn=shroud_tint)
    mk_sphere("ice_heart", 0.095, m_ice_core, loc=(0, 0.18, 1.56), scale=(0.8, 0.65, 1.15), sub=1)
    for r in range(4):
        rz = 1.44 + r * 0.075
        rw = 0.20 - abs(r - 1.5) * 0.02
        mk_tube(f"rib_{r}", [((-rw, 0.06, rz), 0.022), ((0, 0.23, rz - 0.02), 0.026), ((rw, 0.06, rz), 0.022)], m_bone, seg=8, sub=0)

    # Capuche spectrale + crâne émacié + yeux cyan lumineux
    mk_robe("hood", 0.21, 0.34, 0.48, 1.88, m_shroud, seg=24, folds=6, tatter=0.06, seed=1.4, tint_fn=shroud_tint, tilt_y=0.08)
    mk_sphere("skull", 0.165, m_bone, loc=(0, 0.09, 1.94), scale=(0.86, 1.02, 1.15), sculpt=0.06)
    mk_box("jaw", 0.11, 0.14, 0.12, m_bone, loc=(0, 0.15, 1.80), bevel=0.25, sub=0)
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.030, m_eye, loc=(s * 0.058, 0.22, 1.96), scale=(1.2, 0.8, 0.7), sub=0)
        # Épaulières en pointes de glace + glaçons suspendus
        mk_sphere(f"pauld_{s}", 0.18, m_shroud, loc=(s * 0.33, 0.02, 1.72), scale=(1.1, 0.9, 0.72), tint_fn=shroud_tint)
        for ic in range(3):
            mk_crystal(f"sh_ic_{s}_{ic}", 0.052 - ic * 0.008, 0.34 - ic * 0.05, m_ice,
                       loc=(s * (0.34 + ic * 0.09), -0.02 + ic * 0.05, 1.84 - ic * 0.06),
                       rot=(0.15, s * (0.45 + ic * 0.28), 0), sides=5)

    # Couronne de stalactites (9 pointes de glace facettées autour de la tête)
    for i in range(9):
        ang = -1.35 + i * (2.70 / 8.0)
        is_center = (i == 4)
        h_sp = 0.42 if is_center else (0.32 if i in (2, 3, 5, 6) else 0.24)
        r_sp = 0.048 if is_center else 0.036
        cx = math.sin(ang) * 0.17
        cy = 0.06 + math.cos(ang) * 0.15
        mk_crystal(f"crown_sp_{i}", r_sp, h_sp, m_ice if i % 2 == 0 else m_ice_core,
                   loc=(cx, cy, 2.12 + (0.05 if is_center else 0.0)),
                   rot=(0.24 * math.cos(ang), -0.35 * math.sin(ang), 0), sides=5, tip_ratio=0.78)

    # Bras gauches griffus tendus + bras droit tenant la grande faux de glace
    mk_limb("uarm_L", (-0.34, 0.02, 1.68), (-0.46, 0.20, 1.38), 0.072, 0.056, m_frost_cloth)
    mk_limb("farm_L", (-0.46, 0.20, 1.38), (-0.42, 0.48, 1.44), 0.056, 0.042, m_bone)
    for fi in range(4):
        fx = -0.45 + fi * 0.026
        mk_crystal(f"claw_L_{fi}", 0.015, 0.14, m_ice, loc=(fx, 0.56, 1.43 - (fi % 2) * 0.02), rot=(1.35, -0.1, 0), sides=4)

    mk_limb("uarm_R", (0.34, 0.02, 1.68), (0.48, 0.16, 1.34), 0.075, 0.058, m_frost_cloth)
    mk_limb("farm_R", (0.48, 0.16, 1.34), (0.46, 0.40, 1.38), 0.058, 0.045, m_bone)

    # Grande faux de glace translucide-facettée + âme lumineuse + stalactites pendantes
    mk_tube("scythe_haft", [
        ((0.44, 0.10, 0.28), 0.024),
        ((0.46, 0.28, 0.92), 0.032),
        ((0.46, 0.42, 1.46), 0.036),
        ((0.44, 0.50, 2.08), 0.040),
    ], m_bone, seg=10, ridge=0.08, sub=1)
    mk_crystal("haft_cap", 0.065, 0.30, m_ice_core, loc=(0.44, 0.51, 2.16), rot=(0.25, 0, 0), sides=6)
    mk_crystal("haft_pommel", 0.045, 0.24, m_ice, loc=(0.44, 0.08, 0.18), rot=(math.pi - 0.15, 0, 0), sides=5)

    # Lame courbe en croissant de glace (extrados en glace + tranchant lumineux)
    blade_pts = [
        ((0.44, 0.48, 2.06), 0.22, 0.042),
        ((0.36, 0.78, 2.08), 0.28, 0.038),
        ((0.22, 1.10, 1.98), 0.25, 0.032),
        ((0.06, 1.34, 1.78), 0.18, 0.022),
        ((-0.08, 1.46, 1.50), 0.06, 0.010),
    ]
    mk_blade_arc("scythe_blade", blade_pts, (1.0, 0.0, 0.0), m_ice, sub=1)
    core_pts = [
        ((0.44, 0.50, 2.05), 0.09, 0.048),
        ((0.36, 0.78, 2.07), 0.11, 0.044),
        ((0.22, 1.08, 1.97), 0.09, 0.036),
        ((0.06, 1.32, 1.77), 0.06, 0.024),
    ]
    mk_blade_arc("scythe_core", core_pts, (1.0, 0.0, 0.0), m_ice_core, sub=0)
    # Stalactites dentelées sous la lame
    for idx, (sx, sy, sz, sh) in enumerate([(0.34, 0.76, 1.92, 0.24), (0.24, 0.98, 1.84, 0.28), (0.12, 1.18, 1.72, 0.20)]):
        mk_crystal(f"blade_ic_{idx}", 0.028, sh, m_ice, loc=(sx, sy, sz), rot=(math.pi + 0.25, 0, 0), sides=5)

    export_glb("hist_spectre_givre.glb", 2.28)


# ==================== 2. HARFANG ASTRAL ====================
def build_harfang_astral():
    clear_scene()
    m_white = make_mat("fur_white", hex_rgb("#d8f3ff"), rough=0.58, tex_kind="fur")
    m_azure = make_mat("fur_azure", hex_rgb("#3aa6e8"), rough=0.48, emit=hex_rgb("#1c7ed6"), emit_str=0.35, tex_kind="fur")
    m_astral = make_mat("ice_talon", hex_rgb("#8ce8ff"), rough=0.14, metal=0.20, emit=hex_rgb("#38c4ff"), emit_str=1.15, tex_kind="ice")
    m_beak = make_mat("beak_obs", hex_rgb("#18283c"), rough=0.24, metal=0.40, tex_kind="stone")
    m_eye = make_mat("glow_eye", hex_rgb("#b8fbff"), rough=0.05, emit=hex_rgb("#38e8ff"), emit_str=4.5)

    def breast_tint(co, n, tz):
        # Bandes azur subtiles en chevrons sur le plumage blanc-azur
        bar = math.sin(co.z * 26.0 + abs(co.x) * 8.0)
        if bar > 0.55 and co.y > 0.05:
            return (0.48, 0.78, 1.05)
        return (1.0, 1.0, 1.0)

    # Torse puissant penché vers l'avant (+Y)
    mk_sphere("torso", 0.34, m_white, loc=(0, 0.05, 1.05), scale=(0.94, 1.08, 1.38), rot=(-0.42, 0, 0), sculpt=0.06, tint_fn=breast_tint)
    mk_sphere("chest_plume", 0.30, m_white, loc=(0, 0.20, 1.20), scale=(0.92, 0.85, 1.05), sculpt=0.08, tint_fn=breast_tint)
    mk_sphere("rump", 0.24, m_azure, loc=(0, -0.22, 0.86), scale=(0.88, 1.05, 0.85), sculpt=0.06)

    # Queue en éventail de 7 grandes plumes sculptées
    for i in range(7):
        ang = (i - 3) * 0.22
        p_b = (math.sin(ang) * 0.10, -0.26, 0.80)
        p_t = (math.sin(ang) * 0.52, -0.96 - abs(i - 3) * 0.04, 0.30)
        mk_flat_vane(f"tail_f_{i}", p_b, p_t, 0.14, arch=0.04, thick=0.014,
                     mat=m_white if i % 2 == 0 else m_azure, segs=7, sub=1, seed=float(i))

    # Tête de harfang + disque facial sculpté + aigrettes astrales + bec crochu + yeux lumineux
    mk_sphere("head", 0.27, m_white, loc=(0, 0.24, 1.68), scale=(1.06, 0.98, 0.96), sculpt=0.05)
    mk_cyl("neck_ruff", 0.28, 0.25, 0.16, m_azure, loc=(0, 0.18, 1.48), rot=(-0.2, 0, 0), flute=0.10, flute_n=12)
    # Bec crochu de rapace
    mk_tube("beak", [
        ((0, 0.46, 1.66), 0.055),
        ((0, 0.56, 1.62), 0.036),
        ((0, 0.60, 1.54), 0.010),
    ], m_beak, seg=8, aspect=1.25, sub=1)
    for s in (-1, 1):
        # Disque facial en plumes + sourcil menaçant
        mk_cyl(f"fdisc_{s}", 0.115, 0.10, 0.05, m_white, loc=(s * 0.10, 0.45, 1.69), rot=(math.pi * 0.48, 0, s * 0.18), seg=18, rings=2)
        mk_box(f"brow_{s}", 0.14, 0.06, 0.04, m_azure, loc=(s * 0.10, 0.49, 1.76), rot=(0.1, s * 0.28, 0), bevel=0.25, sub=0)
        mk_sphere(f"eye_{s}", 0.046, m_eye, loc=(s * 0.105, 0.48, 1.70), scale=(1.0, 0.8, 1.0), sub=0)
        # Aigrettes astrales balayées vers l'arrière
        mk_flat_vane(f"ear_a_{s}", (s * 0.14, 0.24, 1.88), (s * 0.34, -0.08, 2.12), 0.075, arch=0.03, mat=m_astral, segs=6, sub=1)
        mk_flat_vane(f"ear_b_{s}", (s * 0.11, 0.22, 1.85), (s * 0.26, -0.14, 2.02), 0.055, arch=0.02, mat=m_azure, segs=5, sub=1)

        # Pattes puissantes emplumées + serres givrées ancrées à Z=0
        mk_limb(f"thigh_{s}", (s * 0.18, 0.06, 0.78), (s * 0.21, 0.12, 0.42), 0.14, 0.10, m_white, bulge=0.16)
        mk_limb(f"tarsus_{s}", (s * 0.21, 0.12, 0.42), (s * 0.22, 0.16, 0.10), 0.095, 0.072, m_white, bulge=0.10)
        mk_sphere(f"foot_pad_{s}", 0.065, m_astral, loc=(s * 0.22, 0.16, 0.08), sub=0)
        # 3 serres avant + 1 serre arrière givrées
        for ti, (tx, ty) in enumerate([(-0.08, 0.20), (0.0, 0.24), (0.08, 0.20)]):
            mk_tube(f"talon_f_{s}_{ti}", [
                ((s * 0.22 + tx * 0.4, 0.18, 0.09), 0.026),
                ((s * 0.22 + tx * 0.8, 0.18 + ty * 0.6, 0.08), 0.020),
                ((s * 0.22 + tx, 0.18 + ty, 0.01), 0.006),
            ], m_astral, seg=8, sub=0)
        mk_tube(f"talon_b_{s}", [
            ((s * 0.22, 0.13, 0.09), 0.026),
            ((s * 0.22, 0.03, 0.07), 0.018),
            ((s * 0.22, -0.02, 0.01), 0.006),
        ], m_astral, seg=8, sub=0)

        # Grandes ailes déployées en plumes sculptées (bras + primaires + secondaires + couvertures)
        sh_p = Vector((s * 0.26, 0.10, 1.38))
        elb_p = Vector((s * 0.64, -0.02, 1.56))
        wr_p = Vector((s * 1.02, 0.14, 1.74))
        tip_p = Vector((s * 1.38, -0.06, 1.92))
        mk_tube(f"wing_arm_{s}", [(sh_p, 0.105), (elb_p, 0.082), (wr_p, 0.064), (tip_p, 0.032)], m_azure, seg=10, sub=1)

        # 7 rémiges primaires (grandes plumes d'extrémité déployées)
        for p in range(7):
            u = p / 6.0
            pb = wr_p.lerp(tip_p, u * 0.88)
            pt = Vector((
                s * (1.06 + u * 0.66),
                -0.36 - (1.0 - u) * 0.24,
                1.40 + u * 0.72,
            ))
            mk_flat_vane(f"prim_{s}_{p}", pb, pt, 0.125 - u * 0.02, arch=0.06, thick=0.014,
                         up_hint=(0, 0.35, 1), mat=m_white if p % 2 == 0 else m_azure, segs=8, sub=1, seed=float(p))

        # 6 rémiges secondaires (plumes larges du bras vers l'arrière)
        for sec in range(6):
            u = sec / 5.0
            pb = sh_p.lerp(wr_p, 0.15 + u * 0.80)
            pt = Vector((
                s * (0.34 + u * 0.68),
                -0.55 - math.sin(u * math.pi) * 0.14,
                0.96 + u * 0.34,
            ))
            mk_flat_vane(f"sec_{s}_{sec}", pb, pt, 0.14, arch=0.05, thick=0.014,
                         up_hint=(0, 0.3, 1), mat=m_white, segs=7, sub=1, seed=float(sec + 10))

        # 6 couvertures supérieures azur-givre
        for cov in range(6):
            u = cov / 5.0
            pb = sh_p.lerp(wr_p, 0.08 + u * 0.85) + Vector((0, 0.02, 0.03))
            pt = pb + Vector((s * 0.14, -0.26, -0.14))
            mk_flat_vane(f"cov_{s}_{cov}", pb, pt, 0.11, arch=0.03, thick=0.012,
                         up_hint=(0, 0.3, 1), mat=m_azure if cov % 2 == 0 else m_astral, segs=5, sub=0, seed=float(cov + 20))

    export_glb("hist_harfang_astral.glb", 2.12)


# ==================== 3. NOYÉ PORTE-LANTERNE ====================
def build_noye_lanterne():
    clear_scene()
    m_skin = make_mat("skin_drown", hex_rgb("#2b4a42"), rough=0.60, tex_kind="skin")
    m_coat = make_mat("cloth_sailor", hex_rgb("#1c2a2e"), rough=0.84, tex_kind="cloth")
    m_kelp = make_mat("kelp_algae", hex_rgb("#265846"), rough=0.70, tex_kind="cloth")
    m_rust = make_mat("metal_rust", hex_rgb("#6e3824"), rough=0.56, metal=0.62, tex_kind="metal")
    m_barn = make_mat("stone_barn", hex_rgb("#7e8a74"), rough=0.78, tex_kind="stone")
    m_lantern = make_mat("glow_lanterne", hex_rgb("#44ffb8"), rough=0.08, emit=hex_rgb("#44ffb8"), emit_str=4.2)

    def kelp_tint(co, n, tz):
        # Base sombre #1c2a2e -> pointes d'algues glauques
        return (0.70 + tz * 0.45, 0.82 + tz * 0.35, 0.78 + tz * 0.30)

    # Bottes lourdes immergées (pieds à Z=0) + jambes écartées
    for s, dy in [(-1, 0.08), (1, -0.06)]:
        mk_box(f"boot_{s}", 0.17, 0.32, 0.13, m_coat, loc=(s * 0.22, dy + 0.06, 0.065), bevel=0.25)
        mk_limb(f"shin_{s}", (s * 0.22, dy, 0.10), (s * 0.20, dy * 0.5, 0.50), 0.125, 0.115, m_coat, bulge=0.08)
        mk_limb(f"thigh_{s}", (s * 0.20, dy * 0.5, 0.50), (s * 0.18, -0.02, 0.92), 0.14, 0.15, m_coat, bulge=0.08)

    # Torse courbé de marin spectral + manteau en lambeaux
    mk_robe("coat_skirt", 0.27, 0.46, 0.68, 0.74, m_coat, seg=32, folds=8, tatter=0.14, seed=2.8)
    mk_tube("hunch_torso", [
        ((0, -0.02, 0.94), 0.27),
        ((0, 0.06, 1.28), 0.31),
        ((0, 0.18, 1.58), 0.27),
    ], m_coat, seg=18, aspect=0.82, sub=1)
    # Bosse dorsale couverte de balanes
    mk_sphere("hump", 0.26, m_coat, loc=(0, -0.04, 1.48), scale=(1.05, 0.95, 0.90), sculpt=0.14)
    for b_loc in [(-0.14, -0.20, 1.54), (0.10, -0.22, 1.46), (-0.28, -0.02, 1.62), (0.20, 0.22, 0.44)]:
        mk_barnacle(f"barn_{b_loc[0]:.2f}", 0.055, 0.032, 0.05, m_barn, loc=b_loc, rot=(-0.9, 0.3, 0))

    # Tête penchée en avant + yeux luisants #44ffb8 + algues drapées
    mk_sphere("head", 0.20, m_skin, loc=(0, 0.28, 1.74), scale=(0.90, 1.02, 1.08), sculpt=0.10)
    mk_box("jaw", 0.13, 0.14, 0.10, m_skin, loc=(0, 0.36, 1.60), bevel=0.28, sub=0)
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.028, m_lantern, loc=(s * 0.068, 0.46, 1.76), sub=0)

    # 10 rubans d'algues pendant de la tête, des épaules et de la taille
    kelp_specs = [
        ((-0.14, 0.24, 1.90), (-0.24, 0.26, 1.38), 0.048, 1.1),
        ((0.12, 0.26, 1.90), (0.22, 0.28, 1.44), 0.044, 2.3),
        ((0.0, 0.18, 1.94), (-0.04, 0.02, 1.32), 0.056, 3.5),
        ((-0.34, 0.08, 1.62), (-0.42, 0.06, 0.95), 0.060, 4.7),
        ((-0.26, -0.10, 1.60), (-0.32, -0.18, 0.88), 0.058, 5.9),
        ((0.28, -0.08, 1.60), (0.34, -0.18, 0.92), 0.056, 6.4),
        ((0.18, 0.22, 1.48), (0.24, 0.30, 0.96), 0.042, 7.1),
        ((-0.18, 0.24, 1.10), (-0.24, 0.28, 0.56), 0.048, 8.2),
        ((0.16, 0.24, 1.06), (0.20, 0.26, 0.50), 0.046, 9.4),
    ]
    for idx, (p0, p1, hw, sd) in enumerate(kelp_specs):
        v0, v1 = Vector(p0), Vector(p1)
        pts = [(v0.lerp(v1, k / 5.0), hw * (1.0 - (k / 5.0) * 0.55)) for k in range(6)]
        mk_kelp(f"kelp_{idx}", pts, m_kelp, waves=2.4, seed=sd, tint_fn=kelp_tint, sub=1)

    # Chaîne rouillée en bandoulière + tronçon pendant au poignet gauche
    for i in range(12):
        t = i / 11.0
        ang = t * math.pi * 1.15 - 0.35
        lx = -0.26 + t * 0.54
        ly = 0.24 * math.sin(ang) + 0.04
        lz = 1.54 - t * 0.44
        mk_chain_link(f"ch_chest_{i}", 0.052, 0.032, 0.013, m_rust,
                      loc=(lx, ly, lz), rot=(0.45 if i % 2 == 0 else -0.45, 0.4, 0.7))

    # Bras gauche lourd + chaîne pendante avec boulet/manille rouillée
    mk_limb("uarm_L", (-0.34, 0.12, 1.54), (-0.42, 0.18, 1.14), 0.10, 0.085, m_coat)
    mk_limb("farm_L", (-0.42, 0.18, 1.14), (-0.42, 0.32, 0.84), 0.085, 0.072, m_skin)
    mk_cyl("shackle_L", 0.082, 0.082, 0.07, m_rust, loc=(-0.42, 0.32, 0.86), rot=(0.2, 0, 0), sub=0)
    for j in range(6):
        mk_chain_link(f"ch_hang_{j}", 0.045, 0.028, 0.012, m_rust,
                      loc=(-0.42, 0.33, 0.78 - j * 0.065), rot=(0, 0, (j % 2) * math.pi * 0.5))
    mk_sphere("shackle_wt", 0.08, m_rust, loc=(-0.42, 0.33, 0.38), sculpt=0.10, sub=0)

    # Bras droit tendu en avant tenant la lanterne verdâtre lumineuse #44ffb8
    mk_limb("uarm_R", (0.34, 0.14, 1.54), (0.40, 0.46, 1.48), 0.10, 0.085, m_coat)
    mk_limb("farm_R", (0.40, 0.46, 1.48), (0.38, 0.86, 1.54), 0.085, 0.068, m_skin)
    mk_sphere("hand_R", 0.075, m_skin, loc=(0.38, 0.90, 1.54), sub=0)
    # Potence / crochet de lanterne
    mk_limb("lant_hook", (0.38, 0.86, 1.54), (0.38, 0.98, 1.50), 0.018, 0.016, m_rust, sub=0)
    mk_chain_link("lant_ring", 0.036, 0.036, 0.009, m_rust, loc=(0.38, 0.98, 1.45))

    # Lanterne abyssale (cage fer rouillé + flamme spectrale #44ffb8)
    lx, ly = 0.38, 0.98
    mk_cyl("lant_top", 0.13, 0.03, 0.11, m_rust, loc=(lx, ly, 1.36), seg=8, rings=2, sub=0)
    mk_cyl("lant_bot", 0.10, 0.12, 0.05, m_rust, loc=(lx, ly, 1.05), seg=8, rings=2, sub=0)
    mk_crystal("lant_fin", 0.03, 0.10, m_rust, loc=(lx, ly, 0.98), rot=(math.pi, 0, 0), sides=6)
    for k in range(4):
        ca = k * (math.pi * 0.5) + 0.4
        bx, by = lx + math.cos(ca) * 0.098, ly + math.sin(ca) * 0.098
        mk_limb(f"lant_bar_{k}", (bx, by, 1.07), (bx, by, 1.32), 0.011, 0.011, m_rust, seg=8, bulge=0.0, sub=0)
    # Cœur lumineux verdâtre + flammèche spectrale
    mk_sphere("lant_core", 0.072, m_lantern, loc=(lx, ly, 1.19), scale=(0.95, 0.95, 1.35), sub=1)
    mk_crystal("lant_flame", 0.045, 0.16, m_lantern, loc=(lx, ly, 1.24), sides=6)

    export_glb("hist_noye_lanterne.glb", 2.08)


# ==================== 4. CRABE CUIRASSÉ ====================
def build_crabe_cuirasse():
    clear_scene()
    m_shell = make_mat("skin_shell", hex_rgb("#8c2c24"), rough=0.36, metal=0.22, tex_kind="skin")
    m_slate = make_mat("metal_slate", hex_rgb("#3a4a54"), rough=0.32, metal=0.58, tex_kind="metal")
    m_gold = make_mat("gold_barn", hex_rgb("#d6a438"), rough=0.32, metal=0.72, tex_kind="metal")
    m_tooth = make_mat("bone_tooth", hex_rgb("#dfd6c0"), rough=0.36, tex_kind="stone")
    m_eye = make_mat("glow_eye", hex_rgb("#ffb830"), rough=0.06, emit=hex_rgb("#ff8800"), emit_str=3.8)

    def shell_tint(co, n, tz):
        # Crêtes foncées ardoise sur les bords et dessous
        if co.z < 0.0:
            return (0.45, 0.52, 0.60)
        return (1.05, 0.98, 0.95)

    # Carapace cuirassée large et massive + plaques thoraciques ardoise
    mk_sphere("carapace", 0.72, m_shell, loc=(0, -0.04, 0.78), scale=(1.22, 0.92, 0.56), sculpt=0.06, tint_fn=shell_tint)
    mk_sphere("plastron", 0.64, m_slate, loc=(0, -0.02, 0.58), scale=(1.10, 0.84, 0.36))
    # Crêtes blindées dorsales + bord frontal dentelé
    for i in range(5):
        ang = (i - 2) * 0.34
        mk_box(f"brow_sp_{i}", 0.12, 0.14, 0.12, m_slate,
               loc=(math.sin(ang) * 0.58, 0.54 * math.cos(ang), 0.84),
               rot=(0.35, 0, -ang), bevel=0.18, sub=0)
    mk_box("dorsal_plate", 0.92, 0.54, 0.18, m_slate, loc=(0, -0.08, 1.08), bevel=0.22, arch_y=0.08)

    # Yeux pédonculés lumineux + mandibules
    for s in (-1, 1):
        mk_limb(f"eyestalk_{s}", (s * 0.22, 0.54, 0.86), (s * 0.28, 0.68, 1.02), 0.036, 0.030, m_slate, sub=0)
        mk_sphere(f"eye_{s}", 0.048, m_eye, loc=(s * 0.28, 0.70, 1.04), sub=0)
        mk_crystal(f"mand_{s}", 0.045, 0.16, m_slate, loc=(s * 0.12, 0.64, 0.70), rot=(1.3, s * 0.4, 0), sides=4)

    # Carapace hérissée de balanes dorées (15 balanes côtelées asymétriques)
    barn_specs = [
        (0.00, -0.06, 1.15, 0.14, 0.085, 0.18, (0.05, 0.02, 0)),
        (-0.28, 0.08, 1.10, 0.12, 0.072, 0.16, (0.15, -0.25, 0)),
        (0.32, 0.02, 1.08, 0.13, 0.078, 0.17, (0.10, 0.28, 0)),
        (-0.52, -0.14, 0.98, 0.11, 0.065, 0.14, (-0.12, -0.42, 0)),
        (0.54, -0.18, 0.98, 0.12, 0.070, 0.15, (-0.15, 0.44, 0)),
        (-0.18, -0.36, 1.02, 0.10, 0.058, 0.13, (-0.32, -0.14, 0)),
        (0.20, -0.40, 0.98, 0.11, 0.062, 0.14, (-0.36, 0.16, 0)),
        (-0.68, 0.12, 0.90, 0.09, 0.052, 0.12, (0.20, -0.52, 0)),
        (0.68, 0.14, 0.90, 0.09, 0.052, 0.12, (0.22, 0.52, 0)),
        (0.05, 0.26, 1.06, 0.095, 0.055, 0.12, (0.28, 0.04, 0)),
        (-0.42, 0.28, 0.98, 0.085, 0.048, 0.11, (0.32, -0.30, 0)),
        (0.44, 0.28, 0.98, 0.085, 0.048, 0.11, (0.32, 0.32, 0)),
        (-0.02, -0.56, 0.84, 0.09, 0.052, 0.12, (-0.52, 0.0, 0)),
        (0.92, 0.62, 1.24, 0.095, 0.055, 0.12, (0.20, 0.40, 0)),
        (0.76, 0.56, 1.26, 0.08, 0.046, 0.10, (0.15, 0.25, 0)),
    ]
    for idx, (bx, by, bz, br, bt, bh, brot) in enumerate(barn_specs):
        mk_barnacle(f"barn_{idx}", br, bt, bh, m_gold, loc=(bx, by, bz), rot=brot, sides=8, seed=float(idx))

    # 6 pattes articulées (3 à gauche, 3 à droite) ancrées à Z=0
    for s in (-1, 1):
        for li, (y0, y_k, y_f, x_k, x_f, z_k) in enumerate([
            (0.18, 0.34, 0.42, 1.04, 1.24, 0.96),
            (-0.12, -0.14, -0.18, 1.16, 1.38, 0.98),
            (-0.42, -0.58, -0.72, 1.02, 1.22, 0.92),
        ]):
            p_hip = Vector((s * 0.64, y0, 0.62))
            p_knee = Vector((s * x_k, y_k, z_k))
            p_ank = Vector((s * (x_f - 0.04), y_f, 0.34))
            p_foot = Vector((s * x_f, y_f, 0.01))
            mk_limb(f"leg1_{s}_{li}", p_hip, p_knee, 0.095, 0.075, m_slate, bulge=0.14)
            mk_sphere(f"lknee_{s}_{li}", 0.088, m_shell, loc=p_knee, sub=0)
            mk_limb(f"leg2_{s}_{li}", p_knee, p_ank, 0.078, 0.056, m_shell, bulge=0.12)
            mk_limb(f"leg3_{s}_{li}", p_ank, p_foot, 0.054, 0.018, m_slate, bulge=0.05)

    # 2 pinces géantes dentelées asymétriques
    # Pince DROITE (+X) : Broyeuse colossale levée haut pour un profil imposant (Z jusqu'à ~1.78)
    mk_limb("clawR_arm", (0.58, 0.36, 0.72), (0.88, 0.64, 1.02), 0.14, 0.12, m_slate)
    mk_sphere("clawR_joint", 0.14, m_slate, loc=(0.88, 0.64, 1.02), sub=0)
    mk_sphere("clawR_palm", 0.34, m_shell, loc=(0.90, 0.78, 1.28), scale=(0.95, 1.25, 0.85), rot=(-0.34, 0.18, 0.25), sculpt=0.06)
    # Doigt inférieur fixe (massif) + dactyle supérieur mobile (relevé)
    mk_tube("clawR_bot", [
        ((0.88, 0.86, 1.18), 0.16),
        ((0.78, 1.24, 1.26), 0.11),
        ((0.60, 1.50, 1.38), 0.032),
    ], m_shell, seg=12, aspect=0.72, sub=1)
    mk_tube("clawR_top", [
        ((0.84, 0.90, 1.44), 0.15),
        ((0.74, 1.26, 1.72), 0.10),
        ((0.56, 1.52, 1.66), 0.028),
    ], m_slate, seg=12, aspect=0.72, sub=1)
    # Dents broyeuses épaisses sur pince droite
    for ti in range(4):
        u = ti / 3.0
        mk_sphere(f"toothRb_{ti}", 0.042 - u * 0.008, m_tooth, loc=(0.78 - u * 0.12, 1.14 + u * 0.28, 1.32 + u * 0.05), sub=0)
        mk_sphere(f"toothRt_{ti}", 0.040 - u * 0.008, m_tooth, loc=(0.76 - u * 0.12, 1.16 + u * 0.28, 1.59 - u * 0.01), sub=0)

    # Pince GAUCHE (-X) : Cisaille longue et acérée en garde basse vers l'avant
    mk_limb("clawL_arm", (-0.58, 0.36, 0.70), (-0.84, 0.62, 0.76), 0.12, 0.10, m_slate)
    mk_sphere("clawL_joint", 0.12, m_slate, loc=(-0.84, 0.62, 0.76), sub=0)
    mk_sphere("clawL_palm", 0.24, m_shell, loc=(-0.82, 0.82, 0.82), scale=(0.80, 1.35, 0.70), rot=(0.05, -0.15, -0.30), sculpt=0.05)
    mk_tube("clawL_bot", [
        ((-0.78, 0.94, 0.76), 0.105),
        ((-0.62, 1.30, 0.74), 0.068),
        ((-0.42, 1.56, 0.78), 0.016),
    ], m_shell, seg=10, aspect=0.68, sub=1)
    mk_tube("clawL_top", [
        ((-0.76, 0.94, 0.92), 0.100),
        ((-0.58, 1.28, 1.00), 0.062),
        ((-0.40, 1.54, 0.90), 0.015),
    ], m_slate, seg=10, aspect=0.68, sub=1)
    # Dents acérées en scie sur pince gauche
    for ti in range(5):
        u = ti / 4.0
        mk_crystal(f"toothLb_{ti}", 0.022, 0.075, m_tooth, loc=(-0.66 + u * 0.18, 1.16 + u * 0.30, 0.79), rot=(-0.2, 0, 0), sides=4)
        mk_crystal(f"toothLt_{ti}", 0.022, 0.075, m_tooth, loc=(-0.64 + u * 0.18, 1.16 + u * 0.30, 0.92 - u * 0.02), rot=(math.pi + 0.2, 0, 0), sides=4)

    export_glb("hist_crabe_cuirasse.glb", 1.90)


# ==================== 5. MANTE DES RONCES ====================
def build_mante_ronces():
    clear_scene()
    m_moss = make_mat("wood_moss", hex_rgb("#2e6b34"), rough=0.62, tex_kind="wood")
    m_lime = make_mat("skin_lime", hex_rgb("#9cff57"), rough=0.40, emit=hex_rgb("#52d620"), emit_str=0.40, tex_kind="skin")
    m_thorn = make_mat("wood_thorn", hex_rgb("#1c3d1e"), rough=0.46, tex_kind="wood")
    m_eye = make_mat("glow_eye", hex_rgb("#a8ff5e"), rough=0.05, emit=hex_rgb("#78ff22"), emit_str=4.0)

    def wing_tint(co, n, tz):
        # Bordures et nervures #9cff57 sur fond végétal #2e6b34
        if abs(co.x) < 0.05:
            return (1.25, 1.45, 0.90)
        return (0.95, 1.05, 0.95)

    # Abdomen segmenté bombé + épines dorsales
    mk_tube("abdomen", [
        ((0, -0.10, 0.92), 0.16),
        ((0, -0.44, 0.84), 0.25),
        ((0, -0.80, 0.90), 0.22),
        ((0, -1.06, 1.06), 0.08),
    ], m_moss, seg=16, ridge=0.10, aspect=0.82, sub=1)
    for idx, (ay, az, ar) in enumerate([(-0.34, 0.86, 0.24), (-0.56, 0.84, 0.26), (-0.78, 0.89, 0.22)]):
        mk_cyl(f"abd_ring_{idx}", ar, ar * 0.95, 0.06, m_lime, loc=(0, ay, az), rot=(1.35, 0, 0), seg=16, rings=2, sub=0)
        mk_crystal(f"abd_sp_{idx}", 0.032, 0.16, m_thorn, loc=(0, ay, az + 0.22), rot=(-0.4, 0, 0), sides=4)

    # Thorax allongé dressé en posture de combat
    mk_tube("thorax", [
        ((0, -0.04, 0.96), 0.15),
        ((0, 0.08, 1.30), 0.125),
        ((0, 0.22, 1.66), 0.135),
        ((0, 0.30, 1.90), 0.085),
    ], m_moss, seg=14, aspect=0.88, sub=1)
    for k in range(5):
        tz = 1.15 + k * 0.16
        ty = 0.03 + k * 0.05
        mk_crystal(f"th_sp_{k}", 0.028, 0.18, m_thorn, loc=(0, ty - 0.11, tz), rot=(-0.75, 0, 0), sides=4)

    # 4 pattes marcheuses épineuses ancrées à Z=0
    for s in (-1, 1):
        for li, (y0, y_k, y_f, x_k, x_f, z_k) in enumerate([
            (-0.02, 0.24, 0.34, 0.56, 0.48, 0.98),
            (-0.32, -0.58, -0.68, 0.64, 0.54, 1.04),
        ]):
            p_hip = Vector((s * 0.15, y0, 0.90))
            p_knee = Vector((s * x_k, y_k, z_k))
            p_foot = Vector((s * x_f, y_f, 0.01))
            mk_limb(f"wleg1_{s}_{li}", p_hip, p_knee, 0.055, 0.040, m_moss, bulge=0.10)
            mk_limb(f"wleg2_{s}_{li}", p_knee, p_foot, 0.042, 0.016, m_moss, bulge=0.04)
            mk_crystal(f"wknee_{s}_{li}", 0.032, 0.18, m_thorn, loc=p_knee, rot=(-0.2, s * 0.4, 0), sides=4)
            # Ronces sur le tibia
            for sp_t in (0.35, 0.65):
                sp_p = p_knee.lerp(p_foot, sp_t)
                mk_crystal(f"wsp_{s}_{li}_{sp_t}", 0.018, 0.11, m_thorn, loc=sp_p, rot=(0.4, s * 1.1, 0), sides=4)

    # Tête triangulaire de mante religieuse + grands yeux verts + antennes fouets
    bm_head = bmesh.new()
    # Triangle inversé (large en haut à Z=2.14, pointe mandibule à Z=1.90)
    top_l = bm_head.verts.new((-0.20, 0.36, 2.14))
    top_r = bm_head.verts.new((0.20, 0.36, 2.14))
    top_b = bm_head.verts.new((0.0, 0.22, 2.12))
    chin = bm_head.verts.new((0.0, 0.44, 1.88))
    nose = bm_head.verts.new((0.0, 0.48, 2.04))
    bm_head.faces.new((top_l, nose, chin))
    bm_head.faces.new((nose, top_r, chin))
    bm_head.faces.new((top_l, top_r, nose))
    bm_head.faces.new((top_r, top_l, top_b))
    bm_head.faces.new((top_l, chin, top_b))
    bm_head.faces.new((top_r, top_b, chin))
    add_bm("head_tri", bm_head, m_moss, smooth=True, sub=1)
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.078, m_eye, loc=(s * 0.19, 0.38, 2.10), scale=(0.95, 1.10, 1.05), sub=1)
        mk_crystal(f"mand_{s}", 0.024, 0.11, m_lime, loc=(s * 0.04, 0.46, 1.90), rot=(2.4, s * 0.25, 0), sides=4)
        mk_tube(f"ant_{s}", [
            ((s * 0.06, 0.38, 2.14), 0.016),
            ((s * 0.20, 0.32, 2.30), 0.011),
            ((s * 0.38, 0.14, 2.34), 0.005),
        ], m_lime, seg=6, sub=0)

    # Bras-faux épineux (raptorial forelegs)
    for s in (-1, 1):
        p_sh = Vector((s * 0.14, 0.22, 1.72))
        p_el = Vector((s * 0.30, 0.46, 1.38))
        p_wr = Vector((s * 0.36, 0.78, 1.66))
        p_sc = Vector((s * 0.28, 0.96, 1.24))
        p_tp = Vector((s * 0.22, 0.74, 1.02))
        mk_limb(f"coxa_{s}", p_sh, p_el, 0.055, 0.048, m_moss)
        # Fémur élargi et armé d'épines
        mk_tube(f"femur_{s}", [(p_el, 0.068), (p_el.lerp(p_wr, 0.5), 0.092), (p_wr, 0.056)], m_moss, seg=10, aspect=0.55, sub=1)
        for sp in range(5):
            u = 0.15 + sp * 0.18
            sp_p = p_el.lerp(p_wr, u) - Vector((0, 0.03, 0.06))
            mk_crystal(f"fem_sp_{s}_{sp}", 0.018, 0.12, m_thorn if sp % 2 == 0 else m_lime,
                       loc=sp_p, rot=(2.35, s * 0.25, 0), sides=4)
        # Lame-faux courbée du tibia avec dentelures internes
        mk_blade_arc(f"scythe_arm_{s}", [
            (p_wr, 0.11, 0.024),
            (p_wr.lerp(p_sc, 0.55), 0.13, 0.022),
            (p_sc, 0.09, 0.018),
            (p_tp, 0.02, 0.006),
        ], (1.0, 0.0, 0.0), m_lime if s == 1 else m_moss, sub=1)
        for sp in range(4):
            u = 0.22 + sp * 0.20
            sp_p = p_wr.lerp(p_sc, u) - Vector((0, 0.04, 0))
            mk_crystal(f"tib_sp_{s}_{sp}", 0.014, 0.10, m_thorn, loc=sp_p, rot=(-1.9, 0, 0), sides=4)

    # Ailes-feuilles déployées (2 grandes élytres-feuilles + 2 ailes inférieures)
    for s in (-1, 1):
        mk_flat_vane(f"wing_up_{s}", (s * 0.10, 0.02, 1.54), (s * 0.78, -0.96, 1.98), 0.28,
                     arch=0.10, thick=0.018, up_hint=(0, 0.4, 1), serrate=0.09, mat=m_moss, segs=9, sub=1, tint_fn=wing_tint)
        mk_flat_vane(f"wing_mid_{s}", (s * 0.10, 0.00, 1.46), (s * 0.92, -0.82, 1.60), 0.22,
                     arch=0.07, thick=0.014, up_hint=(0, 0.3, 1), serrate=0.08, mat=m_lime, segs=8, sub=1)
        mk_flat_vane(f"wing_low_{s}", (s * 0.08, -0.06, 1.38), (s * 0.56, -1.04, 1.34), 0.18,
                     arch=0.06, thick=0.012, up_hint=(0, 0.3, 1), serrate=0.07, mat=m_moss, segs=7, sub=1)

    export_glb("hist_mante_ronces.glb", 2.24)


# ==================== 6. MYCONIDE DES SPORES ====================
def build_myconide_spores():
    clear_scene()
    m_stem = make_mat("fung_stem", hex_rgb("#c4b8d8"), rough=0.76, tex_kind="wood")
    m_cap = make_mat("skin_cap", (1.0, 1.0, 1.0), rough=0.36, emit=hex_rgb("#5418a8"), emit_str=0.55, tex_kind="skin")
    m_cap_mini = make_mat("skin_cap_mini", hex_rgb("#7a2ad0"), rough=0.36, emit=hex_rgb("#5418a8"), emit_str=0.65, tex_kind="skin")
    m_cyan = make_mat("glow_cyan", hex_rgb("#5be0ff"), rough=0.12, emit=hex_rgb("#42d8ff"), emit_str=2.6, tex_kind="ice")
    m_violet = make_mat("glow_viol", hex_rgb("#a855ff"), rough=0.14, emit=hex_rgb("#8833ff"), emit_str=2.8)
    m_eye = make_mat("glow_eye", hex_rgb("#a6faff"), rough=0.05, emit=hex_rgb("#5be0ff"), emit_str=4.5)

    c_viol = hex_rgb("#7a2ad0")
    c_cyan = hex_rgb("#5be0ff")

    def stem_tint(co, n, tz):
        # Pied fibreux assombri vers les racines et strié verticalement
        stripe = 0.88 + 0.16 * math.sin(math.atan2(co.y, co.x) * 14.0)
        base = 0.58 + 0.48 * tz
        return (base * stripe * 0.95, base * stripe * 0.90, base * stripe * 1.05)

    def cap_tint(co, n, tz):
        # Chapeau violet profond #7a2ad0 au sommet -> rebord cyan lumineux #5be0ff
        rad = math.hypot(co.x, co.y)
        edge = max(0.0, min(1.0, (rad - 0.50) / 0.36))
        return (
            c_viol[0] * (1.0 - edge) + c_cyan[0] * edge,
            c_viol[1] * (1.0 - edge) + c_cyan[1] * edge,
            c_viol[2] * (1.0 - edge) + c_cyan[2] * edge,
        )

    # Pied fibreux + racines étalées (pieds à Z=0)
    for s in (-1, 1):
        mk_cyl(f"leg_{s}", 0.16, 0.12, 0.72, m_stem, loc=(s * 0.22, 0.0, 0.40),
               flute=0.12, flute_n=10, sculpt=0.06, seed=float(s + 3), tint_fn=stem_tint)
        for ri, ang in enumerate([-0.5, 0.0, 0.55]):
            rx = s * 0.22 + math.sin(ang) * 0.12 * s
            ry = math.cos(ang) * 0.24
            mk_tube(f"root_{s}_{ri}", [
                ((s * 0.22, 0.0, 0.14), 0.075),
                ((rx * 1.15, ry * 0.65, 0.06), 0.052),
                ((rx * 1.35, ry, 0.015), 0.020),
            ], m_stem, seg=8, sub=0)

    # Tronc fibreux bulbeux + collerette mycélienne (anneau du pied) + yeux lumineux
    mk_cyl("stalk", 0.26, 0.18, 0.86, m_stem, loc=(0, 0.0, 1.16), bulge=0.22, flute=0.10, flute_n=14, sculpt=0.06, tint_fn=stem_tint)
    mk_robe("collar_veil", 0.21, 0.35, 0.28, 1.32, m_stem, seg=24, folds=10, tatter=0.09, seed=3.3, tint_fn=stem_tint)
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.036, m_eye, loc=(s * 0.075, 0.22, 1.46), sub=0)
        # Bras fibreux noueux + pustules cyan aux mains
        mk_limb(f"uarm_{s}", (s * 0.24, 0.02, 1.34), (s * 0.44, 0.14, 1.06), 0.088, 0.072, m_stem, flute=0.10)
        mk_limb(f"farm_{s}", (s * 0.44, 0.14, 1.06), (s * 0.46, 0.36, 0.90), 0.074, 0.058, m_stem, flute=0.10)
        for fi in range(3):
            mk_sphere(f"finger_{s}_{fi}", 0.028, m_cyan if fi == 1 else m_stem,
                      loc=(s * (0.43 + fi * 0.03), 0.42, 0.86 - fi * 0.02), sub=0)

    # Petit champignon parasite sur l'épaule gauche
    mk_limb("sh_mini_st", (-0.28, -0.02, 1.36), (-0.40, -0.04, 1.54), 0.042, 0.032, m_stem, sub=0)
    mk_sphere("sh_mini_cp", 0.14, m_cap_mini, loc=(-0.41, -0.04, 1.56), scale=(1.1, 1.1, 0.45), rot=(0, -0.3, 0), sub=1)

    # Grand chapeau fongique lumineux violet/cyan (dôme sculpté + lamelles cyan rayonnantes dessous)
    bm_cap = bmesh.new()
    segs_u, rings_v = 36, 12
    cap_rings = []
    for j in range(rings_v + 1):
        t = j / rings_v
        ang_el = t * math.pi * 0.52
        rad = 0.90 * math.sin(ang_el)
        z = 1.62 + 0.48 * math.cos(ang_el)
        rv = []
        for i in range(segs_u):
            a = 2.0 * math.pi * i / segs_u
            ruffle = 1.0 + (0.07 * math.sin(a * 7.0 + 0.6) + 0.04 * math.cos(a * 11.0)) * (t ** 1.6)
            dz = -0.05 * math.sin(a * 7.0 + 0.6) * (t ** 2)
            rv.append(bm_cap.verts.new((math.cos(a) * rad * ruffle, math.sin(a) * rad * ruffle, z + dz)))
        cap_rings.append(rv)
    for j in range(rings_v):
        for i in range(segs_u):
            ni = (i + 1) % segs_u
            bm_cap.faces.new((cap_rings[j][i], cap_rings[j][ni], cap_rings[j + 1][ni], cap_rings[j + 1][i]))
    # Rebord épais replié vers l'intérieur sous le chapeau
    inner_ring = [bm_cap.verts.new((math.cos(2 * math.pi * i / segs_u) * 0.22,
                                     math.sin(2 * math.pi * i / segs_u) * 0.22, 1.64)) for i in range(segs_u)]
    for i in range(segs_u):
        ni = (i + 1) % segs_u
        bm_cap.faces.new((cap_rings[-1][i], cap_rings[-1][ni], inner_ring[ni], inner_ring[i]))
    add_bm("cap_main", bm_cap, m_cap, smooth=True, seed=5.2, tint_fn=cap_tint, sub=1)

    # 20 lamelles lumineuses cyan rayonnant sous le chapeau
    for g in range(20):
        a = g * (2.0 * math.pi / 20.0)
        p0 = (math.cos(a) * 0.20, math.sin(a) * 0.20, 1.63)
        p1 = (math.cos(a) * 0.80, math.sin(a) * 0.80, 1.62)
        mk_flat_vane(f"gill_{g}", p0, p1, 0.036, arch=-0.02, thick=0.008, up_hint=(0, 0, -1), mat=m_cyan, segs=4, sub=0)

    # Taches bioluminescentes sur le chapeau + mini-champignons satellites
    spots = [
        (0.0, 0.12, 2.08, 0.095), (-0.34, 0.28, 1.98, 0.078), (0.36, 0.24, 1.98, 0.082),
        (-0.56, -0.14, 1.86, 0.072), (0.52, -0.22, 1.88, 0.076), (0.08, -0.52, 1.90, 0.085),
        (-0.22, -0.44, 1.94, 0.062), (0.28, 0.56, 1.80, 0.068), (-0.42, 0.50, 1.80, 0.062),
        (0.66, 0.10, 1.76, 0.060), (-0.68, 0.16, 1.74, 0.058), (0.04, 0.62, 1.82, 0.068),
    ]
    for idx, (sx, sy, sz, sr) in enumerate(spots):
        mk_sphere(f"spot_{idx}", sr, m_cyan if idx % 2 == 0 else m_violet,
                  loc=(sx, sy, sz), scale=(1.0, 1.0, 0.48), sub=0)

    # Spores flottantes lumineuses tout autour du chapeau (halo asymétrique cyan / violet)
    for idx in range(16):
        ang = idx * (2.0 * math.pi / 16.0) + (idx % 3) * 0.18
        r_orb = 0.96 + (idx % 4) * 0.11
        sz = 1.54 + ((idx * 7) % 5) * 0.15
        sr = 0.032 + (idx % 3) * 0.015
        mat_sp = m_cyan if idx % 2 == 0 else m_violet
        mk_sphere(f"spore_{idx}", sr, mat_sp,
                  loc=(math.cos(ang) * r_orb, math.sin(ang) * r_orb, sz),
                  seg=12, ring=8, sub=0)

    export_glb("hist_myconide_spores.glb", 2.20)


MOBS = [
    build_spectre_givre,
    build_harfang_astral,
    build_noye_lanterne,
    build_crabe_cuirasse,
    build_mante_ronces,
    build_myconide_spores,
]

if __name__ == "__main__":
    only = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    for fn in MOBS:
        if not only or any(k in fn.__name__ for k in only):
            fn()
    print("DONE HIST MOBS LOT 1!")
