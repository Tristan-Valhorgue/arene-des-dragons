# -*- coding: utf-8 -*-
"""Générateur Blender 5.3 V5 PBR 1024×1024 (Normal + Roughness + Cavity AO + UV tri-planaires) :
Lot 1 — 6 Nouveaux BOSS Épiques (Seigneurs Élémentaires & de l'Histoire) :
  1. boss_wendigo_glace.glb   — Roi Wendigo du Givre (2.88m)
  2. boss_sire_baillon.glb    — Sire Bâillon (2.74m)
  3. boss_sourdine.glb        — Sourdine, Voleuse de Voix (2.68m)
  4. boss_treant_ancien.glb   — Sylvarak, Tréant de Vase (2.92m)
  5. boss_pharaon_solaire.glb — Khépri-Râ, Pharaon Solaire (2.82m)
  6. boss_leviathan_abysse.glb— Abyssor, Roi des Profondeurs (2.85m)

Pipeline V5 PBR strict (identique à generer_plage_et_10_nouveaux.py) :
  - tex_pbr_10/{fur,skin,wood,stone,ice,cloth,metal}_{nrm,rgh}.png
  - Un seul ShaderNodeMix(MULTIPLY) : BaseColor * VertexColor 'Col'
  - IMG_CACHE.clear() dans clear_scene()
  - Pas de export_colors, export_image_format="JPEG", export_image_quality=86
  - Face vers +Z en glTF / -Y dans Blender, pieds à Z=0, hauteur 2.55m–2.95m.
"""
import bpy, bmesh, math, os, sys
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


def lerp_rgb(c1, c2, t):
    t = max(0.0, min(1.0, t))
    return (
        c1[0] * (1.0 - t) + c2[0] * t,
        c1[1] * (1.0 - t) + c2[1] * t,
        c1[2] * (1.0 - t) + c2[2] * t,
    )


def smoothstep(e0, e1, x):
    if e0 < e1:
        t = max(0.0, min(1.0, (x - e0) / max(1e-5, e1 - e0)))
    else:
        t = 1.0 - max(0.0, min(1.0, (x - e1) / max(1e-5, e0 - e1)))
    return t * t * (3.0 - 2.0 * t)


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
        if any(k in nl for k in ("fur", "mane", "beard", "feather", "plume", "moss")):
            tex_kind = "fur"
        elif any(k in nl for k in ("skin", "scale", "croc", "flesh", "sinew", "mud")):
            tex_kind = "skin"
        elif any(k in nl for k in ("wood", "bark", "haft", "root")):
            tex_kind = "wood"
        elif any(k in nl for k in ("stone", "coral", "sand", "bone", "horn", "lapis")):
            tex_kind = "stone"
        elif any(k in nl for k in ("ice", "crys", "glass", "jelly", "fang")):
            tex_kind = "ice"
        elif any(k in nl for k in ("steel", "metal", "gold", "brass", "copper", "obs", "armor", "blade", "silver", "iron")):
            tex_kind = "metal"
        elif any(k in nl for k in ("cloth", "coat", "robe", "leather", "cape", "hat", "veil", "linen", "leaf")):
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


def paint_cavity(ob, tint_fn=None, ao_min=0.38, ao_max=1.16, seed=1.0, xform=None):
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
    mw = xform if xform is not None else ob.matrix_world
    rm = mw.to_3x3().normalized()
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
                wn = (rm @ n).normalized()
                tr, tg, tb = tint_fn(wco, wn, tz)
                r, g, b = r * tr, g * tg, b * tb
            ca.data[li].color = (max(0.0, min(1.0, r)), max(0.0, min(1.0, g)), max(0.0, min(1.0, b)), 1.0)


def add_bm(name, bm, mat, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=True, seed=1.0, tint_fn=None, sub=1, ao_min=0.38, ao_max=1.16):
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
    xform = Matrix.LocRotScale(Vector(loc), Euler(rot), Vector(scale))
    paint_cavity(ob, tint_fn=tint_fn, ao_min=ao_min, ao_max=ao_max, seed=seed, xform=xform)
    return ob


# ==================== GEOMETRY & SCULPTING HELPERS ====================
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
        v.co.x *= sx; v.co.y *= sy; v.co.z *= sz
        if arch_y:
            v.co.y += (1.0 - nx * nx) * arch_y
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


def mk_crystal(name, r, h, mat, loc=(0, 0, 0), rot=(0, 0, 0), sides=6, sub=0, tint_fn=None):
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


def mk_tube(name, pts_r, mat, seg=14, ridge=0.0, sub=1, smooth_spline=True, tint_fn=None, smooth=True, spline_steps=3):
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
            steps = spline_steps if i < n - 2 else spline_steps + 1
            for st in range(steps):
                t = st / float(spline_steps)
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
        tang = (pts[min(n - 1, idx + 1)] - pts[max(0, idx - 1)])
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


def mk_torus(name, center, major, minor, mat, rot=(0, 0, 0), seg=24, rseg=10, sub=0, arc=2.0 * math.pi, tint_fn=None):
    bm = bmesh.new()
    xform = Matrix.Translation(Vector(center)) @ Euler(rot).to_matrix().to_4x4()
    rings = []
    closed = abs(arc - 2.0 * math.pi) < 1e-3
    steps = seg if closed else seg + 1
    for i in range(steps):
        th = arc * i / seg
        ct, st = math.cos(th), math.sin(th)
        ring = []
        for j in range(rseg):
            ph = 2.0 * math.pi * j / rseg
            r = major + minor * math.cos(ph)
            ring.append(bm.verts.new(xform @ Vector((r * ct, r * st, minor * math.sin(ph)))))
        rings.append(ring)
    for i in range(seg):
        if closed:
            r0, r1 = rings[i], rings[(i + 1) % seg]
        else:
            if i >= len(rings) - 1:
                break
            r0, r1 = rings[i], rings[i + 1]
        for j in range(rseg):
            jn = (j + 1) % rseg
            bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
    if not closed:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    return add_bm(name, bm, mat, smooth=True, sub=sub, tint_fn=tint_fn)


def mk_robe(name, r_top, r_bot, h, z_mid, mat, seg=36, folds=8, tatter=0.10, seed=1.0, sub=1, tint_fn=None, thick=0.022, y_scale=0.88, y_shift=0.0):
    bm = bmesh.new()
    rings = []
    n_rings = 12
    for j in range(n_rings + 1):
        t = j / float(n_rings)
        z = z_mid + h * (0.5 - t)
        r = r_top * (1.0 - t) + r_bot * t
        rv = []
        for i in range(seg):
            a = 2.0 * math.pi * i / seg
            fold = 1.0 + math.sin(a * folds + seed) * 0.11 * (t ** 0.85) + math.cos(a * (folds * 2 + 1) - t * 3.5) * 0.035 * t
            dz = -abs(math.sin(a * 5.0 + seed * 2.0)) * tatter * (t ** 2)
            rv.append(bm.verts.new((math.cos(a) * r * fold, math.sin(a) * r * fold * y_scale + y_shift * (t ** 1.4), z + dz)))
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


