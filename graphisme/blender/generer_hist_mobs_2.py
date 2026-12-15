# -*- coding: utf-8 -*-
"""Générateur Blender 5.3 V5 PBR 1024×1024 (Normal + Roughness + Cavity AO + UV tri-planaires) :
6 nouveaux mobs d'Histoire (Lot 2 — Désert, Cieux & Citadelle du Voile) :
  1. hist_scorpion_ambre.glb  (Scorpion d'Ambre)
  2. hist_momie_soleil.glb    (Garde-Momie Solaire)
  3. hist_gargouille_astrale.glb (Gargouille Astrale)
  4. hist_faucheur_voile.glb  (Faucheur du Voile)
  5. hist_oeil_abime.glb      (Œil de l'Abîme)
  6. hist_automate_airain.glb (Automate d'Airain)

Pipeline V5 PBR strict (identique à generer_plage_et_10_nouveaux.py) :
  - tex_pbr_10/{fur,skin,wood,stone,ice,cloth,metal}_{nrm,rgh}.png
  - Un seul ShaderNodeMix(MULTIPLY) : BaseColor * VertexColor 'Col'
  - IMG_CACHE.clear() dans clear_scene()
  - Pas de export_colors, export_image_format="JPEG", export_image_quality=86
  - Face vers +Z en glTF / -Y dans Blender, pieds à Z=0, hauteur normalisée 1.85m–2.40m.
"""
import bpy
import bmesh
import math
import os
import sys
from mathutils import Vector, Matrix, Euler

OUT_DIR = r"c:\Users\T\Documents\qg\arene-des-dragons\models\ennemis_aaa"
TEX_DIR = r"c:\Users\T\Documents\qg\arene-des-dragons\graphisme\blender\tex_pbr_10"
os.makedirs(OUT_DIR, exist_ok=True)
IMG_CACHE = {}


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
    return tuple((int(h[i:i+2], 16) / 255.0) ** 2.2 for i in (0, 2, 4))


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
        elif any(k in nl for k in ("skin", "scale", "croc", "flesh", "tent", "eyeball", "abyss")):
            tex_kind = "skin"
        elif any(k in nl for k in ("wood", "bark", "haft")):
            tex_kind = "wood"
        elif any(k in nl for k in ("stone", "coral", "sand", "bone", "granite", "lapis", "chitin")):
            tex_kind = "stone"
        elif any(k in nl for k in ("ice", "crys", "glass", "jelly", "amber", "astral")):
            tex_kind = "ice"
        elif any(k in nl for k in ("steel", "metal", "gold", "brass", "copper", "bronze", "iron", "obs", "armor", "blade")):
            tex_kind = "metal"
        elif any(k in nl for k in ("cloth", "coat", "robe", "leather", "cape", "hat", "sakura", "wrap", "shroud", "hood")):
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
    mw = Matrix.LocRotScale(ob.location, ob.rotation_euler, ob.scale)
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
                wco = mw @ co
                tr, tg, tb = tint_fn(wco, n, tz)
                r, g, b = r * tr, g * tg, b * tb
            ca.data[li].color = (max(0.0, min(1.0, r)), max(0.0, min(1.0, g)), max(0.0, min(1.0, b)), 1.0)


def add_bm(name, bm, mat, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=True, seed=1.0, tint_fn=None, sub=1):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if sub > 0 and len(bm.faces) < 2400:
        bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=sub, smooth=0.35 if smooth else 0.0, use_grid_fill=True)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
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


# ==================== HELPERS GÉOMÉTRIQUES ====================
def mk_sphere(name, r, mat, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), seg=24, ring=16, sculpt=0.0, freq=7.0, seed=1.0, smooth=True, tint_fn=None, sub=1):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=ring, radius=r)
    if sculpt > 0:
        for v in bm.verts:
            v.co *= 1.0 + fbm(v.co.x / max(r, 0.05), v.co.y / max(r, 0.05), v.co.z / max(r, 0.05), freq, seed) * sculpt
    return add_bm(name, bm, mat, loc, rot, scale, smooth=smooth, seed=seed, tint_fn=tint_fn, sub=sub)


def mk_box(name, sx, sy, sz, mat, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.14, segs=2, arch_y=0.0, arch_z=0.0, smooth=True, seed=1.0, sub=1, tint_fn=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    if arch_y or arch_z:
        bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=2, use_grid_fill=True)
    for v in bm.verts:
        nx = v.co.x * 2.0
        ny = v.co.y * 2.0
        v.co.x *= sx
        v.co.y *= sy
        v.co.z *= sz
        if arch_y:
            v.co.y += (1.0 - nx * nx) * arch_y
        if arch_z:
            v.co.z += (1.0 - nx * nx) * arch_z - (ny * ny) * abs(arch_z) * 0.35
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(sx, sy, sz) * bevel, segments=segs, affect="EDGES", clamp_overlap=True)
    return add_bm(name, bm, mat, loc, rot, smooth=smooth, seed=seed, sub=sub, tint_fn=tint_fn)


def mk_cyl(name, r1, r2, h, mat, loc=(0, 0, 0), rot=(0, 0, 0), seg=22, rings=6, bulge=0.0, sculpt=0.0, smooth=True, seed=1.0, sub=1, tint_fn=None):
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
            rr = r * (1.0 + fbm(math.cos(a), math.sin(a), t * 4.0, 5.5, seed) * sculpt) if sculpt else r
            rv.append(bm.verts.new((math.cos(a) * max(0.004, rr), math.sin(a) * max(0.004, rr), z)))
        rv_all.append(rv)
    for j in range(rings):
        for i in range(seg):
            ni = (i + 1) % seg
            bm.faces.new((rv_all[j][i], rv_all[j][ni], rv_all[j+1][ni], rv_all[j+1][i]))
    bm.faces.new(list(reversed(rv_all[0])))
    bm.faces.new(rv_all[-1])
    return add_bm(name, bm, mat, loc, rot, smooth=smooth, seed=seed, sub=sub, tint_fn=tint_fn)


def mk_limb(name, p1, p2, r1, r2, mat, seg=18, bulge=0.14, sculpt=0.0, sub=1, tint_fn=None):
    v1, v2 = Vector(p1), Vector(p2)
    dv = v2 - v1
    if dv.length < 1e-4:
        return None
    q = Vector((0, 0, 1)).rotation_difference(dv.normalized())
    return mk_cyl(name, r1, r2, dv.length, mat, loc=(v1 + v2) * 0.5, rot=q.to_euler(), seg=seg, rings=6, bulge=bulge, sculpt=sculpt, sub=sub, tint_fn=tint_fn)


def mk_crystal(name, r, h, mat, loc=(0, 0, 0), rot=(0, 0, 0), sides=6, sub=1, tint_fn=None):
    bm = bmesh.new()
    top = bm.verts.new((0, 0, h * 0.65))
    bot = bm.verts.new((0, 0, -h * 0.35))
    ring = [bm.verts.new((math.cos(2 * math.pi * i / sides) * r * (0.88 + 0.22 * (i % 2)),
                          math.sin(2 * math.pi * i / sides) * r * (0.88 + 0.22 * (i % 2)), 0)) for i in range(sides)]
    for i in range(sides):
        ni = (i + 1) % sides
        bm.faces.new((ring[i], ring[ni], top))
        bm.faces.new((ring[ni], ring[i], bot))
    return add_bm(name, bm, mat, loc, rot, smooth=False, sub=sub, tint_fn=tint_fn)


