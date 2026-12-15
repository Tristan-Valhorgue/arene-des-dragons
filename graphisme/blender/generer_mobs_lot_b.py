# -*- coding: utf-8 -*-
"""Générateur Blender 5.3 V5 PBR 1024×1024 (Normal + Roughness + Cavity AO + UV tri-planaires) :
8 mobs Volants, Félin & Humanoïdes du Voile :
  1. panthere     — Panthère d'ombre (félin noir furtif & athlétique)
  2. aigle        — Aigle des cimes (rapace royal ailes déployées, tête blanche, serres d'or)
  3. corbeau      — Corbeau de malheur (grand corbeau sinistre ailes semi-déployées, yeux rouges)
  4. chauvesouris — Chauve-souris vampire (ailes membraneuses griffues, oreilles radar, crocs)
  5. bandit       — Bandit des sous-bois (rôdeur encapuchonné, masque, deux dagues, sacoches)
  6. lancier      — Lancier du Voile (armure de plates, tabard bleu/or, cimier, longue hallebarde)
  7. chasseur     — Chasseur de dragons (capuche/cape, épaulière écailles/os, javelot, carquois/filet)
  8. mage         — Mage du Voile (robe violet sombre, capuche profonde, bâton + cristal flottant)

Export : models/ennemis_aaa/<id>.glb (face vers +Z en glTF / -Y dans Blender, pieds à Z=0, hauteur ~1.8–2.5m).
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
        elif any(k in nl for k in ("skin", "scale", "croc", "flesh", "mem")):
            tex_kind = "skin"
        elif any(k in nl for k in ("wood", "bark", "haft", "shaft")):
            tex_kind = "wood"
        elif any(k in nl for k in ("stone", "coral", "sand", "bone", "horn", "fang", "claw")):
            tex_kind = "stone"
        elif any(k in nl for k in ("ice", "crys", "glass", "jelly")):
            tex_kind = "ice"
        elif any(k in nl for k in ("steel", "metal", "gold", "brass", "copper", "obs", "armor", "blade")):
            tex_kind = "metal"
        elif any(k in nl for k in ("cloth", "coat", "robe", "leather", "cape", "hat", "hood", "tabard")):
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
    mw = ob.matrix_world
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
    paint_cavity(ob, tint_fn=tint_fn, ao_min=ao_min, ao_max=ao_max, seed=seed)
    return ob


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


def mk_crystal(name, r, h, mat, loc=(0, 0, 0), rot=(0, 0, 0), sides=6, sub=1):
    bm = bmesh.new()
    top = bm.verts.new((0, 0, h * 0.65))
    bot = bm.verts.new((0, 0, -h * 0.35))
    ring = [bm.verts.new((math.cos(2 * math.pi * i / sides) * r * (0.88 + 0.22 * (i % 2)),
                          math.sin(2 * math.pi * i / sides) * r * (0.88 + 0.22 * (i % 2)), 0)) for i in range(sides)]
    for i in range(sides):
        ni = (i + 1) % sides
        bm.faces.new((ring[i], ring[ni], top))
        bm.faces.new((ring[ni], ring[i], bot))
    return add_bm(name, bm, mat, loc, rot, smooth=False, sub=sub)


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


def mk_torus(name, center, major, minor, mat, rot=(0, 0, 0), seg=24, rseg=10, sub=0):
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
    return add_bm(name, bm, mat, smooth=True, sub=sub)


def mk_robe(name, r_top, r_bot, h, z_mid, mat, seg=36, folds=8, tatter=0.10, seed=1.0, sub=1, tint_fn=None, thick=0.022, y_scale=0.88):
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
            rv.append(bm.verts.new((math.cos(a) * r * fold, math.sin(a) * r * fold * y_scale, z + dz)))
        rings.append(rv)
    for j in range(n_rings):
        for i in range(seg):
            ni = (i + 1) % seg
            bm.faces.new((rings[j][i], rings[j][ni], rings[j+1][ni], rings[j+1][i]))
    if thick > 0:
        bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick)
    return add_bm(name, bm, mat, seed=seed, sub=sub, tint_fn=tint_fn)


# ==================== SCULPTING HELPERS ANTI-PLAYMOBIL ====================
def mb_capsule(elems, p1, p2, r1, r2, steps=8):
    v1, v2 = Vector(p1), Vector(p2)
    for i in range(steps + 1):
        t = i / max(1, steps)
        p = v1.lerp(v2, t)
        r = (r1 * (1.0 - t) + r2 * t) * 1.48
        elems.append({"co": (p.x, p.y, p.z), "r": r})


def mk_metaball(name, elems, mat, resolution=0.030, displace=0.014, disp_freq=11.0, seed=1.0, tint_fn=None, fur_streaks=False, ao_min=0.38, ao_max=1.18):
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


def mk_blade(name, p_base, p_tip, width, thick, mat, curve=0.0, hook=0.0, steps=7, smooth=False, seed=1.0, tint_fn=None):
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


def mk_feather(name, p_base, p_tip, width, thick=0.014, arch=0.04, normal_hint=None, mat=None, seed=1.0, tint_fn=None):
    """Sculpted broad airfoil feather whose flat surface faces normal_hint (prevents comb gaps on wings!)."""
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
    return add_bm(name, bm, mat, smooth=True, seed=seed, tint_fn=tint_fn, sub=1)


def mk_hood(name, head_pos, r_open, depth, peak_back, mat, brow_drop=0.055, seed=1.0, tint_fn=None):
    """Hollow sculpted overhanging cowl hood with sharp peaked brow shadow over eyes."""
    hp = Vector(head_pos)
    bm = bmesh.new()
    seg = 28
    slices = [
        (depth * 0.62, -0.02, r_open * 0.96, r_open * 1.12, -brow_drop),
        (depth * 0.38,  0.02, r_open * 1.08, r_open * 1.16, -brow_drop * 0.45),
        (depth * 0.04,  0.04, r_open * 1.12, r_open * 1.12,  0.00),
        (-depth * 0.34, 0.03, r_open * 0.94, r_open * 0.96,  0.01),
        (-depth * 0.64, 0.00, r_open * 0.60, r_open * 0.66,  0.02),
        (-depth * 0.96 - peak_back, -0.09, 0.028, 0.038, 0.00),
    ]
    rings = []
    for y_o, z_o, rx, rz, dr in slices:
        rv = []
        for i in range(seg):
            a = 2.0 * math.pi * i / seg
            fold = 1.0 + math.sin(a * 5.0 + seed) * 0.045
            x = math.cos(a) * rx * fold
            sa = math.sin(a)
            # Peak brow dip at top-center front (sa > 0.35 and x near 0)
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
            pleat = math.sin(tx * math.pi * folds * 0.5 + seed) * 0.045 * (0.25 + 0.75 * tz)
            dz = -abs(math.sin(tx * 4.5 + seed)) * tatter * (tz ** 2.0)
            row.append(bm.verts.new((pt.x + tx * w * 0.5, y_base + arch + pleat, z + dz)))
        grid.append(row)
    for j in range(nz):
        for i in range(nx):
            bm.faces.new((grid[j][i], grid[j][i+1], grid[j+1][i+1], grid[j+1][i]))
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick)
    return add_bm(name, bm, mat, smooth=True, seed=seed, tint_fn=tint_fn, sub=1)


def mk_hand_grip(name, loc, rot, mat, scale=1.0):
    """Sculpted gloved/armored fist gripping a weapon (replaces Playmobil ball hands!)."""
    p = Vector(loc)
    mk_box(name + "_palm", 0.078 * scale, 0.105 * scale, 0.068 * scale, mat, loc=p, rot=rot, bevel=0.28, sub=0)
    mk_box(name + "_knk", 0.082 * scale, 0.055 * scale, 0.055 * scale, mat, loc=p + Euler(rot).to_matrix() @ Vector((0, 0.04 * scale, 0.015 * scale)), rot=rot, bevel=0.30, sub=0)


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


def mk_bird_wing_patagium(name, sh, el, wr, tp, back_el, back_sh, mat, seed=1.0):
    """Continuous sculpted feathered wing inner membrane/airfoil eliminating comb gaps."""
    bm = bmesh.new()
    # Grid along span (sh->el->wr->tp) and chord (leading edge -> trailing feather root line)
    lead = [sh, sh.lerp(el, 0.5), el, el.lerp(wr, 0.5), wr, wr.lerp(tp, 0.5), tp]
    trail = [back_sh, back_sh.lerp(back_el, 0.5), back_el, back_el.lerp(wr + Vector((0, -0.26, -0.18)), 0.5),
             wr + Vector((0, -0.28, -0.20)), wr.lerp(tp, 0.5) + Vector((0, -0.20, -0.14)), tp + Vector((0, -0.10, -0.06))]
    rows = []
    for k in range(len(lead)):
        row = []
        for j in range(4):
            v = j / 3.0
            p = lead[k].lerp(trail[k], v)
            p.y += math.sin(math.pi * v) * 0.025
            p.z += math.sin(math.pi * v) * 0.022
            row.append(bm.verts.new(p))
        rows.append(row)
    for k in range(len(rows) - 1):
        for j in range(3):
            bm.faces.new((rows[k][j], rows[k+1][j], rows[k+1][j+1], rows[k][j+1]))
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.024)
    return add_bm(name, bm, mat, smooth=True, seed=seed, sub=0)


# ==================== 1. PANTHÈRE D'OMBRE ====================
def build_panthere():
    clear_scene()
    m_fur_dk = make_mat("fur_panth_dk", hex_rgb("#17151c"), rough=0.66, metal=0.12, nrm_str=1.35)
    m_fur_mid = make_mat("fur_panth_mid", hex_rgb("#2a2630"), rough=0.62, metal=0.14, nrm_str=1.3)
    m_fur_blk = make_mat("fur_panth_blk", hex_rgb("#0c0a10"), rough=0.72, metal=0.08, nrm_str=1.2)
    m_claw = make_mat("stone_claw", hex_rgb("#888296"), rough=0.24, metal=0.35)
    m_fang = make_mat("bone_fang", hex_rgb("#ebe2cc"), rough=0.24)
    m_mouth = make_mat("skin_mouth", hex_rgb("#3e121c"), rough=0.45)
    m_eye = make_mat("eye_panth", hex_rgb("#b7f36b"), rough=0.08, emit=hex_rgb("#9ee844"), emit_str=4.0)

    # Corps félin musclé en posture de traque basse et tendue
    elems = []
    mb_capsule(elems, (0, 0.42, 0.84), (0, 0.90, 0.98), 0.155, 0.13, 6)
    mb_capsule(elems, (0, 0.14, 0.82), (0, 0.48, 0.84), 0.215, 0.245, 7)
    mb_capsule(elems, (0, -0.44, 0.85), (0, 0.14, 0.82), 0.21, 0.185, 7)
    elems.append({"co": (0, -0.54, 0.88), "r": 0.255})

    fore_poses = [
        (-1, (-0.18, 0.44, 0.88), (-0.21, 0.32, 0.52), (-0.20, 0.60, 0.20), (-0.20, 0.70, 0.06)),
        ( 1, ( 0.18, 0.42, 0.88), ( 0.21, 0.22, 0.50), ( 0.20, 0.34, 0.20), ( 0.20, 0.42, 0.06)),
    ]
    for s, sh, elb, wr, paw in fore_poses:
        elems.append({"co": (s * 0.14, 0.44, 0.95), "r": 0.17})
        mb_capsule(elems, sh, elb, 0.115, 0.080, 5)
        mb_capsule(elems, elb, wr, 0.078, 0.060, 5)
        mb_capsule(elems, wr, paw, 0.060, 0.066, 3)

    hind_poses = [
        (-1, (-0.17, -0.54, 0.86), (-0.21, -0.34, 0.52), (-0.20, -0.54, 0.25), (-0.20, -0.44, 0.06)),
        ( 1, ( 0.17, -0.54, 0.86), ( 0.21, -0.42, 0.50), ( 0.20, -0.68, 0.25), ( 0.20, -0.60, 0.06)),
    ]
    for s, hip, kn, hock, paw in hind_poses:
        elems.append({"co": (s * 0.16, -0.54, 0.85), "r": 0.205})
        mb_capsule(elems, hip, kn, 0.14, 0.092, 5)
        mb_capsule(elems, kn, hock, 0.090, 0.062, 5)
        mb_capsule(elems, hock, paw, 0.062, 0.066, 3)

    def panther_tint(co, n, tz):
        d_spine = abs(co.x)
        if n.z > 0.35 and d_spine < 0.14:
            return (0.72, 0.70, 0.78)
        if n.z < -0.25 or (co.y > 0.52 and co.z < 0.80):
            return (1.24, 1.20, 1.26)
        spot = fbm(co.x * 3.5, co.y * 3.5, co.z * 3.5, 5.2, 4.0)
        if spot > 0.22:
            return (0.76, 0.74, 0.82)
        return (1.02, 1.00, 1.06)

    mk_metaball("panth_body", elems, m_fur_dk, resolution=0.032, displace=0.011, disp_freq=14.0, seed=3.0, tint_fn=panther_tint, fur_streaks=True, ao_min=0.45, ao_max=1.22)

    for s, _, _, _, paw in fore_poses + hind_poses:
        px, py, pz = paw
        mk_sphere(f"paw_pad_{s}_{py:.2f}", 0.072, m_fur_mid, loc=(px, py + 0.03, 0.05), scale=(1.05, 1.25, 0.52), seg=16, ring=12, sub=0)
        for t_i, dx in enumerate((-0.050, -0.017, 0.017, 0.050)):
            fz = 0.048 if abs(t_i - 1.5) < 1 else 0.044
            fy = py + 0.092 + (0.016 if abs(t_i - 1.5) < 1 else 0.0)
            mk_sphere(f"toe_{s}_{py:.2f}_{t_i}", 0.026, m_fur_mid, loc=(px + dx, fy, fz), scale=(0.8, 1.35, 0.72), seg=10, ring=8, sub=0)
            mk_tube(f"claw_{s}_{py:.2f}_{t_i}", [
                ((px + dx, fy + 0.025, fz), 0.011),
                ((px + dx, fy + 0.072, fz - 0.005), 0.007),
                ((px + dx, fy + 0.112, fz - 0.026), 0.002),
            ], m_claw, seg=8, sub=0)

    # Tête féline ciselée : museau allongé, pommettes sculptées, arcades profondes, yeux fendus, oreilles pointues couchées
    hloc = Vector((0, 1.02, 1.02))
    mk_sphere("skull", 0.165, m_fur_dk, loc=hloc, scale=(0.88, 1.18, 0.86), seg=24, ring=18, sculpt=0.03)
    mk_box("nose_bridge", 0.088, 0.24, 0.075, m_fur_dk, loc=hloc + Vector((0, 0.16, 0.005)), rot=(0.20, 0, 0), bevel=0.36, sub=0)
    mk_sphere("muzzle", 0.096, m_fur_mid, loc=hloc + Vector((0, 0.21, -0.04)), scale=(0.94, 1.24, 0.72), seg=20, ring=14)
    mk_sphere("nose_tip", 0.030, m_fur_blk, loc=hloc + Vector((0, 0.32, -0.015)), scale=(1.1, 0.65, 0.70), seg=12, ring=8, sub=0)
    mk_box("lower_jaw", 0.105, 0.20, 0.055, m_fur_mid, loc=hloc + Vector((0, 0.16, -0.105)), rot=(0.26, 0, 0), bevel=0.35, sub=0)
    mk_sphere("mouth_in", 0.068, m_mouth, loc=hloc + Vector((0, 0.17, -0.065)), scale=(0.88, 1.1, 0.50), seg=12, ring=8, sub=0)

    for s in (-1, 1):
        mk_sphere(f"cheek_{s}", 0.078, m_fur_mid, loc=hloc + Vector((s * 0.098, 0.06, -0.03)), scale=(0.72, 1.18, 0.80), seg=14, ring=10, sub=0)
        # Arcade sourcilière agressive recouvrant l'oeil en amande
        mk_box(f"brow_{s}", 0.082, 0.11, 0.034, m_fur_blk, loc=hloc + Vector((s * 0.068, 0.145, 0.062)), rot=(0.18, -s * 0.34, s * 0.24), bevel=0.34, sub=0)
        mk_sphere(f"eye_{s}", 0.024, m_eye, loc=hloc + Vector((s * 0.066, 0.142, 0.032)), scale=(1.25, 0.45, 0.52), rot=(0, -s * 0.28, s * 0.25), seg=14, ring=10, sub=0)
        mk_tube(f"fang_u_{s}", [((s * 0.036, 1.26, 0.96), 0.012), ((s * 0.036, 1.27, 0.90), 0.002)], m_fang, seg=8, sub=0)
        mk_tube(f"fang_d_{s}", [((s * 0.028, 1.23, 0.89), 0.009), ((s * 0.028, 1.24, 0.935), 0.002)], m_fang, seg=8, sub=0)
        # Oreilles félines triangulaires couchées vers l'arrière (zéro oreille de souris !)
        mk_blade(f"ear_out_{s}", hloc + Vector((s * 0.085, 0.01, 0.105)), hloc + Vector((s * 0.165, -0.19, 0.185)), 0.058, 0.018, m_fur_blk, curve=s * 0.015, smooth=True)
        mk_blade(f"ear_in_{s}", hloc + Vector((s * 0.088, 0.025, 0.10)), hloc + Vector((s * 0.155, -0.16, 0.175)), 0.036, 0.008, m_fur_mid, smooth=True)

    # Longue queue souple remontant en S jusqu'à Z=1.78
    t_pts = [
        ((0.0, -0.76, 0.90), 0.080),
        ((0.08, -1.06, 0.74), 0.064),
        ((0.14, -1.32, 0.82), 0.052),
        ((0.04, -1.45, 1.22), 0.045),
        ((-0.06, -1.40, 1.56), 0.038),
        ((-0.02, -1.22, 1.78), 0.024),
    ]
    mk_tube("tail", t_pts, m_fur_dk, seg=14, sub=1, tint_fn=panther_tint)
    export_glb("panthere.glb", 1.85)


# ==================== 2. AIGLE DES CIMES ====================
def build_aigle():
    clear_scene()
    m_brown = make_mat("feather_brn", hex_rgb("#6a4a2a"), rough=0.70, nrm_str=1.45)
    m_dark = make_mat("feather_dk", hex_rgb("#3e2916"), rough=0.72, nrm_str=1.45)
    m_buff = make_mat("feather_buf", hex_rgb("#8f6a42"), rough=0.68, nrm_str=1.40)
    m_white = make_mat("feather_wht", hex_rgb("#f4ecd8"), rough=0.66, nrm_str=1.35)
    m_gold = make_mat("skin_beak", hex_rgb("#ffd166"), rough=0.28, metal=0.25, nrm_str=1.1)
    m_talon = make_mat("stone_talon", hex_rgb("#1c1816"), rough=0.24, metal=0.20)
    m_eye = make_mat("eye_eagle", hex_rgb("#ffd166"), rough=0.08, emit=hex_rgb("#ffc83d"), emit_str=3.4)

    # Corps et cuisses continus via metaball (zéro pattes flottantes !)
    elems = []
    mb_capsule(elems, (0, -0.32, 0.74), (0, 0.04, 1.06), 0.14, 0.27, 7)
    mb_capsule(elems, (0, 0.04, 1.06), (0, 0.30, 1.44), 0.28, 0.20, 7)
    elems.append({"co": (0, 0.20, 1.18), "r": 0.27})  # Bréchet large
    for s in (-1, 1):
        # Cuisses emplumées intégrées au bassin
        mb_capsule(elems, (s * 0.14, -0.04, 0.88), (s * 0.19, 0.06, 0.56), 0.16, 0.095, 5)

    def eagle_tint(co, n, tz):
        bar = math.sin(co.z * 32.0 + co.x * 12.0) * 0.12
        return (1.0 + bar, 0.96 + bar * 0.8, 0.90 + bar * 0.6)

    mk_metaball("eagle_body", elems, m_brown, resolution=0.030, displace=0.010, disp_freq=14.0, seed=2.0, tint_fn=eagle_tint, fur_streaks=True)

    # Collerette de plumes blanches nobles + cou + tête sculptée de rapace royal
    mk_tube("neck_w", [((0, 0.28, 1.42), 0.21), ((0, 0.40, 1.62), 0.16), ((0, 0.48, 1.80), 0.14)], m_white, seg=20, sub=1)
    for i in range(14):
        a = i * math.pi * 2 / 14.0
        bx, by = math.cos(a) * 0.18, 0.31 + math.sin(a) * 0.16
        tx, ty = math.cos(a) * 0.25, 0.24 + math.sin(a) * 0.22
        mk_feather(f"ruff_{i}", (bx, by, 1.46), (tx, ty, 1.28), 0.072, thick=0.012, arch=0.02, normal_hint=(math.cos(a), math.sin(a), 0.3), mat=m_white)

    hpos = Vector((0, 0.52, 1.84))
    mk_sphere("head_w", 0.168, m_white, loc=hpos, scale=(0.86, 1.18, 0.92), seg=24, ring=16, sculpt=0.03)
    mk_tube("beak_up", [
        (hpos + Vector((0, 0.14, 0.00)), 0.062),
        (hpos + Vector((0, 0.26, -0.012)), 0.044),
        (hpos + Vector((0, 0.34, -0.06)), 0.022),
        (hpos + Vector((0, 0.35, -0.13)), 0.004),
    ], m_gold, seg=12, sub=1)
    mk_tube("beak_low", [
        (hpos + Vector((0, 0.13, -0.042)), 0.042),
        (hpos + Vector((0, 0.25, -0.058)), 0.018),
    ], m_gold, seg=10, sub=0)

    for s in (-1, 1):
        mk_box(f"eb_brow_{s}", 0.075, 0.13, 0.034, m_white, loc=hpos + Vector((s * 0.098, 0.115, 0.065)), rot=(0.14, -s * 0.25, s * 0.24), bevel=0.35, sub=0)
        mk_sphere(f"eye_{s}", 0.026, m_eye, loc=hpos + Vector((s * 0.094, 0.12, 0.025)), scale=(0.65, 1.0, 0.85), seg=12, ring=10, sub=0)

        # Ailes déployées : patagium continu + 3 couches de plumes larges imbriquées (zéro jours entre plumes !)
        sh = Vector((s * 0.20, 0.18, 1.36))
        el = Vector((s * 0.68, 0.14, 1.68))
        wr = Vector((s * 1.18, 0.22, 1.98))
        tp = Vector((s * 1.50, 0.04, 2.12))
        mk_tube(f"w_arm_{s}", [(sh, 0.092), (el, 0.072), (wr, 0.052), (tp, 0.020)], m_brown, seg=12, sub=1)
        mk_bird_wing_patagium(f"w_pata_{s}", sh, el, wr, tp, sh + Vector((0, -0.32, -0.22)), el + Vector((0, -0.34, -0.24)), m_brown, seed=3.0 + s)

        nh_w = Vector((-s * 0.18, 0.72, 0.66))
        # Primaires (9 plumes larges imbriquées)
        for k in range(9):
            t = k / 8.0
            b = wr.lerp(tp, t) if k >= 2 else el.lerp(wr, 0.35 + 0.32 * k)
            tip = b + Vector((s * (0.28 + t * 0.44), -0.46 - (1.0 - t) * 0.22, -0.20 + t * 0.26))
            mk_feather(f"w_prim_{s}_{k}", b, tip, 0.115 - t * 0.022, thick=0.015, arch=0.05, normal_hint=nh_w, mat=m_dark if k >= 5 else m_brown)

        # Secondaires (9 plumes larges recouvrantes)
        for k in range(9):
            t = k / 8.0
            b = sh.lerp(el, 0.20 + t * 0.80).lerp(wr, t * 0.32)
            tip = b + Vector((s * 0.10, -0.56 - (1.0 - t) * 0.06, -0.36))
            mk_feather(f"w_sec_{s}_{k}", b, tip, 0.125, thick=0.014, arch=0.04, normal_hint=nh_w, mat=m_brown)

        # Couvertures supérieures (9 plumes châtain clair)
        for k in range(9):
            t = k / 8.0
            b = sh.lerp(wr, t * 0.88) + Vector((0, 0.04, 0.03))
            tip = b + Vector((s * 0.08, -0.32, -0.20))
            mk_feather(f"w_cov_{s}_{k}", b, tip, 0.110, thick=0.013, arch=0.025, normal_hint=nh_w, mat=m_buff)

        # Tarses dorés & serres acérées partant directement des cuisses intégrées
        knee = Vector((s * 0.19, 0.06, 0.56))
        ank = Vector((s * 0.19, -0.02, 0.20))
        mk_limb(f"tarsus_{s}", knee, ank, 0.056, 0.042, m_gold, seg=14, bulge=0.05)
        for t_i, ang_y in enumerate((-0.42, 0.0, 0.42)):
            tx, ty = s * math.sin(ang_y) * 0.15, math.cos(ang_y) * 0.18
            mk_tube(f"toe_f_{s}_{t_i}", [(ank, 0.024), (ank + Vector((tx * 0.7, ty * 0.7, -0.10)), 0.018), (ank + Vector((tx, ty, -0.17)), 0.012)], m_gold, seg=8, sub=0)
            mk_tube(f"talon_f_{s}_{t_i}", [(ank + Vector((tx, ty, -0.165)), 0.014), (ank + Vector((tx * 1.28, ty * 1.28, -0.21)), 0.002)], m_talon, seg=8, sub=0)
        mk_tube(f"toe_b_{s}", [(ank, 0.024), (ank + Vector((0, -0.14, -0.14)), 0.014), (ank + Vector((0, -0.20, -0.20)), 0.002)], m_talon, seg=8, sub=0)

    # Queue blanche en éventail imbriquée
    for k in range(-3, 4):
        b = Vector((k * 0.030, -0.32, 0.74))
        tip = Vector((k * 0.115, -0.94, 0.38 + abs(k) * 0.02))
        mk_feather(f"tail_{k}", b, tip, 0.115, thick=0.012, arch=0.03, normal_hint=(0, 0.45, 0.88), mat=m_white)

    export_glb("aigle.glb", 2.28)


# ==================== 3. CORBEAU DE MALHEUR ====================
def build_corbeau():
    clear_scene()
    m_blk = make_mat("feather_corv_blk", hex_rgb("#17151c"), rough=0.44, metal=0.26, nrm_str=1.45)
    m_mid = make_mat("feather_corv_mid", hex_rgb("#2a2630"), rough=0.40, metal=0.30, nrm_str=1.45)
    m_shn = make_mat("feather_corv_shn", hex_rgb("#3a3642"), rough=0.36, metal=0.34, nrm_str=1.40)
    m_beak = make_mat("metal_beak_crv", hex_rgb("#24212a"), rough=0.30, metal=0.48)
    m_claw = make_mat("stone_crv_claw", hex_rgb("#0c0a10"), rough=0.28, metal=0.32)
    m_eye = make_mat("eye_raven", hex_rgb("#ff3a5a"), rough=0.06, emit=hex_rgb("#ff2448"), emit_str=4.2)

    # Corps & cuisses continus via metaball (zéro pattes flottantes !)
    elems = []
    mb_capsule(elems, (0, -0.36, 0.64), (0, 0.04, 0.94), 0.13, 0.24, 7)
    mb_capsule(elems, (0, 0.04, 0.94), (0, 0.30, 1.28), 0.25, 0.18, 7)
    elems.append({"co": (0, 0.18, 1.04), "r": 0.24})
    for s in (-1, 1):
        mb_capsule(elems, (s * 0.13, -0.05, 0.78), (s * 0.16, 0.05, 0.48), 0.145, 0.082, 5)

    def raven_tint(co, n, tz):
        irid = math.sin(co.y * 18.0 + co.z * 14.0) * 0.14
        if n.z > 0.32:
            return (1.14 + irid, 1.10 + irid, 1.26 + irid)
        return (0.95, 0.92, 0.98)

    mk_metaball("raven_body", elems, m_blk, resolution=0.028, displace=0.009, disp_freq=14.0, seed=4.0, tint_fn=raven_tint, fur_streaks=True, ao_min=0.45, ao_max=1.22)

    # Cou robuste + barbe fluide de plumes hérissées épousant la gorge et le poitrail
    mk_tube("raven_neck", [((0, 0.28, 1.26), 0.175), ((0, 0.40, 1.44), 0.145), ((0, 0.46, 1.56), 0.125)], m_mid, seg=18, sub=1)
    for i in range(13):
        t_h = (i / 12.0) * 2.0 - 1.0
        a = t_h * 1.15
        bx, by = math.sin(a) * 0.13, 0.39 + math.cos(a) * 0.11
        flen = 0.24 - abs(t_h) * 0.08 + (i % 2) * 0.04
        mk_feather(f"hackle_{i}", (bx, by, 1.40), (bx * 1.08, by + 0.025, 1.40 - flen), 0.040, thick=0.008, arch=0.015, normal_hint=(math.sin(a), math.cos(a), 0.2), mat=m_mid if i % 2 else m_shn)

    # Tête de corbeau + long bec noir effilé et puissant
    hpos = Vector((0, 0.50, 1.62))
    mk_sphere("raven_head", 0.15, m_blk, loc=hpos, scale=(0.82, 1.22, 0.88), seg=24, ring=16, sculpt=0.03)
    mk_tube("raven_beak_u", [
        (hpos + Vector((0, 0.12, 0.01)), 0.060),
        (hpos + Vector((0, 0.29, -0.005)), 0.042),
        (hpos + Vector((0, 0.44, -0.032)), 0.022),
        (hpos + Vector((0, 0.53, -0.072)), 0.004),
    ], m_beak, seg=12, sub=1)
    mk_tube("raven_beak_l", [
        (hpos + Vector((0, 0.12, -0.038)), 0.044),
        (hpos + Vector((0, 0.32, -0.050)), 0.022),
        (hpos + Vector((0, 0.47, -0.068)), 0.004),
    ], m_beak, seg=10, sub=0)
    mk_feather("nasal_tuft", hpos + Vector((0, 0.12, 0.055)), hpos + Vector((0, 0.26, 0.038)), 0.045, thick=0.012, arch=0.01, normal_hint=(0, 0.2, 0.98), mat=m_mid)

    for s in (-1, 1):
        mk_box(f"crv_brow_{s}", 0.065, 0.115, 0.028, m_shn, loc=hpos + Vector((s * 0.088, 0.095, 0.055)), rot=(0.12, -s * 0.22, s * 0.22), bevel=0.35, sub=0)
        mk_sphere(f"eye_{s}", 0.025, m_eye, loc=hpos + Vector((s * 0.086, 0.105, 0.020)), scale=(0.68, 1.0, 0.84), seg=12, ring=10, sub=0)

        # Ailes semi-déployées denses (membrane interne emplumée + 3 couches de plumes larges sans aucun jour !)
        sh = Vector((s * 0.18, 0.14, 1.18))
        el = Vector((s * 0.52, 0.04, 1.48))
        wr = Vector((s * 0.82, 0.16, 1.76))
        tp = Vector((s * 1.04, -0.10, 1.54))
        mk_tube(f"crv_warm_{s}", [(sh, 0.084), (el, 0.066), (wr, 0.050), (tp, 0.018)], m_blk, seg=12, sub=1)
        mk_bird_wing_patagium(f"crv_pata_{s}", sh, el, wr, tp, sh + Vector((0, -0.32, -0.26)), el + Vector((0, -0.36, -0.26)), m_blk, seed=6.0 + s)

        nh_c = Vector((-s * 0.35, 0.65, 0.66))
        for k in range(8):
            t = k / 7.0
            b = wr.lerp(tp, t)
            tip = b + Vector((s * (0.22 + t * 0.24), -0.44 - (1.0 - t) * 0.12, -0.44 - (1.0 - t) * 0.16))
            mk_feather(f"crv_prim_{s}_{k}", b, tip, 0.105 - t * 0.016, thick=0.013, arch=0.04, normal_hint=nh_c, mat=m_blk)

        for k in range(8):
            t = k / 7.0
            b = sh.lerp(el, 0.20 + t * 0.80).lerp(wr, t * 0.35)
            tip = b + Vector((s * 0.08, -0.46, -0.44))
            mk_feather(f"crv_sec_{s}_{k}", b, tip, 0.115, thick=0.012, arch=0.035, normal_hint=nh_c, mat=m_mid)

        for k in range(7):
            t = k / 6.0
            b = sh.lerp(wr, t * 0.85) + Vector((0, 0.03, 0.03))
            tip = b + Vector((s * 0.06, -0.26, -0.22))
            mk_feather(f"crv_cov_{s}_{k}", b, tip, 0.105, thick=0.011, arch=0.025, normal_hint=nh_c, mat=m_shn)

        # Tarses & serres noires reliés directement aux cuisses intégrées
        kn = Vector((s * 0.16, 0.05, 0.48))
        ank = Vector((s * 0.16, -0.02, 0.16))
        mk_limb(f"crv_tar_{s}", kn, ank, 0.042, 0.030, m_claw, seg=12, bulge=0.04)
        for t_i, ang_y in enumerate((-0.40, 0.0, 0.40)):
            tx, ty = s * math.sin(ang_y) * 0.13, math.cos(ang_y) * 0.16
            mk_tube(f"crv_toe_{s}_{t_i}", [(ank, 0.018), (ank + Vector((tx, ty, -0.13)), 0.010), (ank + Vector((tx * 1.25, ty * 1.25, -0.17)), 0.002)], m_claw, seg=8, sub=0)
        mk_tube(f"crv_hallux_{s}", [(ank, 0.018), (ank + Vector((0, -0.13, -0.12)), 0.010), (ank + Vector((0, -0.17, -0.165)), 0.002)], m_claw, seg=8, sub=0)

    # Queue en coin (7 plumes noires larges imbriquées)
    for k in range(-3, 4):
        len_f = 1.0 - abs(k) * 0.10
        b = Vector((k * 0.024, -0.36, 0.64))
        tip = Vector((k * 0.075, -0.36 - 0.62 * len_f, 0.26 + abs(k) * 0.04))
        mk_feather(f"crv_tail_{k}", b, tip, 0.098, thick=0.011, arch=0.02, normal_hint=(0, 0.45, 0.88), mat=m_mid if abs(k) % 2 else m_blk)

    export_glb("corbeau.glb", 1.98)


# ==================== 4. CHAUVE-SOURIS VAMPIRE ====================
def build_chauvesouris():
    clear_scene()
    m_fur = make_mat("fur_bat_dk", hex_rgb("#2a2028"), rough=0.78, nrm_str=1.45)
    m_fur2 = make_mat("fur_bat_mid", hex_rgb("#4a3a44"), rough=0.74, nrm_str=1.40)
    m_mem = make_mat("skin_mem", hex_rgb("#7a1f2a"), rough=0.50, metal=0.05, nrm_str=1.30)
    m_claw = make_mat("bone_bat_claw", hex_rgb("#dfd6c2"), rough=0.28)
    m_eye = make_mat("eye_bat", hex_rgb("#ff3a5a"), rough=0.06, emit=hex_rgb("#ff2044"), emit_str=4.2)

    elems = []
    mb_capsule(elems, (0, -0.16, 0.68), (0, 0.06, 1.08), 0.17, 0.26, 7)
    mb_capsule(elems, (0, 0.06, 1.08), (0, 0.20, 1.28), 0.24, 0.16, 5)
    for s in (-1, 1):
        elems.append({"co": (s * 0.14, 0.16, 1.08), "r": 0.18})
        elems.append({"co": (s * 0.12, -0.14, 0.64), "r": 0.14})
    mk_metaball("bat_body", elems, m_fur, resolution=0.028, displace=0.012, disp_freq=14.0, seed=5.0, fur_streaks=True)

    mk_sphere("bat_ruff", 0.22, m_fur2, loc=(0, 0.15, 1.24), scale=(1.15, 1.05, 0.72), seg=22, ring=14, sculpt=0.14, freq=8.0)
    hpos = Vector((0, 0.26, 1.36))
    mk_sphere("bat_skull", 0.165, m_fur2, loc=hpos, scale=(0.98, 1.12, 0.90), seg=24, ring=16, sculpt=0.04)
    mk_box("nose_leaf", 0.068, 0.08, 0.115, m_mem, loc=hpos + Vector((0, 0.175, 0.045)), rot=(-0.22, 0, 0), bevel=0.30, sub=0)
    mk_box("upper_lip", 0.14, 0.12, 0.055, m_fur, loc=hpos + Vector((0, 0.165, -0.02)), bevel=0.35, sub=0)
    mk_box("lower_jaw", 0.105, 0.125, 0.05, m_fur, loc=hpos + Vector((0, 0.145, -0.115)), rot=(0.45, 0, 0), bevel=0.35, sub=0)
    mk_sphere("bat_mouth", 0.068, m_mem, loc=hpos + Vector((0, 0.145, -0.068)), scale=(1.0, 0.9, 0.65), seg=12, ring=8, sub=0)

    for s in (-1, 1):
        mk_tube(f"vfang_u_{s}", [(hpos + Vector((s * 0.040, 0.195, -0.03)), 0.014), (hpos + Vector((s * 0.040, 0.205, -0.105)), 0.002)], m_claw, seg=8, sub=0)
        mk_tube(f"vfang_d_{s}", [(hpos + Vector((s * 0.030, 0.175, -0.11)), 0.009), (hpos + Vector((s * 0.030, 0.185, -0.065)), 0.002)], m_claw, seg=8, sub=0)
        # Yeux féroces en amande plissés sous d'épaisses arcades sourcilières
        mk_box(f"bat_brow_{s}", 0.082, 0.08, 0.032, m_fur, loc=hpos + Vector((s * 0.070, 0.155, 0.052)), rot=(0.14, -s * 0.36, s * 0.32), bevel=0.35, sub=0)
        mk_sphere(f"eye_{s}", 0.022, m_eye, loc=hpos + Vector((s * 0.070, 0.158, 0.022)), scale=(1.2, 0.55, 0.62), rot=(0, -s * 0.30, 0), seg=14, ring=10, sub=0)

        # Grandes oreilles radar concaves sculptées sans vrillage
        ear_b = hpos + Vector((s * 0.105, 0.01, 0.08))
        ear_t = hpos + Vector((s * 0.27, -0.04, 0.43))
        mk_feather(f"ear_out_{s}", ear_b, ear_t, 0.105, thick=0.018, arch=-0.035, normal_hint=(s * 0.25, 0.92, -0.25), mat=m_fur2)
        mk_feather(f"ear_in_{s}", ear_b + Vector((0, 0.018, 0.01)), ear_t + Vector((-s * 0.02, 0.018, -0.04)), 0.072, thick=0.008, arch=-0.022, normal_hint=(s * 0.25, 0.92, -0.25), mat=m_mem)

        # Grandes ailes membraneuses griffues déployées
        sh = Vector((s * 0.22, 0.14, 1.14))
        el = Vector((s * 0.56, -0.04, 1.00))
        wr = Vector((s * 0.92, 0.22, 1.56))
        mk_tube(f"thumb_cl_{s}", [(wr, 0.026), (wr + Vector((s * 0.08, 0.16, 0.14)), 0.014), (wr + Vector((s * 0.04, 0.24, 0.22)), 0.003)], m_claw, seg=8, sub=0)

        f1 = wr + Vector((s * 0.44, 0.16, 0.34))
        f2 = wr + Vector((s * 0.62, -0.10, 0.12))
        f3 = wr + Vector((s * 0.42, -0.34, -0.44))
        f4 = wr + Vector((s * 0.08, -0.30, -0.76))
        hip = Vector((s * 0.13, -0.16, 0.62))
        ank = Vector((s * 0.18, -0.12, 0.22))

        mk_tube(f"wing_arm_{s}", [(sh, 0.068), (el, 0.052), (wr, 0.044)], m_fur, seg=12, sub=1)
        for fi, tip in enumerate((f1, f2, f3, f4)):
            mid = wr.lerp(tip, 0.52) + Vector((0, 0.05, 0.04))
            mk_tube(f"w_fing_{s}_{fi}", [(wr, 0.026), (mid, 0.018), (tip, 0.006)], m_fur, seg=8, sub=0)

        bm = bmesh.new()
        def add_web_panel(pA, pB, pC, pD, curve_in=0.10):
            rows = []
            for r_i in range(5):
                u = r_i / 4.0
                left = pA.lerp(pD, u)
                right = pB.lerp(pC, u)
                row = []
                for c_i in range(5):
                    v = c_i / 4.0
                    pt = left.lerp(right, v)
                    pt.y += math.sin(math.pi * u) * math.sin(math.pi * v) * 0.06
                    if u > 0.3:
                        scallop = (u ** 1.6) * math.sin(math.pi * v) * curve_in
                        pt += (pA.lerp(pB, v) - left.lerp(right, v)).normalized() * scallop
                    row.append(bm.verts.new(pt))
                rows.append(row)
            for r_i in range(4):
                for c_i in range(4):
                    bm.faces.new((rows[r_i][c_i], rows[r_i][c_i+1], rows[r_i+1][c_i+1], rows[r_i+1][c_i]))

        add_web_panel(wr, wr, f2, f1, curve_in=0.06)
        add_web_panel(wr, wr, f3, f2, curve_in=0.16)
        add_web_panel(wr, wr, f4, f3, curve_in=0.15)
        add_web_panel(sh, wr, f4, hip, curve_in=0.14)
        add_web_panel(hip, hip, f4, ank, curve_in=0.12)
        bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.004)
        bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.014)

        def mem_tint(co, n, tz):
            edge = fbm(co.x * 4.0, co.y * 4.0, co.z * 4.0, 4.0, 2.0) * 0.14
            return (1.0 + edge, 0.92 + edge * 0.5, 0.92 + edge * 0.5)

        add_bm(f"bat_web_{s}", bm, m_mem, smooth=True, seed=7.0 + s, tint_fn=mem_tint, sub=0)

        kn = Vector((s * 0.21, -0.06, 0.42))
        mk_limb(f"bat_th_{s}", hip, kn, 0.068, 0.045, m_fur, seg=12, bulge=0.15)
        mk_limb(f"bat_sh_{s}", kn, ank, 0.045, 0.028, m_fur, seg=12, bulge=0.08)
        for c_i in (-1, 0, 1):
            mk_tube(f"bat_ftcl_{s}_{c_i}", [(ank + Vector((c_i * 0.024, 0, 0)), 0.016), (ank + Vector((c_i * 0.032, 0.06, -0.07)), 0.011)], m_fur, seg=8, sub=0)
            mk_tube(f"bat_fttip_{s}_{c_i}", [(ank + Vector((c_i * 0.032, 0.06, -0.07)), 0.010), (ank + Vector((c_i * 0.036, 0.10, -0.14)), 0.002)], m_claw, seg=6, sub=0)

    bm_u = bmesh.new()
    v0 = bm_u.verts.new((-0.14, -0.15, 0.56))
    v1 = bm_u.verts.new((0.14, -0.15, 0.56))
    v2 = bm_u.verts.new((0.16, -0.12, 0.24))
    v3 = bm_u.verts.new((0.0, -0.20, 0.28))
    v4 = bm_u.verts.new((-0.16, -0.12, 0.24))
    bm_u.faces.new((v0, v1, v3))
    bm_u.faces.new((v1, v2, v3))
    bm_u.faces.new((v0, v3, v4))
    bmesh.ops.subdivide_edges(bm_u, edges=bm_u.edges[:], cuts=2, smooth=0.3, use_grid_fill=True)
    bmesh.ops.solidify(bm_u, geom=bm_u.faces[:], thickness=0.014)
    add_bm("bat_uropat", bm_u, m_mem, smooth=True, sub=0)

    export_glb("chauvesouris.glb", 2.08)


# ==================== 5. BANDIT DES SOUS-BOIS ====================
def build_bandit():
    clear_scene()
    m_leath = make_mat("leather_bnd", hex_rgb("#4a4032"), rough=0.72, nrm_str=1.35)
    m_dark = make_mat("cloth_bnd_dk", hex_rgb("#2a241c"), rough=0.84, nrm_str=1.40)
    m_skin = make_mat("skin_bnd", hex_rgb("#9e785a"), rough=0.68)
    m_steel = make_mat("steel_bnd", hex_rgb("#8a8a8a"), rough=0.22, metal=0.82)
    m_wood = make_mat("wood_bnd", hex_rgb("#3c2818"), rough=0.82)
    m_eye = make_mat("eye_bnd", hex_rgb("#e9dcc0"), rough=0.10, emit=hex_rgb("#e9dcc0"), emit_str=3.2)

    mk_humanoid_legs("bnd", hip_w=0.165, hip_z=0.88, l_stride=0.22, r_stride=-0.20, r_thigh=0.125, r_shin=0.092, mat_thigh=m_dark, mat_boot=m_leath, mat_trim=m_dark, knee_bend=0.14)

    mk_robe("bnd_tunic", 0.24, 0.34, 0.42, 0.84, m_dark, seg=28, folds=6, tatter=0.08, seed=1.5)
    torso_sec = [
        ((0.0, 0.02, 0.96), 0.21, 0.16, (0.20, 0, 0), 0.0),
        ((0.0, 0.06, 1.24), 0.25, 0.19, (0.20, 0, 0), 0.02),
        ((0.0, 0.11, 1.50), 0.29, 0.20, (0.20, 0, 0), 0.02),
        ((0.0, 0.13, 1.60), 0.18, 0.15, (0.20, 0, 0), 0.0),
    ]
    mk_loft("bnd_torso", torso_sec, m_leath, seg=24)
    # Camail / collerette drapée de cape sur les épaules (casse l'effet Playmobil aux épaules !)
    mk_robe("bnd_mantle", 0.20, 0.40, 0.32, 1.54, m_dark, seg=28, folds=7, tatter=0.06, seed=3.5, y_scale=0.78)
    mk_limb("bnd_baldric", (-0.24, 0.16, 1.56), (0.22, 0.14, 0.98), 0.048, 0.048, m_dark, seg=12, bulge=0.0, sub=0)
    mk_cyl("bnd_belt", 0.24, 0.25, 0.11, m_dark, loc=(0, 0.02, 0.98), rot=(0.18, 0, 0), seg=24, sub=0)
    mk_box("bnd_buckle", 0.11, 0.05, 0.10, m_steel, loc=(0, 0.22, 1.00), rot=(0.18, 0, 0), bevel=0.22, sub=0)
    # Sacoches & ceinturon bien lisibles
    for px, py, pz, rz in [(-0.27, 0.05, 0.91, -0.35), (0.27, -0.02, 0.91, 0.35), (-0.18, -0.20, 0.89, 0.15)]:
        mk_box(f"pouch_{px}", 0.125, 0.11, 0.16, m_leath, loc=(px, py, pz), rot=(0, 0, rz), bevel=0.28, sub=0)
        mk_box(f"pouch_fl_{px}", 0.132, 0.116, 0.065, m_dark, loc=(px, py, pz + 0.045), rot=(0, 0, rz), bevel=0.25, sub=0)
        mk_sphere(f"pouch_st_{px}", 0.018, m_steel, loc=(px * 1.12, py * 1.12 + 0.04, pz + 0.02), sub=0)

    mk_cape("bnd_cape", (0, -0.04, 1.58), 0.56, 0.92, 1.16, 0.36, m_dark, folds=7, tatter=0.11, thick=0.022, seed=4.0)

    # Tête ombragée sous une capuche profonde pointue + foulard drapé en triangle sur le visage
    hpos = Vector((0, 0.16, 1.78))
    mk_limb("bnd_neck", (0, 0.11, 1.56), hpos + Vector((0, -0.02, -0.06)), 0.095, 0.085, m_skin, seg=14, bulge=0.0, sub=0)
    def hood_shadow_tint(co, n, tz):
        # Assombrit le haut du front sous la visière de la capuche
        if co.z > 1.80:
            return (0.42, 0.40, 0.40)
        return (0.72, 0.68, 0.66)
    mk_sphere("bnd_head", 0.155, m_skin, loc=hpos, scale=(0.88, 0.96, 1.02), seg=20, ring=14, sub=0, tint_fn=hood_shadow_tint)
    mk_cyl("bnd_scarf_neck", 0.165, 0.19, 0.15, m_dark, loc=hpos + Vector((0, 0.0, -0.13)), rot=(0.15, 0, 0), seg=20, sculpt=0.05, sub=0)
    mk_loft("bnd_mask_drape", [
        (hpos + Vector((0, 0.04, -0.14)), 0.16, 0.15, (0.18, 0, 0), 0.04),
        (hpos + Vector((0, 0.07, -0.07)), 0.15, 0.14, (0.18, 0, 0), 0.03),
        (hpos + Vector((0, 0.08, -0.01)), 0.14, 0.13, (0.18, 0, 0), 0.02),
    ], m_dark, seg=20)
    mk_hood("bnd_hood", hpos + Vector((0, 0.01, 0.02)), 0.185, 0.28, 0.20, m_leath, brow_drop=0.075, seed=2.2)

    for s in (-1, 1):
        mk_box(f"bnd_brow_{s}", 0.058, 0.045, 0.022, m_dark, loc=hpos + Vector((s * 0.052, 0.148, 0.042)), rot=(0.1, -s * 0.2, s * 0.25), bevel=0.35, sub=0)
        mk_sphere(f"eye_{s}", 0.018, m_eye, loc=hpos + Vector((s * 0.052, 0.145, 0.022)), scale=(1.25, 0.55, 0.62), rot=(0, -s * 0.15, 0), seg=12, ring=8, sub=0)
        mk_sphere(f"pauld_{s}", 0.125, m_leath, loc=(s * 0.30, 0.11, 1.52), scale=(1.15, 1.0, 0.72), rot=(0.15, s * 0.25, 0), seg=16, ring=12, sub=0)

    # Bras + gantelets cuir sculptés tenant les deux surins
    mk_limb("bnd_ua_R", (0.30, 0.11, 1.50), (0.44, 0.02, 1.20), 0.088, 0.072, m_dark)
    mk_limb("bnd_fa_R", (0.44, 0.02, 1.20), (0.40, 0.32, 1.06), 0.072, 0.056, m_leath)
    mk_hand_grip("bnd_hd_R", (0.40, 0.36, 1.06), (-0.15, 0.0, 0.0), m_dark, scale=0.95)

    mk_limb("bnd_ua_L", (-0.30, 0.11, 1.50), (-0.42, 0.22, 1.22), 0.088, 0.072, m_dark)
    mk_limb("bnd_fa_L", (-0.42, 0.22, 1.22), (-0.28, 0.48, 1.18), 0.072, 0.056, m_leath)
    mk_hand_grip("bnd_hd_L", (-0.27, 0.51, 1.18), (0.35, 0.2, -0.4), m_dark, scale=0.95)

    # Deux dagues / surins en acier (#8a8a8a)
    mk_limb("dag_h_R", (0.40, 0.26, 1.06), (0.40, 0.44, 1.06), 0.024, 0.024, m_wood, seg=10, bulge=0.0, sub=0)
    mk_box("dag_g_R", 0.12, 0.03, 0.035, m_steel, loc=(0.40, 0.45, 1.06), bevel=0.2, sub=0)
    mk_blade("dag_b_R", (0.40, 0.46, 1.06), (0.44, 0.96, 0.96), 0.044, 0.012, m_steel, curve=-0.02)

    mk_limb("dag_h_L", (-0.27, 0.44, 1.14), (-0.26, 0.56, 1.22), 0.024, 0.024, m_wood, seg=10, bulge=0.0, sub=0)
    mk_box("dag_g_L", 0.12, 0.03, 0.035, m_steel, loc=(-0.26, 0.57, 1.23), rot=(0, 0.4, 0), bevel=0.2, sub=0)
    mk_blade("dag_b_L", (-0.26, 0.58, 1.24), (-0.06, 0.96, 1.44), 0.042, 0.012, m_steel, curve=0.02)

    export_glb("bandit.glb", 2.08)


# ==================== 6. LANCIER DU VOILE ====================
def build_lancier():
    clear_scene()
    m_steel = make_mat("steel_lnc", hex_rgb("#9aa4b4"), rough=0.22, metal=0.80, nrm_str=1.25)
    m_tabard = make_mat("tabard_lnc", hex_rgb("#2a3a6a"), rough=0.76, nrm_str=1.35)
    m_gold = make_mat("gold_lnc", hex_rgb("#c9a84a"), rough=0.24, metal=0.80, nrm_str=1.2)
    m_dark = make_mat("cloth_lnc_dk", hex_rgb("#1c202a"), rough=0.82)
    m_wood = make_mat("wood_lnc", hex_rgb("#4e3420"), rough=0.84)
    m_eye = make_mat("eye_lnc", hex_rgb("#bfe6ff"), rough=0.08, emit=hex_rgb("#88d4ff"), emit_str=3.8)

    mk_humanoid_legs("lnc", hip_w=0.175, hip_z=0.92, l_stride=0.20, r_stride=-0.22, r_thigh=0.135, r_shin=0.105, mat_thigh=m_dark, mat_boot=m_steel, mat_trim=m_gold, knee_bend=0.10)

    torso_sec = [
        ((0.0, 0.0, 0.98), 0.23, 0.17, (0.08, 0, 0), 0.0),
        ((0.0, 0.02, 1.26), 0.27, 0.21, (0.08, 0, 0), 0.03),
        ((0.0, 0.04, 1.54), 0.32, 0.23, (0.08, 0, 0), 0.04),
        ((0.0, 0.05, 1.68), 0.20, 0.16, (0.08, 0, 0), 0.0),
    ]
    mk_loft("lnc_cuirass", torso_sec, m_steel, seg=26)
    mk_cyl("lnc_gorget", 0.20, 0.17, 0.11, m_gold, loc=(0, 0.04, 1.68), seg=24, sub=0)
    mk_cyl("lnc_belt", 0.26, 0.26, 0.11, m_dark, loc=(0, 0.01, 1.00), seg=24, sub=0)
    mk_box("lnc_buckle", 0.13, 0.06, 0.12, m_gold, loc=(0, 0.24, 1.00), bevel=0.22, sub=0)

    # Tabard bleu roi devant/derrière bordé d'or (#2a3a6a / #c9a84a)
    mk_box("tab_f", 0.32, 0.045, 0.72, m_tabard, loc=(0, 0.235, 0.72), rot=(-0.10, 0, 0), bevel=0.18, arch_y=0.03, sub=1)
    mk_box("tab_f_gold", 0.345, 0.038, 0.075, m_gold, loc=(0, 0.27, 0.39), rot=(-0.10, 0, 0), bevel=0.2, sub=0)
    mk_box("tab_b", 0.34, 0.045, 0.74, m_tabard, loc=(0, -0.22, 0.70), rot=(0.12, 0, 0), bevel=0.18, arch_y=-0.03, sub=1)
    for s in (-1, 1):
        mk_box(f"tab_trim_{s}", 0.036, 0.052, 0.70, m_gold, loc=(s * 0.155, 0.23, 0.72), rot=(-0.10, 0, 0), bevel=0.2, sub=0)
        mk_box(f"tass_{s}", 0.18, 0.24, 0.26, m_steel, loc=(s * 0.26, 0.02, 0.88), rot=(0, -s * 0.18, 0), bevel=0.2, arch_y=0.03, sub=0)

    # Casque à cimier sculpté (visière sombre encastrée + fente oculaire + panache continu sans pics espacés)
    hpos = Vector((0, 0.05, 1.88))
    mk_sphere("helm_dome", 0.195, m_steel, loc=hpos, scale=(0.94, 1.06, 1.12), seg=24, ring=16, sub=0)
    mk_box("helm_rim", 0.26, 0.26, 0.042, m_gold, loc=hpos + Vector((0, 0.04, 0.055)), bevel=0.25, arch_y=0.04, sub=0)
    mk_box("helm_visor_recess", 0.16, 0.12, 0.09, m_dark, loc=hpos + Vector((0, 0.12, -0.015)), bevel=0.2, sub=0)
    mk_box("helm_nasal", 0.034, 0.05, 0.16, m_gold, loc=hpos + Vector((0, 0.19, -0.025)), bevel=0.22, sub=0)
    for s in (-1, 1):
        mk_box(f"helm_cheek_{s}", 0.085, 0.15, 0.15, m_steel, loc=hpos + Vector((s * 0.125, 0.11, -0.065)), rot=(0, -s * 0.16, s * 0.25), bevel=0.25, sub=0)
        mk_sphere(f"eye_{s}", 0.020, m_eye, loc=hpos + Vector((s * 0.054, 0.168, 0.012)), scale=(1.25, 0.55, 0.55), seg=12, ring=8, sub=0)

    # Cimier continu sculpté en éventail bleu roi + arête dorée
    mk_tube("crest_arc", [
        (hpos + Vector((0, 0.12, 0.18)), 0.028),
        (hpos + Vector((0, 0.0, 0.26)), 0.034),
        (hpos + Vector((0, -0.18, 0.20)), 0.028),
        (hpos + Vector((0, -0.26, 0.04)), 0.020),
    ], m_gold, seg=10, sub=0)
    mk_tube("crest_plume_main", [
        (hpos + Vector((0, 0.10, 0.24)), 0.038),
        (hpos + Vector((0, -0.02, 0.35)), 0.052),
        (hpos + Vector((0, -0.22, 0.30)), 0.050),
        (hpos + Vector((0, -0.34, 0.12)), 0.040),
        (hpos + Vector((0, -0.36, -0.08)), 0.016),
    ], m_tabard, seg=12, ridge=0.08, sub=1)

    for s in (-1, 1):
        mk_sphere(f"pld1_{s}", 0.175, m_steel, loc=(s * 0.35, 0.04, 1.58), scale=(1.15, 1.05, 0.78), rot=(0, s * 0.28, 0), seg=18, ring=12, sub=0)
        mk_sphere(f"pld2_{s}", 0.145, m_gold, loc=(s * 0.39, 0.04, 1.49), scale=(1.1, 1.0, 0.50), rot=(0, s * 0.32, 0), seg=16, ring=10, sub=0)

    # Posture naturelle à deux mains sur la longue hallebarde pointée en avant
    mk_limb("lnc_ua_R", (0.35, 0.04, 1.54), (0.42, 0.02, 1.22), 0.095, 0.080, m_steel)
    mk_limb("lnc_fa_R", (0.42, 0.02, 1.22), (0.28, 0.26, 1.12), 0.082, 0.068, m_steel)
    mk_hand_grip("lnc_hd_R", (0.28, 0.26, 1.12), (0.3, 0, 0), m_steel, scale=1.0)

    mk_limb("lnc_ua_L", (-0.35, 0.04, 1.54), (-0.34, 0.24, 1.28), 0.095, 0.080, m_steel)
    mk_limb("lnc_fa_L", (-0.34, 0.24, 1.28), (0.04, 0.62, 1.26), 0.082, 0.068, m_steel)
    mk_hand_grip("lnc_hd_L", (0.05, 0.63, 1.26), (0.3, 0, -0.4), m_steel, scale=1.0)

    # Longue hallebarde pointée en avant (+Y) avec fer de hache propre dans le plan vertical
    p_butt = Vector((0.46, -0.52, 0.80))
    p_neck = Vector((-0.08, 1.42, 1.58))
    p_tip  = Vector((-0.14, 1.92, 1.78))
    mk_limb("halb_shaft", p_butt, p_neck, 0.028, 0.030, m_wood, seg=14, bulge=0.0, sub=0)
    mk_sphere("halb_butt", 0.042, m_gold, loc=p_butt, sub=0)
    mk_cyl("halb_collar", 0.044, 0.048, 0.14, m_gold, loc=p_neck, rot=(1.18, 0, 0.12), seg=14, sub=0)
    mk_blade("halb_pike", p_neck, p_tip, 0.064, 0.018, m_steel)
    # Fer de hallebarde en croissant médiéval affûté dans le plan vertical de la hampe
    sdir = (p_tip - p_neck).normalized()
    up_perp = Vector((0, -sdir.z, sdir.y)).normalized()
    bm_axe = bmesh.new()
    # Contour extérieur en croissant courbe (du haut du fer vers le bas) + dos épais sur la douille
    spine_pts = [
        p_neck + sdir * 0.13 + up_perp * 0.02,
        p_neck + sdir * 0.06 + up_perp * 0.03,
        p_neck - sdir * 0.02 + up_perp * 0.03,
        p_neck - sdir * 0.09 + up_perp * 0.02,
    ]
    edge_pts = [
        p_neck + sdir * 0.23 + up_perp * 0.19,
        p_neck + sdir * 0.12 + up_perp * 0.24,
        p_neck - sdir * 0.01 + up_perp * 0.23,
        p_neck - sdir * 0.14 + up_perp * 0.16,
    ]
    vl_s = [bm_axe.verts.new(pt + Vector((-0.013, 0, 0))) for pt in spine_pts]
    vr_s = [bm_axe.verts.new(pt + Vector(( 0.013, 0, 0))) for pt in spine_pts]
    v_ed = [bm_axe.verts.new(pt) for pt in edge_pts]
    for i in range(len(spine_pts) - 1):
        bm_axe.faces.new((vl_s[i], vl_s[i+1], v_ed[i+1], v_ed[i]))
        bm_axe.faces.new((vr_s[i+1], vr_s[i], v_ed[i], v_ed[i+1]))
    # Caps haut, bas et dos
    bm_axe.faces.new((vl_s[0], v_ed[0], vr_s[0]))
    bm_axe.faces.new((vr_s[-1], v_ed[-1], vl_s[-1]))
    for i in range(len(spine_pts) - 1):
        bm_axe.faces.new((vr_s[i], vr_s[i+1], vl_s[i+1], vl_s[i]))
    add_bm("halb_axe_clean", bm_axe, m_steel, smooth=False, sub=0)
    # Croc arrière opposé
    mk_blade("halb_hook", p_neck + sdir * 0.05, p_neck - sdir * 0.04 - up_perp * 0.18, 0.032, 0.010, m_steel)

    export_glb("lancier.glb", 2.32)


# ==================== 7. CHASSEUR DE DRAGONS ====================
def build_chasseur():
    clear_scene()
    m_moss = make_mat("cloth_chs_moss", hex_rgb("#4a5a3a"), rough=0.80, nrm_str=1.35)
    m_pine = make_mat("cape_chs_pine", hex_rgb("#2a3324"), rough=0.86, nrm_str=1.40)
    m_leath = make_mat("leather_chs", hex_rgb("#8a6a3a"), rough=0.68, nrm_str=1.30)
    m_bone = make_mat("bone_chs", hex_rgb("#e2d8be"), rough=0.40)
    m_skin = make_mat("skin_chs", hex_rgb("#a67e5e"), rough=0.68)
    m_steel = make_mat("steel_chs", hex_rgb("#9ea6b2"), rough=0.22, metal=0.82)
    m_wood = make_mat("wood_chs", hex_rgb("#5c3f24"), rough=0.84)
    m_eye = make_mat("eye_chs", hex_rgb("#e9dcc0"), rough=0.10, emit=hex_rgb("#e9dcc0"), emit_str=3.2)

    mk_humanoid_legs("chs", hip_w=0.165, hip_z=0.90, l_stride=0.24, r_stride=-0.22, r_thigh=0.125, r_shin=0.095, mat_thigh=m_pine, mat_boot=m_leath, mat_trim=m_moss, knee_bend=0.12)

    mk_robe("chs_skirt", 0.24, 0.35, 0.44, 0.85, m_moss, seg=28, folds=6, tatter=0.08, seed=2.5)
    torso_sec = [
        ((0.0, 0.01, 0.96), 0.22, 0.16, (0.14, 0, 0), 0.0),
        ((0.0, 0.04, 1.24), 0.26, 0.19, (0.14, 0, 0), 0.02),
        ((0.0, 0.08, 1.52), 0.30, 0.21, (0.14, 0, 0), 0.02),
        ((0.0, 0.10, 1.62), 0.18, 0.15, (0.14, 0, 0), 0.0),
    ]
    mk_loft("chs_torso", torso_sec, m_moss, seg=24)
    mk_robe("chs_mantle", 0.20, 0.40, 0.30, 1.56, m_pine, seg=28, folds=7, tatter=0.06, seed=4.5, y_scale=0.78)
    mk_cyl("chs_belt", 0.24, 0.25, 0.11, m_leath, loc=(0, 0.02, 0.99), rot=(0.14, 0, 0), seg=24, sub=0)
    mk_box("chs_buckle", 0.11, 0.05, 0.10, m_steel, loc=(0, 0.23, 1.01), rot=(0.14, 0, 0), bevel=0.22, sub=0)
    mk_limb("chs_strap", (0.24, 0.14, 1.56), (-0.22, 0.14, 0.98), 0.052, 0.052, m_leath, seg=12, bulge=0.0, sub=0)

    # Filet de capture roulé en anneaux croisés à la hanche gauche (-X)
    for k in range(4):
        mk_torus(f"net_ring_{k}", (-0.27, 0.02 + k * 0.018, 0.90 - k * 0.03), 0.11, 0.016, m_leath, rot=(0.25, math.pi / 2 - 0.28, 0), seg=18, rseg=8)
    mk_sphere("net_bag", 0.105, m_pine, loc=(-0.27, -0.03, 0.78), scale=(0.82, 1.12, 1.28), seg=16, ring=12, sculpt=0.16, freq=14.0, sub=0)

    # Cape & carquois dorsal
    mk_cape("chs_cape", (0, -0.06, 1.60), 0.58, 0.94, 1.18, 0.36, m_pine, folds=7, tatter=0.10, thick=0.024, seed=6.0)
    q_bot = Vector((-0.06, -0.22, 1.12))
    q_top = Vector((0.20, -0.18, 1.66))
    mk_limb("quiver", q_bot, q_top, 0.072, 0.088, m_leath, seg=14, bulge=0.04, sub=0)
    for k, (ox, oy) in enumerate(((-0.02, -0.02), (0.025, 0.01), (-0.01, 0.03), (0.02, -0.025))):
        sh_b = q_top + Vector((ox, oy, -0.04))
        sh_t = sh_b + Vector((0.08, 0.03, 0.20))
        mk_limb(f"q_arr_{k}", sh_b, sh_t, 0.009, 0.009, m_wood, seg=8, bulge=0.0, sub=0)
        mk_feather(f"q_fletch_{k}", sh_t - Vector((0.03, 0.01, 0.07)), sh_t, 0.024, thick=0.006, arch=0.008, normal_hint=(0, 1, 0), mat=m_leath if k % 2 else m_moss)

    # Épaulière d'écailles imbriquées & crocs de dragon courbés sur l'épaule gauche
    mk_sphere("pauld_R", 0.135, m_leath, loc=(0.31, 0.08, 1.54), scale=(1.1, 1.0, 0.72), seg=16, ring=12, sub=0)
    for sc_i in range(6):
        row = sc_i // 3
        col = sc_i % 3 - 1
        b = Vector((-0.24 - row * 0.07, 0.06 + col * 0.08, 1.62 - row * 0.06))
        tip = b + Vector((-0.18, col * 0.05, -0.12))
        mk_feather(f"drake_plate_{sc_i}", b, tip, 0.088, thick=0.018, arch=0.02, normal_hint=(-0.7, 0.2, 0.7), mat=m_pine if row == 0 else m_leath)
    for b_i, (ang, b_len) in enumerate(((-0.32, 0.22), (0.0, 0.28), (0.34, 0.20))):
        bp = Vector((-0.34, 0.04 + ang * 0.13, 1.62))
        mk_tube(f"sh_fang_{b_i}", [(bp, 0.028), (bp + Vector((-0.14, ang * 0.10, b_len * 0.55)), 0.018), (bp + Vector((-0.24, ang * 0.14 - 0.06, b_len * 0.85)), 0.004)], m_bone, seg=8, sub=0)

    # Tête ombragée + masque drapé + capuche profonde de traqueur
    hpos = Vector((0, 0.13, 1.80))
    mk_limb("chs_neck", (0, 0.08, 1.58), hpos + Vector((0, -0.02, -0.06)), 0.095, 0.085, m_skin, seg=14, bulge=0.0, sub=0)
    def chs_face_tint(co, n, tz):
        if co.z > 1.82:
            return (0.42, 0.40, 0.40)
        return (0.76, 0.72, 0.70)
    mk_sphere("chs_head", 0.155, m_skin, loc=hpos, scale=(0.88, 0.96, 1.02), seg=20, ring=14, sub=0, tint_fn=chs_face_tint)
    mk_loft("chs_mask_drape", [
        (hpos + Vector((0, 0.04, -0.14)), 0.16, 0.15, (0.15, 0, 0), 0.04),
        (hpos + Vector((0, 0.07, -0.07)), 0.15, 0.14, (0.15, 0, 0), 0.03),
        (hpos + Vector((0, 0.08, -0.01)), 0.14, 0.13, (0.15, 0, 0), 0.02),
    ], m_moss, seg=20)
    mk_hood("chs_hood", hpos + Vector((0, 0.01, 0.02)), 0.188, 0.28, 0.20, m_pine, brow_drop=0.075, seed=4.4)
    for s in (-1, 1):
        mk_box(f"chs_brow_{s}", 0.058, 0.045, 0.022, m_pine, loc=hpos + Vector((s * 0.052, 0.148, 0.042)), rot=(0.1, -s * 0.2, s * 0.25), bevel=0.35, sub=0)
        mk_sphere(f"eye_{s}", 0.018, m_eye, loc=hpos + Vector((s * 0.052, 0.145, 0.022)), scale=(1.25, 0.55, 0.62), seg=12, ring=8, sub=0)

    # Bras gauche en garde, bras droit armé avec long javelot barbelé bien dégagé du visage
    mk_limb("chs_ua_L", (-0.31, 0.08, 1.52), (-0.42, 0.28, 1.28), 0.088, 0.072, m_moss)
    mk_limb("chs_fa_L", (-0.42, 0.28, 1.28), (-0.34, 0.56, 1.26), 0.076, 0.058, m_leath)
    mk_hand_grip("chs_hd_L", (-0.33, 0.59, 1.26), (0.1, 0, 0), m_leath, scale=0.95)

    mk_limb("chs_ua_R", (0.31, 0.08, 1.52), (0.50, -0.04, 1.58), 0.092, 0.076, m_moss)
    mk_limb("chs_fa_R", (0.50, -0.04, 1.58), (0.52, 0.26, 1.66), 0.078, 0.062, m_leath)
    mk_hand_grip("chs_hd_R", (0.52, 0.28, 1.67), (0.15, 0, 0), m_leath, scale=0.95)

    j_tail = Vector((0.54, -0.66, 1.84))
    j_neck = Vector((0.46, 1.28, 1.46))
    j_tip  = Vector((0.44, 1.74, 1.36))
    mk_limb("jav_shaft", j_tail, j_neck, 0.024, 0.026, m_wood, seg=12, bulge=0.0, sub=0)
    mk_cyl("jav_grip", 0.032, 0.032, 0.24, m_leath, loc=(0.51, 0.28, 1.66), rot=(1.39, 0, 0), seg=12, sub=0)
    mk_blade("jav_head", j_neck, j_tip, 0.072, 0.018, m_steel)
    for s in (-1, 1):
        mk_blade(f"jav_barb_{s}", j_neck + Vector((0, 0.12, -0.02)), j_neck + Vector((s * 0.12, -0.06, 0.01)), 0.034, 0.010, m_steel)

    export_glb("chasseur.glb", 2.22)


# ==================== 8. MAGE DU VOILE ====================
def build_mage():
    clear_scene()
    m_robe = make_mat("robe_mage", hex_rgb("#1c1430"), rough=0.80, nrm_str=1.40)
    m_viol = make_mat("cloth_mage_v", hex_rgb("#3a2a5a"), rough=0.72, nrm_str=1.35)
    m_metal = make_mat("obs_mage", hex_rgb("#26203a"), rough=0.28, metal=0.68)
    m_wood = make_mat("wood_mage", hex_rgb("#1e1628"), rough=0.72)
    m_rune = make_mat("ice_crys", hex_rgb("#c77dff"), rough=0.10, metal=0.15, emit=hex_rgb("#b05cff"), emit_str=2.8, tex_kind="ice")
    m_eye = make_mat("eye_mage", hex_rgb("#c77dff"), rough=0.06, emit=hex_rgb("#d48aff"), emit_str=4.4)
    m_void = make_mat("cloth_void_face", hex_rgb("#080510"), rough=0.95)

    def robe_tint(co, n, tz):
        # Bordure inférieure riche violet royal sur l'ourlet de la robe (sans disque plat !)
        if tz < 0.09:
            return (1.42, 1.18, 1.56)
        if tz < 0.18:
            return (0.72, 0.65, 0.84)
        return (1.0, 0.98, 1.04)

    mk_robe("mage_skirt", 0.23, 0.60, 1.24, 0.62, m_robe, seg=42, folds=11, tatter=0.04, seed=8.0, tint_fn=robe_tint, thick=0.026)

    torso_sec = [
        ((0.0, 0.0, 1.18), 0.22, 0.17, (0.04, 0, 0), 0.0),
        ((0.0, 0.01, 1.44), 0.25, 0.20, (0.04, 0, 0), 0.02),
        ((0.0, 0.02, 1.66), 0.28, 0.21, (0.04, 0, 0), 0.01),
        ((0.0, 0.02, 1.76), 0.18, 0.16, (0.04, 0, 0), 0.0),
    ]
    mk_loft("mage_bodice", torso_sec, m_viol, seg=24)
    mk_cyl("mage_sash", 0.25, 0.25, 0.13, m_viol, loc=(0, 0, 1.18), seg=24, sub=0)
    mk_box("mage_stole", 0.19, 0.045, 1.10, m_viol, loc=(0, 0.34, 0.72), rot=(-0.18, 0, 0), bevel=0.22, arch_y=0.03, sub=1)
    for k in range(3):
        mk_crystal(f"stole_rune_{k}", 0.034, 0.12, m_rune, loc=(0, 0.315 + k * 0.045, 1.04 - k * 0.24), rot=(0.2, 0, 0), sides=4, sub=0)

    mk_robe("mage_mantle", 0.24, 0.50, 0.56, 1.56, m_viol, seg=36, folds=9, tatter=0.06, seed=3.0)
    mk_cape("mage_cape", (0, -0.06, 1.74), 0.62, 1.08, 1.64, 0.42, m_robe, folds=9, tatter=0.05, thick=0.024, seed=9.0)

    hpos = Vector((0, 0.04, 1.94))
    mk_sphere("mage_face_void", 0.14, m_void, loc=hpos + Vector((0, 0.03, -0.01)), scale=(0.86, 0.92, 1.04), seg=18, ring=12, sub=0)
    mk_hood("mage_hood", hpos + Vector((0, 0.0, 0.03)), 0.21, 0.29, 0.22, m_robe, brow_drop=0.055, seed=5.5)
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.025, m_eye, loc=hpos + Vector((s * 0.055, 0.155, 0.015)), scale=(1.2, 0.65, 0.72), seg=12, ring=8, sub=0)
        # Épaulettes runiques courbes en strates
        mk_sphere(f"ep_pl_{s}", 0.19, m_metal, loc=(s * 0.34, 0.02, 1.70), scale=(1.18, 1.05, 0.55), rot=(0, -s * 0.35, 0), seg=18, ring=12, sub=0)
        mk_sphere(f"ep_rim_{s}", 0.15, m_viol, loc=(s * 0.38, 0.02, 1.76), scale=(1.15, 0.95, 0.42), rot=(0, -s * 0.40, 0), seg=16, ring=10, sub=0)
        mk_crystal(f"ep_rune_{s}", 0.038, 0.22, m_rune, loc=(s * 0.44, 0.0, 1.84), rot=(0, s * 0.45, 0), sides=6, sub=0)

    mk_limb("mage_ua_L", (-0.32, 0.02, 1.66), (-0.42, 0.16, 1.36), 0.095, 0.118, m_robe)
    mk_limb("mage_fa_L", (-0.42, 0.16, 1.36), (-0.36, 0.44, 1.46), 0.128, 0.075, m_viol)
    mk_hand_grip("mage_hd_L", (-0.36, 0.46, 1.47), (-0.4, 0, 0), m_void, scale=0.85)
    mk_crystal("cast_wisp", 0.055, 0.16, m_rune, loc=(-0.36, 0.50, 1.65), rot=(0.2, 0.3, 0), sides=6, sub=0)
    mk_torus("cast_ring", (-0.36, 0.50, 1.65), 0.11, 0.012, m_rune, rot=(0.4, 0.2, 0), seg=20, rseg=8)

    mk_limb("mage_ua_R", (0.32, 0.02, 1.66), (0.44, 0.12, 1.32), 0.095, 0.118, m_robe)
    mk_limb("mage_fa_R", (0.44, 0.12, 1.32), (0.44, 0.38, 1.24), 0.128, 0.075, m_viol)
    mk_hand_grip("mage_hd_R", (0.44, 0.40, 1.24), (0, 0, 0), m_void, scale=0.85)

    st_pts = [
        ((0.46, 0.38, 0.04), 0.030),
        ((0.44, 0.40, 0.68), 0.034),
        ((0.45, 0.41, 1.26), 0.036),
        ((0.43, 0.44, 1.76), 0.040),
        ((0.46, 0.46, 2.02), 0.048),
    ]
    mk_tube("mage_staff", st_pts, m_wood, seg=14, ridge=0.06, sub=1)
    mk_cyl("staff_col", 0.065, 0.052, 0.10, m_metal, loc=(0.46, 0.46, 2.04), seg=14, sub=0)

    c_center = Vector((0.46, 0.46, 2.26))
    for i in range(3):
        a = i * math.pi * 2 / 3.0 + 0.3
        dx, dy = math.cos(a), math.sin(a)
        mk_tube(f"st_prong_{i}", [
            ((0.46 + dx * 0.04, 0.46 + dy * 0.04, 2.04), 0.022),
            ((0.46 + dx * 0.16, 0.46 + dy * 0.16, 2.18), 0.018),
            ((0.46 + dx * 0.13, 0.46 + dy * 0.13, 2.36), 0.012),
            ((0.46 + dx * 0.07, 0.46 + dy * 0.07, 2.44), 0.005),
        ], m_metal, seg=8, sub=0)

    mk_crystal("arcane_crystal", 0.105, 0.32, m_rune, loc=c_center, rot=(0.08, 0.12, 0.2), sides=8, sub=0)
    mk_torus("staff_halo", c_center, 0.165, 0.010, m_rune, rot=(1.2, 0.4, 0.2), seg=24, rseg=8)
    for k in range(3):
        a = k * math.pi * 2 / 3.0
        mk_crystal(f"orb_sh_{k}", 0.025, 0.09, m_rune, loc=c_center + Vector((math.cos(a) * 0.19, math.sin(a) * 0.19, (k - 1) * 0.06)), rot=(0.3, a, 0.2), sides=5, sub=0)

    export_glb("mage.glb", 2.42)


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
    print(f"[OK V5 PBR 1024] {filename}: {nv} verts, {np} faces, {sz:.1f} KB")


BUILDERS = {
    "panthere": build_panthere,
    "aigle": build_aigle,
    "corbeau": build_corbeau,
    "chauvesouris": build_chauvesouris,
    "bandit": build_bandit,
    "lancier": build_lancier,
    "chasseur": build_chasseur,
    "mage": build_mage,
}

if __name__ == "__main__":
    targets = list(BUILDERS.keys())
    if "--" in sys.argv:
        args = [a.lower() for a in sys.argv[sys.argv.index("--") + 1:]]
        if args and args[0] != "all":
            targets = [a for a in args if a in BUILDERS]
    for tid in targets:
        BUILDERS[tid]()
    print(f"DONE MOBS LOT B ({len(targets)} models)!")