def mk_metaball(name, elems, mat, resolution=0.044, displace=0.016, disp_freq=10.0, seed=1.0, tint_fn=None, fur_streaks=False, ao_min=0.38, ao_max=1.18):
    mb = bpy.data.metaballs.new(name + "_mb")
    mb.resolution = resolution
    mb.render_resolution = resolution
    mb.threshold = 0.6
    for e in elems:
        el = mb.elements.new(type=e.get("type", "BALL"))
        el.co = e["co"]
        el.radius = e["r"]
        if "neg" in e:
            el.use_negative = e["neg"]
    m_ob = bpy.data.objects.new(name + "_mbo", mb)
    bpy.context.scene.collection.objects.link(m_ob)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(m_ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(m_ob, do_unlink=True)
    bpy.data.metaballs.remove(mb)

    bm = bmesh.new()
    bm.from_mesh(me)
    bpy.data.meshes.remove(me)
    bmesh.ops.smooth_vert(bm, verts=bm.verts[:], factor=0.45, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.normal_update()
    if displace > 0:
        for v in bm.verts:
            co = v.co
            if fur_streaks:
                d = (fbm(co.x * 2.4, co.y * 2.4, co.z * 0.8, disp_freq, seed) * 0.68 +
                     math.sin(co.x * 46.0 + co.y * 30.0 + math.sin(co.z * 16.0) * 2.0) * 0.22) * displace
            else:
                d = (fbm(co.x, co.y, co.z, disp_freq, seed) * 0.78 +
                     fbm(co.x * 2.8, co.y * 2.8, co.z * 2.8, disp_freq * 2.1, seed + 5.0) * 0.28) * displace
            v.co += v.normal * d
    return add_bm(name, bm, mat, seed=seed, tint_fn=tint_fn, sub=0, ao_min=ao_min, ao_max=ao_max)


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


def mk_blade(name, p_base, p_tip, width, thick, mat, curve=0.0, hook=0.0, steps=8, smooth=False, seed=1.0, tint_fn=None, width_fn=None):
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
        w = width * (width_fn(t) if width_fn else (1.0 - 0.58 * (t ** 1.5)) * (0.86 + 0.26 * math.sin(math.pi * t)))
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


def mk_feather(name, p_base, p_tip, width, thick=0.016, arch=0.04, normal_hint=None, mat=None, seed=1.0, tint_fn=None, sub=1):
    a, b = Vector(p_base), Vector(p_tip)
    d = b - a
    if d.length < 1e-4:
        return None
    z_ax = d.normalized()
    nh = Vector(normal_hint).normalized() if normal_hint is not None else Vector((0, 1, 0.35)).normalized()
    w_ax = nh.cross(z_ax)
    if w_ax.length < 1e-4:
        w_ax = Vector((1, 0, 0)).cross(z_ax)
    w_ax.normalize()
    n_ax = z_ax.cross(w_ax).normalized()

    bm = bmesh.new()
    rings = []
    steps = 7
    for k in range(steps + 1):
        t = k / float(steps)
        w_env = math.sin(math.pi * (0.16 + 0.82 * t)) ** 0.65
        w = max(0.006, width * w_env)
        th = max(0.003, thick * (1.0 - 0.68 * t))
        ctr = a.lerp(b, t) + n_ax * (arch * math.sin(math.pi * t))
        rings.append([
            bm.verts.new(ctr + w_ax * w),
            bm.verts.new(ctr + n_ax * th),
            bm.verts.new(ctr - w_ax * w),
            bm.verts.new(ctr - n_ax * th * 0.6),
        ])
    for k in range(steps):
        r0, r1 = rings[k], rings[k + 1]
        for i in range(4):
            ni = (i + 1) % 4
            bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return add_bm(name, bm, mat, smooth=True, seed=seed, tint_fn=tint_fn, sub=sub)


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
            pleat = math.sin(tx * math.pi * folds * 0.5 + seed) * 0.045 * (0.25 + 0.75 * tz)
            dz = -abs(math.sin(tx * 4.8 + seed)) * tatter * (tz ** 1.8)
            row.append(bm.verts.new((pt.x + tx * w * 0.5, y_base + arch + pleat, z + dz)))
        grid.append(row)
    for j in range(nz):
        for i in range(nx):
            bm.faces.new((grid[j][i], grid[j][i+1], grid[j+1][i+1], grid[j+1][i]))
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick)
    return add_bm(name, bm, mat, smooth=True, seed=seed, tint_fn=tint_fn, sub=1)


def mk_hand_grip(name, loc, rot, mat, scale=1.0):
    p = Vector(loc)
    mk_box(name + "_palm", 0.082 * scale, 0.112 * scale, 0.072 * scale, mat, loc=p, rot=rot, bevel=0.28, sub=0)
    mk_box(name + "_knk", 0.086 * scale, 0.060 * scale, 0.058 * scale, mat,
           loc=p + Euler(rot).to_matrix() @ Vector((0, 0.044 * scale, 0.015 * scale)), rot=rot, bevel=0.30, sub=0)


def mk_humanoid_legs(prefix, hip_w, hip_z, l_stride, r_stride, r_thigh, r_shin, mat_thigh, mat_boot, mat_trim=None, knee_bend=0.14):
    for s, stride in ((-1, l_stride), (1, r_stride)):
        hip = Vector((s * hip_w, stride * 0.25, hip_z))
        knee = Vector((s * (hip_w + 0.025), stride * 0.85 + knee_bend, hip_z * 0.53))
        ankle = Vector((s * (hip_w + 0.015), stride, 0.14))
        mk_limb(f"{prefix}_th_{s}", hip, knee, r_thigh, r_thigh * 0.78, mat_thigh, seg=18, bulge=0.16)
        mk_limb(f"{prefix}_sh_{s}", knee, ankle, r_shin, r_shin * 0.78, mat_boot, seg=18, bulge=0.14)
        mk_sphere(f"{prefix}_kn_{s}", r_shin * 1.08, mat_trim or mat_boot, loc=knee + Vector((0, 0.05, 0)), scale=(0.95, 0.95, 1.18), seg=16, ring=12, sub=0)
        mk_cyl(f"{prefix}_cf_{s}", r_shin * 1.14, r_shin * 1.24, 0.10, mat_trim or mat_boot, loc=knee.lerp(ankle, 0.24), rot=(0.1, 0, 0), seg=18, sub=0)
        rot_z = -s * 0.12
        mk_box(f"{prefix}_ft_{s}", r_shin * 1.48, 0.32, 0.12, mat_boot, loc=(s * (hip_w + 0.015), stride + 0.08, 0.06), rot=(0, 0, rot_z), bevel=0.28, segs=3, sub=0)
        mk_sphere(f"{prefix}_toe_{s}", r_shin * 0.74, mat_boot, loc=(s * (hip_w + 0.015) - math.sin(rot_z) * 0.18, stride + 0.21, 0.056), scale=(1.0, 1.30, 0.65), seg=14, ring=10, sub=0)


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
    nv = len(ob.data.vertices)
    np = len(ob.data.polygons)
    sz = os.path.getsize(path) / 1024.0
    zs2 = [v.co.z for v in ob.data.vertices]
    print(f"[OK V5 PBR 1024] {filename}: {np} polys ({nv} verts), {sz:.1f} KB, H={max(zs2)-min(zs2):.3f}m, Zmin={min(zs2):.3f}")


# ==============================================================================
# 1. ROI WENDIGO DU GIVRE (boss_wendigo_glace.glb) — 2.88m
# ==============================================================================
def build_boss_wendigo_glace():
    clear_scene()
    m_fur = make_mat("fur_wendigo", hex_rgb("#dfe8f0"), rough=0.80, tex_kind="fur", nrm_str=1.65)
    m_sinew = make_mat("skin_wendigo_sinew", hex_rgb("#2e3c4c"), rough=0.66, tex_kind="skin", nrm_str=1.45)
    m_bone = make_mat("bone_wendigo", hex_rgb("#e8e0cf"), rough=0.40, tex_kind="stone", nrm_str=1.35)
    m_ice = make_mat("ice_wendigo", hex_rgb("#8fe0ff"), rough=0.08, metal=0.18, emit=hex_rgb("#48c6ff"), emit_str=0.85, tex_kind="ice", nrm_str=1.5)
    m_glow = make_mat("glow_frost_aura", hex_rgb("#c8f4ff"), rough=0.06, emit=hex_rgb("#5ce2ff"), emit_str=4.0)

    def fur_tint(co, n, tz):
        s = 0.72 + 0.42 * smoothstep(-0.2, 0.85, n.z)
        if co.z < 0.35:
            s *= 0.75 + 0.25 * (co.z / 0.35)
        return (s * 0.94, s * 0.98, s * 1.04)

    def bone_tint(co, n, tz):
        s = 0.70 + 0.38 * smoothstep(-0.3, 0.7, n.z)
        return (s * 1.02, s * 1.00, s * 0.95)

    # Colosse osseux & fourrure blanche: épaules et cuisses massives, taille émaciée
    elems_fur = []
    mb_capsule(elems_fur, (-0.36, -0.02, 1.78), (0.36, -0.02, 1.78), 0.28, 0.28, 7)
    mb_capsule(elems_fur, (0.0, -0.10, 1.56), (0.0, 0.04, 1.98), 0.27, 0.32, 6)
    mb_capsule(elems_fur, (0.0, -0.22, 1.48), (0.0, -0.14, 1.98), 0.22, 0.26, 5)
    for s in (-1, 1):
        mb_capsule(elems_fur, (s * 0.44, 0.02, 1.74), (s * 0.56, -0.04, 1.32), 0.17, 0.125, 5)
        mb_capsule(elems_fur, (s * 0.24, -0.04, 1.08), (s * 0.28, 0.14, 0.72), 0.18, 0.125, 5)
    mk_metaball("wend_fur_mantle", elems_fur, m_fur, resolution=0.046, displace=0.024, disp_freq=10.5, seed=7.0, tint_fn=fur_tint, fur_streaks=True)

    # Taille émaciée en nerfs sombres + bassin osseux
    mk_loft("wend_waist", [
        ((0.0, -0.06, 0.96), 0.22, 0.16, (0.12, 0, 0), 0.0),
        ((0.0, -0.04, 1.24), 0.18, 0.14, (0.20, 0, 0), 0.02),
        ((0.0, 0.02, 1.52), 0.22, 0.18, (0.26, 0, 0), 0.02),
        ((0.0, 0.08, 1.72), 0.20, 0.16, (0.30, 0, 0), 0.0),
    ], m_sinew, seg=20, sub=1)
    mk_box("wend_pelvis", 0.44, 0.28, 0.20, m_bone, loc=(0, -0.05, 1.02), rot=(0.12, 0, 0), bevel=0.32, tint_fn=bone_tint)

    # Cage thoracique osseuse apparente + colonne vertébrale noueuse + cœur de givre profond
    for r_i in range(6):
        rz = 1.24 + r_i * 0.088
        w = 0.25 + math.sin(r_i / 5.0 * math.pi) * 0.09
        for s in (-1, 1):
            mk_tube(f"rib_{s}_{r_i}", [
                ((s * 0.04, -0.14, rz + 0.03), 0.022),
                ((s * w, -0.02, rz), 0.026),
                ((s * (w * 0.84), 0.20, rz - 0.03), 0.022),
                ((s * 0.09, 0.26, rz - 0.05), 0.016),
            ], m_bone, seg=8, sub=0, tint_fn=bone_tint)
    for v_i in range(8):
        vt = v_i / 7.0
        vp = Vector((0, -0.22 + vt * 0.14, 1.12 + vt * 0.86))
        mk_crystal(f"vert_{v_i}", 0.045, 0.14, m_bone, loc=vp, rot=(-0.85, 0, 0), sides=5, sub=0, tint_fn=bone_tint)

    # Cœur de givre lumineux niché À L'INTÉRIEUR de la cage thoracique
    mk_crystal("ice_heart", 0.12, 0.30, m_glow, loc=(0, 0.12, 1.48), rot=(0.15, 0.1, 0), sides=6)
    mk_sphere("ice_heart_c", 0.095, m_glow, loc=(0, 0.12, 1.48), sub=0)

    # Jambes digitigrades osseuses & griffues (aucun espace à la cheville!)
    for s in (-1, 1):
        knee = Vector((s * 0.28, 0.16, 0.72))
        hock = Vector((s * 0.25, -0.18, 0.40))
        ankle = Vector((s * 0.25, 0.08, 0.08))
        paw = Vector((s * 0.25, 0.18, 0.048))
        mk_limb(f"shin_{s}", knee, hock, 0.11, 0.085, m_bone, seg=14, bulge=-0.06, tint_fn=bone_tint)
        mk_sphere(f"hock_jt_{s}", 0.088, m_bone, loc=hock, sub=0, tint_fn=bone_tint)
        mk_limb(f"meta_{s}", hock, ankle, 0.082, 0.072, m_sinew, seg=12)
        mk_sphere(f"ank_jt_{s}", 0.078, m_bone, loc=ankle, sub=0, tint_fn=bone_tint)
        mk_sphere(f"paw_{s}", 0.115, m_fur, loc=paw, scale=(1.1, 1.45, 0.62), sub=0, tint_fn=fur_tint)
        for ti, dx in enumerate((-0.075, 0.0, 0.075)):
            tb = paw + Vector((dx, 0.08, 0.015))
            mk_tube(f"fclaw_{s}_{ti}", [(tb, 0.024), (tb + Vector((dx * 0.2, 0.16, 0.03)), 0.014), (tb + Vector((dx * 0.3, 0.28, -0.025)), 0.004)], m_ice, seg=8, sub=0)

        # Avant-bras squelettiques allongés + griffes de glace géantes (0.36m)
        elb = Vector((s * 0.56, -0.04, 1.32))
        wrist = Vector((s * 0.52, 0.34, 0.76))
        mk_limb(f"farm_{s}", elb, wrist, 0.098, 0.072, m_bone, seg=14, bulge=-0.05, tint_fn=bone_tint)
        mk_sphere(f"hand_{s}", 0.090, m_bone, loc=wrist, scale=(0.95, 1.25, 0.85), sub=0, tint_fn=bone_tint)
        for ci, ox in enumerate((-0.068, -0.022, 0.022, 0.068)):
            cb = wrist + Vector((s * ox, 0.06, -0.03))
            mk_tube(f"hclaw_{s}_{ci}", [
                (cb, 0.025),
                (cb + Vector((s * ox * 0.4, 0.16, -0.14)), 0.018),
                (cb + Vector((s * ox * 0.6, 0.26, -0.35)), 0.005),
            ], m_ice if ci % 2 == 0 else m_glow, seg=8, sub=0)

        # Cristaux de givre sur les épaules
        for k, (ax, ay, az, rh, rot_y) in enumerate([(0.34, -0.06, 2.04, 0.36, 0.38), (0.48, -0.10, 1.94, 0.30, 0.68), (0.24, -0.14, 2.08, 0.26, 0.22)]):
            mk_crystal(f"sh_ice_{s}_{k}", 0.062, rh, m_ice, loc=(s * ax, ay, az), rot=(-0.25, s * rot_y, 0), sides=6)

    # Grand crâne de cerf acéré & terrifiant projeté vers l'avant (+Y)
    mk_limb("neck_bone", (0.0, -0.02, 1.88), (0.0, 0.22, 2.08), 0.125, 0.10, m_sinew, seg=14)
    skull_sec = [
        ((0.0, 0.16, 2.13), 0.175, 0.155, (1.42, 0, 0), 0.05),
        ((0.0, 0.30, 2.10), 0.155, 0.135, (1.45, 0, 0), 0.06),
        ((0.0, 0.48, 2.00), 0.088, 0.075, (1.50, 0, 0), 0.04),
        ((0.0, 0.68, 1.92), 0.052, 0.045, (1.54, 0, 0), 0.02),
    ]
    mk_loft("stag_skull", skull_sec, m_bone, seg=16, tint_fn=bone_tint)
    mk_box("nasal_hole", 0.055, 0.10, 0.045, m_sinew, loc=(0.0, 0.63, 1.96), rot=(0.25, 0, 0), bevel=0.2, sub=0)
    mk_box("stag_jaw", 0.12, 0.36, 0.055, m_bone, loc=(0.0, 0.42, 1.86), rot=(0.28, 0, 0), bevel=0.25, tint_fn=bone_tint)
    for s in (-1, 1):
        mk_box(f"brow_ridge_{s}", 0.085, 0.16, 0.045, m_bone, loc=(s * 0.11, 0.34, 2.17), rot=(0.1, s * 0.22, -s * 0.25), bevel=0.25, sub=0, tint_fn=bone_tint)
        mk_box(f"cheek_{s}", 0.065, 0.18, 0.055, m_bone, loc=(s * 0.13, 0.32, 2.02), rot=(0.1, 0, -s * 0.32), bevel=0.25, sub=0, tint_fn=bone_tint)
        mk_sphere(f"eye_sock_{s}", 0.060, m_sinew, loc=(s * 0.105, 0.34, 2.10), sub=0)
        mk_sphere(f"eye_{s}", 0.036, m_glow, loc=(s * 0.115, 0.37, 2.10), sub=0)
        for fi in range(3):
            mk_crystal(f"fang_{s}_{fi}", 0.015, 0.075, m_bone, loc=(s * (0.055 - fi * 0.012), 0.46 + fi * 0.06, 1.92), rot=(math.pi, 0, 0), sides=4, sub=0)

    # Immenses bois de cerf en glace cristalline (#8fe0ff) culminant à 2.88m
    for s in (-1, 1):
        beam = [
            ((s * 0.10, 0.24, 2.22), 0.054),
            ((s * 0.34, 0.14, 2.40), 0.046),
            ((s * 0.62, 0.04, 2.54), 0.040),
            ((s * 0.78, 0.16, 2.72), 0.030),
            ((s * 0.68, 0.34, 2.88), 0.010),
        ]
        mk_tube(f"antler_beam_{s}", beam, m_ice, seg=8, smooth=False, sub=0)
        tines = [
            ((s * 0.24, 0.20, 2.32), (s * 0.28, 0.48, 2.52), 0.030),
            ((s * 0.44, 0.10, 2.46), (s * 0.48, 0.32, 2.74), 0.028),
            ((s * 0.62, 0.04, 2.54), (s * 0.88, -0.08, 2.78), 0.026),
            ((s * 0.72, 0.12, 2.66), (s * 0.94, 0.20, 2.86), 0.022),
            ((s * 0.76, 0.20, 2.74), (s * 0.56, 0.28, 2.88), 0.020),
        ]
        for ti, (p0, p1, tr) in enumerate(tines):
            pmid = Vector(p0).lerp(Vector(p1), 0.55) + Vector((0, 0.03, 0.04))
            mk_tube(f"tine_{s}_{ti}", [(p0, tr), (pmid, tr * 0.65), (p1, 0.005)], m_ice if ti % 2 == 0 else m_glow, seg=6, smooth=False, sub=0)
            mk_crystal(f"ant_crys_{s}_{ti}", tr * 1.15, 0.16, m_glow, loc=p0, rot=(0.2, s * 0.4, 0), sides=5)

    # Aura de givre cristalline dorsale (arc cristallin derrière les épaules)
    mk_torus("frost_halo_1", (0, -0.14, 1.98), 0.68, 0.015, m_glow, rot=(1.35, 0.15, 0.10), seg=28, rseg=6, arc=math.pi * 1.40)
    for k in range(11):
        a = -0.3 + k * (math.pi + 0.6) / 10.0
        sx = math.cos(a) * 0.70
        sz = 1.96 + math.sin(a) * 0.62
        mk_crystal(f"aura_sh_{k}", 0.038, 0.24, m_glow if k % 2 == 0 else m_ice, loc=(sx, -0.14, sz), rot=(0.15, -(a - math.pi * 0.5), 0), sides=5)

    export_glb("boss_wendigo_glace.glb", 2.88)


# ==============================================================================
# 2. SIRE BÂILLON (boss_sire_baillon.glb) — 2.74m
# ==============================================================================
def build_boss_sire_baillon():
    clear_scene()
    c_cape = hex_rgb("#1c1724")
    c_hem = hex_rgb("#482230")

    m_armor = make_mat("armor_baillon", hex_rgb("#322d3e"), rough=0.26, metal=0.80, tex_kind="metal", nrm_str=1.25)
    m_silver = make_mat("silver_baillon", hex_rgb("#a2aebf"), rough=0.18, metal=0.82, tex_kind="metal", nrm_str=1.15)
    m_cape = make_mat("cape_baillon", c_cape, rough=0.86, tex_kind="cloth", nrm_str=1.45)
    m_leather = make_mat("leather_grip", hex_rgb("#22191c"), rough=0.72, tex_kind="cloth")
    m_rune = make_mat("glow_baillon_rune", hex_rgb("#9eb8ff"), rough=0.08, emit=hex_rgb("#6888ff"), emit_str=4.0)
    m_bell = make_mat("metal_bell", hex_rgb("#7e8798"), rough=0.22, metal=0.82, tex_kind="metal", nrm_str=1.25)

    def cape_tint(co, n, tz):
        col = lerp_rgb(c_hem, c_cape, smoothstep(0.08, 0.55, tz))
        return (col[0] / max(1e-4, c_cape[0]), col[1] / max(1e-4, c_cape[1]), col[2] / max(1e-4, c_cape[2]))

    # Jambes lourdes de chevalier gothique en plaques
    mk_humanoid_legs("bln", hip_w=0.205, hip_z=1.02, l_stride=0.16, r_stride=-0.18,
                     r_thigh=0.155, r_shin=0.125, mat_thigh=m_armor, mat_boot=m_armor, mat_trim=m_silver, knee_bend=0.10)
    for s in (-1, 1):
        mk_crystal(f"knee_sp_{s}", 0.044, 0.16, m_silver, loc=(s * 0.22, 0.18, 0.62), rot=(0.75, 0, 0), sides=4)
        mk_box(f"tasset_{s}", 0.22, 0.28, 0.30, m_armor, loc=(s * 0.28, 0.02, 0.96), rot=(0, -s * 0.22, 0), bevel=0.18, arch_y=0.04, sub=0)
        mk_box(f"tasset_tr_{s}", 0.23, 0.29, 0.048, m_silver, loc=(s * 0.30, 0.02, 0.84), rot=(0, -s * 0.22, 0), bevel=0.20, sub=0)

    # Cuirasse gothique cannelée + tabard & grande cape déchirée
    torso_sec = [
        ((0.0, 0.0, 1.04), 0.26, 0.19, (0.06, 0, 0), 0.0),
        ((0.0, 0.02, 1.34), 0.30, 0.23, (0.06, 0, 0), 0.04),
        ((0.0, 0.04, 1.66), 0.38, 0.26, (0.06, 0, 0), 0.06),
        ((0.0, 0.04, 1.84), 0.23, 0.18, (0.06, 0, 0), 0.0),
    ]
    mk_loft("bln_cuirass", torso_sec, m_armor, seg=26)
    mk_box("chest_keel", 0.052, 0.08, 0.56, m_silver, loc=(0, 0.28, 1.48), rot=(0.06, 0, 0), bevel=0.22, sub=0)
    for r_i in range(3):
        mk_cyl(f"fauld_{r_i}", 0.27 + r_i * 0.02, 0.25 + r_i * 0.02, 0.09, m_armor if r_i != 1 else m_silver, loc=(0, 0.01, 1.06 - r_i * 0.075), seg=24, sub=0)
    mk_robe("bln_tabard", 0.28, 0.44, 0.72, 0.62, m_cape, seg=30, folds=8, tatter=0.14, seed=4.2, tint_fn=cape_tint)
    mk_cape("bln_cape", (0, -0.14, 1.82), 0.72, 1.24, 1.72, 0.48, m_cape, folds=8, tatter=0.18, thick=0.026, seed=5.5, tint_fn=cape_tint)

    # Hautes épaulières gothiques ailées + collet d'acier
    mk_cyl("gorget", 0.25, 0.21, 0.16, m_silver, loc=(0, 0.04, 1.86), seg=24, sub=0)
    for s in (-1, 1):
        mk_sphere(f"pld1_{s}", 0.24, m_armor, loc=(s * 0.44, 0.02, 1.78), scale=(1.18, 1.08, 0.78), rot=(0, s * 0.30, 0), seg=18, ring=12, sub=0)
        mk_box(f"pld_ridge_{s}", 0.05, 0.36, 0.22, m_silver, loc=(s * 0.44, 0.02, 1.90), rot=(0, s * 0.30, 0), bevel=0.25, sub=0)
        mk_box(f"haute_{s}", 0.055, 0.22, 0.26, m_silver, loc=(s * 0.26, 0.04, 1.98), rot=(0, -s * 0.22, 0), bevel=0.2, sub=0)

    # Heaume gothique SANS BOUCHE scellé de chaînes (#322d3e / #a2aebf)
    hp = Vector((0, 0.06, 2.12))
    mk_loft("helm_body", [
        (hp + Vector((0, 0.0, -0.22)), 0.19, 0.21, (0.04, 0, 0), 0.04),
        (hp + Vector((0, 0.02, -0.04)), 0.185, 0.22, (0.04, 0, 0), 0.06),
        (hp + Vector((0, 0.01, 0.14)), 0.16, 0.19, (0.04, 0, 0), 0.04),
        (hp + Vector((0, -0.02, 0.28)), 0.08, 0.10, (0.04, 0, 0), 0.01),
    ], m_armor, seg=24)
    mk_blade("helm_crest", hp + Vector((0, -0.06, 0.20)), hp + Vector((0, 0.02, 0.56)), 0.10, 0.024, m_silver, curve=0.0, hook=-0.04)
    mk_box("brow_rim", 0.27, 0.24, 0.048, m_silver, loc=hp + Vector((0, 0.05, 0.06)), bevel=0.22, arch_y=0.05, sub=0)
    for s in (-1, 1):
        mk_sphere(f"eye_slit_{s}", 0.024, m_rune, loc=hp + Vector((s * 0.062, 0.20, 0.025)), scale=(1.55, 0.55, 0.42), sub=0)

    # Plaque bâillon argentée lisse + cadenas + lourdes chaînes croisées autour du visage
    mk_box("gag_plate", 0.23, 0.12, 0.15, m_silver, loc=hp + Vector((0, 0.19, -0.09)), bevel=0.25, arch_y=0.04, sub=0)
    mk_box("gag_lock", 0.09, 0.068, 0.10, m_armor, loc=hp + Vector((0, 0.26, -0.10)), bevel=0.18, sub=0)
    mk_torus("gag_shackle", hp + Vector((0, 0.25, -0.04)), 0.036, 0.012, m_silver, rot=(math.pi / 2, 0, 0), seg=16, rseg=6)
    for ci, cz in enumerate((-0.07, -0.14, -0.21)):
        for lk in range(18):
            a = lk * math.pi * 2 / 18.0
            lp = hp + Vector((math.cos(a) * 0.215, math.sin(a) * 0.245 + 0.01, cz + math.sin(a) * 0.032 * (-1 if ci % 2 else 1)))
            mk_torus(f"hchain_{ci}_{lk}", lp, 0.028, 0.0095, m_silver if lk % 2 == 0 else m_armor,
                     rot=(0.45 if lk % 2 else -0.45, 0.2, a + math.pi / 2), seg=12, rseg=5)
    for s in (-1, 1):
        mk_tube(f"chest_chain_{s}", [
            (hp + Vector((s * 0.18, 0.08, -0.18)), 0.019),
            ((s * 0.26, 0.24, 1.68), 0.019),
            ((s * 0.15, 0.31, 1.40), 0.019),
            ((0.0, 0.33, 1.24), 0.022),
        ], m_silver, seg=8, ridge=0.20, sub=0)

    # Bras droit + Espadon runique géant tenu fermement dans le gantelet
    p_pom = Vector((0.46, 0.22, 0.90))
    p_grd = Vector((0.49, 0.46, 1.32))
    p_tip = Vector((0.58, 1.32, 2.66))
    grip_pt = p_pom.lerp(p_grd, 0.62)
    mk_limb("bln_ua_R", (0.44, 0.02, 1.72), (0.54, 0.10, 1.34), 0.12, 0.10, m_armor)
    mk_limb("bln_fa_R", (0.54, 0.10, 1.34), grip_pt, 0.105, 0.088, m_silver)
    mk_hand_grip("bln_hd_R", grip_pt, (0.55, 0.05, 0), m_silver, scale=1.18)

    mk_limb("gs_grip", p_pom, p_grd, 0.030, 0.032, m_leather, seg=12, bulge=0.0, sub=0)
    mk_crystal("gs_pommel", 0.070, 0.15, m_silver, loc=p_pom, rot=(0.55, 0, 0), sides=6)
    mk_box("gs_guard", 0.58, 0.08, 0.068, m_silver, loc=p_grd, rot=(0.55, 0, -0.08), bevel=0.22, arch_y=-0.06, sub=0)
    mk_blade("gs_blade", p_grd, p_tip, 0.12, 0.026, m_armor, curve=0.0, steps=10,
             width_fn=lambda t: (1.0 - 0.18 * t) if t < 0.84 else max(0.08, (1.0 - t) * 5.2))
    # Arête argentée + runes lumineuses sur la lame géante
    mk_blade("gs_fuller", p_grd, p_tip * 0.96 + p_grd * 0.04, 0.032, 0.030, m_silver, curve=0.0, steps=8)
    for ri in range(5):
        rt = 0.14 + ri * 0.14
        rp = p_grd.lerp(p_tip, rt)
        mk_crystal(f"gs_rune_{ri}", 0.032, 0.12, m_rune, loc=rp, rot=(0.55, 0, 0), sides=4)

    # Bras gauche + Potence de fer & Cloche muette suspendue scellée par des chaînes
    mk_limb("bln_ua_L", (-0.44, 0.02, 1.72), (-0.56, 0.14, 1.38), 0.12, 0.10, m_armor)
    mk_limb("bln_fa_L", (-0.56, 0.14, 1.38), (-0.56, 0.44, 1.34), 0.105, 0.088, m_silver)
    mk_hand_grip("bln_hd_L", (-0.56, 0.46, 1.34), (0.2, 0, 0), m_silver, scale=1.12)

    mk_tube("bell_crook", [
        ((-0.56, 0.38, 1.04), 0.024),
        ((-0.56, 0.46, 1.36), 0.026),
        ((-0.62, 0.62, 1.66), 0.024),
        ((-0.68, 0.74, 1.56), 0.020),
    ], m_armor, seg=10, sub=0)
    mk_limb("bell_chain", (-0.68, 0.74, 1.56), (-0.68, 0.74, 1.28), 0.016, 0.016, m_silver, seg=8, bulge=0.18, sub=0)
    bc = Vector((-0.68, 0.74, 0.94))
    mk_loft("mute_bell", [
        (bc + Vector((0, 0, 0.34)), 0.058, 0.058, (0, 0, 0), 0.0),
        (bc + Vector((0, 0, 0.24)), 0.130, 0.130, (0, 0, 0), 0.0),
        (bc + Vector((0, 0, 0.10)), 0.175, 0.175, (0, 0, 0), 0.0),
        (bc + Vector((0, 0, 0.0)),  0.245, 0.245, (0, 0, 0), 0.0),
    ], m_bell, seg=24, cap_ends=True)
    # Anneau de chaînes + croix de fer & cadenas visibles autour de la cloche muette
    mk_torus("bell_gag_ring", bc + Vector((0, 0, 0.03)), 0.245, 0.020, m_silver, seg=22, rseg=6)
    mk_torus("bell_waist_ch", bc + Vector((0, 0, 0.14)), 0.175, 0.016, m_armor, seg=20, rseg=6)
    mk_box("bell_gag_bar1", 0.50, 0.048, 0.048, m_armor, loc=bc + Vector((0, 0, -0.01)), rot=(0, 0, 0.78), bevel=0.2, sub=0)
    mk_box("bell_gag_bar2", 0.50, 0.048, 0.048, m_armor, loc=bc + Vector((0, 0, -0.01)), rot=(0, 0, -0.78), bevel=0.2, sub=0)
    mk_box("bell_lock", 0.07, 0.055, 0.085, m_silver, loc=bc + Vector((0, 0.24, 0.04)), bevel=0.2, sub=0)

    export_glb("boss_sire_baillon.glb", 2.74)


# ==============================================================================
# 3. SOURDINE, VOLEUSE DE VOIX (boss_sourdine.glb) — 2.68m
# ==============================================================================
def build_boss_sourdine():
    clear_scene()
    c_veil = hex_rgb("#1c122e")
    c_hem = hex_rgb("#52268a")
    c_spec = hex_rgb("#b066ff")
    c_gold = hex_rgb("#ffd166")

    m_veil = make_mat("veil_sourdine", c_veil, rough=0.68, tex_kind="cloth", nrm_str=1.35)
    m_spec = make_mat("spec_violet", c_spec, rough=0.24, emit=hex_rgb("#8e3cff"), emit_str=1.35, tex_kind="cloth")
    m_gold = make_mat("gold_sourdine", c_gold, rough=0.20, metal=0.82, tex_kind="metal", nrm_str=1.2)
    m_spec_g = make_mat("spec_gold_wing", c_gold, rough=0.18, emit=hex_rgb("#ffbd38"), emit_str=1.40, tex_kind="cloth")
    m_mask = make_mat("stone_porcelain", hex_rgb("#d6cde4"), rough=0.34, tex_kind="stone", nrm_str=0.8)
    m_glass = make_mat("glass_jar", hex_rgb("#cbeeff"), rough=0.06, metal=0.24, emit=hex_rgb("#78d2ff"), emit_str=0.45, tex_kind="ice")
    m_voice_g = make_mat("glow_voice_gold", hex_rgb("#ffe99a"), rough=0.06, emit=hex_rgb("#ffc83c"), emit_str=4.2)
    m_voice_v = make_mat("glow_voice_viol", hex_rgb("#e0b2ff"), rough=0.06, emit=hex_rgb("#b066ff"), emit_str=4.2)

    def veil_tint(co, n, tz):
        col = lerp_rgb(c_hem, c_veil, smoothstep(0.05, 0.42, tz))
        return (col[0] / max(1e-4, c_veil[0]), col[1] / max(1e-4, c_veil[1]), col[2] / max(1e-4, c_veil[2]))

    # Robe spectrale flottante (#1c122e) dont les pans ondulent jusqu'à Z=0
    mk_robe("srd_gown", 0.24, 0.72, 1.38, 0.69, m_veil, seg=42, folds=11, tatter=0.10, seed=3.0, tint_fn=veil_tint, thick=0.024, y_scale=0.80, y_shift=-0.26)
    mk_robe("srd_inner_veil", 0.18, 0.48, 1.24, 0.78, m_spec, seg=32, folds=9, tatter=0.12, seed=6.0, thick=0.018, y_scale=0.75, y_shift=-0.16)

    # Corsage royal élancé + fine étole royale drapée (plus de bloc épais!)
    mk_loft("srd_bodice", [
        ((0.0, 0.0, 1.30), 0.20, 0.16, (0.04, 0, 0), 0.0),
        ((0.0, 0.02, 1.56), 0.23, 0.18, (0.04, 0, 0), 0.02),
        ((0.0, 0.04, 1.80), 0.27, 0.20, (0.04, 0, 0), 0.01),
        ((0.0, 0.04, 1.92), 0.15, 0.14, (0.04, 0, 0), 0.0),
    ], m_veil, seg=24, tint_fn=veil_tint)
    mk_blade("srd_stole_f", (0.0, 0.22, 1.32), (0.0, 0.42, 0.22), 0.11, 0.014, m_gold, curve=0.0, hook=-0.06, steps=10, smooth=True)
    mk_blade("srd_stole_v", (0.0, 0.23, 1.32), (0.0, 0.43, 0.30), 0.055, 0.016, m_spec, curve=0.0, hook=-0.06, steps=10, smooth=True)
    mk_cyl("srd_belt", 0.22, 0.22, 0.10, m_gold, loc=(0, 0.01, 1.32), seg=24, sub=0)

    # Haute collerette royale derrière le cou (-Y)
    mk_torus("srd_collar_rim", (0, -0.02, 1.96), 0.30, 0.024, m_gold, rot=(-0.60, 0, math.pi), seg=22, rseg=8, arc=math.pi)
    for k in range(5):
        a = -0.9 + k * 0.45
        mk_feather(f"col_plume_{k}", (math.sin(a) * 0.20, -math.cos(a) * 0.18, 1.86),
                   (math.sin(a) * 0.34, -math.cos(a) * 0.30, 2.24), 0.09, thick=0.014, arch=0.03,
                   normal_hint=(0, 1, 0.2), mat=m_veil, tint_fn=veil_tint)

    # Tête masquée sereine + coiffe/chevelure du Voile + couronne brisée assise sur le front
    hp = Vector((0, 0.05, 2.08))
    mk_sphere("srd_head", 0.155, m_mask, loc=hp, scale=(0.86, 0.96, 1.12), seg=22, ring=14, sub=0)
    # Coiffe royale en tissu sombre encadrant le masque pâle
    mk_loft("srd_hair_veil", [
        (hp + Vector((0, -0.04, -0.14)), 0.18, 0.15, (0.05, 0, 0), 0.0),
        (hp + Vector((0, -0.04, 0.02)), 0.18, 0.17, (0.05, 0, 0), 0.0),
        (hp + Vector((0, -0.03, 0.14)), 0.16, 0.16, (0.05, 0, 0), 0.0),
    ], m_veil, seg=20, tint_fn=veil_tint)
    mk_box("srd_lip_seal", 0.085, 0.03, 0.020, m_gold, loc=hp + Vector((0, 0.15, -0.055)), bevel=0.25, sub=0)
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.025, m_voice_v, loc=hp + Vector((s * 0.055, 0.145, 0.022)), scale=(1.3, 0.55, 0.58), sub=0)

    # Couronne impériale brisée assise sur le front (#ffd166 + éclats flottants)
    mk_torus("crown_base", hp + Vector((0, 0.0, 0.11)), 0.168, 0.020, m_gold, rot=(0.08, -0.06, 0.65), seg=22, rseg=6, arc=math.pi * 1.48)
    crown_spires = [
        (-0.14, 0.08, 0.34, -0.22),
        (-0.17, -0.04, 0.42, -0.35),
        (0.0, -0.16, 0.48, 0.0),
        (0.14, -0.08, 0.28, 0.25),
        (0.16, 0.06, 0.14, 0.38),
    ]
    for ci, (cx, cy, ch, ry) in enumerate(crown_spires):
        p0 = hp + Vector((cx, cy, 0.10))
        p1 = hp + Vector((cx * 1.35, cy * 1.25, 0.10 + ch))
        mk_blade(f"cr_sp_{ci}", p0, p1, 0.048, 0.012, m_gold)
    for fi, (fx, fy, fz, fh) in enumerate([(0.22, 0.08, 0.32, 0.16), (0.28, -0.02, 0.42, 0.12), (0.14, 0.14, 0.44, 0.11)]):
        mk_crystal(f"cr_shard_{fi}", 0.026, fh, m_gold if fi != 1 else m_voice_v, loc=hp + Vector((fx, fy, fz)), rot=(0.4 * fi, -0.5, 0.3), sides=4)

    # 4 ailes / voiles spectraux élancés or (#ffd166) et violet (#b066ff)
    for s in (-1, 1):
        sh_u = Vector((s * 0.20, -0.14, 1.84))
        rib_u = [sh_u, Vector((s * 0.64, -0.28, 2.24)), Vector((s * 1.22, -0.36, 2.54))]
        mk_tube(f"wing_u_frame_{s}", [(rib_u[0], 0.022), (rib_u[1], 0.018), (rib_u[2], 0.008)], m_gold, seg=8, sub=0)
        for f in range(5):
            p_b = sh_u.lerp(rib_u[1], 0.20 + f * 0.16)
            p_t = Vector((s * (1.28 - f * 0.14), -0.36 - f * 0.05, 2.50 - f * 0.25))
            mk_feather(f"wing_u_p_{s}_{f}", p_b, p_t, 0.13, thick=0.010, arch=0.05,
                       normal_hint=(0, 1, 0.25), mat=m_spec if f % 2 == 0 else m_spec_g)

        sh_l = Vector((s * 0.18, -0.16, 1.54))
        rib_l = [sh_l, Vector((s * 0.62, -0.30, 1.38)), Vector((s * 1.08, -0.38, 0.90))]
        mk_tube(f"wing_l_frame_{s}", [(rib_l[0], 0.020), (rib_l[1], 0.016), (rib_l[2], 0.008)], m_gold, seg=8, sub=0)
        for f in range(4):
            p_b = sh_l.lerp(rib_l[1], 0.2 + f * 0.2)
            p_t = Vector((s * (1.04 - f * 0.14), -0.38 - f * 0.05, 0.84 - f * 0.14))
            mk_feather(f"wing_l_p_{s}_{f}", p_b, p_t, 0.12, thick=0.010, arch=0.04,
                       normal_hint=(0, 1, 0.25), mat=m_spec_g if f % 2 == 0 else m_spec)

    # Geste solennel : bras gauche levé demandant le silence, bras droit étendu
    mk_limb("srd_ua_L", (-0.25, 0.02, 1.80), (-0.36, 0.18, 1.52), 0.075, 0.095, m_veil, tint_fn=veil_tint)
    mk_limb("srd_fa_L", (-0.36, 0.18, 1.52), (-0.08, 0.30, 1.94), 0.100, 0.055, m_spec)
    mk_hand_grip("srd_hd_L", (-0.07, 0.30, 1.96), (-0.4, 0, -0.3), m_mask, scale=0.72)
    mk_limb("hush_finger", (-0.06, 0.30, 1.96), (-0.02, 0.26, 2.08), 0.012, 0.007, m_mask, seg=8, bulge=0.0, sub=0)

    mk_limb("srd_ua_R", (0.25, 0.02, 1.80), (0.40, 0.14, 1.48), 0.075, 0.095, m_veil, tint_fn=veil_tint)
    mk_limb("srd_fa_R", (0.40, 0.14, 1.48), (0.48, 0.42, 1.52), 0.100, 0.055, m_spec)
    mk_hand_grip("srd_hd_R", (0.49, 0.45, 1.52), (0.2, 0, 0), m_mask, scale=0.75)

    # 4 bocaux de voix lumineux flottants en cage d'or avec âme brillante visible à l'intérieur!
    jars = [
        (Vector((0.68, 0.38, 1.82)), m_voice_g),
        (Vector((0.76, 0.14, 1.24)), m_voice_v),
        (Vector((-0.66, 0.34, 1.66)), m_voice_v),
        (Vector((-0.72, 0.12, 1.12)), m_voice_g),
    ]
    for ji, (jp, jmat) in enumerate(jars):
        mk_cyl(f"jar_lid_{ji}", 0.092, 0.068, 0.045, m_gold, loc=jp + Vector((0, 0, 0.12)), seg=16, sub=0)
        mk_cyl(f"jar_bot_{ji}", 0.075, 0.092, 0.038, m_gold, loc=jp + Vector((0, 0, -0.115)), seg=16, sub=0)
        # Cœur de voix lumineux intense au centre (visible à travers les barreaux dorés de la lanterne-bocal)
        mk_sphere(f"jar_soul_{ji}", 0.068, jmat, loc=jp, scale=(0.95, 0.95, 1.25), sub=0)
        mk_torus(f"jar_halo_{ji}", jp, 0.095, 0.009, m_glass, rot=(0.45, 0.25, ji), seg=18, rseg=6)
        for bi in range(4):
            ba = bi * math.pi * 0.5 + 0.4
            bx, by = math.cos(ba) * 0.088, math.sin(ba) * 0.088
            mk_limb(f"jar_rib_{ji}_{bi}", jp + Vector((bx, by, -0.11)), jp + Vector((bx, by, 0.11)), 0.008, 0.008, m_gold, seg=6, bulge=0.15, sub=0)
        # Sillage spectral tourbillonnant sous le bocal
        mk_tube(f"jar_wisp_{ji}", [
            (jp + Vector((0, 0, -0.12)), 0.016),
            (jp + Vector((0.04 if ji < 2 else -0.04, -0.04, -0.24)), 0.010),
            (jp + Vector((0.0, -0.08, -0.34)), 0.004),
        ], jmat, seg=6, sub=0)

    export_glb("boss_sourdine.glb", 2.68)