def mk_tube(name, pts_r, mat, seg=14, ridge=0.0, sub=1, smooth_spline=True, tint_fn=None, smooth=True):
    pts = [Vector(p) for p, _ in pts_r]
    rads = [r for _, r in pts_r]
    if smooth_spline and len(pts) >= 3:
        s_pts, s_rads = [], []
        n = len(pts)
        for i in range(n - 1):
            p0 = pts[max(0, i - 1)]
            p1 = pts[i]
            p2 = pts[i + 1]
            p3 = pts[min(n - 1, i + 2)]
            r1_, r2_ = rads[i], rads[i + 1]
            steps = 3 if i < n - 2 else 4
            for st in range(steps):
                t = st / 3.0
                t2, t3 = t * t, t * t * t
                pt = 0.5 * ((2 * p1) + (-p0 + p2) * t +
                            (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
                            (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
                s_pts.append(pt)
                s_rads.append(r1_ * (1.0 - t) + r2_ * t)
        pts, rads = s_pts, s_rads

    bm = bmesh.new()
    rings = []
    n = len(pts)
    prev_side = None
    for idx, (p, rad) in enumerate(zip(pts, rads)):
        tang = pts[min(n - 1, idx + 1)] - pts[max(0, idx - 1)]
        if tang.length < 1e-5:
            tang = Vector((0, 0, 1))
        else:
            tang.normalize()
        if prev_side is None:
            up = Vector((0, 0, 1)) if abs(tang.z) < 0.92 else Vector((1, 0, 0))
            side = tang.cross(up).normalized()
        else:
            side = prev_side - tang * prev_side.dot(tang)
            if side.length < 1e-4:
                up = Vector((0, 0, 1)) if abs(tang.z) < 0.92 else Vector((1, 0, 0))
                side = tang.cross(up).normalized()
            else:
                side.normalize()
        prev_side = side
        up2 = side.cross(tang).normalized()
        r = rad * (1.0 + math.sin(idx * 2.4) * ridge)
        rings.append([bm.verts.new(p + (side * math.cos(2 * math.pi * i / seg) + up2 * math.sin(2 * math.pi * i / seg)) * max(0.004, r)) for i in range(seg)])
    for j in range(n - 1):
        for i in range(seg):
            ni = (i + 1) % seg
            bm.faces.new((rings[j][i], rings[j][ni], rings[j+1][ni], rings[j+1][i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return add_bm(name, bm, mat, smooth=smooth, sub=sub, tint_fn=tint_fn)


def mk_torus(name, center, major, minor, mat, rot=(0, 0, 0), seg=24, rseg=10, sub=0, tint_fn=None):
    bm = bmesh.new()
    xform = Matrix.Translation(Vector(center)) @ Euler(rot).to_matrix().to_4x4()
    rings = []
    for i in range(seg):
        th = 2.0 * math.pi * i / seg
        ct, st = math.cos(th), math.sin(th)
        ring = []
        for j in range(rseg):
            ph = 2.0 * math.pi * j / rseg
            r = major + minor * math.cos(ph)
            ring.append(bm.verts.new(xform @ Vector((r * ct, r * st, minor * math.sin(ph)))))
        rings.append(ring)
    for i in range(seg):
        r0, r1 = rings[i], rings[(i + 1) % seg]
        for j in range(rseg):
            jn = (j + 1) % rseg
            bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
    return add_bm(name, bm, mat, smooth=True, sub=sub, tint_fn=tint_fn)


def mk_robe(name, r_top, r_bot, h, z_mid, mat, seg=36, folds=8, tatter=0.10, seed=1.0, sub=1, tint_fn=None, thick=0.022, y_scale=0.88, twist=0.0):
    bm = bmesh.new()
    rings = []
    n_rings = 12
    for j in range(n_rings + 1):
        t = j / float(n_rings)
        z = z_mid + h * (0.5 - t)
        r = r_top * (1.0 - t) + r_bot * t
        rv = []
        for i in range(seg):
            a = 2.0 * math.pi * i / seg + twist * t
            fold = 1.0 + math.sin(a * folds + seed) * 0.11 * (t ** 0.85) + math.cos(a * (folds * 2 + 1) - t * 3.5) * 0.035 * t
            dz = -abs(math.sin(a * 5.0 + seed * 2.0)) * tatter * (t ** 2)
            rv.append(bm.verts.new((math.cos(a) * r * fold, math.sin(a) * r * fold * y_scale, z + dz)))
        rings.append(rv)
    for j in range(n_rings):
        for i in range(seg):
            ni = (i + 1) % seg
            bm.faces.new((rings[j][i], rings[j][ni], rings[j+1][ni], rings[j+1][i]))
    if thick > 0:
        bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick)
    return add_bm(name, bm, mat, seed=seed, sub=sub, tint_fn=tint_fn)


def mb_capsule(elems, p1, p2, r1, r2, steps=8):
    v1, v2 = Vector(p1), Vector(p2)
    for i in range(steps + 1):
        t = i / max(1, steps)
        p = v1.lerp(v2, t)
        r = (r1 * (1.0 - t) + r2 * t) * 1.48
        elems.append({"co": (p.x, p.y, p.z), "r": r})


def mk_metaball(name, elems, mat, resolution=0.032, displace=0.012, disp_freq=11.0, seed=1.0, tint_fn=None):
    mb = bpy.data.metaballs.new(name + "_mb")
    mb.resolution = resolution
    mb.render_resolution = resolution
    mb.threshold = 0.6
    for e in elems:
        el = mb.elements.new(type=e.get("type", "BALL"))
        el.co = e["co"]
        el.radius = e["r"]
    m_ob = bpy.data.objects.new(name + "_mbo", mb)
    bpy.context.scene.collection.objects.link(m_ob)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(m_ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(m_ob, do_unlink=True)
    bpy.data.metaballs.remove(mb)

    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.smooth_vert(bm, verts=bm.verts[:], factor=0.45, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.normal_update()
    if displace > 0:
        for v in bm.verts:
            co = v.co
            d = (fbm(co.x, co.y, co.z, disp_freq, seed) * 0.78 +
                 fbm(co.x * 2.8, co.y * 2.8, co.z * 2.8, disp_freq * 2.1, seed + 5.0) * 0.28) * displace
            v.co += v.normal * d
    return add_bm(name, bm, mat, seed=seed, tint_fn=tint_fn, sub=0)


def mk_loft(name, sections, mat, seg=24, cap_ends=True, smooth=True, seed=1.0, tint_fn=None, sub=0):
    bm = bmesh.new()
    rings = []
    for ctr, rx, ry, rot, keel in sections:
        c = Vector(ctr)
        R = Euler(rot).to_matrix() if rot else Matrix.Identity(3)
        rv = []
        for i in range(seg):
            a = 2.0 * math.pi * i / seg
            lx = math.cos(a) * rx
            ly = math.sin(a) * ry
            if keel and ly > 0:
                ly += keel * (ly / max(1e-4, ry)) ** 2
            p = c + R @ Vector((lx, ly, 0.0))
            rv.append(bm.verts.new(p))
        rings.append(rv)
    for j in range(len(rings) - 1):
        for i in range(seg):
            ni = (i + 1) % seg
            bm.faces.new((rings[j][i], rings[j][ni], rings[j+1][ni], rings[j+1][i]))
    if cap_ends:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    return add_bm(name, bm, mat, smooth=smooth, seed=seed, tint_fn=tint_fn, sub=sub)


def mk_blade(name, p_base, p_tip, width, thick, mat, curve=0.0, hook=0.0, steps=8, smooth=False, seed=1.0, tint_fn=None):
    a, b = Vector(p_base), Vector(p_tip)
    d = b - a
    if d.length < 1e-4:
        return None
    z_ax = d.normalized()
    up = Vector((0, 0, 1)) if abs(z_ax.z) < 0.90 else Vector((1, 0, 0))
    w_ax = z_ax.cross(up).normalized()
    t_ax = z_ax.cross(w_ax).normalized()

    bm = bmesh.new()
    rings = []
    for k in range(steps):
        t = k / float(steps)
        w = width * (1.0 - 0.58 * (t ** 1.5)) * (0.86 + 0.26 * math.sin(math.pi * t))
        th = thick * (1.0 - 0.60 * t)
        off = w_ax * (curve * math.sin(math.pi * t)) + t_ax * (hook * (t ** 2))
        ctr = a.lerp(b, t) + off
        rings.append([
            bm.verts.new(ctr + w_ax * w),
            bm.verts.new(ctr + t_ax * th),
            bm.verts.new(ctr - w_ax * w),
            bm.verts.new(ctr - t_ax * th),
        ])
    tip_v = bm.verts.new(b + t_ax * hook)
    base_v = bm.verts.new(a)
    for k in range(len(rings) - 1):
        r0, r1 = rings[k], rings[k + 1]
        for i in range(4):
            ni = (i + 1) % 4
            bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
    for i in range(4):
        ni = (i + 1) % 4
        bm.faces.new((rings[-1][i], rings[-1][ni], tip_v))
        bm.faces.new((rings[0][ni], rings[0][i], base_v))
    return add_bm(name, bm, mat, smooth=smooth, seed=seed, tint_fn=tint_fn, sub=0)


def mk_hood(name, head_pos, r_open, depth, peak_back, mat, brow_drop=0.06, seed=1.0, tint_fn=None):
    hp = Vector(head_pos)
    bm = bmesh.new()
    seg = 28
    slices = [
        (depth * 0.65, -0.02, r_open * 0.96, r_open * 1.14, -brow_drop),
        (depth * 0.38,  0.02, r_open * 1.08, r_open * 1.16, -brow_drop * 0.45),
        (depth * 0.04,  0.04, r_open * 1.12, r_open * 1.12,  0.00),
        (-depth * 0.34, 0.03, r_open * 0.94, r_open * 0.96,  0.01),
        (-depth * 0.64, 0.00, r_open * 0.60, r_open * 0.66,  0.02),
        (-depth * 0.96 - peak_back, -0.10, 0.026, 0.036, 0.00),
    ]
    rings = []
    for y_o, z_o, rx, rz, dr in slices:
        rv = []
        for i in range(seg):
            a = 2.0 * math.pi * i / seg
            fold = 1.0 + math.sin(a * 5.0 + seed) * 0.048
            x = math.cos(a) * rx * fold
            sa = math.sin(a)
            peak_dip = dr * max(0.0, 1.0 - abs(x) / max(1e-4, rx * 0.75)) if sa > 0.25 else 0.0
            z = sa * rz * fold + peak_dip
            y = y_o + (0.055 * sa if y_o > 0 else 0.0)
            rv.append(bm.verts.new(hp + Vector((x, y, z))))
        rings.append(rv)
    for j in range(len(rings) - 1):
        for i in range(seg):
            ni = (i + 1) % seg
            bm.faces.new((rings[j][i], rings[j][ni], rings[j+1][ni], rings[j+1][i]))
    bm.faces.new(rings[-1])
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.032)
    return add_bm(name, bm, mat, smooth=True, seed=seed, tint_fn=tint_fn, sub=1)


def mk_cape(name, p_top, w_top, w_bot, h, sweep_back, mat, folds=7, tatter=0.09, thick=0.024, seed=2.0, tint_fn=None):
    pt = Vector(p_top)
    bm = bmesh.new()
    nx, nz = 18, 12
    grid = []
    for j in range(nz + 1):
        tz = j / float(nz)
        w = w_top * (1.0 - tz) + w_bot * tz
        z = pt.z - h * tz
        y_base = pt.y - sweep_back * (tz ** 1.25)
        row = []
        for i in range(nx + 1):
            tx = (i / float(nx)) * 2.0 - 1.0
            arch = (1.0 - tx * tx) * (-0.09 - 0.10 * tz)
            pleat = math.sin(tx * math.pi * folds * 0.5 + seed) * 0.048 * (0.25 + 0.75 * tz)
            dz = -abs(math.sin(tx * 4.5 + seed)) * tatter * (tz ** 2.0)
            row.append(bm.verts.new((pt.x + tx * w * 0.5, y_base + arch + pleat, z + dz)))
        grid.append(row)
    for j in range(nz):
        for i in range(nx):
            bm.faces.new((grid[j][i], grid[j][i+1], grid[j+1][i+1], grid[j+1][i]))
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick)
    return add_bm(name, bm, mat, smooth=True, seed=seed, tint_fn=tint_fn, sub=1)


def mk_hand_grip(name, loc, rot, mat, scale=1.0):
    p = Vector(loc)
    mk_box(name + "_palm", 0.078 * scale, 0.105 * scale, 0.068 * scale, mat, loc=p, rot=rot, bevel=0.28, sub=0)
    mk_box(name + "_knk", 0.082 * scale, 0.055 * scale, 0.055 * scale, mat,
           loc=p + Euler(rot).to_matrix() @ Vector((0, 0.04 * scale, 0.015 * scale)), rot=rot, bevel=0.30, sub=0)


def mk_humanoid_legs(prefix, hip_w, hip_z, l_stride, r_stride, r_thigh, r_shin, mat_thigh, mat_boot, mat_trim=None, knee_bend=0.14):
    for s, stride in ((-1, l_stride), (1, r_stride)):
        hip = Vector((s * hip_w, stride * 0.25, hip_z))
        knee = Vector((s * (hip_w + 0.02), stride * 0.85 + knee_bend, hip_z * 0.52))
        ankle = Vector((s * (hip_w + 0.01), stride, 0.13))
        mk_limb(f"{prefix}_th_{s}", hip, knee, r_thigh, r_thigh * 0.78, mat_thigh, seg=18, bulge=0.16)
        mk_limb(f"{prefix}_sh_{s}", knee, ankle, r_shin, r_shin * 0.78, mat_boot, seg=18, bulge=0.14)
        mk_sphere(f"{prefix}_kn_{s}", r_shin * 1.06, mat_trim or mat_boot, loc=knee + Vector((0, 0.045, 0)), scale=(0.92, 0.95, 1.15), seg=16, ring=12, sub=0)
        mk_cyl(f"{prefix}_cf_{s}", r_shin * 1.12, r_shin * 1.24, 0.10, mat_trim or mat_boot, loc=knee.lerp(ankle, 0.24), rot=(0.1, 0, 0), seg=18, sub=0)
        rot_z = -s * 0.12
        mk_box(f"{prefix}_ft_{s}", r_shin * 1.45, 0.29, 0.11, mat_boot, loc=(s * (hip_w + 0.01), stride + 0.075, 0.055), rot=(0, 0, rot_z), bevel=0.28, segs=3, sub=0)
        mk_sphere(f"{prefix}_toe_{s}", r_shin * 0.72, mat_boot, loc=(s * (hip_w + 0.01) - math.sin(rot_z) * 0.17, stride + 0.19, 0.052), scale=(1.0, 1.25, 0.65), seg=14, ring=10, sub=0)


# ==================== EXPORT V5 PBR 1024×1024 ====================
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
        filepath=path, export_format="GLB", use_selection=True,
        export_apply=True, export_normals=True, export_materials="EXPORT",
        export_image_format="JPEG", export_image_quality=86,
    )
    ob.data.calc_loop_triangles()
    print(f"[OK] {filename}: {len(ob.data.polygons)} polys ({len(ob.data.loop_triangles)} tris), {os.path.getsize(path)/1024.0:.1f} KB")


# ==================== 1. SCORPION D'AMBRE ====================
def build_hist_scorpion_ambre():
    clear_scene()
    m_amber = make_mat("amber_carapace", hex_rgb("#c97a1a"), rough=0.14, metal=0.16, emit=hex_rgb("#9a4504"), emit_str=0.40, tex_kind="ice", nrm_str=1.20)
    m_gold  = make_mat("gold_trim", hex_rgb("#ffcf5a"), rough=0.20, metal=0.78, tex_kind="metal", nrm_str=0.85)
    m_dark  = make_mat("chitin_dark", hex_rgb("#5e2c06"), rough=0.48, metal=0.18, tex_kind="stone", nrm_str=1.35)
    m_sting = make_mat("glow_sting", hex_rgb("#ff6a00"), rough=0.08, emit=hex_rgb("#ff4500"), emit_str=2.6)
    m_eye   = make_mat("eye_scorp", hex_rgb("#ffd644"), rough=0.06, emit=hex_rgb("#ffaa00"), emit_str=2.8)

    def amber_tint(co, n, tz):
        if n.z > 0.45:
            return (1.16, 1.06, 0.90)
        return (0.85, 0.72, 0.58)

    # Céphalothorax + abdomen cuirassé ambre-or
    body_sec = [
        ((-0.0, -0.66, 0.48), 0.18, 0.14, (math.pi / 2, 0, 0), 0.03),
        ((-0.0, -0.36, 0.52), 0.34, 0.22, (math.pi / 2, 0, 0), 0.05),
        ((-0.0,  0.02, 0.54), 0.44, 0.25, (math.pi / 2, 0, 0), 0.06),
        ((-0.0,  0.38, 0.52), 0.42, 0.23, (math.pi / 2, 0, 0), 0.05),
        ((-0.0,  0.66, 0.48), 0.28, 0.17, (math.pi / 2, 0, 0), 0.03),
    ]
    mk_loft("scorp_body", body_sec, m_amber, seg=24, tint_fn=amber_tint, sub=1)
    mk_sphere("scorp_under", 0.36, m_dark, loc=(0, 0.04, 0.36), scale=(1.05, 1.58, 0.42), seg=18, ring=12, sub=0)

    # 6 plaques dorsales segmentées en ambre et bordure or
    for idx, (y_p, w_p, l_p, z_p) in enumerate([
        (0.46, 0.62, 0.34, 0.72),
        (0.22, 0.72, 0.24, 0.75),
        (-0.02, 0.76, 0.24, 0.76),
        (-0.26, 0.70, 0.24, 0.74),
        (-0.48, 0.56, 0.22, 0.70),
        (-0.66, 0.38, 0.20, 0.65),
    ]):
        mk_box(f"terg_plate_{idx}", w_p, l_p, 0.10, m_amber if idx % 2 == 0 else m_gold,
               loc=(0, y_p, z_p), rot=(0.08, 0, 0), bevel=0.22, arch_z=0.06, sub=0)
        mk_box(f"terg_rim_{idx}", w_p * 0.96, 0.045, 0.06, m_gold,
               loc=(0, y_p - l_p * 0.42, z_p + 0.03), rot=(0.12, 0, 0), bevel=0.25, arch_z=0.05, sub=0)

    # Visage, chélicères et yeux ambre brillants
    for s in (-1, 1):
        mk_tube(f"chel_{s}", [
            ((s * 0.10, 0.68, 0.46), 0.048),
            ((s * 0.12, 0.84, 0.48), 0.036),
            ((s * 0.05, 0.92, 0.43), 0.012),
        ], m_gold, seg=10, sub=0)
        mk_sphere(f"eye_main_{s}", 0.036, m_eye, loc=(s * 0.09, 0.62, 0.64), sub=0)
        mk_sphere(f"eye_lat1_{s}", 0.026, m_eye, loc=(s * 0.22, 0.65, 0.58), sub=0)
        mk_sphere(f"eye_lat2_{s}", 0.022, m_eye, loc=(s * 0.27, 0.58, 0.56), sub=0)

        # 2 grosses pinces lourdes articulées
        sh = Vector((s * 0.34, 0.54, 0.48))
        el = Vector((s * 0.72, 0.62, 0.58))
        wr = Vector((s * 0.74, 1.00, 0.56))
        palm = Vector((s * 0.64, 1.24, 0.55))
        mk_sphere(f"p_sh_{s}", 0.11, m_gold, loc=sh, sub=0)
        mk_limb(f"p_arm_{s}", sh, el, 0.11, 0.125, m_amber, seg=16, bulge=0.18)
        mk_sphere(f"p_el_{s}", 0.12, m_gold, loc=el, sub=0)
        mk_crystal(f"p_el_sp_{s}", 0.05, 0.18, m_gold, loc=el + Vector((s * 0.10, -0.02, 0.06)), rot=(-0.2, s * 0.9, 0), sides=5, sub=0)
        mk_limb(f"p_fore_{s}", el, wr, 0.125, 0.15, m_amber, seg=16, bulge=0.16)
        mk_sphere(f"p_palm_{s}", 0.20, m_amber, loc=palm, scale=(0.95, 1.55, 0.68), rot=(0, 0, s * 0.22), seg=22, ring=14, sculpt=0.05, tint_fn=amber_tint)
        mk_box(f"p_crest_{s}", 0.06, 0.42, 0.12, m_gold, loc=palm + Vector((s * 0.08, 0.02, 0.09)), rot=(0, 0, s * 0.22), bevel=0.24, sub=0)
        # Mors fixe + mors mobile de la pince
        mk_tube(f"p_fix_{s}", [
            (palm + Vector((s * 0.08, 0.20, -0.02)), 0.085),
            (palm + Vector((s * 0.04, 0.44, -0.02)), 0.054),
            (palm + Vector((-s * 0.14, 0.60, 0.00)), 0.012),
        ], m_gold, seg=12, sub=0)
        mk_tube(f"p_mov_{s}", [
            (palm + Vector((-s * 0.08, 0.18, 0.02)), 0.068),
            (palm + Vector((-s * 0.18, 0.42, 0.03)), 0.042),
            (palm + Vector((-s * 0.18, 0.57, 0.01)), 0.010),
        ], m_amber, seg=10, sub=0)

        # 4 paires de pattes articulées (8 pattes au total)
        legs_spec = [
            (0.32, 0.80, 0.50, 0.76, 1.04, 0.66),
            (0.10, 0.94, 0.16, 0.82, 1.18, 0.24),
            (-0.12, 0.92, -0.18, 0.80, 1.16, -0.24),
            (-0.34, 0.78, -0.52, 0.74, 0.98, -0.66),
        ]
        for li, (y0, kx, ky, kz, fx, fy) in enumerate(legs_spec):
            hip = Vector((s * 0.34, y0, 0.45))
            knee = Vector((s * kx, ky, kz))
            ank = Vector((s * (fx * 0.92), fy * 0.94, 0.22))
            foot = Vector((s * fx, fy, 0.02))
            mk_sphere(f"l_hip_{s}_{li}", 0.072, m_dark, loc=hip, sub=0)
            mk_limb(f"l_fem_{s}_{li}", hip, knee, 0.068, 0.056, m_amber, seg=12, bulge=0.14)
            mk_sphere(f"l_kn_{s}_{li}", 0.062, m_gold, loc=knee, sub=0)
            mk_crystal(f"l_kn_sp_{s}_{li}", 0.026, 0.11, m_gold, loc=knee + Vector((0, 0, 0.07)), rot=(0, s * 0.2, 0), sides=4, sub=0)
            mk_limb(f"l_tib_{s}_{li}", knee, ank, 0.054, 0.036, m_amber, seg=12, bulge=0.10)
            mk_limb(f"l_tar_{s}_{li}", ank, foot, 0.034, 0.014, m_gold, seg=10, bulge=0.05)

    # Queue segmentée recourbée (5 segments blindés + colliers d'or + dard incandescent)
    tail_nodes = [
        Vector((0, -0.68, 0.56)),
        Vector((0, -1.02, 0.82)),
        Vector((0, -1.10, 1.24)),
        Vector((0, -0.84, 1.66)),
        Vector((0, -0.36, 1.90)),
        Vector((0,  0.14, 1.88)),
    ]
    tail_rads = [0.22, 0.18, 0.15, 0.13, 0.11, 0.095]
    for i in range(len(tail_nodes) - 1):
        p1, p2 = tail_nodes[i], tail_nodes[i + 1]
        r1, r2 = tail_rads[i], tail_rads[i + 1]
        mk_limb(f"tseg_{i}", p1, p2, r1, r2, m_amber, seg=16, bulge=0.22, tint_fn=amber_tint)
        tang = (p2 - p1).normalized()
        q = Vector((0, 0, 1)).rotation_difference(tang)
        mk_torus(f"tring_{i}", p1.lerp(p2, 0.1), r1 * 0.96, 0.028, m_gold, rot=q.to_euler(), seg=18, rseg=8)
        # Crête dorsale sur chaque segment de queue
        mid = p1.lerp(p2, 0.55)
        mk_crystal(f"tsp_{i}", r1 * 0.28, r1 * 0.95, m_gold, loc=mid + tang.cross(Vector((1, 0, 0))).normalized() * r1 * 0.9, rot=q.to_euler(), sides=4, sub=0)

    # Telson bulbeux ambre + dard incandescent courbe
    telson = Vector((0, 0.25, 1.84))
    mk_sphere("telson", 0.145, m_amber, loc=telson, scale=(0.95, 1.32, 1.02), seg=20, ring=14, tint_fn=amber_tint)
    mk_torus("telson_ring", (0, 0.16, 1.87), 0.105, 0.026, m_gold, rot=(math.pi / 2, 0, 0), seg=18, rseg=8)
    mk_tube("stinger", [
        ((0, 0.34, 1.84), 0.068),
        ((0, 0.54, 1.80), 0.044),
        ((0, 0.65, 1.66), 0.022),
        ((0, 0.62, 1.48), 0.004),
    ], m_sting, seg=12, sub=1)
    export_glb("hist_scorpion_ambre.glb", 1.92)


# ==================== 2. GARDE-MOMIE SOLAIRE ====================
def build_hist_momie_soleil():
    clear_scene()
    m_wrap   = make_mat("cloth_wrap", hex_rgb("#d8c8a0"), rough=0.84, tex_kind="cloth", nrm_str=1.40)
    m_wrap_d = make_mat("cloth_wrap_dk", hex_rgb("#9e8b64"), rough=0.88, tex_kind="cloth", nrm_str=1.40)
    m_gold   = make_mat("gold_royal", hex_rgb("#ffd166"), rough=0.20, metal=0.82, tex_kind="metal", nrm_str=0.72)
    m_lapis  = make_mat("stone_lapis", hex_rgb("#1e4e98"), rough=0.28, metal=0.40, tex_kind="stone", nrm_str=1.10)
    m_blade  = make_mat("metal_khopesh", hex_rgb("#f0c048"), rough=0.16, metal=0.82, tex_kind="metal", nrm_str=0.65)
    m_eye    = make_mat("eye_solar", hex_rgb("#3ce8ff"), rough=0.06, emit=hex_rgb("#18d4ff"), emit_str=2.6)

    def wrap_tint(co, n, tz):
        band = math.sin(co.z * 38.0 + co.x * 8.0) * 0.08
        return (1.02 + band, 0.98 + band, 0.92 + band)

    # Jambes dynamiques bandelettées + jambières d'or royal
    mk_humanoid_legs("mum", hip_w=0.17, hip_z=0.92, l_stride=0.20, r_stride=-0.18, r_thigh=0.13, r_shin=0.098,
                     mat_thigh=m_wrap, mat_boot=m_wrap_d, mat_trim=m_gold, knee_bend=0.12)
    for s, stride in ((-1, 0.20), (1, -0.18)):
        for k in range(3):
            z_b = 0.24 + k * 0.11
            mk_torus(f"leg_band_{s}_{k}", (s * 0.18, stride * (0.4 + k * 0.15), z_b), 0.102, 0.022,
                     m_wrap if k % 2 == 0 else m_gold, rot=(0.15 * (1 if k % 2 else -1), 0.1, 0), seg=18, rseg=7)
        mk_box(f"greave_{s}", 0.12, 0.08, 0.26, m_gold, loc=(s * 0.18, stride * 0.65 + 0.09, 0.30), bevel=0.22, arch_y=0.03, sub=0)

    # Pagne royal (Shendyt) en lin + tablier lapis & or
    mk_robe("kilt", 0.24, 0.36, 0.46, 0.80, m_wrap, seg=30, folds=8, tatter=0.04, seed=2.0, tint_fn=wrap_tint)
    mk_box("apron_lapis", 0.18, 0.04, 0.48, m_lapis, loc=(0, 0.28, 0.72), rot=(-0.15, 0, 0), bevel=0.20, sub=0)
    mk_box("apron_gold", 0.22, 0.035, 0.50, m_gold, loc=(0, 0.27, 0.72), rot=(-0.15, 0, 0), bevel=0.20, sub=0)
    mk_cyl("belt", 0.25, 0.26, 0.11, m_gold, loc=(0, 0.02, 0.98), rot=(0.06, 0, 0), seg=24, sub=0)
    mk_sphere("belt_gem", 0.062, m_lapis, loc=(0, 0.27, 0.99), scale=(1.2, 0.6, 1.0), sub=0)

    # Torse athlétique embaumé + spirales de bandelettes
    torso_sec = [
        ((0, 0.01, 0.98), 0.22, 0.16, (0.06, 0, 0), 0.0),
        ((0, 0.03, 1.24), 0.26, 0.19, (0.06, 0, 0), 0.02),
        ((0, 0.05, 1.50), 0.31, 0.22, (0.06, 0, 0), 0.02),
        ((0, 0.06, 1.62), 0.18, 0.15, (0.06, 0, 0), 0.0),
    ]
    mk_loft("mum_torso", torso_sec, m_wrap, seg=24, tint_fn=wrap_tint, sub=1)
    for k in range(5):
        z_w = 1.08 + k * 0.095
        mk_torus(f"wrap_t_{k}", (0, 0.03, z_w), 0.24 + k * 0.015, 0.026,
                 m_wrap if k % 2 == 0 else m_wrap_d, rot=(0.14 if k % 2 else -0.14, 0.08 * (1 if k % 2 else -1), 0), seg=24, rseg=8)

    # Collerette lapis royale à 3 rangs (Usekh) + scarabée solaire pectoral
    for r_i, (rad, mat_c, zc) in enumerate([
        (0.32, m_lapis, 1.50),
        (0.28, m_gold,  1.55),
        (0.24, m_lapis, 1.60),
    ]):
        mk_torus(f"collar_{r_i}", (0, 0.06, zc), rad, 0.036, mat_c, rot=(0.38, 0, 0), seg=26, rseg=10)
    mk_sphere("pect_scarab", 0.09, m_gold, loc=(0, 0.28, 1.46), scale=(1.15, 0.55, 1.25), sub=0)
    mk_sphere("pect_lapis", 0.055, m_lapis, loc=(0, 0.31, 1.46), scale=(1.0, 0.6, 1.1), sub=0)

    # Masque funéraire d'or royal + coiffe Némès lapis/or + Uraeus + disque solaire
    hpos = Vector((0, 0.08, 1.88))
    mk_limb("neck", (0, 0.06, 1.60), hpos + Vector((0, -0.01, -0.05)), 0.105, 0.092, m_wrap_d, seg=16)
    mk_sphere("mask_face", 0.165, m_gold, loc=hpos, scale=(0.86, 1.00, 1.12), seg=24, ring=16, sub=0)
    mk_box("mask_nose", 0.042, 0.075, 0.09, m_gold, loc=hpos + Vector((0, 0.155, 0.01)), rot=(0.25, 0, 0), bevel=0.28, sub=0)
    mk_tube("pharaoh_beard", [
        (hpos + Vector((0, 0.13, -0.14)), 0.036),
        (hpos + Vector((0, 0.15, -0.26)), 0.028),
        (hpos + Vector((0, 0.19, -0.34)), 0.022),
    ], m_gold, seg=10, sub=0)
    mk_torus("beard_lapis", hpos + Vector((0, 0.14, -0.22)), 0.034, 0.012, m_lapis, rot=(0.15, 0, 0), seg=14, rseg=6)

    # Coiffe Némès rayée or et lapis (bien dégagée en arrière du visage d'or) + queue arrière
    mk_sphere("nemes_dome", 0.185, m_gold, loc=hpos + Vector((0, -0.04, 0.05)), scale=(1.08, 1.04, 0.90), seg=22, ring=14, sub=0)
    mk_box("nemes_brow_band", 0.30, 0.14, 0.045, m_lapis, loc=hpos + Vector((0, 0.07, 0.12)), rot=(0.12, 0, 0), bevel=0.28, arch_y=0.03, sub=0)
    mk_box("nemes_flare", 0.48, 0.18, 0.24, m_lapis, loc=hpos + Vector((0, -0.08, 0.01)), rot=(0.15, 0, 0), bevel=0.28, arch_y=0.04, sub=0)
    mk_box("nemes_band", 0.50, 0.16, 0.08, m_gold, loc=hpos + Vector((0, -0.07, 0.07)), rot=(0.15, 0, 0), bevel=0.25, arch_y=0.04, sub=0)
    mk_tube("nemes_tail", [
        (hpos + Vector((0, -0.18, -0.04)), 0.085),
        (hpos + Vector((0, -0.24, -0.22)), 0.058),
        (hpos + Vector((0, -0.26, -0.36)), 0.024),
    ], m_lapis, seg=12, sub=0)
    # Disque solaire & cobra uraeus proportionnés
    mk_cyl("sun_disk", 0.092, 0.092, 0.036, m_gold, loc=hpos + Vector((0, 0.02, 0.27)), rot=(math.pi / 2, 0, 0), seg=24, sub=0)
    mk_torus("sun_lapis", hpos + Vector((0, 0.02, 0.27)), 0.096, 0.015, m_lapis, rot=(math.pi / 2, 0, 0), seg=24, rseg=8)
    mk_tube("uraeus", [
        (hpos + Vector((0, 0.13, 0.14)), 0.020),
        (hpos + Vector((0, 0.17, 0.22)), 0.024),
        (hpos + Vector((0, 0.20, 0.25)), 0.010),
    ], m_gold, seg=10, sub=0)

    for s in (-1, 1):
        mk_box(f"kohl_{s}", 0.062, 0.036, 0.024, m_lapis, loc=hpos + Vector((s * 0.058, 0.155, 0.046)), rot=(0.05, -s * 0.18, s * 0.22), bevel=0.3, sub=0)
        mk_sphere(f"eye_{s}", 0.024, m_eye, loc=hpos + Vector((s * 0.058, 0.160, 0.022)), scale=(1.22, 0.52, 0.65), seg=12, ring=8, sub=0)
        # Lappets du Némès sur le torse
        for li in range(3):
            mk_box(f"lap_{s}_{li}", 0.105, 0.055, 0.095, m_gold if li % 2 == 0 else m_lapis,
                   loc=hpos + Vector((s * 0.20, 0.07 + li * 0.015, -0.11 - li * 0.090)), rot=(-0.18, s * 0.10, 0), bevel=0.22, sub=0)
        # Épaulières d'or & lapis
        mk_sphere(f"pauld_{s}", 0.175, m_gold, loc=(s * 0.35, 0.04, 1.58), scale=(1.15, 1.0, 0.62), rot=(0, -s * 0.32, 0), seg=18, ring=12, sub=0)
        mk_torus(f"pauld_rim_{s}", (s * 0.37, 0.04, 1.56), 0.145, 0.024, m_lapis, rot=(0, -s * 0.32, 0), seg=18, rseg=8)

    # Bras gauche en garde avec bandeau flottant + bras droit brandissant le khépesh courbé
    mk_limb("ua_L", (-0.34, 0.04, 1.52), (-0.45, 0.24, 1.24), 0.095, 0.080, m_wrap)
    mk_limb("fa_L", (-0.45, 0.24, 1.24), (-0.36, 0.56, 1.30), 0.086, 0.068, m_gold)
    mk_hand_grip("hd_L", (-0.35, 0.58, 1.31), (0.1, 0, 0), m_wrap_d, scale=0.95)
    mk_blade("bandage_tail_L", (-0.44, 0.26, 1.22), (-0.58, -0.08, 0.66), 0.052, 0.010, m_wrap, curve=0.06, smooth=True)

    mk_limb("ua_R", (0.34, 0.04, 1.52), (0.48, 0.16, 1.24), 0.098, 0.082, m_wrap)
    mk_limb("fa_R", (0.48, 0.16, 1.24), (0.46, 0.44, 1.22), 0.088, 0.070, m_gold)
    mk_hand_grip("hd_R", (0.46, 0.46, 1.22), (0.35, 0, 0), m_wrap_d, scale=0.95)

    # Lame Khépesh égyptienne courbée (poignée, ricasso droit, puis large croissant recourbé)
    mk_limb("khop_hilt", (0.46, 0.44, 1.06), (0.46, 0.50, 1.34), 0.026, 0.028, m_lapis, seg=12, bulge=0.0, sub=0)
    mk_sphere("khop_pommel", 0.048, m_gold, loc=(0.46, 0.44, 1.04), sub=0)
    mk_box("khop_guard", 0.075, 0.11, 0.04, m_gold, loc=(0.46, 0.50, 1.34), rot=(-0.2, 0, 0), bevel=0.22, sub=0)

    bm_kh = bmesh.new()
    # Profil du khépesh dans le plan YZ (x = 0.46) : dos épais, tranchant extérieur convexe en croissant
    kh_spine = [
        (0.46, 0.50, 1.36),
        (0.46, 0.54, 1.54),
        (0.46, 0.66, 1.72),
        (0.46, 0.80, 1.90),
        (0.46, 0.78, 2.08),
        (0.46, 0.62, 2.20),
    ]
    kh_edge = [
        (0.46, 0.56, 1.36),
        (0.46, 0.62, 1.53),
        (0.46, 0.82, 1.69),
        (0.46, 0.96, 1.92),
        (0.46, 0.90, 2.14),
        (0.46, 0.62, 2.20),
    ]
    n_k = len(kh_spine)
    v_sl = [bm_kh.verts.new((p[0] - 0.016, p[1], p[2])) for p in kh_spine]
    v_sr = [bm_kh.verts.new((p[0] + 0.016, p[1], p[2])) for p in kh_spine]
    v_ed = [bm_kh.verts.new(p) for p in kh_edge]
    for i in range(n_k - 2):
        bm_kh.faces.new((v_sl[i], v_sl[i+1], v_ed[i+1], v_ed[i]))
        bm_kh.faces.new((v_sr[i+1], v_sr[i], v_ed[i], v_ed[i+1]))
        bm_kh.faces.new((v_sr[i], v_sr[i+1], v_sl[i+1], v_sl[i]))
    bm_kh.faces.new((v_sl[-2], v_sl[-1], v_ed[-2]))
    bm_kh.faces.new((v_sr[-1], v_sr[-2], v_ed[-2]))
    bm_kh.faces.new((v_sr[-2], v_sr[-1], v_sl[-2]))
    bm_kh.faces.new((v_sl[0], v_ed[0], v_sr[0]))
    add_bm("khopesh_blade", bm_kh, m_blade, smooth=False, sub=0)

    export_glb("hist_momie_soleil.glb", 2.22)


# ==================== 3. GARGOUILLE ASTRALE ====================
def build_hist_gargouille_astrale():
    clear_scene()
    m_stone  = make_mat("stone_granite", hex_rgb("#4a4858"), rough=0.72, metal=0.10, tex_kind="stone", nrm_str=1.50)
    m_stone2 = make_mat("stone_chisel", hex_rgb("#68657c"), rough=0.66, metal=0.14, tex_kind="stone", nrm_str=1.40)
    m_dark   = make_mat("stone_horn", hex_rgb("#353242"), rough=0.36, metal=0.28, tex_kind="stone", nrm_str=1.30)
    m_astral = make_mat("ice_astral", hex_rgb("#9d4edd"), rough=0.16, metal=0.14, emit=hex_rgb("#8833dd"), emit_str=1.8, tex_kind="ice")
    m_eye    = make_mat("eye_garg", hex_rgb("#c77dff"), rough=0.06, emit=hex_rgb("#b055ff"), emit_str=2.8)

    def stone_tint(co, n, tz):
        speck = fbm(co.x * 7.0, co.y * 7.0, co.z * 7.0, 5.0, 11.0) * 0.14
        if n.z > 0.38:
            return (1.14 + speck, 1.12 + speck, 1.20 + speck)
        return (0.94 + speck, 0.92 + speck, 1.00 + speck)

    # Torse musclé accroupi + cuisses/épaules continus via metaballs
    elems = []
    mb_capsule(elems, (0, -0.16, 0.72), (0, 0.04, 1.02), 0.19, 0.24, 6)
    mb_capsule(elems, (0, 0.04, 1.02), (0, 0.22, 1.32), 0.26, 0.30, 6)
    mb_capsule(elems, (0, 0.22, 1.32), (0, 0.34, 1.48), 0.15, 0.12, 4)
    for s in (-1, 1):
        elems.append({"co": (s * 0.26, 0.18, 1.28), "r": 0.22})
        mb_capsule(elems, (s * 0.22, -0.06, 0.72), (s * 0.32, 0.14, 0.48), 0.17, 0.125, 5)
        mb_capsule(elems, (s * 0.32, 0.14, 0.48), (s * 0.29, -0.14, 0.25), 0.12, 0.090, 4)
        sh_mb = (s * 0.34, 0.20, 1.24)
        el_mb = (s * 0.52, 0.12, 0.78) if s == -1 else (s * 0.54, 0.10, 0.90)
        mb_capsule(elems, sh_mb, el_mb, 0.135, 0.105, 5)
    mk_metaball("garg_body", elems, m_stone, resolution=0.032, displace=0.012, disp_freq=10.0, seed=7.0, tint_fn=stone_tint)

    # Runes astrales gravées sur le sternum + crête dorsale de granit
    mk_crystal("chest_rune", 0.085, 0.26, m_astral, loc=(0, 0.44, 1.20), rot=(0.25, 0, 0), sides=6, sub=0)
    for i in range(6):
        t = i / 5.0
        mk_crystal(f"spine_{i}", 0.042, 0.18 - t * 0.04, m_stone2,
                   loc=(0, 0.20 - t * 0.44, 1.48 - t * 0.62), rot=(-0.55 - t * 0.3, 0, 0), sides=4, sub=0)

    # Tête léonine-démoniaque de pierre sculptée + cornes recourbées + oreilles pointues + yeux #c77dff
    hpos = Vector((0, 0.44, 1.56))
    mk_sphere("skull", 0.20, m_stone, loc=hpos, scale=(0.94, 1.15, 0.96), seg=22, ring=16, sculpt=0.05, tint_fn=stone_tint)
    mk_box("snout", 0.20, 0.20, 0.12, m_stone2, loc=hpos + Vector((0, 0.19, -0.04)), bevel=0.22, sub=0)
    mk_box("jaw", 0.17, 0.18, 0.08, m_stone, loc=hpos + Vector((0, 0.16, -0.14)), rot=(0.24, 0, 0), bevel=0.24, sub=0)

    for s in (-1, 1):
        mk_box(f"brow_{s}", 0.085, 0.11, 0.04, m_stone2, loc=hpos + Vector((s * 0.075, 0.17, 0.07)), rot=(0.15, -s * 0.30, s * 0.22), bevel=0.26, sub=0)
        mk_sphere(f"eye_{s}", 0.028, m_eye, loc=hpos + Vector((s * 0.075, 0.185, 0.032)), scale=(1.25, 0.55, 0.65), seg=12, ring=8, sub=0)
        mk_crystal(f"fang_{s}", 0.018, 0.075, m_dark, loc=hpos + Vector((s * 0.055, 0.25, -0.095)), rot=(math.pi, 0, 0), sides=4, sub=0)
        mk_crystal(f"ear_{s}", 0.045, 0.24, m_stone2, loc=hpos + Vector((s * 0.18, 0.0, 0.10)), rot=(-0.25, s * 0.95, -0.2), sides=4, sub=0)
        # Grandes cornes recourbées
        mk_tube(f"horn_{s}", [
            (hpos + Vector((s * 0.12, 0.02, 0.14)), 0.068),
            (hpos + Vector((s * 0.30, -0.10, 0.34)), 0.050),
            (hpos + Vector((s * 0.36, -0.06, 0.56)), 0.032),
            (hpos + Vector((s * 0.22, 0.10, 0.68)), 0.008),
        ], m_dark, seg=12, ridge=0.10, sub=1)

        # Pattes arrière accroupies + griffes acérées (solidement posées au sol Z=0)
        kn = Vector((s * 0.32, 0.14, 0.48))
        hk = Vector((s * 0.29, -0.14, 0.25))
        ft = Vector((s * 0.31, 0.08, 0.05))
        mk_sphere(f"g_kn_cap_{s}", 0.105, m_stone2, loc=kn + Vector((0, 0.03, 0.02)), sub=0)
        mk_limb(f"met_{s}", hk, ft, 0.092, 0.075, m_stone2, seg=14, bulge=0.08)
        for ci, ang in enumerate((-0.38, 0.0, 0.38)):
            dx, dy = s * math.sin(ang) * 0.10, math.cos(ang) * 0.14
            mk_tube(f"hclaw_{s}_{ci}", [
                (ft + Vector((dx * 0.3, 0.04, 0.0)), 0.025),
                (ft + Vector((dx, dy, -0.02)), 0.016),
                (ft + Vector((dx * 1.45, dy * 1.45, -0.045)), 0.004),
            ], m_dark, seg=8, sub=0)

        # Bras griffus asymétriques sculptés (gauche appuyé au sol, droit prêt à trancher)
        if s == -1:
            el = Vector((-0.52, 0.12, 0.78))
            wr = Vector((-0.44, 0.44, 0.08))
        else:
            el = Vector((0.54, 0.10, 0.90))
            wr = Vector((0.46, 0.56, 0.68))
        mk_crystal(f"el_sp_{s}", 0.055, 0.18, m_stone2, loc=el + Vector((s * 0.08, -0.06, 0.04)), rot=(-0.4, s * 0.7, 0), sides=4, sub=0)
        mk_limb(f"farm_{s}", el, wr, 0.108, 0.084, m_stone2, seg=14, bulge=0.14)
        mk_sphere(f"hand_{s}", 0.088, m_stone2, loc=wr, scale=(0.95, 1.15, 0.8), sub=0)
        for ci, ang in enumerate((-0.45, 0.0, 0.45)):
            dx, dy = s * math.sin(ang) * 0.11, math.cos(ang) * 0.16
            dz = -0.05 if s == -1 else -0.06
            mk_tube(f"fclaw_{s}_{ci}", [
                (wr + Vector((dx * 0.25, 0.04, 0.0)), 0.025),
                (wr + Vector((dx * 0.8, dy * 0.8, dz * 0.5)), 0.016),
                (wr + Vector((dx * 1.35, dy * 1.35, dz)), 0.004),
            ], m_dark, seg=8, sub=0)

        # Grandes ailes de granit déployées (armature sculptée + panneaux de granit taillés)
        w_sh = Vector((s * 0.20, 0.02, 1.32))
        w_el = Vector((s * 0.64, -0.14, 1.54))
        w_wr = Vector((s * 0.98, 0.10, 2.04))
        f1 = w_wr + Vector((s * 0.46, 0.06, 0.26))
        f2 = w_wr + Vector((s * 0.56, -0.12, -0.18))
        f3 = w_wr + Vector((s * 0.30, -0.26, -0.68))
        f4 = w_wr + Vector((-s * 0.06, -0.24, -0.96))
        w_hip = Vector((s * 0.18, -0.18, 0.76))

        mk_tube(f"w_arm_{s}", [(w_sh, 0.082), (w_el, 0.062), (w_wr, 0.052)], m_stone2, seg=10, sub=1)
        mk_crystal(f"w_thumb_{s}", 0.032, 0.22, m_dark, loc=w_wr + Vector((s * 0.04, 0.10, 0.10)), rot=(-0.6, s * 0.4, 0), sides=4, sub=0)
        for fi, tip in enumerate((f1, f2, f3, f4)):
            mid = w_wr.lerp(tip, 0.5) + Vector((0, 0.04, 0.03))
            mk_tube(f"w_spar_{s}_{fi}", [(w_wr, 0.036), (mid, 0.024), (tip, 0.010)], m_stone2, seg=8, sub=0)

        bm_w = bmesh.new()
        def add_stone_panel(pA, pB, pC, pD, curve_in=0.10):
            rows = []
            for r_i in range(4):
                u = r_i / 3.0
                left = pA.lerp(pD, u)
                right = pB.lerp(pC, u)
                row = []
                for c_i in range(4):
                    v = c_i / 3.0
                    pt = left.lerp(right, v)
                    pt.y -= math.sin(math.pi * u) * math.sin(math.pi * v) * 0.04
                    if u > 0.3:
                        scallop = (u ** 1.5) * math.sin(math.pi * v) * curve_in
                        pt += (pA.lerp(pB, v) - left.lerp(right, v)).normalized() * scallop
                    row.append(bm_w.verts.new(pt))
                rows.append(row)
            for r_i in range(3):
                for c_i in range(3):
                    bm_w.faces.new((rows[r_i][c_i], rows[r_i][c_i+1], rows[r_i+1][c_i+1], rows[r_i+1][c_i]))

        add_stone_panel(w_wr, w_wr, f2, f1, curve_in=0.05)
        add_stone_panel(w_wr, w_wr, f3, f2, curve_in=0.14)
        add_stone_panel(w_wr, w_wr, f4, f3, curve_in=0.14)
        add_stone_panel(w_sh, w_wr, f4, w_hip, curve_in=0.12)
        bmesh.ops.remove_doubles(bm_w, verts=bm_w.verts[:], dist=0.004)
        bmesh.ops.solidify(bm_w, geom=bm_w.faces[:], thickness=0.028)
        add_bm(f"garg_wing_{s}", bm_w, m_stone, smooth=False, seed=8.0 + s, tint_fn=stone_tint, sub=0)

    # Queue draconique en pierre + pointe taillée
    mk_tube("garg_tail", [
        ((0, -0.26, 0.72), 0.105),
        ((0.18, -0.68, 0.56), 0.072),
        ((0.06, -1.04, 0.66), 0.045),
        ((-0.14, -1.24, 0.88), 0.024),
    ], m_stone, seg=12, ridge=0.08, sub=1)
    mk_crystal("tail_tip", 0.065, 0.24, m_dark, loc=(-0.18, -1.32, 0.95), rot=(1.2, 0, 0.4), sides=4, sub=0)

    export_glb("hist_gargouille_astrale.glb", 2.30)


# ==================== 4. FAUCHEUR DU VOILE ====================
def build_hist_faucheur_voile():
    clear_scene()
    m_void   = make_mat("cloth_void", hex_rgb("#141020"), rough=0.84, tex_kind="cloth", nrm_str=1.40)
    m_shroud = make_mat("cloth_shroud", hex_rgb("#261c42"), rough=0.76, tex_kind="cloth", nrm_str=1.35)
    m_face   = make_mat("cloth_face_blk", hex_rgb("#040208"), rough=0.96, tex_kind="cloth")
    m_iron   = make_mat("metal_chain", hex_rgb("#48425e"), rough=0.34, metal=0.80, tex_kind="metal", nrm_str=0.85)
    m_scythe = make_mat("ice_scythe", hex_rgb("#b066ff"), rough=0.08, metal=0.16, emit=hex_rgb("#9642ff"), emit_str=2.1, tex_kind="ice")
    m_eye    = make_mat("eye_reaper", hex_rgb("#d69eff"), rough=0.06, emit=hex_rgb("#b066ff"), emit_str=2.8)

    def shroud_tint(co, n, tz):
        if tz < 0.14:
            return (1.28, 1.12, 1.55)
        return (1.0, 0.96, 1.06)

    # Robe spectrale flottante à lambeaux déchirés descendant jusqu'à Z=0
    mk_robe("wraith_skirt", 0.22, 0.62, 1.42, 0.71, m_void, seg=40, folds=10, tatter=0.22, seed=4.0, tint_fn=shroud_tint, thick=0.024, twist=0.38)
    # Torse éthéré + collerette déchirée + longue cape flottante
    torso_sec = [
        ((0, 0.0, 1.18), 0.20, 0.15, (0.08, 0, 0), 0.0),
        ((0, 0.02, 1.46), 0.24, 0.18, (0.08, 0, 0), 0.02),
        ((0, 0.04, 1.68), 0.29, 0.21, (0.08, 0, 0), 0.02),
        ((0, 0.05, 1.78), 0.17, 0.14, (0.08, 0, 0), 0.0),
    ]
    mk_loft("wraith_torso", torso_sec, m_shroud, seg=22, sub=1)
    mk_robe("wraith_mantle", 0.22, 0.48, 0.56, 1.58, m_void, seg=36, folds=9, tatter=0.16, seed=7.0, tint_fn=shroud_tint)
    mk_cape("wraith_cape", (0, -0.06, 1.76), 0.58, 1.12, 1.62, 0.48, m_void, folds=9, tatter=0.20, thick=0.022, seed=5.0, tint_fn=shroud_tint)

    # Capuche profonde surplombante + vide facial + yeux violets
    hpos = Vector((0, 0.06, 1.96))
    mk_sphere("face_void", 0.135, m_face, loc=hpos + Vector((0, 0.03, -0.01)), scale=(0.86, 0.92, 1.04), seg=18, ring=12, sub=0)
    mk_hood("reaper_hood", hpos + Vector((0, 0.01, 0.03)), 0.22, 0.31, 0.26, m_void, brow_drop=0.07, seed=6.0)
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.024, m_eye, loc=hpos + Vector((s * 0.056, 0.155, 0.012)), scale=(1.25, 0.58, 0.68), seg=12, ring=8, sub=0)
        # Épaulières spectrales pointues effilées
        mk_crystal(f"sh_plate_{s}", 0.11, 0.42, m_shroud, loc=(s * 0.32, 0.02, 1.72), rot=(0.15, s * 1.15, 0), sides=4, sub=0)

    # Manches déchirées + mains spectrales
    mk_limb("ua_L", (-0.32, 0.03, 1.68), (-0.42, 0.18, 1.38), 0.095, 0.135, m_void)
    mk_limb("fa_L", (-0.42, 0.18, 1.38), (-0.34, 0.48, 1.34), 0.145, 0.082, m_shroud)
    mk_hand_grip("hd_L", (-0.34, 0.50, 1.34), (0.15, 0, 0), m_face, scale=0.88)

    mk_limb("ua_R", (0.32, 0.03, 1.68), (0.46, 0.14, 1.38), 0.095, 0.135, m_void)
    mk_limb("fa_R", (0.46, 0.14, 1.38), (0.44, 0.42, 1.28), 0.145, 0.082, m_shroud)
    mk_hand_grip("hd_R", (0.44, 0.44, 1.28), (0.2, 0, 0), m_face, scale=0.88)

    # Chaînes brisées en fer forgé (ceinture + poignets + maillons 3D + maillon cassé en bout)
    def add_chain(prefix, p_start, dir_vec, links=5):
        p = Vector(p_start)
        dv = Vector(dir_vec).normalized()
        q_base = Vector((0, 0, 1)).rotation_difference(dv)
        for k in range(links):
            rot_e = (q_base @ Euler((math.pi / 2, 0, (math.pi / 2) * (k % 2))).to_quaternion()).to_euler()
            if k < links - 1:
                mk_torus(f"{prefix}_{k}", p, 0.048, 0.014, m_iron, rot=rot_e, seg=14, rseg=6)
            else:
                # Maillon brisé ouvert en C
                mk_tube(f"{prefix}_brk", [
                    (p + Vector((-0.025, 0.02, 0.02)), 0.015),
                    (p + Vector((0.035, 0.0, 0.0)), 0.015),
                    (p + Vector((0.025, -0.02, -0.045)), 0.015),
                    (p + Vector((-0.030, -0.01, -0.04)), 0.012),
                ], m_iron, seg=8, sub=0)
            p = p + dv * 0.068

    mk_torus("waist_chain_belt", (0, 0.02, 1.18), 0.25, 0.024, m_iron, rot=(0.08, 0, 0), seg=24, rseg=8)
    mk_torus("shackle_L", (-0.36, 0.46, 1.35), 0.075, 0.018, m_iron, rot=(1.4, 0.2, 0), seg=16, rseg=6)
    mk_torus("shackle_R", (0.44, 0.40, 1.28), 0.075, 0.018, m_iron, rot=(1.3, -0.2, 0), seg=16, rseg=6)
    add_chain("ch_L", (-0.38, 0.46, 1.28), (-0.08, -0.06, -1.0), links=5)
    add_chain("ch_R", (0.46, 0.38, 1.20), (0.08, -0.05, -1.0), links=4)
    add_chain("ch_W", (-0.24, 0.08, 1.12), (-0.16, -0.10, -1.0), links=6)

    # Longue faux d'énergie violette #b066ff
    mk_tube("scythe_staff", [
        ((0.46, -0.24, 0.16), 0.028),
        ((0.45,  0.14, 0.78), 0.032),
        ((0.44,  0.44, 1.30), 0.034),
        ((0.42,  0.50, 1.88), 0.036),
        ((0.44,  0.44, 2.22), 0.044),
    ], m_iron, seg=12, ridge=0.05, sub=1)
    mk_sphere("scythe_head_socket", 0.078, m_iron, loc=(0.44, 0.44, 2.22), sub=0)
    mk_crystal("scythe_pommel", 0.045, 0.18, m_scythe, loc=(0.46, -0.26, 0.14), rot=(2.6, 0, 0), sides=6, sub=0)
    mk_crystal("scythe_crest", 0.055, 0.22, m_scythe, loc=(0.45, 0.42, 2.34), rot=(-0.2, 0, 0), sides=6, sub=0)

    # Dos en fer courbé + longue lame croissant d'énergie violette (dégagée de la capuche)
    sc_back = [
        Vector((0.44, 0.44, 2.24)),
        Vector((0.18, 0.62, 2.34)),
        Vector((-0.14, 0.72, 2.26)),
        Vector((-0.44, 0.78, 2.08)),
        Vector((-0.68, 0.80, 1.82)),
        Vector((-0.82, 0.76, 1.54)),
    ]
    sc_edge = [
        Vector((0.44, 0.44, 2.04)),
        Vector((0.16, 0.58, 2.10)),
        Vector((-0.16, 0.66, 2.00)),
        Vector((-0.42, 0.72, 1.86)),
        Vector((-0.62, 0.75, 1.66)),
        Vector((-0.82, 0.76, 1.54)),
    ]
    # Dos forgé en fer suivant exactement l'arc supérieur
    mk_tube("scythe_spine", [(p, 0.034 * (1.0 - i / 6.5)) for i, p in enumerate(sc_back)], m_iron, seg=10, sub=0)

    bm_sc = bmesh.new()
    n_s = len(sc_back)
    v_f = [bm_sc.verts.new(p + Vector((0, 0.018, 0))) for p in sc_back]
    v_b = [bm_sc.verts.new(p - Vector((0, 0.018, 0))) for p in sc_back]
    v_e = [bm_sc.verts.new(p) for p in sc_edge]
    for i in range(n_s - 2):
        bm_sc.faces.new((v_f[i], v_f[i+1], v_e[i+1], v_e[i]))
        bm_sc.faces.new((v_b[i+1], v_b[i], v_e[i], v_e[i+1]))
        bm_sc.faces.new((v_b[i], v_b[i+1], v_f[i+1], v_f[i]))
    bm_sc.faces.new((v_f[-2], v_f[-1], v_e[-2]))
    bm_sc.faces.new((v_b[-1], v_b[-2], v_e[-2]))
    bm_sc.faces.new((v_b[-2], v_b[-1], v_f[-2]))
    bm_sc.faces.new((v_f[0], v_e[0], v_b[0]))
    add_bm("scythe_energy", bm_sc, m_scythe, smooth=False, sub=0)

    export_glb("hist_faucheur_voile.glb", 2.38)


# ==================== 5. ŒIL DE L'ABÎME ====================
def build_hist_oeil_abime():
    clear_scene()
    m_sclera = make_mat("eyeball_sclera", hex_rgb("#d4b8c8"), rough=0.34, metal=0.04, tex_kind="skin", nrm_str=1.25)
    m_flesh  = make_mat("abyss_flesh", hex_rgb("#241534"), rough=0.52, tex_kind="skin", nrm_str=1.45)
    m_obs    = make_mat("obs_ring", hex_rgb("#1c1428"), rough=0.22, metal=0.74, tex_kind="metal", nrm_str=1.40)
    m_iris   = make_mat("glow_iris", hex_rgb("#ff3a6a"), rough=0.08, emit=hex_rgb("#ff1246"), emit_str=2.1)
    m_pupil  = make_mat("obs_pupil", hex_rgb("#06030a"), rough=0.08, metal=0.25)
    m_rune   = make_mat("ice_rune", hex_rgb("#ff3a6a"), rough=0.10, emit=hex_rgb("#ff1648"), emit_str=2.2, tex_kind="ice")

    center = Vector((0, 0, 1.32))

    def sclera_tint(co, n, tz):
        # Blanc veiné devant, chair sombre violacée vers l'arrière
        y_rel = (co.y - center.y) / 0.48
        vein = abs(math.sin(co.x * 26.0 + co.z * 18.0 + fbm(co.x, co.y, co.z, 8.0, 3.0) * 3.0))
        if y_rel < 0.25:
            t = max(0.0, min(1.0, (0.25 - y_rel) * 1.1))
            return (1.0 - t * 0.72, 1.0 - t * 0.80, 1.0 - t * 0.62)
        if vein < 0.22:
            return (1.10, 0.52, 0.62)
        return (1.06, 0.96, 1.02)

    # Globe oculaire géant lévitant
    mk_sphere("eyeball", 0.48, m_sclera, loc=center, seg=32, ring=22, sculpt=0.03, tint_fn=sclera_tint)

    # Iris cramoisi #ff3a6a + pupille fendue d'obsidienne
    mk_cyl("iris_disc", 0.26, 0.22, 0.08, m_iris, loc=center + Vector((0, 0.41, 0)), rot=(-math.pi / 2, 0, 0), seg=28, sub=0)
    mk_torus("iris_limbus", center + Vector((0, 0.41, 0)), 0.255, 0.028, m_flesh, rot=(math.pi / 2, 0, 0), seg=28, rseg=8)
    mk_sphere("pupil_slit", 0.22, m_pupil, loc=center + Vector((0, 0.455, 0)), scale=(0.24, 0.22, 0.92), seg=18, ring=12, sub=0)

    # Paupières charnues & sourcils d'ombre sculptés
    mk_tube("lid_top", [
        (center + Vector((-0.38, 0.28, 0.06)), 0.055),
        (center + Vector((-0.20, 0.39, 0.24)), 0.078),
        (center + Vector(( 0.00, 0.42, 0.30)), 0.088),
        (center + Vector(( 0.20, 0.39, 0.24)), 0.078),
        (center + Vector(( 0.38, 0.28, 0.06)), 0.055),
    ], m_flesh, seg=12, sub=1)
    mk_tube("lid_bot", [
        (center + Vector((-0.36, 0.28, -0.06)), 0.048),
        (center + Vector((-0.18, 0.39, -0.22)), 0.068),
        (center + Vector(( 0.00, 0.42, -0.27)), 0.075),
        (center + Vector(( 0.18, 0.39, -0.22)), 0.068),
        (center + Vector(( 0.36, 0.28, -0.06)), 0.048),
    ], m_flesh, seg=12, sub=1)

    # 2 anneaux runiques d'obsidienne (#1c1428) avec runes cramoisies incrustées
    rings_spec = [
        ("inner", 0.80, 0.054, (0.44, 0.38, 0.14), 8),
        ("outer", 1.02, 0.048, (-0.48, -0.34, 0.22), 10),
    ]
    for rname, rad, minr, rot_e, n_runes in rings_spec:
        mk_torus(f"ring_{rname}", center, rad, minr, m_obs, rot=rot_e, seg=36, rseg=10)
        R = Euler(rot_e).to_matrix()
        for k in range(n_runes):
            a = k * math.pi * 2 / n_runes
            local_p = Vector((math.cos(a) * rad, math.sin(a) * rad, 0))
            w_p = center + R @ local_p
            local_rot = (R @ Euler((0, 0, a)).to_matrix()).to_euler()
            mk_box(f"rplate_{rname}_{k}", minr * 2.4, minr * 2.6, minr * 2.2, m_obs, loc=w_p, rot=local_rot, bevel=0.22, sub=0)
            mk_crystal(f"rglyph_{rname}_{k}", minr * 0.72, minr * 2.8, m_rune, loc=w_p, rot=local_rot, sides=4, sub=0)

    # Tentacules d'ombre (certains posés/enroulés jusqu'à Z=0 pour porter la lévitation)
    ground_tentacles = [
        (0.2,  0.46, -0.26, 0.02),
        (1.2,  0.50,  0.14, 0.02),
        (2.2,  0.48,  0.28, 0.02),
        (3.3,  0.50, -0.18, 0.02),
        (4.3,  0.52,  0.20, 0.02),
        (5.4,  0.46, -0.24, 0.02),
    ]
    for idx, (ang, span_r, curl_bias, z_end) in enumerate(ground_tentacles):
        ca, sa = math.cos(ang), math.sin(ang)
        pts = [
            (center + Vector((ca * 0.28, sa * 0.28, -0.34)), 0.115),
            (center + Vector((ca * span_r * 0.9, sa * span_r * 0.9, -0.68)), 0.088),
            (Vector((ca * (span_r + curl_bias), sa * (span_r + curl_bias), 0.34)), 0.060),
            (Vector((ca * (span_r + 0.18), sa * (span_r + 0.18), z_end + 0.04)), 0.036),
            (Vector((ca * (span_r + 0.34), sa * (span_r + 0.34), z_end)), 0.012),
        ]
        mk_tube(f"tent_g_{idx}", pts, m_flesh, seg=12, ridge=0.08, sub=1)

    # Tentacules flottants latéraux & arrière s'enroulant dans les airs
    air_tentacles = [
        ((-0.34, -0.26, 1.24), (-0.72, -0.58, 1.48), (-0.94, -0.30, 1.94), (-0.74, 0.02, 2.08)),
        (( 0.34, -0.26, 1.24), ( 0.74, -0.54, 1.54), ( 0.92, -0.24, 1.98), ( 0.68, 0.08, 2.12)),
        (( 0.00, -0.44, 1.32), ( 0.14, -0.84, 1.18), (-0.12, -1.04, 1.52), ( 0.06, -0.88, 1.84)),
    ]
    for idx, (p0, p1, p2, p3) in enumerate(air_tentacles):
        mk_tube(f"tent_a_{idx}", [(p0, 0.095), (p1, 0.070), (p2, 0.042), (p3, 0.012)], m_flesh, seg=10, ridge=0.08, sub=1)

    export_glb("hist_oeil_abime.glb", 2.18)


# ==================== 6. AUTOMATE D'AIRAIN ====================
def build_hist_automate_airain():
    clear_scene()
    m_bronze = make_mat("bronze_plate", hex_rgb("#b87333"), rough=0.26, metal=0.80, tex_kind="metal", nrm_str=0.55)
    m_copper = make_mat("copper_trim", hex_rgb("#d67e36"), rough=0.22, metal=0.82, tex_kind="metal", nrm_str=0.55)
    m_iron   = make_mat("iron_frame", hex_rgb("#2e2a28"), rough=0.38, metal=0.78, tex_kind="metal", nrm_str=0.85)
    m_fire   = make_mat("glow_furnace", hex_rgb("#ff6a1a"), rough=0.08, emit=hex_rgb("#ff3c00"), emit_str=2.3)

    # Jambes-pistons lourdes & pieds blindés en posture dynamique
    for s, stride in ((-1, 0.16), (1, -0.14)):
        hip  = Vector((s * 0.25, stride * 0.2, 0.96))
        knee = Vector((s * 0.26, stride * 0.7 + 0.08, 0.52))
        ank  = Vector((s * 0.26, stride, 0.12))
        mk_box(f"foot_{s}", 0.24, 0.38, 0.12, m_iron, loc=(s * 0.26, stride + 0.07, 0.06), bevel=0.18, sub=0)
        mk_box(f"toe_cap_{s}", 0.22, 0.14, 0.10, m_bronze, loc=(s * 0.26, stride + 0.22, 0.055), bevel=0.22, sub=0)
        mk_limb(f"shin_{s}", knee, ank, 0.14, 0.13, m_bronze, seg=16, bulge=0.12)
        mk_limb(f"piston_leg_{s}", knee + Vector((0, -0.10, 0)), ank + Vector((0, -0.10, 0)), 0.055, 0.055, m_copper, seg=12, bulge=0.0, sub=0)
        mk_cyl(f"knee_axle_{s}", 0.095, 0.095, 0.26, m_iron, loc=knee, rot=(0, math.pi / 2, 0), seg=16, sub=0)
        mk_box(f"knee_plate_{s}", 0.20, 0.12, 0.22, m_copper, loc=knee + Vector((0, 0.11, 0)), bevel=0.22, arch_y=0.03, sub=0)
        mk_limb(f"thigh_{s}", hip, knee, 0.165, 0.145, m_iron, seg=16, bulge=0.10)
        # Tassette de hanche blindée
        mk_box(f"tasset_{s}", 0.18, 0.24, 0.26, m_bronze, loc=(s * 0.34, stride * 0.2, 0.98), rot=(0, s * 0.22, 0), bevel=0.20, sub=0)

    # Bassin blindé & torse-chaudière
    mk_box("pelvis", 0.52, 0.36, 0.24, m_iron, loc=(0, 0, 1.00), bevel=0.18, sub=0)
    mk_box("waist_belt", 0.58, 0.42, 0.12, m_copper, loc=(0, 0, 1.12), bevel=0.20, sub=0)
    mk_box("torso", 0.72, 0.52, 0.66, m_bronze, loc=(0, 0, 1.46), bevel=0.18, segs=3, arch_y=0.06, sub=0)
    mk_box("torso_collar", 0.54, 0.42, 0.14, m_copper, loc=(0, 0, 1.80), bevel=0.20, sub=0)

    # Grille thoracique à fournaise ardente (#ff6a1a)
    mk_box("furnace_bezel", 0.42, 0.12, 0.40, m_copper, loc=(0, 0.26, 1.44), bevel=0.22, sub=0)
    mk_box("furnace_core", 0.32, 0.10, 0.30, m_fire, loc=(0, 0.275, 1.44), bevel=0.18, sub=0)
    for gx in (-0.11, -0.055, 0.0, 0.055, 0.11):
        mk_box(f"grate_v_{gx:.3f}", 0.022, 0.035, 0.32, m_iron, loc=(gx, 0.32, 1.44), bevel=0.15, sub=0)
    for gz in (1.36, 1.52):
        mk_box(f"grate_h_{gz:.2f}", 0.34, 0.035, 0.024, m_iron, loc=(0, 0.32, gz), bevel=0.15, sub=0)

    # Chaudière dorsale, tuyaux vapeur et doubles cheminées d'airain
    mk_cyl("boiler_back", 0.22, 0.22, 0.52, m_iron, loc=(0, -0.32, 1.46), seg=20, sub=0)
    for s in (-1, 1):
        mk_tube(f"stack_{s}", [
            ((s * 0.20, -0.32, 1.62), 0.088),
            ((s * 0.24, -0.36, 1.94), 0.076),
            ((s * 0.25, -0.38, 2.22), 0.086),
        ], m_iron, seg=14, sub=0)
        mk_torus(f"stack_rim_{s}", (s * 0.25, -0.38, 2.22), 0.086, 0.022, m_copper, seg=16, rseg=8)
        mk_sphere(f"stack_glow_{s}", 0.055, m_fire, loc=(s * 0.25, -0.38, 2.20), sub=0)
        mk_tube(f"steam_pipe_{s}", [
            ((s * 0.18, -0.26, 1.32), 0.036),
            ((s * 0.36, -0.18, 1.50), 0.034),
            ((s * 0.42,  0.00, 1.66), 0.032),
        ], m_copper, seg=10, sub=0)

    # Tête-chaudière blindée + visière fournaise
    mk_cyl("helm", 0.21, 0.19, 0.30, m_bronze, loc=(0, 0.03, 1.98), seg=24, sub=0)
    mk_sphere("helm_dome", 0.19, m_copper, loc=(0, 0.03, 2.13), scale=(1.0, 1.0, 0.55), seg=20, ring=12, sub=0)
    mk_box("helm_crest", 0.07, 0.30, 0.14, m_bronze, loc=(0, 0.02, 2.20), bevel=0.22, sub=0)
    mk_box("visor_frame", 0.28, 0.09, 0.10, m_iron, loc=(0, 0.20, 2.00), bevel=0.22, sub=0)
    mk_box("visor_glow", 0.22, 0.08, 0.055, m_fire, loc=(0, 0.22, 2.00), bevel=0.20, sub=0)

    # Épaulières rivetées massives + bras mécaniques
    for s in (-1, 1):
        px, py, pz = s * 0.54, 0.0, 1.72
        mk_sphere(f"pauld_{s}", 0.26, m_bronze, loc=(px, py, pz), scale=(1.12, 1.04, 0.85), seg=22, ring=14, sub=0)
        mk_torus(f"pauld_band_{s}", (px, py, pz - 0.04), 0.25, 0.032, m_copper, rot=(0, -s * 0.28, 0), seg=22, rseg=8)
        # 6 gros rivets cuivre sur socle fer bien lisibles sur le dôme de l'épaulière
        for r_i in range(6):
            ra = (r_i - 2.5) * 0.48
            r_dir = Vector((s * 0.62, math.sin(ra) * 0.82, 0.56 * math.cos(ra))).normalized()
            r_pos = Vector((px, py, pz)) + Vector((r_dir.x * 0.28, r_dir.y * 0.26, r_dir.z * 0.21))
            mk_sphere(f"rivet_b_{s}_{r_i}", 0.042, m_iron, loc=r_pos, seg=10, ring=8, sub=0)
            mk_sphere(f"rivet_{s}_{r_i}", 0.034, m_copper, loc=r_pos + r_dir * 0.015, seg=10, ring=8, sub=0)

        # Bras articulés
        sh = Vector((s * 0.54, 0.0, 1.62))
        el = Vector((s * 0.68, -0.06, 1.24))
        wr = Vector((s * 0.64, 0.36, 1.04)) if s == 1 else Vector((s * 0.60, 0.34, 1.06))
        mk_limb(f"uarm_{s}", sh, el, 0.125, 0.105, m_iron, seg=14, bulge=0.10)
        mk_sphere(f"elbow_{s}", 0.12, m_copper, loc=el, sub=0)
        mk_limb(f"farm_{s}", el, wr, 0.135, 0.115, m_bronze, seg=16, bulge=0.12)
        mk_hand_grip(f"fist_{s}", wr, (0.25, 0, 0), m_iron, scale=1.25)

    # Gros marteau-pilon dégagé de l'épaulière droite
    h_bot = Vector((0.62, 0.14, 0.40))
    h_top = Vector((0.70, 0.62, 2.04))
    mk_limb("ham_shaft", h_bot, h_top, 0.046, 0.048, m_iron, seg=14, bulge=0.0, sub=0)
    mk_limb("ham_pipe", h_bot + Vector((0.06, -0.02, 0.18)), h_top + Vector((0.06, -0.02, -0.14)), 0.022, 0.022, m_copper, seg=10, bulge=0.0, sub=0)
    mk_sphere("ham_pommel", 0.074, m_copper, loc=h_bot, sub=0)

    # Tête massive du marteau-pilon (bronze lisse + cerclage cuivre + piston arrière + face ardente)
    mk_box("ham_head", 0.38, 0.72, 0.36, m_bronze, loc=h_top, rot=(-0.28, 0.08, 0.06), bevel=0.18, segs=3, sub=0)
    mk_box("ham_strap1", 0.41, 0.14, 0.39, m_copper, loc=h_top + Vector((0, 0.15, 0.04)), rot=(-0.28, 0.08, 0.06), bevel=0.18, sub=0)
    mk_box("ham_strap2", 0.41, 0.14, 0.39, m_copper, loc=h_top + Vector((0, -0.15, -0.04)), rot=(-0.28, 0.08, 0.06), bevel=0.18, sub=0)
    mk_cyl("ham_anvil", 0.16, 0.16, 0.12, m_iron, loc=h_top + Vector((-0.02, 0.36, 0.10)), rot=(math.pi / 2 - 0.28, 0.08, 0.06), seg=20, sub=0)
    mk_sphere("ham_core_f", 0.12, m_fire, loc=h_top + Vector((-0.02, 0.39, 0.11)), scale=(1.0, 0.35, 1.0), sub=0)
    mk_cyl("ham_piston_b", 0.12, 0.07, 0.22, m_copper, loc=h_top + Vector((0.02, -0.38, -0.11)), rot=(math.pi / 2 - 0.28, 0.08, 0.06), seg=18, sub=0)

    export_glb("hist_automate_airain.glb", 2.36)


BUILDERS = {
    "scorpion": build_hist_scorpion_ambre,
    "momie": build_hist_momie_soleil,
    "gargouille": build_hist_gargouille_astrale,
    "faucheur": build_hist_faucheur_voile,
    "oeil": build_hist_oeil_abime,
    "automate": build_hist_automate_airain,
}

if __name__ == "__main__":
    targets = list(BUILDERS.keys())
    if "--" in sys.argv:
        args = [a.lower() for a in sys.argv[sys.argv.index("--") + 1:]]
        if args and args[0] != "all":
            targets = [a for a in args if a in BUILDERS]
    for tid in targets:
        BUILDERS[tid]()
    print(f"DONE HIST MOBS LOT 2 ({len(targets)} models)!")