# ==============================================================================
# 4. SYLVARAK, TRÉANT DE VASE (boss_treant_ancien.glb) — 2.92m
# ==============================================================================
def build_boss_treant_ancien():
    clear_scene()
    c_bark = hex_rgb("#3a2e22")
    c_moss = hex_rgb("#5ec947")

    m_bark = make_mat("bark_sylvarak", c_bark, rough=0.88, tex_kind="wood", nrm_str=1.80)
    m_moss = make_mat("moss_sylvarak", c_moss, rough=0.84, tex_kind="fur", nrm_str=1.50)
    m_leaf = make_mat("leaf_sylvarak", hex_rgb("#3e9c2e"), rough=0.72, tex_kind="cloth", nrm_str=1.25)
    m_sap = make_mat("glow_sap_heart", hex_rgb("#a8ff44"), rough=0.08, emit=hex_rgb("#7ae820"), emit_str=4.2)
    m_mud = make_mat("mud_vase", hex_rgb("#262418"), rough=0.34, tex_kind="skin", nrm_str=1.35)

    def bark_tint(co, n, tz):
        s = 0.70 + 0.42 * smoothstep(0.05, 0.55, tz)
        if n.z > 0.55 and co.z > 0.7:
            return (s * 0.85, s * 1.15, s * 0.65)
        return (s, s * 0.96, s * 0.92)

    def moss_tint(co, n, tz):
        s = 0.68 + 0.42 * smoothstep(-0.2, 0.7, n.z)
        return (s * 0.95, s * 1.05, s * 0.90)

    # Tronc tortueux avec CAVITÉ CREUSE devant pour le cœur de sève (grâce aux metaballs négatifs!)
    elems = []
    mb_capsule(elems, (0.0, -0.06, 0.82), (0.0, -0.02, 1.48), 0.30, 0.34, 7)
    mb_capsule(elems, (0.0, -0.02, 1.48), (0.0, 0.04, 1.98), 0.34, 0.28, 6)
    mb_capsule(elems, (-0.42, -0.02, 1.78), (0.42, -0.02, 1.82), 0.25, 0.27, 7)
    # Tête saillante sculptée en bois au sommet du torse
    elems.append({"co": (0.0, 0.16, 2.16), "r": 0.28})
    # Cavité creusée au centre de la poitrine (metaball négatif)
    elems.append({"co": (0.0, 0.32, 1.48), "r": 0.30, "neg": True})
    for s in (-1, 1):
        # Piliers-jambes + bras-troncs massifs anguleux
        mb_capsule(elems, (s * 0.28, -0.02, 0.92), (s * 0.34, 0.04, 0.24), 0.20, 0.16, 6)
        mb_capsule(elems, (s * 0.46, 0.0, 1.80), (s * 0.72, -0.02, 1.32), 0.19, 0.15, 6)
        mb_capsule(elems, (s * 0.72, -0.02, 1.32), (s * 0.66, 0.34, 0.70), 0.17, 0.21, 6)
    mk_metaball("treant_trunk", elems, m_bark, resolution=0.056, displace=0.028, disp_freq=8.5, seed=14.0, tint_fn=bark_tint)

    # Racines ancrées au sol (6 grandes racines tortueuses agrippant Z=0)
    root_angles = [-2.55, -1.75, -0.65, 0.55, 1.65, 2.45]
    for ri, ang in enumerate(root_angles):
        sx = math.cos(ang)
        sy = math.sin(ang)
        mk_tube(f"root_anchor_{ri}", [
            ((sx * 0.26, sy * 0.22, 0.86), 0.14),
            ((sx * 0.46, sy * 0.40, 0.42), 0.12),
            ((sx * 0.68, sy * 0.58, 0.12), 0.088),
            ((sx * 0.92, sy * 0.78, 0.025), 0.030),
        ], m_bark, seg=10, ridge=0.12, sub=0, tint_fn=bark_tint)
        mk_sphere(f"mud_root_{ri}", 0.15, m_mud, loc=(sx * 0.62, sy * 0.54, 0.07), scale=(1.2, 1.2, 0.45), sculpt=0.18, sub=0)

    # Cœur de sève lumineux BIEN VISIBLE dans la cavité thoracique + côtes de racines devant
    heart_pos = Vector((0.0, 0.24, 1.48))
    mk_sphere("sap_core", 0.16, m_sap, loc=heart_pos, scale=(0.95, 0.85, 1.22), sub=0)
    mk_crystal("sap_crys_m", 0.11, 0.34, m_sap, loc=heart_pos + Vector((0, 0.05, 0.02)), rot=(0.15, 0, 0), sides=6)
    for s in (-1, 1):
        mk_crystal(f"sap_crys_{s}", 0.065, 0.24, m_sap, loc=heart_pos + Vector((s * 0.10, 0.02, -0.02)), rot=(0.2, s * 0.45, 0), sides=5)
        for ci, cz in enumerate((1.24, 1.48, 1.72)):
            mk_tube(f"chest_rib_{s}_{ci}", [
                ((s * 0.34, 0.14, cz + 0.04), 0.052),
                ((s * 0.26, 0.34, cz), 0.044),
                ((s * 0.15, 0.38, cz - 0.04), 0.028),
            ], m_bark, seg=8, sub=0, tint_fn=bark_tint)
        mk_tube(f"sap_vein_{s}", [
            (heart_pos, 0.024),
            ((s * 0.26, 0.30, 1.56), 0.020),
            ((s * 0.48, 0.18, 1.74), 0.016),
            ((s * 0.64, 0.12, 1.44), 0.012),
        ], m_sap, seg=7, sub=0)

    # Éperons d'écorce sur les avant-bras, griffes-racines + mousse & lianes tombantes
    for s in (-1, 1):
        hand_p = Vector((s * 0.66, 0.34, 0.66))
        for fi in range(4):
            mk_tube(f"wood_claw_{s}_{fi}", [
                (hand_p + Vector((s * (fi - 1.5) * 0.08, 0.10, -0.02)), 0.042),
                (hand_p + Vector((s * (fi - 1.5) * 0.10, 0.24, -0.10)), 0.028),
                (hand_p + Vector((s * (fi - 1.5) * 0.11, 0.32, -0.24)), 0.008),
            ], m_bark, seg=8, sub=0, tint_fn=bark_tint)
        # Branches/épines de tronc saillant des coudes et épaules
        mk_tube(f"elbow_sp_{s}", [((s * 0.72, -0.02, 1.32), 0.075), ((s * 0.96, -0.18, 1.54), 0.035), ((s * 1.04, -0.22, 1.76), 0.012)], m_bark, seg=8, sub=0, tint_fn=bark_tint)
        mk_sphere(f"moss_sh_{s}", 0.25, m_moss, loc=(s * 0.50, 0.0, 1.96), scale=(1.25, 1.15, 0.58), sculpt=0.22, sub=0, tint_fn=moss_tint)
        for vi in range(3):
            vp = Vector((s * (0.48 + vi * 0.14), 0.08 - vi * 0.10, 1.88))
            mk_tube(f"vine_{s}_{vi}", [
                (vp, 0.022),
                (vp + Vector((s * 0.05, -0.02, -0.32)), 0.018),
                (vp + Vector((s * 0.02, 0.04, -0.68 - vi * 0.08)), 0.008),
            ], m_moss, seg=7, sub=0, tint_fn=moss_tint)

    # Visage ancien bien dégagé & sculpté (arcades sourcilières, yeux verts, mâchoire béante, barbe de racines)
    mk_box("brow_bark", 0.40, 0.22, 0.10, m_bark, loc=(0, 0.34, 2.22), rot=(0.15, 0, 0), bevel=0.28, sub=0, tint_fn=bark_tint)
    mk_box("maw_hollow", 0.20, 0.14, 0.09, m_mud, loc=(0, 0.34, 2.04), bevel=0.25, sub=0)
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.048, m_sap, loc=(s * 0.115, 0.40, 2.15), scale=(1.25, 0.75, 0.85), sub=0)
        mk_tube(f"head_horn_{s}", [((s * 0.14, 0.26, 2.26), 0.065), ((s * 0.34, 0.20, 2.52), 0.038), ((s * 0.42, 0.28, 2.74), 0.012)], m_bark, seg=8, sub=0, tint_fn=bark_tint)
        mk_tube(f"root_beard_{s}", [
            ((s * 0.09, 0.36, 1.98), 0.040),
            ((s * 0.13, 0.40, 1.80), 0.026),
            ((s * 0.08, 0.36, 1.62), 0.008),
        ], m_bark, seg=8, sub=0, tint_fn=bark_tint)

    # Couronne de branches tortueuses & feuillage luxuriant (culminant à 2.92m)
    branches = [
        (0.0, -0.02, 2.24, 0.0, -0.16, 2.86, 0.11),
        (-0.22, 0.02, 2.18, -0.78, -0.10, 2.76, 0.095),
        (0.22, 0.02, 2.18, 0.78, -0.08, 2.80, 0.095),
        (-0.14, -0.14, 2.14, -0.54, -0.56, 2.64, 0.085),
        (0.14, -0.14, 2.14, 0.56, -0.54, 2.66, 0.085),
        (-0.18, 0.12, 2.16, -0.60, 0.42, 2.60, 0.080),
        (0.18, 0.12, 2.16, 0.60, 0.40, 2.62, 0.080),
    ]
    for bi, (x0, y0, z0, x1, y1, z1, r0) in enumerate(branches):
        p0, p1 = Vector((x0, y0, z0)), Vector((x1, y1, z1))
        pmid = p0.lerp(p1, 0.5) + Vector((0.07 * (-1 if bi % 2 else 1), -0.04, 0.08))
        mk_tube(f"crown_br_{bi}", [(p0, r0), (pmid, r0 * 0.62), (p1, 0.025)], m_bark, seg=9, ridge=0.10, sub=0, tint_fn=bark_tint)
        mk_sphere(f"canopy_a_{bi}", 0.27, m_moss, loc=p1 + Vector((0, 0, 0.04)), scale=(1.25, 1.15, 0.74), sculpt=0.26, freq=6.0, seed=bi + 1.0, sub=0, tint_fn=moss_tint)
        mk_sphere(f"canopy_b_{bi}", 0.21, m_leaf, loc=pmid.lerp(p1, 0.65) + Vector((0, 0.05, 0.08)), scale=(1.2, 1.1, 0.70), sculpt=0.24, freq=7.5, seed=bi + 9.0, sub=0)

    export_glb("boss_treant_ancien.glb", 2.92)


# ==============================================================================
# 5. KHÉPRI-RÂ, PHARAON SOLAIRE (boss_pharaon_solaire.glb) — 2.82m
# ==============================================================================
def build_boss_pharaon_solaire():
    clear_scene()
    m_gold = make_mat("gold_khepri", hex_rgb("#ffd166"), rough=0.18, metal=0.82, tex_kind="metal", nrm_str=1.15)
    m_lapis = make_mat("lapis_khepri", hex_rgb("#1e4e98"), rough=0.24, metal=0.38, tex_kind="stone", nrm_str=1.2)
    m_skin = make_mat("skin_khepri_bronze", hex_rgb("#3c2c24"), rough=0.40, metal=0.28, tex_kind="skin", nrm_str=1.2)
    m_linen = make_mat("linen_khepri", hex_rgb("#182038"), rough=0.78, tex_kind="cloth", nrm_str=1.35)
    m_sun = make_mat("glow_sun_core", hex_rgb("#fff09a"), rough=0.06, emit=hex_rgb("#ffaa1a"), emit_str=4.2)

    # Jambes royales compactes (stride modéré pour ne pas percer le pagne Shendyt!)
    mk_humanoid_legs("khep", hip_w=0.185, hip_z=0.98, l_stride=0.08, r_stride=-0.08,
                     r_thigh=0.135, r_shin=0.115, mat_thigh=m_skin, mat_boot=m_gold, mat_trim=m_lapis, knee_bend=0.06)
    mk_robe("shendyt", 0.28, 0.44, 0.56, 0.74, m_linen, seg=32, folds=12, tatter=0.02, seed=2.0, thick=0.022, y_scale=0.96)
    mk_cyl("ph_belt", 0.285, 0.285, 0.12, m_gold, loc=(0, 0.01, 1.04), seg=26, sub=0)
    mk_box("ph_buckle", 0.16, 0.075, 0.14, m_lapis, loc=(0, 0.27, 1.04), bevel=0.22, sub=0)
    # Tablier cérémoniel rayé or & lapis devant
    for si in range(6):
        mk_box(f"apron_{si}", 0.21, 0.042, 0.095, m_gold if si % 2 == 0 else m_lapis,
               loc=(0, 0.28 + si * 0.014, 0.92 - si * 0.095), rot=(-0.12, 0, 0), bevel=0.18, sub=0)

    # Torse athlétique + grand collier Usekh or/lapis sur la poitrine + scarabée pectoral ailé
    mk_loft("khep_torso", [
        ((0.0, 0.0, 1.06), 0.24, 0.18, (0.04, 0, 0), 0.0),
        ((0.0, 0.02, 1.38), 0.31, 0.22, (0.04, 0, 0), 0.03),
        ((0.0, 0.04, 1.68), 0.38, 0.25, (0.04, 0, 0), 0.04),
        ((0.0, 0.04, 1.84), 0.20, 0.16, (0.04, 0, 0), 0.0),
    ], m_skin, seg=26)
    # Collier Usekh abaissé sur le haut du torse (z=1.70..1.78) pour dégager la tête de faucon
    for ui, (ur, um) in enumerate([(0.34, m_gold), (0.29, m_lapis), (0.24, m_gold)]):
        mk_torus(f"usekh_{ui}", (0, 0.07, 1.72 - ui * 0.030), ur, 0.024, um, rot=(0.42, 0, 0), seg=24, rseg=8)
    mk_sphere("pect_scarab", 0.09, m_lapis, loc=(0, 0.27, 1.48), scale=(0.85, 0.55, 1.15), sub=0)
    for s in (-1, 1):
        mk_feather(f"pect_w_{s}", (s * 0.06, 0.26, 1.48), (s * 0.30, 0.20, 1.56), 0.072, thick=0.014, arch=0.02, normal_hint=(0, 1, 0), mat=m_gold)
        for f in range(3):
            mk_feather(f"sh_pl_{s}_{f}", (s * 0.32, 0.02, 1.76 - f * 0.05), (s * (0.60 - f * 0.04), -0.04, 1.62 - f * 0.08),
                       0.105, thick=0.020, arch=0.03, normal_hint=(0, 0.3, 1), mat=m_gold if f % 2 == 0 else m_lapis)

    # Tête de faucon/scarabée couronnée + Coiffe Némès sculptée lisse rayée or/lapis
    hp = Vector((0, 0.08, 2.08))
    mk_limb("khep_neck", (0, 0.04, 1.80), hp + Vector((0, -0.02, -0.04)), 0.125, 0.115, m_skin, seg=14, bulge=0.0, sub=0)
    mk_sphere("falcon_head", 0.185, m_skin, loc=hp, scale=(0.90, 1.12, 1.05), seg=20, ring=14, sub=0)
    mk_tube("falcon_beak", [
        (hp + Vector((0, 0.14, 0.02)), 0.070),
        (hp + Vector((0, 0.29, -0.01)), 0.044),
        (hp + Vector((0, 0.36, -0.10)), 0.008),
    ], m_gold, seg=10, sub=0)
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.030, m_sun, loc=hp + Vector((s * 0.085, 0.16, 0.04)), sub=0)
        mk_box(f"horus_mk_{s}", 0.034, 0.11, 0.024, m_lapis, loc=hp + Vector((s * 0.095, 0.14, 0.01)), rot=(0, -s * 0.35, 0), bevel=0.2, sub=0)
        # Ailes lisses du Némès (lofts courbés rayés or/lapis)
        mk_loft(f"nem_wing_{s}", [
            (hp + Vector((s * 0.24, 0.02, 0.14)), 0.10, 0.16, (0, s * 0.25, 0), 0.0),
            (hp + Vector((s * 0.29, 0.04, -0.06)), 0.12, 0.18, (0, s * 0.12, 0), 0.0),
            (hp + Vector((s * 0.24, 0.08, -0.34)), 0.07, 0.10, (0, 0, 0), 0.0),
        ], m_gold, seg=14)
        for bi in range(3):
            mk_torus(f"nem_st_{s}_{bi}", hp + Vector((s * 0.26, 0.04, 0.06 - bi * 0.12)), 0.13, 0.018, m_lapis, rot=(0.1, 0, 0), seg=14, rseg=6)
    mk_sphere("nemes_hood", 0.24, m_lapis, loc=hp + Vector((0, -0.03, 0.08)), scale=(1.35, 1.05, 0.85), seg=18, ring=12, sub=0)
    mk_box("nemes_band", 0.40, 0.34, 0.055, m_gold, loc=hp + Vector((0, 0.04, 0.14)), bevel=0.25, arch_y=0.04, sub=0)

    # Couronne solaire à cornes + scarabée d'or & disque frontal
    for s in (-1, 1):
        mk_tube(f"crown_horn_{s}", [
            (hp + Vector((s * 0.08, 0.06, 0.24)), 0.026),
            (hp + Vector((s * 0.26, 0.06, 0.36)), 0.020),
            (hp + Vector((s * 0.20, 0.06, 0.56)), 0.008),
        ], m_gold, seg=10, sub=0)
    mk_sphere("crown_sun_orb", 0.115, m_sun, loc=hp + Vector((0, 0.06, 0.40)), sub=0)
    mk_sphere("crown_scarab", 0.068, m_lapis, loc=hp + Vector((0, 0.15, 0.38)), scale=(0.85, 0.55, 1.18), sub=0)
    mk_crystal("uraeus", 0.028, 0.17, m_gold, loc=hp + Vector((0, 0.20, 0.24)), rot=(0.25, 0, 0), sides=5)

    # GRAND DISQUE SOLAIRE FLOTTANT DANS LE DOS (z=1.98, y=-0.38, r=0.72)
    sc_ctr = Vector((0, -0.38, 1.98))
    mk_torus("sun_ring_out", sc_ctr, 0.68, 0.048, m_gold, rot=(math.pi / 2, 0, 0), seg=32, rseg=10)
    mk_torus("sun_ring_lapis", sc_ctr, 0.56, 0.036, m_lapis, rot=(math.pi / 2, 0, 0), seg=32, rseg=8)
    mk_torus("sun_ring_in", sc_ctr, 0.34, 0.028, m_sun, rot=(math.pi / 2, 0, 0), seg=24, rseg=8)
    mk_cyl("sun_disc_core", 0.28, 0.28, 0.05, m_sun, loc=sc_ctr, rot=(math.pi / 2, 0, 0), seg=24, sub=0)
    for ri in range(12):
        a = ri * math.pi * 2 / 12.0
        p0 = sc_ctr + Vector((math.cos(a) * 0.56, 0, math.sin(a) * 0.56))
        p1 = sc_ctr + Vector((math.cos(a) * 0.88, 0, math.sin(a) * 0.88))
        mk_blade(f"sun_ray_{ri}", p0, p1, 0.072 if ri % 2 == 0 else 0.052, 0.020, m_gold if ri % 2 == 0 else m_sun)
    for s in (-1, 1):
        mk_limb(f"disc_strut_{s}", (s * 0.24, -0.14, 1.72), sc_ctr + Vector((s * 0.28, 0.04, -0.18)), 0.020, 0.016, m_gold, seg=10, bulge=0.0, sub=0)

    # Bras + Sceptre d'Ankh géant (main droite) + Khépesh royal (main gauche)
    mk_limb("khep_ua_R", (0.38, 0.04, 1.70), (0.50, 0.10, 1.32), 0.11, 0.095, m_skin)
    mk_limb("khep_fa_R", (0.50, 0.10, 1.32), (0.52, 0.36, 1.34), 0.10, 0.082, m_gold)
    mk_hand_grip("khep_hd_R", (0.52, 0.38, 1.34), (0.1, 0, 0), m_gold, scale=1.05)

    ax, ay = 0.54, 0.38
    mk_limb("ankh_shaft", (ax, ay, 0.04), (ax, ay, 2.22), 0.036, 0.042, m_gold, seg=14, bulge=0.0, sub=0)
    for bi in range(4):
        mk_cyl(f"ankh_band_{bi}", 0.048, 0.048, 0.08, m_lapis, loc=(ax, ay, 0.55 + bi * 0.45), seg=14, sub=0)
    mk_box("ankh_crossbar", 0.44, 0.065, 0.075, m_gold, loc=(ax, ay, 2.24), bevel=0.22, sub=0)
    mk_box("ankh_bar_lapis", 0.38, 0.074, 0.042, m_lapis, loc=(ax, ay, 2.24), bevel=0.20, sub=0)
    mk_torus("ankh_loop", (ax, ay, 2.52), 0.21, 0.042, m_gold, rot=(math.pi / 2, 0, 0), seg=24, rseg=10)
    mk_sphere("ankh_sun_gem", 0.085, m_sun, loc=(ax, ay, 2.52), scale=(0.85, 0.65, 1.15), sub=0)

    mk_limb("khep_ua_L", (-0.38, 0.04, 1.70), (-0.48, 0.14, 1.34), 0.11, 0.095, m_skin)
    mk_limb("khep_fa_L", (-0.48, 0.14, 1.34), (-0.46, 0.42, 1.38), 0.10, 0.082, m_gold)
    mk_hand_grip("khep_hd_L", (-0.46, 0.44, 1.38), (0.1, 0, 0), m_gold, scale=1.05)
    mk_tube("khopesh", [
        ((-0.46, 0.44, 1.36), 0.025),
        ((-0.46, 0.58, 1.62), 0.032),
        ((-0.46, 0.82, 1.74), 0.040),
        ((-0.46, 0.96, 1.98), 0.012),
    ], m_gold, seg=8, sub=0)

    export_glb("boss_pharaon_solaire.glb", 2.82)


# ==============================================================================
# 6. ABYSSOR, ROI DES PROFONDEURS (boss_leviathan_abysse.glb) — 2.85m
# ==============================================================================
def build_boss_leviathan_abysse():
    clear_scene()
    m_abyss = make_mat("skin_abyssor", hex_rgb("#103854"), rough=0.40, metal=0.16, tex_kind="skin", nrm_str=1.55)
    m_carap = make_mat("armor_carapace", hex_rgb("#082032"), rough=0.28, metal=0.32, tex_kind="stone", nrm_str=1.35)
    m_coral = make_mat("coral_abyssor", hex_rgb("#d44e5c"), rough=0.72, tex_kind="stone", nrm_str=1.60)
    m_bio = make_mat("glow_bio_abyss", hex_rgb("#2ceaa3"), rough=0.10, emit=hex_rgb("#1ce094"), emit_str=4.0)
    m_fang = make_mat("fang_angler", hex_rgb("#e0fbff"), rough=0.12, emit=hex_rgb("#2ceaa3"), emit_str=1.0, tex_kind="ice")

    def abyss_tint(co, n, tz):
        s = 0.65 + 0.45 * smoothstep(-0.2, 0.7, n.z)
        return (s * 0.92, s * 1.00, s * 1.08)

    def coral_tint(co, n, tz):
        s = 0.70 + 0.38 * smoothstep(-0.2, 0.7, n.z)
        return (s * 1.06, s * 0.94, s * 0.94)

    # Base de 6 tentacules massifs bioluminescents posés au sol (Z=0) soutenant le colosse
    for ti in range(6):
        a = ti * math.pi * 2 / 6.0 + 0.35
        cx, cy = math.cos(a), math.sin(a)
        px, py = -cy, cx
        pts = [
            ((cx * 0.20, cy * 0.18, 1.06), 0.16),
            ((cx * 0.44 + px * 0.08, cy * 0.38 + py * 0.08, 0.62), 0.135),
            ((cx * 0.64 - px * 0.08, cy * 0.56 - py * 0.08, 0.20), 0.095),
            ((cx * 0.86 + px * 0.10, cy * 0.78 + py * 0.10, 0.045), 0.042),
            ((cx * 1.02, cy * 0.92, 0.03), 0.015),
        ]
        mk_tube(f"base_tent_{ti}", pts, m_abyss, seg=12, ridge=0.06, sub=0, tint_fn=abyss_tint)
        for sk in range(4):
            st = 0.25 + sk * 0.19
            sp = Vector(pts[1][0]).lerp(Vector(pts[3][0]), st) + Vector((0, 0, -0.04))
            mk_sphere(f"suck_{ti}_{sk}", 0.034 - sk * 0.004, m_bio, loc=sp, sub=0)

    # Torse abyssal massif sculpté + plaques de carapace & veines bioluminescentes
    elems = []
    mb_capsule(elems, (0.0, -0.04, 0.96), (0.0, 0.04, 1.56), 0.32, 0.42, 7)
    mb_capsule(elems, (0.0, 0.04, 1.56), (0.0, 0.12, 1.94), 0.42, 0.32, 6)
    mb_capsule(elems, (-0.42, 0.02, 1.76), (0.42, 0.02, 1.76), 0.27, 0.27, 7)
    for s in (-1, 1):
        mb_capsule(elems, (s * 0.48, 0.04, 1.74), (s * 0.64, 0.10, 1.32), 0.20, 0.14, 5)
        mb_capsule(elems, (s * 0.64, 0.10, 1.32), (s * 0.58, 0.36, 1.18), 0.145, 0.115, 5)
    mk_metaball("abyss_body", elems, m_abyss, resolution=0.052, displace=0.020, disp_freq=9.5, seed=21.0, tint_fn=abyss_tint)

    # Plaques de carapace sombre sur la poitrine + lignes bioluminescentes #2ceaa3
    mk_box("chest_carap", 0.48, 0.22, 0.38, m_carap, loc=(0, 0.30, 1.54), rot=(-0.10, 0, 0), bevel=0.30, arch_y=0.08, sub=0)
    mk_box("abd_carap", 0.36, 0.20, 0.30, m_carap, loc=(0, 0.26, 1.18), rot=(0.08, 0, 0), bevel=0.30, arch_y=0.06, sub=0)
    mk_sphere("chest_bio_node", 0.075, m_bio, loc=(0, 0.44, 1.56), scale=(1.1, 0.6, 1.4), sub=0)

    # 2 tentacules dorsaux dressés + nageoires & branchies bioluminescentes
    for s in (-1, 1):
        mk_tube(f"back_tent_{s}", [
            ((s * 0.22, -0.22, 1.24), 0.11),
            ((s * 0.56, -0.44, 1.54), 0.082),
            ((s * 0.80, -0.28, 1.98), 0.056),
            ((s * 0.72, -0.06, 2.34), 0.028),
            ((s * 0.84, 0.14, 2.52), 0.012),
        ], m_abyss, seg=12, ridge=0.08, sub=0, tint_fn=abyss_tint)
        mk_sphere(f"btent_glow_{s}", 0.042, m_bio, loc=(s * 0.82, 0.10, 2.48), sub=0)
        for gi in range(3):
            mk_blade(f"gill_{s}_{gi}", (s * 0.30, 0.26, 1.32 + gi * 0.12), (s * 0.44, 0.10, 1.36 + gi * 0.12), 0.042, 0.016, m_bio)
        mk_blade(f"arm_fin_{s}", (s * 0.66, 0.08, 1.38), (s * 0.84, -0.14, 1.12), 0.14, 0.018, m_bio if s < 0 else m_carap)
        for ci in range(3):
            mk_crystal(f"sh_cor_{s}_{ci}", 0.068, 0.28, m_coral, loc=(s * (0.44 + ci * 0.08), -0.02 + ci * 0.06, 1.94 - ci * 0.04),
                       rot=(-0.2, s * (0.4 + ci * 0.22), 0), sides=5, tint_fn=coral_tint)

    for di in range(6):
        mk_blade(f"dorsal_{di}", (0.0, -0.26, 1.78 - di * 0.15), (0.0, -0.54 + di * 0.03, 1.94 - di * 0.15), 0.09, 0.020, m_carap)

    # Tête monstrueuse & mâchoire proéminente de baudroie géante + yeux bien visibles
    mk_sphere("aby_cranium", 0.30, m_abyss, loc=(0, 0.24, 2.14), scale=(1.12, 1.28, 0.90), sculpt=0.08, tint_fn=abyss_tint)
    mk_loft("angler_jaw", [
        ((0.0, 0.28, 1.84), 0.30, 0.15, (0.36, 0, 0), 0.04),
        ((0.0, 0.48, 1.88), 0.28, 0.15, (0.32, 0, 0), 0.06),
        ((0.0, 0.68, 1.98), 0.22, 0.11, (0.24, 0, 0), 0.04),
    ], m_carap, seg=20)
    mk_sphere("maw_glow", 0.17, m_bio, loc=(0, 0.46, 1.96), scale=(1.15, 1.35, 0.55), sub=0)

    for s in (-1, 1):
        mk_box(f"aby_brow_{s}", 0.11, 0.16, 0.055, m_carap, loc=(s * 0.22, 0.42, 2.26), rot=(0.15, s * 0.22, -s * 0.25), bevel=0.25, sub=0)
        mk_sphere(f"eye_{s}", 0.052, m_bio, loc=(s * 0.23, 0.44, 2.19), sub=0)
        for fi in range(5):
            fx = s * (0.24 - fi * 0.048)
            fy = 0.38 + fi * 0.072
            mk_blade(f"fang_d_{s}_{fi}", (fx, fy, 1.92), (fx * 0.85, fy + 0.01, 2.12), 0.020, 0.013, m_fang, curve=0.0, hook=-0.028)
            mk_blade(f"fang_u_{s}_{fi}", (fx * 0.95, fy - 0.02, 2.10), (fx * 0.85, fy - 0.01, 1.94), 0.018, 0.012, m_fang, curve=0.0, hook=-0.022)

    # Illicium (antenne de baudroie arquée vers le côté gauche sans cacher la tête) + leurre lanterne
    mk_tube("illicium", [
        ((0.0, 0.24, 2.36), 0.032),
        ((-0.08, 0.46, 2.66), 0.022),
        ((-0.16, 0.78, 2.60), 0.015),
        ((-0.20, 0.90, 2.40), 0.011),
    ], m_abyss, seg=10, sub=0, tint_fn=abyss_tint)
    mk_sphere("angler_lure", 0.088, m_bio, loc=(-0.20, 0.90, 2.32), scale=(0.95, 0.95, 1.28), sub=0)
    mk_crystal("lure_fin", 0.05, 0.16, m_bio, loc=(-0.20, 0.90, 2.20), rot=(0.2, 0, 0), sides=4)

    # Couronne de corail ramifiée organique (culminant à 2.85m)
    for ci in range(7):
        ang = -1.65 + ci * 0.55
        bx = math.sin(ang) * 0.22
        by = 0.14 - math.cos(ang) * 0.14
        mx = math.sin(ang) * 0.36 + (0.06 if ci % 2 else -0.06)
        my = 0.12 - math.cos(ang) * 0.18
        tx = math.sin(ang) * 0.48
        ty = 0.10 - math.cos(ang) * 0.22
        tz = 2.66 + (0.19 if ci in (2, 3, 4) else 0.05)
        mk_tube(f"crown_cor_{ci}", [
            ((bx, by, 2.28), 0.052),
            ((mx, my, 2.48), 0.036),
            ((tx, ty, tz), 0.014),
        ], m_coral, seg=8, ridge=0.16, sub=0, tint_fn=coral_tint)
        mk_tube(f"crown_sub_{ci}", [
            ((mx, my, 2.48), 0.028),
            ((tx * 1.15, ty - 0.06, tz - 0.10), 0.010),
        ], m_coral, seg=7, sub=0, tint_fn=coral_tint)
        if ci % 2 == 0:
            mk_sphere(f"polyp_{ci}", 0.026, m_bio, loc=(tx, ty, tz), sub=0)

    # Trident de corail géant tenu en main droite (+X)
    mk_hand_grip("aby_hd_R", (0.58, 0.36, 1.18), (0.2, 0, 0), m_abyss, scale=1.18)
    mk_hand_grip("aby_hd_L", (-0.58, 0.36, 1.18), (0.2, 0, 0), m_abyss, scale=1.18)
    for fi, ox in enumerate((-0.055, 0.0, 0.055)):
        cb = Vector((-0.58 + ox, 0.44, 1.16))
        mk_tube(f"aby_claw_L_{fi}", [(cb, 0.018), (cb + Vector((ox * 0.4, 0.11, -0.05)), 0.012), (cb + Vector((ox * 0.5, 0.16, -0.16)), 0.004)], m_bio if fi == 1 else m_fang, seg=6, sub=0)

    tx, ty = 0.60, 0.38
    mk_tube("trident_shaft", [
        ((tx, ty - 0.06, 0.04), 0.038),
        ((tx + 0.02, ty, 0.78), 0.042),
        ((tx - 0.02, ty + 0.02, 1.48), 0.044),
        ((tx, ty + 0.06, 2.04), 0.052),
    ], m_coral, seg=10, ridge=0.10, sub=0, tint_fn=coral_tint)
    mk_sphere("trid_orb", 0.078, m_bio, loc=(tx, ty + 0.06, 2.12), sub=0)
    mk_tube("trid_mid", [
        ((tx, ty + 0.06, 2.12), 0.045),
        ((tx, ty + 0.08, 2.48), 0.034),
        ((tx, ty + 0.10, 2.85), 0.008),
    ], m_coral, seg=8, ridge=0.12, sub=0, tint_fn=coral_tint)
    for s in (-1, 1):
        mk_tube(f"trid_side_{s}", [
            ((tx, ty + 0.06, 2.08), 0.038),
            ((tx + s * 0.24, ty + 0.06, 2.24), 0.032),
            ((tx + s * 0.28, ty + 0.08, 2.58), 0.024),
            ((tx + s * 0.22, ty + 0.10, 2.78), 0.007),
        ], m_coral, seg=8, ridge=0.12, sub=0, tint_fn=coral_tint)
        mk_crystal(f"trid_spur_{s}", 0.028, 0.16, m_bio, loc=(tx + s * 0.28, ty + 0.08, 2.38), rot=(0, s * 0.65, 0), sides=4)

    export_glb("boss_leviathan_abysse.glb", 2.85)


# ==============================================================================
BUILDERS = {
    "wendigo": build_boss_wendigo_glace,
    "baillon": build_boss_sire_baillon,
    "sourdine": build_boss_sourdine,
    "treant": build_boss_treant_ancien,
    "pharaon": build_boss_pharaon_solaire,
    "leviathan": build_boss_leviathan_abysse,
}

if __name__ == "__main__":
    targets = list(BUILDERS.keys())
    if "--" in sys.argv:
        args = [a.lower() for a in sys.argv[sys.argv.index("--") + 1:]]
        if args and args[0] != "all":
            targets = [a for a in args if a in BUILDERS]
    for tid in targets:
        BUILDERS[tid]()
    print(f"DONE HIST BOSS LOT 1 ({len(targets)} models)!")
