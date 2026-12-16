# -*- coding: utf-8 -*-
"""Générateur Blender 5.3 UHQ V5 PBR 1024×1024 (Normal + Roughness + Cavity AO + UV tri-planaires) :
Donjon Boss Lot 2 — 5 Boss UHQ (20k–45k polys) :
  1. dj_vulkrag.glb    — Vulkrag, Titan de l'Enclume (3.05m)
  2. dj_chronovex.glb  — Chronovex, Maître des Sabliers (2.85m)
  3. dj_nyxaroth.glb   — Nyxaroth, Dévoreur d'Âmes (2.68m)
  4. dj_sylvanok.glb   — Sylvanok, Cœur Maudit (3.00m)
  5. dj_abysmalis.glb  — Abysmalis, Empereur du Donjon (3.15m)

Pipeline V5 PBR strict :
  - tex_pbr_10/{fur,skin,wood,stone,ice,cloth,metal}_{nrm,rgh}.png
  - ShaderNodeMix(MULTIPLY) : BaseColor * VertexColor 'Col'
  - IMG_CACHE.clear() dans clear_scene()
  - export_image_format="JPEG", export_image_quality=88
  - Sculpté face +Y dans Blender -> rot_z=pi -> -Y Blender / +Z glTF, pieds à Z=0.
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
    bsdf.inputs["Metallic"].default_value = min(0.84, metal)

    if tex_kind is None and not (emit and emit_str > 1.5):
        nl = name.lower()
        if any(k in nl for k in ("fur", "mane", "beard", "feather", "plume", "moss")):
            tex_kind = "fur"
        elif any(k in nl for k in ("skin", "scale", "croc", "flesh", "sinew", "mud")):
            tex_kind = "skin"
        elif any(k in nl for k in ("wood", "bark", "haft", "root", "vine")):
            tex_kind = "wood"
        elif any(k in nl for k in ("stone", "basalt", "sand", "bone", "horn", "rock")):
            tex_kind = "stone"
        elif any(k in nl for k in ("ice", "crys", "glass", "gem")):
            tex_kind = "ice"
        elif any(k in nl for k in ("steel", "metal", "gold", "brass", "copper", "obs", "armor", "blade", "silver", "iron", "plate")):
            tex_kind = "metal"
        elif any(k in nl for k in ("cloth", "coat", "robe", "leather", "cape", "hood", "silk", "linen", "leaf", "mem")):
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
    if sub > 0 and len(bm.faces) < 2800:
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
def mk_sphere(name, r, mat, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), seg=28, ring=18, sculpt=0.0, freq=7.0, seed=1.0, smooth=True, tint_fn=None, sub=0):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=ring, radius=r)
    if sculpt > 0:
        for v in bm.verts:
            v.co *= 1.0 + fbm(v.co.x / max(r, 0.05), v.co.y / max(r, 0.05), v.co.z / max(r, 0.05), freq, seed) * sculpt
    return add_bm(name, bm, mat, loc, rot, scale, smooth=smooth, seed=seed, tint_fn=tint_fn, sub=sub)


def mk_box(name, sx, sy, sz, mat, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.14, segs=3, arch_y=0.0, smooth=True, seed=1.0, sub=0, tint_fn=None):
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


def mk_cyl(name, r1, r2, h, mat, loc=(0, 0, 0), rot=(0, 0, 0), seg=28, rings=8, bulge=0.0, sculpt=0.0, smooth=True, seed=1.0, sub=0, tint_fn=None):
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


def mk_limb(name, p1, p2, r1, r2, mat, seg=24, rings=7, bulge=0.14, sculpt=0.0, sub=0, tint_fn=None):
    v1, v2 = Vector(p1), Vector(p2)
    dv = v2 - v1
    if dv.length < 1e-4:
        return None
    q = Vector((0, 0, 1)).rotation_difference(dv.normalized())
    return mk_cyl(name, r1, r2, dv.length, mat, loc=(v1 + v2) * 0.5, rot=q.to_euler(), seg=seg, rings=rings, bulge=bulge, sculpt=sculpt, sub=sub, tint_fn=tint_fn)


def mk_crystal(name, r, h, mat, loc=(0, 0, 0), rot=(0, 0, 0), sides=6, sub=0, tint_fn=None):
    bm = bmesh.new()
    top = bm.verts.new((0, 0, h * 0.68))
    bot = bm.verts.new((0, 0, -h * 0.32))
    ring_hi = [bm.verts.new((math.cos(2 * math.pi * i / sides) * r * 0.72 * (0.9 + 0.18 * (i % 2)),
                             math.sin(2 * math.pi * i / sides) * r * 0.72 * (0.9 + 0.18 * (i % 2)), h * 0.25)) for i in range(sides)]
    ring_lo = [bm.verts.new((math.cos(2 * math.pi * i / sides) * r * (0.88 + 0.22 * (i % 2)),
                             math.sin(2 * math.pi * i / sides) * r * (0.88 + 0.22 * (i % 2)), -h * 0.05)) for i in range(sides)]
    for i in range(sides):
        ni = (i + 1) % sides
        bm.faces.new((ring_lo[i], ring_lo[ni], ring_hi[ni], ring_hi[i]))
        bm.faces.new((ring_hi[i], ring_hi[ni], top))
        bm.faces.new((ring_lo[ni], ring_lo[i], bot))
    return add_bm(name, bm, mat, loc, rot, smooth=False, sub=sub, tint_fn=tint_fn)


def mk_tube(name, pts_r, mat, seg=18, ridge=0.0, sub=0, smooth_spline=True, tint_fn=None, smooth=True, spline_steps=4, default_r=0.024):
    pts, rads = [], []
    for item in pts_r:
        if isinstance(item, (tuple, list)) and len(item) == 2 and isinstance(item[0], (tuple, list, Vector)):
            pts.append(Vector(item[0]))
            rads.append(float(item[1]))
        else:
            pts.append(Vector(item))
            rads.append(float(default_r))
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


def mk_torus(name, center, major, minor, mat, rot=(0, 0, 0), seg=36, rseg=12, sub=0, arc=2.0 * math.pi, tint_fn=None):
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


def mk_robe(name, r_top, r_bot, h, z_mid, mat, seg=44, folds=8, tatter=0.10, seed=1.0, sub=0, tint_fn=None, thick=0.022, y_scale=0.88, y_shift=0.0, n_rings=16):
    bm = bmesh.new()
    rings = []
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


def mk_metaball(name, elems, mat, resolution=0.040, displace=0.016, disp_freq=10.0, seed=1.0, tint_fn=None, bark_streaks=False, ao_min=0.38, ao_max=1.18):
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
    bmesh.ops.smooth_vert(bm, verts=bm.verts[:], factor=0.42, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.normal_update()
    if displace > 0:
        for v in bm.verts:
            co = v.co
            if bark_streaks:
                d = (fbm(co.x * 2.8, co.y * 2.8, co.z * 0.65, disp_freq, seed) * 0.62 +
                     math.sin(co.x * 38.0 + co.y * 28.0 + math.sin(co.z * 9.0) * 2.2) * 0.32) * displace
            else:
                d = (fbm(co.x, co.y, co.z, disp_freq, seed) * 0.78 +
                     fbm(co.x * 2.8, co.y * 2.8, co.z * 2.8, disp_freq * 2.1, seed + 5.0) * 0.28) * displace
            v.co += v.normal * d
    return add_bm(name, bm, mat, seed=seed, tint_fn=tint_fn, sub=0, ao_min=ao_min, ao_max=ao_max)


def mk_loft(name, sections, mat, seg=28, cap_ends=True, smooth=True, seed=1.0, tint_fn=None, sub=0):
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


def mk_blade(name, p_base, p_tip, width, thick, mat, curve=0.0, hook=0.0, steps=12, smooth=False, seed=1.0, tint_fn=None, width_fn=None):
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


def mk_cape(name, p_top, w_top, w_bot, h, sweep_back, mat, folds=7, tatter=0.09, thick=0.022, seed=2.0, tint_fn=None, nx=22, nz=14, sweep_x=0.0):
    pt = Vector(p_top)
    bm = bmesh.new()
    grid = []
    for j in range(nz + 1):
        tz = j / float(nz)
        w = w_top * (1.0 - tz) + w_bot * tz
        z = pt.z - h * tz
        y_base = pt.y - sweep_back * (tz ** 1.25)
        x_base = pt.x + sweep_x * (tz ** 1.4)
        row = []
        for i in range(nx + 1):
            tx = (i / float(nx)) * 2.0 - 1.0
            arch = (1.0 - tx * tx) * (-0.08 - 0.09 * tz)
            pleat = math.sin(tx * math.pi * folds * 0.5 + seed) * 0.040 * (0.25 + 0.75 * tz)
            dz = -abs(math.sin(tx * 4.8 + seed)) * tatter * (tz ** 1.8)
            row.append(bm.verts.new((x_base + tx * w * 0.5, y_base + arch + pleat, z + dz)))
        grid.append(row)
    for j in range(nz):
        for i in range(nx):
            bm.faces.new((grid[j][i], grid[j][i+1], grid[j+1][i+1], grid[j+1][i]))
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick)
    return add_bm(name, bm, mat, smooth=True, seed=seed, tint_fn=tint_fn, sub=0)


def mk_chain_loop(name, center, rx, ry, z_tilt, n_links, link_r, link_t, mat, rot_z=0.0):
    c = Vector(center)
    for i in range(n_links):
        a = 2.0 * math.pi * i / n_links
        p = c + Vector((math.cos(a + rot_z) * rx, math.sin(a + rot_z) * ry, math.sin(a) * z_tilt))
        tang_a = a + rot_z + math.pi * 0.5
        r_x = math.pi * 0.5 if (i % 2 == 0) else 0.15
        mk_torus(f"{name}_{i}", p, link_r, link_t, mat, rot=(r_x, 0.0, tang_a), seg=14, rseg=7)


def mk_gear(name, center, r_outer, r_inner, thick, teeth, mat, rot=(math.pi * 0.5, 0, 0)):
    mk_torus(name + "_rim", center, (r_outer + r_inner) * 0.5, (r_outer - r_inner) * 0.45, mat, rot=rot, seg=36, rseg=10)
    R = Euler(rot).to_matrix()
    c = Vector(center)
    tooth_w = 2.0 * math.pi * r_outer / (teeth * 2.1)
    tooth_h = (r_outer - r_inner) * 0.55
    for i in range(teeth):
        a = 2.0 * math.pi * i / teeth
        lp = Vector((math.cos(a) * (r_outer + tooth_h * 0.35), math.sin(a) * (r_outer + tooth_h * 0.35), 0.0))
        q = R.to_quaternion() @ Euler((0, 0, a)).to_quaternion()
        mk_box(f"{name}_t{i}", tooth_h, tooth_w, thick, mat, loc=c + R @ lp, rot=q.to_euler(), bevel=0.14, segs=1, sub=0)


def mk_blossom(name, loc, normal, r, mat_petal, mat_core, petals=6):
    c = Vector(loc)
    n = Vector(normal).normalized()
    q = Vector((0, 0, 1)).rotation_difference(n)
    R = q.to_matrix()
    mk_sphere(name + "_c", r * 0.28, mat_core, loc=c + n * (r * 0.12), seg=12, ring=8)
    for i in range(petals):
        a = 2.0 * math.pi * i / petals
        d_local = Vector((math.cos(a) * r, math.sin(a) * r, r * 0.35))
        p_tip = c + R @ d_local
        mk_blade(f"{name}_p{i}", c, p_tip, r * 0.34, r * 0.08, mat_petal, hook=r * 0.15, steps=5, smooth=True)


def mk_wing_panel(name, spar_a, spar_b, mat, scallop=0.16, thick=0.016, steps_u=12, steps_v=9, seed=1.0, tint_fn=None):
    """Membrane d'aile tendue entre deux phalanges/arêtes (spar_a[0..k], spar_b[0..k]) avec bord libre déchiré."""
    pa0, pa1 = Vector(spar_a[0]), Vector(spar_a[-1])
    pb0, pb1 = Vector(spar_b[0]), Vector(spar_b[-1])
    bm = bmesh.new()
    grid = []
    for iv in range(steps_v + 1):
        tv = iv / float(steps_v)
        # interpolate along spar_a and spar_b
        idx_a = tv * (len(spar_a) - 1)
        ia0 = min(len(spar_a) - 2, int(idx_a))
        fa = idx_a - ia0
        pt_a = Vector(spar_a[ia0]).lerp(Vector(spar_a[ia0 + 1]), fa)

        idx_b = tv * (len(spar_b) - 1)
        ib0 = min(len(spar_b) - 2, int(idx_b))
        fb = idx_b - ib0
        pt_b = Vector(spar_b[ib0]).lerp(Vector(spar_b[ib0 + 1]), fb)

        row = []
        for iu in range(steps_u + 1):
            tu = iu / float(steps_u)
            p = pt_a.lerp(pt_b, tu)
            # trailing edge scallop & billow
            arch = math.sin(tu * math.pi)
            billow = arch * (0.04 + 0.06 * tv)
            p.y -= billow
            if tv > 0.55:
                t_edge = (tv - 0.55) / 0.45
                notch = arch * scallop * (t_edge ** 1.6)
                tatter = abs(math.sin(tu * 9.0 + seed)) * 0.045 * (t_edge ** 2)
                p.z += notch - tatter
            row.append(bm.verts.new(p))
        grid.append(row)
    for iv in range(steps_v):
        for iu in range(steps_u):
            bm.faces.new((grid[iv][iu], grid[iv][iu + 1], grid[iv + 1][iu + 1], grid[iv + 1][iu]))
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick)
    return add_bm(name, bm, mat, smooth=True, seed=seed, tint_fn=tint_fn, sub=0)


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
        export_image_format="JPEG", export_image_quality=88,
    )
    nv = len(ob.data.vertices)
    np = len(ob.data.polygons)
    sz = os.path.getsize(path) / 1024.0
    zs2 = [v.co.z for v in ob.data.vertices]
    print(f"[OK V5 PBR 1024] {filename}: {np} polys ({nv} verts), {sz:.1f} KB, H={max(zs2)-min(zs2):.3f}m, Zmin={min(zs2):.3f}")


# ==============================================================================
# 1. VULKRAG, TITAN DE L'ENCLUME (dj_vulkrag.glb) — 3.05m
# ==============================================================================
def build_dj_vulkrag():
    clear_scene()
    m_basalt = make_mat("stone_basalt_vulkrag", hex_rgb("#262222"), rough=0.84, tex_kind="stone", nrm_str=1.9)
    m_iron = make_mat("iron_hammered_vulkrag", hex_rgb("#3e4046"), rough=0.38, metal=0.78, tex_kind="metal", nrm_str=1.65)
    m_iron_dark = make_mat("iron_dark_vulkrag", hex_rgb("#25262b"), rough=0.45, metal=0.72, tex_kind="metal", nrm_str=1.6)
    m_lava = make_mat("glow_lava_vulkrag", hex_rgb("#ff520e"), rough=0.20, emit=hex_rgb("#ff5e10"), emit_str=4.5)
    m_gold_core = make_mat("glow_forge_gold", hex_rgb("#ffe070"), rough=0.12, emit=hex_rgb("#ffbb30"), emit_str=6.0)
    m_leather = make_mat("cloth_apron_vulkrag", hex_rgb("#3c2b21"), rough=0.78, tex_kind="cloth", nrm_str=1.45)
    m_horn = make_mat("horn_vulkrag", hex_rgb("#5a4739"), rough=0.48, tex_kind="stone", nrm_str=1.4)

    def basalt_tint(co, n, tz):
        s = 0.68 + 0.42 * smoothstep(-0.2, 0.85, n.z)
        # subtle warm glow near furnace belly
        d_core = (Vector((co.x, co.y - 0.24, co.z - 1.56))).length
        warm = smoothstep(0.55, 0.14, d_core)
        return (s * (1.0 + 0.45 * warm), s * (0.96 + 0.18 * warm), s * (0.94 - 0.18 * warm))

    # --- 1. Massive Cracked-Basalt Colossus Body (Metaball UHQ) ---
    elems = []
    # Broad volcanic chest & traps
    mb_capsule(elems, (-0.42, 0.0, 2.02), (0.42, 0.0, 2.02), 0.30, 0.30, 8)
    mb_capsule(elems, (0.0, -0.05, 1.32), (0.0, 0.02, 2.18), 0.34, 0.40, 8)
    mb_capsule(elems, (-0.28, -0.06, 1.56), (-0.36, -0.04, 2.05), 0.22, 0.26, 6)
    mb_capsule(elems, (0.28, -0.06, 1.56), (0.36, -0.04, 2.05), 0.22, 0.26, 6)
    # Massive hunched back boulders
    mb_capsule(elems, (-0.26, -0.22, 1.72), (0.26, -0.22, 2.16), 0.26, 0.28, 6)
    # Pelvis
    mb_capsule(elems, (-0.26, 0.0, 1.18), (0.26, 0.0, 1.18), 0.24, 0.24, 6)
    # Pillar legs (slight combat stance: left leg forward, right leg braced)
    mb_capsule(elems, (-0.30, 0.04, 1.14), (-0.34, 0.14, 0.64), 0.23, 0.19, 6)
    mb_capsule(elems, (-0.34, 0.14, 0.64), (-0.34, 0.08, 0.18), 0.19, 0.16, 6)
    mb_capsule(elems, (0.30, -0.04, 1.14), (0.36, 0.04, 0.64), 0.23, 0.19, 6)
    mb_capsule(elems, (0.36, 0.04, 0.64), (0.36, -0.04, 0.18), 0.19, 0.16, 6)
    # Massive volcanic arms (gripping colossal hammer diagonally across body)
    # Left arm (low-left grip)
    mb_capsule(elems, (-0.58, -0.02, 2.00), (-0.72, 0.12, 1.54), 0.20, 0.17, 6)
    mb_capsule(elems, (-0.72, 0.12, 1.54), (-0.42, 0.42, 1.24), 0.18, 0.15, 6)
    # Right arm (mid-right grip)
    mb_capsule(elems, (0.58, -0.02, 2.00), (0.72, 0.14, 1.62), 0.20, 0.17, 6)
    mb_capsule(elems, (0.72, 0.14, 1.62), (0.36, 0.46, 1.58), 0.18, 0.15, 6)
    # Carve furnace recess in front abdomen
    elems.append({"co": (0.0, 0.36, 1.58), "r": 0.36, "neg": True})
    mk_metaball("vulkrag_body", elems, m_basalt, resolution=0.036, displace=0.028, disp_freq=9.5, seed=3.1, tint_fn=basalt_tint)

    # --- 2. Open Iron-Caged Furnace Chest Core ---
    mk_sphere("furnace_core_hi", 0.25, m_gold_core, loc=(0.0, 0.21, 1.58), scale=(1.12, 0.65, 0.82), seg=24, ring=16)
    mk_sphere("furnace_core_lo", 0.29, m_lava, loc=(0.0, 0.16, 1.58), scale=(1.18, 0.62, 0.88), seg=24, ring=16)
    # 7 heavy curved iron furnace bars
    for i in range(-3, 4):
        ang = i * 0.22
        x0 = math.sin(ang) * 0.30
        y0 = 0.26 + math.cos(ang) * 0.13
        mk_tube(f"furnace_bar_{i}", [
            ((x0 * 0.92, y0 - 0.03, 1.38), 0.022),
            ((x0, y0 + 0.03, 1.58), 0.024),
            ((x0 * 0.94, y0 - 0.02, 1.78), 0.022),
        ], m_iron, seg=12, spline_steps=3)
    # Upper & lower riveted iron furnace frame arches
    for z_f, r_f in ((1.79, 0.34), (1.37, 0.33)):
        mk_torus(f"furnace_rim_{z_f:.2f}", (0.0, 0.10, z_f), r_f, 0.038, m_iron, rot=(0.0, 0.0, 0.12), seg=28, rseg=10, arc=math.pi * 0.92)
    # Chest armor collar plate & upper lava fissure veins
    mk_tube("lava_chest_v1", [((0.0, 0.31, 1.82), 0.024), ((0.0, 0.36, 1.98), 0.026), ((-0.18, 0.31, 2.12), 0.018)], m_lava, seg=10)
    mk_tube("lava_chest_v2", [((0.0, 0.36, 1.98), 0.024), ((0.18, 0.31, 2.12), 0.018)], m_lava, seg=10)
    mk_tube("lava_back_spine", [((0.0, -0.34, 1.38), 0.024), ((0.0, -0.38, 1.72), 0.028), ((0.0, -0.36, 2.12), 0.022)], m_lava, seg=10)
    for s in (-1, 1):
        mk_tube(f"lava_back_br_{s}", [((0.0, -0.37, 1.82), 0.022), ((s * 0.24, -0.32, 1.94), 0.016)], m_lava, seg=8)
        mk_tube(f"lava_leg_{s}", [
            ((s * 0.30, 0.24 if s < 0 else 0.18, 1.02), 0.020),
            ((s * 0.34, 0.29 if s < 0 else 0.22, 0.72), 0.022),
            ((s * 0.35, 0.22 if s < 0 else 0.14, 0.38), 0.018),
        ], m_lava, seg=8)

    # --- 3. Heavy Iron-Shod Boots, Greaves & Knee Guards ---
    for s, fy in ((-1, 0.08), (1, -0.04)):
        x = s * 0.35
        # Massive iron-shod boot
        mk_box(f"boot_sole_{s}", 0.32, 0.48, 0.12, m_iron_dark, loc=(x, fy + 0.08, 0.06), rot=(0, 0, -s * 0.14), bevel=0.22, segs=3)
        mk_box(f"boot_toe_{s}", 0.28, 0.24, 0.15, m_iron, loc=(x - s * 0.02, fy + 0.24, 0.10), rot=(0.15, 0, -s * 0.14), bevel=0.25, segs=3)
        mk_cyl(f"greave_{s}", 0.19, 0.23, 0.46, m_iron_dark, loc=(x, fy + 0.02, 0.36), rot=(0.08, 0, 0), seg=22, rings=6)
        # Angular knee guard with iron spike
        mk_box(f"knee_{s}", 0.24, 0.16, 0.24, m_iron, loc=(x, fy + 0.18, 0.66), rot=(-0.18, 0, -s * 0.1), bevel=0.22, segs=2, arch_y=0.05)
        mk_crystal(f"knee_sp_{s}", 0.045, 0.16, m_iron, loc=(x, fy + 0.28, 0.68), rot=(math.pi * 0.42, 0, 0), sides=6)

    # --- 4. Forged Iron Waist Belt, Leather Blacksmith Apron & Tassets ---
    mk_torus("belt_ring", (0.0, 0.02, 1.24), 0.38, 0.065, m_iron, seg=32, rseg=10)
    mk_box("belt_buckle", 0.22, 0.12, 0.18, m_iron, loc=(0.0, 0.40, 1.24), bevel=0.18, segs=2)
    mk_box("belt_glow", 0.10, 0.05, 0.09, m_lava, loc=(0.0, 0.45, 1.24), bevel=0.15, segs=1)
    mk_cape("apron_front", (0.0, 0.36, 1.18), 0.36, 0.28, 0.66, -0.05, m_leather, folds=4, tatter=0.11, thick=0.028, seed=2.2, nx=14, nz=10)
    mk_cape("apron_back", (0.0, -0.32, 1.18), 0.44, 0.36, 0.62, 0.08, m_leather, folds=5, tatter=0.10, thick=0.028, seed=4.5, nx=14, nz=10)
    for s in (-1, 1):
        for k in range(2):
            mk_box(f"tasset_{s}_{k}", 0.18, 0.26, 0.26, m_iron_dark,
                   loc=(s * (0.37 + k * 0.02), 0.08 - k * 0.14, 1.02 - k * 0.08),
                   rot=(0.08, s * 0.24, s * 0.2), bevel=0.18, segs=2)

    # --- 5. Massive Layered Shoulder Pauldrons & Volcanic Chimney Stacks ---
    for s in (-1, 1):
        # Huge domed iron pauldron
        mk_sphere(f"pauldron_main_{s}", 0.32, m_iron, loc=(s * 0.62, 0.0, 2.08), scale=(1.12, 1.05, 0.88), seg=28, ring=16)
        mk_torus(f"pauldron_rim_{s}", (s * 0.62, 0.0, 1.98), 0.33, 0.036, m_iron_dark, rot=(0.1, s * 0.25, 0), seg=26, rseg=8)
        # Two jagged pauldron spikes
        mk_crystal(f"pauldron_sp1_{s}", 0.055, 0.26, m_iron, loc=(s * 0.84, 0.02, 2.26), rot=(0.0, s * 0.55, 0), sides=6)
        mk_crystal(f"pauldron_sp2_{s}", 0.045, 0.20, m_iron, loc=(s * 0.68, -0.14, 2.34), rot=(-0.35, s * 0.35, 0), sides=6)
        # Volcanic forge chimney stack behind each shoulder
        p_ch0 = Vector((s * 0.40, -0.22, 2.18))
        p_ch1 = Vector((s * 0.54, -0.32, 2.74))
        mk_limb(f"chimney_body_{s}", p_ch0, p_ch1, 0.145, 0.115, m_basalt, seg=22, rings=7, sculpt=0.14)
        q_ch = Vector((0, 0, 1)).rotation_difference((p_ch1 - p_ch0).normalized()).to_euler()
        mk_torus(f"chimney_lip_{s}", p_ch1, 0.125, 0.034, m_iron, rot=q_ch, seg=24, rseg=8)
        mk_sphere(f"chimney_fire_{s}", 0.095, m_gold_core, loc=p_ch1 + Vector((s * 0.02, -0.02, 0.02)), scale=(1.0, 1.0, 1.35), seg=16, ring=10)
        mk_sphere(f"chimney_lava_{s}", 0.115, m_lava, loc=p_ch1 + Vector((s * 0.03, -0.03, 0.07)), scale=(0.95, 0.95, 1.45), seg=16, ring=10)

    # --- 6. Horned Hammered-Iron Blacksmith Mask / Helmet ---
    head_c = Vector((0.0, 0.06, 2.46))
    mk_sphere("helm_dome", 0.23, m_iron, loc=head_c + Vector((0, 0, 0.05)), scale=(0.94, 1.04, 1.12), seg=28, ring=18)
    mk_box("helm_crest", 0.06, 0.34, 0.16, m_iron_dark, loc=head_c + Vector((0, 0.02, 0.22)), bevel=0.22, segs=2)
    # Fierce angular face mask / cheekplates & nasal guard
    for s in (-1, 1):
        mk_box(f"helm_cheek_{s}", 0.12, 0.16, 0.24, m_iron, loc=head_c + Vector((s * 0.12, 0.15, -0.06)), rot=(0.12, 0, -s * 0.32), bevel=0.18, segs=2)
        mk_box(f"helm_brow_{s}", 0.13, 0.10, 0.06, m_iron_dark, loc=head_c + Vector((s * 0.09, 0.21, 0.07)), rot=(0.22, s * 0.18, -s * 0.2), bevel=0.18, segs=2)
        # Blazing ember eyes
        mk_sphere(f"eye_ember_{s}", 0.036, m_gold_core, loc=head_c + Vector((s * 0.08, 0.22, 0.02)), scale=(1.45, 0.65, 0.55), seg=14, ring=10)
    mk_box("helm_nasal", 0.055, 0.10, 0.18, m_iron, loc=head_c + Vector((0.0, 0.23, -0.02)), bevel=0.2, segs=2)
    mk_sphere("helm_inner_void", 0.17, m_iron_dark, loc=head_c + Vector((0, 0.06, -0.03)), seg=18, ring=12)
    # Curved forged horns
    for s in (-1, 1):
        mk_tube(f"helm_horn_{s}", [
            ((s * 0.18, 0.06, 2.52), 0.066),
            ((s * 0.34, 0.08, 2.60), 0.052),
            ((s * 0.38, 0.11, 2.78), 0.034),
            ((s * 0.28, 0.14, 2.96), 0.010),
        ], m_horn, seg=18, ridge=0.05, spline_steps=4)
        mk_torus(f"horn_collar_{s}", (s * 0.20, 0.06, 2.53), 0.072, 0.022, m_iron_dark, rot=(0, math.pi * 0.45 * s, 0), seg=16, rseg=8)

    # --- 7. Heavy Iron Chains (Forearms & Waist) ---
    mk_chain_loop("chain_waist", (0.0, 0.02, 1.24), 0.44, 0.42, 0.04, 18, 0.052, 0.016, m_iron)
    mk_chain_loop("chain_arm_l", (-0.54, 0.28, 1.38), 0.20, 0.20, 0.06, 10, 0.044, 0.014, m_iron)
    mk_chain_loop("chain_arm_r", (0.52, 0.32, 1.60), 0.20, 0.20, 0.06, 10, 0.044, 0.014, m_iron)

    # --- 8. Gauntleted Hands & Colossal Molten Anvil-Warhammer ---
    p_hand_l = Vector((-0.42, 0.44, 1.22))
    p_hand_r = Vector((0.36, 0.48, 1.58))
    for name_h, ph in (("hand_l", p_hand_l), ("hand_r", p_hand_r)):
        mk_box(name_h + "_g", 0.20, 0.22, 0.18, m_iron, loc=ph, bevel=0.26, segs=3)
    # Warhammer shaft axis passing through both hands
    h_dir = (p_hand_r - p_hand_l).normalized()
    p_pommel = p_hand_l - h_dir * 0.48
    p_head_c = p_hand_r + h_dir * 0.56
    mk_limb("hammer_haft", p_pommel, p_head_c + h_dir * 0.18, 0.058, 0.066, m_iron_dark, seg=20, rings=8, bulge=0.05)
    q_haft = Vector((0, 0, 1)).rotation_difference(h_dir).to_euler()
    mk_sphere("hammer_pommel", 0.095, m_iron, loc=p_pommel, seg=18, ring=12)
    # Colossal double-headed molten anvil warhammer head
    head_rot = (q_haft.x, q_haft.y, q_haft.z)
    R_h = Euler(head_rot).to_matrix()
    mk_box("hammer_head_main", 0.36, 0.38, 0.72, m_iron, loc=p_head_c, rot=(head_rot[0] + math.pi * 0.5, head_rot[1], head_rot[2]), bevel=0.14, segs=3)
    # Molten glowing bands & glowing rune face on hammer
    for side in (-1, 1):
        off = R_h @ Vector((0, side * 0.26, 0))
        mk_box(f"hammer_face_{side}", 0.39, 0.14, 0.40, m_iron_dark, loc=p_head_c + off, rot=head_rot, bevel=0.16, segs=2)
        mk_box(f"hammer_lava_band_{side}", 0.37, 0.05, 0.38, m_lava, loc=p_head_c + R_h @ Vector((0, side * 0.19, 0)), rot=head_rot, bevel=0.12, segs=1)
    # Glowing forge gold diamond rune on front face of hammer head
    mk_torus("hammer_rune_diam", p_head_c + R_h @ Vector((0.19, 0, 0)), 0.095, 0.022, m_gold_core, rot=(head_rot[0], head_rot[1] + math.pi * 0.5, head_rot[2]), seg=4, rseg=8)
    mk_box("hammer_core_seam", 0.38, 0.42, 0.08, m_lava, loc=p_head_c, rot=head_rot, bevel=0.12, segs=1)

    export_glb("dj_vulkrag.glb", 3.05)


# ==============================================================================
# 2. CHRONOVEX, MAÎTRE DES SABLIERS (dj_chronovex.glb) — 2.85m
# ==============================================================================
def build_dj_chronovex():
    clear_scene()
    m_indigo = make_mat("cloth_indigo_chrono", hex_rgb("#1c2244"), rough=0.72, tex_kind="cloth", nrm_str=1.35)
    m_indigo_dark = make_mat("cloth_indigo_deep", hex_rgb("#11142c"), rough=0.78, tex_kind="cloth", nrm_str=1.35)
    m_gold = make_mat("gold_chrono", hex_rgb("#d4a84c"), rough=0.24, metal=0.82, tex_kind="metal", nrm_str=1.3)
    m_brass = make_mat("brass_chrono", hex_rgb("#88662c"), rough=0.34, metal=0.76, tex_kind="metal", nrm_str=1.35)
    m_void = make_mat("void_head_chrono", hex_rgb("#0f1330"), rough=0.36, emit=hex_rgb("#242c66"), emit_str=0.65)
    m_sand = make_mat("glow_sand_chrono", hex_rgb("#ffe280"), rough=0.28, emit=hex_rgb("#ffc040"), emit_str=3.8)
    m_glass = make_mat("glass_hourglass_chrono", hex_rgb("#d8ecff"), rough=0.06, metal=0.16, emit=hex_rgb("#ffd888"), emit_str=0.65, tex_kind="ice", nrm_str=0.8)
    m_arcane = make_mat("glow_indigo_chrono", hex_rgb("#8464ff"), rough=0.06, emit=hex_rgb("#6e4eff"), emit_str=4.8)

    def indigo_tint(co, n, tz):
        s = 0.72 + 0.38 * smoothstep(-0.2, 0.85, n.z)
        # golden hem shimmer near bottom
        hem = smoothstep(0.32, 0.02, co.z)
        return (s * (0.94 + 0.32 * hem), s * (0.96 + 0.24 * hem), s * (1.06 - 0.14 * hem))

    # --- 1. Flowing Starry Midnight-Indigo & Gold Ceremonial Robes ---
    # Inner dark indigo trailing skirt
    mk_robe("robe_inner", 0.22, 0.56, 1.30, 0.68, m_indigo_dark, seg=52, folds=9, tatter=0.12, seed=1.4, sub=1, thick=0.024, y_scale=0.84, y_shift=-0.06, n_rings=20)
    # Outer sculpted layered ceremonial robe panels (front, back, sides)
    mk_cape("robe_front_c", (0.0, 0.22, 1.32), 0.24, 0.34, 1.24, -0.08, m_indigo, folds=4, tatter=0.08, thick=0.024, seed=2.0, tint_fn=indigo_tint, nx=24, nz=18)
    mk_cape("robe_back_c", (0.0, -0.22, 1.34), 0.42, 0.86, 1.28, 0.22, m_indigo, folds=7, tatter=0.12, thick=0.024, seed=5.1, tint_fn=indigo_tint, nx=32, nz=22)
    for s in (-1, 1):
        mk_cape(f"robe_side_{s}", (s * 0.24, 0.0, 1.32), 0.26, 0.46, 1.26, 0.08, m_indigo, folds=4, tatter=0.10, thick=0.022, seed=3.0 + s, tint_fn=indigo_tint, nx=20, nz=16, sweep_x=s * 0.22)
    # Subtle levitation chronometric base ring at Z=0.015 so base feels anchored & magical
    mk_torus("base_chrono_ring", (0.0, 0.0, 0.018), 0.44, 0.014, m_gold, seg=56, rseg=10)

    # --- 2. Ornate Gold-Framed Waist Girdle & Open Hourglass Torso ---
    mk_cyl("waist_core", 0.24, 0.20, 0.24, m_indigo_dark, loc=(0.0, 0.0, 1.36), seg=32, rings=6)
    mk_torus("waist_gold_rim", (0.0, 0.0, 1.44), 0.23, 0.032, m_gold, seg=36, rseg=10)
    mk_box("waist_gold_v", 0.24, 0.12, 0.26, m_gold, loc=(0.0, 0.21, 1.36), rot=(0.18, 0, 0), bevel=0.20, segs=2)
    mk_crystal("waist_gem", 0.048, 0.14, m_arcane, loc=(0.0, 0.28, 1.38), rot=(0.15, 0, 0), sides=6)

    # Open arched gold-and-indigo torso ribs framing the hourglass cavity
    for s in (-1, 1):
        mk_tube(f"torso_arch_{s}", [
            ((s * 0.18, 0.02, 1.44), 0.038),
            ((s * 0.28, 0.04, 1.66), 0.042),
            ((s * 0.26, 0.03, 1.94), 0.044),
            ((s * 0.16, 0.02, 2.06), 0.038),
        ], m_gold, seg=16, spline_steps=4)
        mk_tube(f"torso_rib_bk_{s}", [
            ((s * 0.15, -0.14, 1.44), 0.042),
            ((s * 0.22, -0.18, 1.72), 0.048),
            ((s * 0.18, -0.14, 2.04), 0.044),
        ], m_indigo, seg=14, spline_steps=3)
    # Back spine column behind hourglass
    mk_cyl("torso_spine_bk", 0.11, 0.14, 0.62, m_indigo_dark, loc=(0.0, -0.18, 1.74), seg=22, rings=6)

    # --- 3. Glowing Crystal Hourglass Core (Center of Torso) ---
    hg_z = 1.74
    # Sculpted hourglass glass shell (pinched waist loft)
    hg_secs = [
        ((0.0, 0.04, hg_z - 0.24), 0.13, 0.13, None, 0),
        ((0.0, 0.04, hg_z - 0.18), 0.15, 0.15, None, 0),
        ((0.0, 0.04, hg_z - 0.08), 0.08, 0.08, None, 0),
        ((0.0, 0.04, hg_z),        0.026, 0.026, None, 0),
        ((0.0, 0.04, hg_z + 0.08), 0.08, 0.08, None, 0),
        ((0.0, 0.04, hg_z + 0.18), 0.15, 0.15, None, 0),
        ((0.0, 0.04, hg_z + 0.24), 0.13, 0.13, None, 0),
    ]
    mk_loft("hourglass_glass", hg_secs, m_glass, seg=28, cap_ends=True)
    # Glowing golden sand (lower mound, falling stream, upper funnel)
    mk_cyl("sand_lower", 0.125, 0.022, 0.14, m_sand, loc=(0.0, 0.04, hg_z - 0.16), seg=24, rings=5, bulge=0.12)
    mk_cyl("sand_stream", 0.014, 0.014, 0.22, m_sand, loc=(0.0, 0.04, hg_z - 0.02), seg=12, rings=4)
    mk_cyl("sand_upper", 0.024, 0.115, 0.12, m_sand, loc=(0.0, 0.04, hg_z + 0.14), seg=24, rings=5)
    # Ornate golden hourglass caps & 4 vertical golden struts
    for dz in (-0.25, 0.25):
        mk_cyl(f"hg_cap_{dz:.2f}", 0.16, 0.16, 0.042, m_gold, loc=(0.0, 0.04, hg_z + dz), seg=28, rings=3)
        mk_torus(f"hg_ring_{dz:.2f}", (0.0, 0.04, hg_z + dz), 0.165, 0.016, m_gold, seg=28, rseg=8)
    for i in range(4):
        a = math.pi * 0.25 + i * math.pi * 0.5
        sx, sy = math.cos(a) * 0.155, 0.04 + math.sin(a) * 0.155
        mk_limb(f"hg_strut_{i}", (sx, sy, hg_z - 0.25), (sx, sy, hg_z + 0.25), 0.014, 0.014, m_gold, seg=10, rings=4, bulge=0.0)

    # --- 4. Ceremonial Shoulders, Collar & Layered Pauldrons ---
    mk_cyl("chest_collar", 0.22, 0.30, 0.18, m_indigo, loc=(0.0, 0.0, 2.08), seg=32, rings=5)
    mk_torus("collar_gold", (0.0, 0.0, 2.15), 0.24, 0.028, m_gold, seg=32, rseg=10)
    mk_crystal("collar_gem", 0.044, 0.12, m_arcane, loc=(0.0, 0.26, 2.06), rot=(0.2, 0, 0), sides=6)
    for s in (-1, 1):
        # Upper sweeping ceremonial pauldron wing
        mk_box(f"pauldron_hi_{s}", 0.38, 0.28, 0.12, m_indigo, loc=(s * 0.42, 0.0, 2.12), rot=(0.08, -s * 0.28, -s * 0.12), bevel=0.22, segs=3, arch_y=0.06)
        mk_box(f"pauldron_trim_{s}", 0.40, 0.30, 0.04, m_gold, loc=(s * 0.43, 0.0, 2.17), rot=(0.08, -s * 0.28, -s * 0.12), bevel=0.20, segs=2, arch_y=0.06)
        # Lower layered pauldron lame
        mk_box(f"pauldron_lo_{s}", 0.28, 0.24, 0.14, m_indigo_dark, loc=(s * 0.46, 0.0, 1.96), rot=(0.05, -s * 0.35, 0), bevel=0.22, segs=2)

    # --- 5. Starry Void Head, Sculpted Golden Celestial Mask & Tilted Head Halo ---
    hc = Vector((0.0, 0.03, 2.38))
    mk_sphere("head_void", 0.165, m_void, loc=hc, scale=(0.90, 1.02, 1.15), seg=28, ring=18)
    # Sculpted golden celestial mask
    mk_sphere("mask_face", 0.145, m_gold, loc=hc + Vector((0, 0.055, -0.01)), scale=(0.82, 0.72, 1.12), seg=28, ring=18)
    mk_box("mask_nose", 0.028, 0.055, 0.085, m_gold, loc=hc + Vector((0, 0.155, -0.01)), rot=(-0.15, 0, 0), bevel=0.25, segs=2)
    for s in (-1, 1):
        mk_sphere(f"mask_eye_{s}", 0.026, m_void, loc=hc + Vector((s * 0.048, 0.145, 0.02)), scale=(1.35, 0.6, 0.65), seg=12, ring=8)
        mk_sphere(f"mask_brow_{s}", 0.035, m_gold, loc=hc + Vector((s * 0.052, 0.142, 0.058)), scale=(1.4, 0.55, 0.38), rot=(0, -s * 0.25, 0), seg=12, ring=8)
    # Tilted golden orbital halo around head
    mk_torus("head_orbit_halo", hc + Vector((0, 0, 0.02)), 0.24, 0.022, m_gold, rot=(0.55, 0.42, 0.0), seg=36, rseg=10)
    mk_torus("head_crown_arc", hc + Vector((0, -0.02, 0.08)), 0.20, 0.014, m_gold, rot=(math.pi * 0.5, 0.0, 0.0), seg=32, rseg=8)

    # --- 6. THREE Huge Concentric Golden Astrolabe & Clockwork Rings Behind Back ---
    ring_c = Vector((0.0, -0.26, 2.08))
    ring_rot = (math.pi * 0.5, 0.0, 0.0)
    # Outer grand clockwork dial ring (R=0.76m)
    mk_torus("astro_outer_a", ring_c, 0.76, 0.042, m_gold, rot=ring_rot, seg=56, rseg=12)
    mk_torus("astro_outer_b", ring_c, 0.69, 0.022, m_brass, rot=ring_rot, seg=48, rseg=10)
    # 12 Roman numeral golden hour markers + 8 outer astrolabe starburst spikes + indigo rune-gems
    for i in range(12):
        a = 2.0 * math.pi * i / 12.0
        px = math.cos(a) * 0.725
        pz = math.sin(a) * 0.725
        mk_box(f"clock_tick_{i}", 0.032, 0.055, 0.075, m_gold, loc=ring_c + Vector((px, 0.01, pz)), rot=(0, -a + math.pi * 0.5, 0), bevel=0.14, segs=1)
        if i % 3 == 0:
            mk_crystal(f"clock_gem_{i}", 0.034, 0.095, m_arcane, loc=ring_c + Vector((math.cos(a) * 0.76, 0.045, math.sin(a) * 0.76)), rot=(math.pi * 0.5, 0, 0), sides=6)
    for i in range(8):
        a = 2.0 * math.pi * i / 8.0 + math.pi * 0.125
        p0 = ring_c + Vector((math.cos(a) * 0.76, 0.0, math.sin(a) * 0.76))
        p1 = ring_c + Vector((math.cos(a) * 1.02, 0.0, math.sin(a) * 1.02))
        mk_blade(f"astro_spike_{i}", p0, p1, 0.046, 0.018, m_gold, steps=5)

    # Middle concentric toothed clockwork ring (R=0.54m)
    mk_gear("astro_mid_gear", ring_c + Vector((0, 0.02, 0)), 0.54, 0.47, 0.032, 24, m_brass, rot=ring_rot)
    # Inner golden astrolabe ring (R=0.36m)
    mk_torus("astro_inner", ring_c + Vector((0, 0.04, 0)), 0.36, 0.026, m_gold, rot=ring_rot, seg=44, rseg=10)
    # Interlocking smaller brass gears between the rings
    for idx, (gx, gz, gr) in enumerate(((-0.46, 0.38, 0.13), (0.48, 0.34, 0.14), (0.44, -0.36, 0.12), (-0.42, -0.34, 0.11))):
        mk_gear(f"sub_gear_{idx}", ring_c + Vector((gx, -0.02, gz)), gr, gr * 0.65, 0.028, 12, m_brass, rot=ring_rot)
    # Twin ornate golden clock hands sweeping diagonally behind shoulders
    mk_blade("clock_hand_min", ring_c + Vector((0, 0.04, 0)), ring_c + Vector((0.68, 0.04, 0.64)), 0.045, 0.016, m_gold, steps=8)
    mk_blade("clock_hand_hr", ring_c + Vector((0, 0.04, 0)), ring_c + Vector((-0.48, 0.04, 0.38)), 0.055, 0.018, m_gold, steps=6)

    # --- 7. Detached Hovering Runic Gauntlets & Arcane Rings ---
    for s in (-1, 1):
        # Floating gap with glowing indigo arcane rings around wrists
        p_fore0 = Vector((s * 0.56, 0.10, 1.62))
        p_fore1 = Vector((s * 0.68, 0.24, 1.32))
        mk_torus(f"arcane_ring_hi_{s}", p_fore0.lerp(p_fore1, 0.35), 0.145, 0.016, m_arcane, rot=(0.4, s * 0.35, 0), seg=32, rseg=8)
        mk_torus(f"arcane_ring_lo_{s}", p_fore0.lerp(p_fore1, 0.65), 0.115, 0.012, m_arcane, rot=(0.4, s * 0.35, 0), seg=28, rseg=8)
        # Ornate detached gold-and-indigo vambrace
        mk_limb(f"vambrace_{s}", p_fore0, p_fore1, 0.088, 0.068, m_indigo, seg=22, rings=6, bulge=0.10)
        mk_limb(f"vambrace_trim_{s}", p_fore0, p_fore0.lerp(p_fore1, 0.22), 0.098, 0.092, m_gold, seg=22, rings=3, bulge=0.0)
        # Sculpted hovering hand & articulated fingers
        mk_box(f"palm_{s}", 0.09, 0.11, 0.06, m_gold, loc=p_fore1 + Vector((s * 0.03, 0.04, -0.05)), rot=(0.45, -s * 0.3, 0), bevel=0.28, segs=2)
        for fi in range(4):
            fx = (fi - 1.5) * 0.024
            f0 = p_fore1 + Vector((s * 0.03 + fx, 0.06, -0.09))
            f1 = f0 + Vector((s * 0.02 + fx * 0.4, 0.05, -0.10))
            mk_limb(f"finger_{s}_{fi}", f0, f1, 0.013, 0.008, m_gold, seg=10, rings=3, bulge=0.0)
        # Glowing indigo arcane orb hovering in palm
        mk_sphere(f"palm_orb_{s}", 0.046, m_arcane, loc=p_fore1 + Vector((s * 0.06, 0.11, -0.06)), seg=18, ring=12)

    export_glb("dj_chronovex.glb", 2.85)


# ==============================================================================
# 3. NYXAROTH, DÉVOREUR D'ÂMES (dj_nyxaroth.glb) — 2.68m
# ==============================================================================
def build_dj_nyxaroth():
    clear_scene()
    m_leather = make_mat("cloth_leather_nyx", hex_rgb("#1c1a24"), rough=0.56, metal=0.22, tex_kind="cloth", nrm_str=1.5)
    m_obs = make_mat("obs_plate_nyx", hex_rgb("#2b2938"), rough=0.30, metal=0.72, tex_kind="metal", nrm_str=1.4)
    m_silk = make_mat("cloth_silk_amethyst", hex_rgb("#462a52"), rough=0.76, tex_kind="cloth", nrm_str=1.45)
    m_blade = make_mat("glow_void_blade", hex_rgb("#e058ff"), rough=0.10, metal=0.35, emit=hex_rgb("#c838ff"), emit_str=4.2)
    m_eye = make_mat("glow_nyx_eye", hex_rgb("#f58aff"), rough=0.05, emit=hex_rgb("#dc4dff"), emit_str=5.8)
    m_wisp = make_mat("glow_soul_wisp", hex_rgb("#a882ff"), rough=0.08, emit=hex_rgb("#8858ff"), emit_str=4.8)

    def silk_tint(co, n, tz):
        s = 0.68 + 0.42 * smoothstep(-0.2, 0.85, n.z)
        return (s * 1.04, s * 0.90, s * 1.10)

    # --- 1. Lean Athletic Humanoid Body in Dynamic Crouched Predator Combat Stance ---
    # Wide agile combat legs (left leg forward & bent, right leg swept back)
    hip_l, knee_l, ank_l = Vector((-0.24, 0.08, 1.08)), Vector((-0.34, 0.32, 0.62)), Vector((-0.38, 0.22, 0.14))
    hip_r, knee_r, ank_r = Vector((0.24, -0.06, 1.08)), Vector((0.36, 0.16, 0.62)), Vector((0.40, -0.10, 0.14))
    for tag, hp, kn, ak, yaw in (("l", hip_l, knee_l, ank_l, 0.18), ("r", hip_r, knee_r, ank_r, -0.26)):
        mk_limb(f"thigh_{tag}", hp, kn, 0.145, 0.112, m_leather, seg=28, rings=10, bulge=0.16, sub=1)
        mk_limb(f"shin_{tag}", kn, ak, 0.108, 0.080, m_obs, seg=28, rings=10, bulge=0.14, sub=1)
        # Angular obsidian knee guard
        mk_box(f"knee_g_{tag}", 0.14, 0.11, 0.18, m_obs, loc=kn + Vector((0, 0.08, 0.02)), rot=(-0.22, 0, yaw), bevel=0.22, segs=3, arch_y=0.04)
        # Sleek armored assassin boot
        mk_box(f"boot_{tag}", 0.16, 0.34, 0.11, m_obs, loc=ak + Vector((0, 0.09, -0.08)), rot=(0, 0, yaw), bevel=0.28, segs=3)
        mk_sphere(f"boot_toe_{tag}", 0.075, m_obs, loc=ak + Vector((-math.sin(yaw) * 0.18, 0.22, -0.085)), scale=(0.95, 1.35, 0.62), seg=20, ring=12)

    # Lean crouched torso (pitched forward ~0.18 rad)
    elems_t = []
    mb_capsule(elems_t, (-0.18, 0.0, 1.12), (0.18, 0.0, 1.12), 0.14, 0.14, 5)
    mb_capsule(elems_t, (0.0, 0.02, 1.16), (0.0, 0.14, 1.78), 0.17, 0.22, 8)
    mb_capsule(elems_t, (-0.24, 0.12, 1.76), (0.24, 0.12, 1.76), 0.16, 0.16, 6)
    mk_metaball("nyx_torso", elems_t, m_leather, resolution=0.028, displace=0.008, disp_freq=10.0, seed=2.2)

    # Layered chevron obsidian armor plates across chest & ribs
    for k in range(4):
        zk = 1.34 + k * 0.11
        yk = 0.22 + k * 0.03
        wk = 0.34 + k * 0.045
        mk_box(f"chest_plate_{k}", wk, 0.12, 0.095, m_obs, loc=(0.0, yk, zk), rot=(0.22, 0, 0), bevel=0.22, segs=2, arch_y=0.06)
    # Crossed leather chest straps & utility belt with pouches
    mk_tube("strap_1", [(-0.22, 0.26, 1.82), (0.0, 0.32, 1.54), (0.22, 0.22, 1.24)], m_leather, seg=10)
    mk_tube("strap_2", [(0.22, 0.26, 1.82), (0.0, 0.32, 1.54), (-0.22, 0.22, 1.24)], m_leather, seg=10)
    mk_torus("nyx_belt", (0.0, 0.04, 1.20), 0.23, 0.042, m_leather, rot=(0.15, 0, 0), seg=32, rseg=10)
    mk_box("nyx_buckle", 0.10, 0.06, 0.08, m_obs, loc=(0.0, 0.28, 1.18), bevel=0.20, segs=2)
    for s in (-1, 1):
        mk_box(f"pouch_{s}", 0.09, 0.12, 0.13, m_leather, loc=(s * 0.26, 0.04, 1.14), rot=(0, 0, s * 0.2), bevel=0.22, segs=2)

    # --- 2. Layered Obsidian Pauldrons, Agile Arms & Gauntlets ---
    # Left arm: poised forward-across chest; Right arm: swept low & wide for predator slash
    sh_l, el_l, wr_l = Vector((-0.34, 0.12, 1.78)), Vector((-0.52, 0.26, 1.46)), Vector((-0.26, 0.50, 1.44))
    sh_r, el_r, wr_r = Vector((0.34, 0.12, 1.78)), Vector((0.56, 0.18, 1.44)), Vector((0.46, 0.44, 1.22))
    for tag, s, sh, el, wr in (("l", -1, sh_l, el_l, wr_l), ("r", 1, sh_r, el_r, wr_r)):
        # 3 overlapping obsidian shoulder lames
        for k in range(3):
            mk_sphere(f"pauld_{tag}_{k}", 0.145 - k * 0.012, m_obs,
                      loc=sh + Vector((s * (0.04 + k * 0.03), 0.0, 0.05 - k * 0.065)),
                      scale=(1.15, 0.95, 0.62), rot=(0, s * 0.35, 0), seg=22, ring=12)
        mk_limb(f"uarm_{tag}", sh, el, 0.095, 0.078, m_leather, seg=20, rings=6, bulge=0.14)
        mk_limb(f"farm_{tag}", el, wr, 0.080, 0.062, m_obs, seg=20, rings=6, bulge=0.12)
        mk_box(f"elbow_g_{tag}", 0.09, 0.10, 0.11, m_obs, loc=el + Vector((s * 0.04, -0.05, 0)), bevel=0.24, segs=2)
        mk_box(f"hand_{tag}", 0.085, 0.105, 0.075, m_obs, loc=wr, bevel=0.28, segs=2)

    # --- 3. Deep Pointed Void Hood & Sculpted Obsidian Half-Mask with 3 Glowing Eyes ---
    hc = Vector((0.0, 0.18, 2.08))
    # Sculpted pointed assassin hood (loft from neck to pointed back peak)
    hood_secs = [
        ((0.0, 0.14, 1.90), 0.19, 0.21, (0.12, 0, 0), 0.02),
        ((0.0, 0.17, 2.06), 0.21, 0.24, (0.14, 0, 0), 0.04),
        ((0.0, 0.16, 2.22), 0.19, 0.23, (0.18, 0, 0), 0.08),
        ((0.0, 0.06, 2.34), 0.10, 0.14, (0.35, 0, 0), 0.06),
        ((0.0, -0.08, 2.30), 0.03, 0.04, (0.55, 0, 0), 0.02),
    ]
    mk_loft("void_hood", hood_secs, m_leather, seg=36, cap_ends=True, sub=1)
    # Sculpted dark obsidian face mask tucked inside hood
    mk_sphere("nyx_mask", 0.135, m_obs, loc=hc + Vector((0, 0.09, -0.02)), scale=(0.82, 0.85, 1.15), seg=28, ring=18)
    mk_box("nyx_mask_ridge", 0.032, 0.06, 0.14, m_obs, loc=hc + Vector((0, 0.20, -0.02)), rot=(-0.18, 0, 0), bevel=0.25, segs=2)
    # 3 glowing crimson-violet eyes (2 slanted eyes + 1 vertical forehead diamond eye)
    for s in (-1, 1):
        mk_sphere(f"nyx_eye_{s}", 0.028, m_eye, loc=hc + Vector((s * 0.052, 0.195, 0.025)), scale=(1.55, 0.55, 0.52), rot=(0, -s * 0.28, -s * 0.22), seg=14, ring=10)
    mk_crystal("nyx_third_eye", 0.024, 0.072, m_eye, loc=hc + Vector((0.0, 0.202, 0.082)), rot=(-0.12, 0, 0), sides=4)

    # --- 4. Billowing Tattered Amethyst Shadow Scarf & Split Assassin Coat-Tails ---
    mk_torus("scarf_wrap_1", (0.0, 0.15, 1.91), 0.20, 0.062, m_silk, rot=(0.20, 0, 0), seg=32, rseg=10, tint_fn=silk_tint)
    mk_torus("scarf_wrap_2", (0.0, 0.14, 1.85), 0.22, 0.054, m_silk, rot=(0.25, 0.08, 0), seg=32, rseg=10, tint_fn=silk_tint)
    # Billowing tattered shadow scarf whipping dramatically to the right/back
    mk_cape("scarf_tail_1", (0.14, 0.04, 1.88), 0.22, 0.34, 0.96, 0.52, m_silk, folds=5, tatter=0.14, thick=0.018, seed=1.9, tint_fn=silk_tint, nx=28, nz=20, sweep_x=0.46)
    mk_cape("scarf_tail_2", (-0.12, 0.02, 1.86), 0.20, 0.28, 0.88, 0.38, m_silk, folds=4, tatter=0.14, thick=0.018, seed=4.2, tint_fn=silk_tint, nx=22, nz=18, sweep_x=-0.18)
    # Tattered split shadow coat-tails sweeping behind thighs
    mk_cape("coattail_back", (0.0, -0.16, 1.18), 0.44, 0.78, 0.88, 0.30, m_silk, folds=7, tatter=0.14, thick=0.020, seed=6.3, tint_fn=silk_tint, nx=32, nz=22)
    for s in (-1, 1):
        mk_cape(f"coattail_flank_{s}", (s * 0.24, 0.04, 1.18), 0.24, 0.38, 0.76, 0.14, m_leather, folds=3, tatter=0.12, thick=0.020, seed=2.7 + s, nx=18, nz=14, sweep_x=s * 0.22)

    # --- 5. Twin Curved Glowing Amethyst-Crimson Shadow Daggers / Kamas ---
    # Left dagger raised diagonally upward-right across chest
    l_p0, l_p1 = wr_l + Vector((-0.08, -0.04, -0.06)), wr_l + Vector((0.44, 0.34, 0.44))
    mk_limb("dag_l_hilt", l_p0, wr_l + Vector((0.04, 0.04, 0.04)), 0.024, 0.028, m_leather, seg=14, rings=4)
    mk_box("dag_l_guard", 0.14, 0.04, 0.04, m_obs, loc=wr_l + Vector((0.06, 0.06, 0.06)), rot=(0.4, -0.6, 0.5), bevel=0.2, segs=2)
    mk_blade("dag_l_blade", wr_l + Vector((0.06, 0.06, 0.06)), l_p1, 0.072, 0.016, m_blade, curve=0.11, hook=0.05, steps=14)

    # Right dagger swept low and outward-right
    r_p0, r_p1 = wr_r + Vector((-0.06, -0.04, 0.06)), wr_r + Vector((0.52, 0.28, -0.26))
    mk_limb("dag_r_hilt", r_p0, wr_r + Vector((0.05, 0.03, -0.02)), 0.024, 0.028, m_leather, seg=14, rings=4)
    mk_box("dag_r_guard", 0.14, 0.04, 0.04, m_obs, loc=wr_r + Vector((0.07, 0.04, -0.03)), rot=(-0.3, 0.4, -0.4), bevel=0.2, segs=2)
    mk_blade("dag_r_blade", wr_r + Vector((0.07, 0.04, -0.03)), r_p1, 0.072, 0.016, m_blade, curve=-0.11, hook=0.05, steps=14)

    # --- 6. Four Orbiting Spectral Violet Soul Wisps ---
    wisp_coords = [
        (-0.68, 0.18, 2.18, 0.075),
        (0.64, 0.22, 2.26, 0.082),
        (-0.74, 0.28, 1.32, 0.070),
        (0.76, 0.16, 1.48, 0.076),
    ]
    for idx, (wx, wy, wz, wr) in enumerate(wisp_coords):
        mk_sphere(f"wisp_core_{idx}", wr * 0.72, m_eye, loc=(wx, wy, wz), seg=18, ring=12)
        mk_tube(f"wisp_tail_{idx}", [
            ((wx, wy, wz - wr * 0.3), wr * 0.65),
            ((wx + (0.04 if idx % 2 == 0 else -0.04), wy - 0.04, wz + wr * 1.4), wr * 0.38),
            ((wx - (0.03 if idx % 2 == 0 else -0.03), wy - 0.08, wz + wr * 2.9), wr * 0.08),
        ], m_wisp, seg=14, spline_steps=4)

    export_glb("dj_nyxaroth.glb", 2.68)


# ==============================================================================
# 4. SYLVANOK, CŒUR MAUDIT (dj_sylvanok.glb) — 3.00m
# ==============================================================================
def build_dj_sylvanok():
    clear_scene()
    m_bark = make_mat("wood_bark_sylvanok", hex_rgb("#423326"), rough=0.86, tex_kind="wood", nrm_str=1.95)
    m_bark_dk = make_mat("wood_heart_sylvanok", hex_rgb("#221913"), rough=0.90, tex_kind="wood", nrm_str=1.85)
    m_moss = make_mat("moss_sylvanok", hex_rgb("#314b24"), rough=0.88, tex_kind="fur", nrm_str=1.55)
    m_vine = make_mat("vine_emerald_sylvanok", hex_rgb("#24a846"), rough=0.35, emit=hex_rgb("#1ec84e"), emit_str=1.9, tex_kind="wood", nrm_str=1.3)
    m_crys_v = make_mat("crys_violet_sylvanok", hex_rgb("#b048ff"), rough=0.08, metal=0.14, emit=hex_rgb("#9a2eff"), emit_str=4.6, tex_kind="ice", nrm_str=1.2)
    m_crys_e = make_mat("crys_emerald_sylvanok", hex_rgb("#38f084"), rough=0.10, metal=0.12, emit=hex_rgb("#26dc70"), emit_str=3.5, tex_kind="ice", nrm_str=1.1)

    def bark_tint(co, n, tz):
        s = 0.68 + 0.44 * smoothstep(-0.25, 0.85, n.z)
        # mossy green tint on upward-facing shoulders/knees
        moss = smoothstep(0.45, 0.92, n.z) * 0.22
        return (s * (1.0 - moss * 0.4), s * (0.96 + moss * 0.6), s * (0.90 - moss * 0.4))

    # --- 1. Towering Asymmetric Gnarled Treant Body (Metaball UHQ) ---
    elems = []
    # Hunched broad bark torso
    mb_capsule(elems, (-0.36, -0.04, 1.88), (0.42, -0.02, 1.96), 0.25, 0.28, 7)
    mb_capsule(elems, (0.0, -0.08, 1.18), (0.0, -0.04, 2.04), 0.26, 0.32, 8)
    mb_capsule(elems, (0.0, -0.22, 1.38), (0.0, -0.20, 2.06), 0.20, 0.24, 6)
    # Thick root-trunk legs
    mb_capsule(elems, (-0.26, 0.0, 1.16), (-0.32, 0.08, 0.64), 0.19, 0.16, 6)
    mb_capsule(elems, (-0.32, 0.08, 0.64), (-0.34, 0.02, 0.16), 0.17, 0.16, 6)
    mb_capsule(elems, (0.26, -0.04, 1.16), (0.34, 0.04, 0.64), 0.19, 0.16, 6)
    mb_capsule(elems, (0.34, 0.04, 0.64), (0.36, -0.04, 0.16), 0.17, 0.16, 6)
    # Asymmetric arms: RIGHT arm is a colossal overgrown gnarled claw-arm; LEFT arm is leaner & jagged
    # Right giant claw-arm
    mb_capsule(elems, (0.46, -0.02, 1.94), (0.72, 0.10, 1.44), 0.20, 0.19, 6)
    mb_capsule(elems, (0.72, 0.10, 1.44), (0.68, 0.28, 0.88), 0.22, 0.17, 6)
    # Left leaner treant arm
    mb_capsule(elems, (-0.44, -0.04, 1.88), (-0.64, 0.06, 1.42), 0.15, 0.13, 6)
    mb_capsule(elems, (-0.64, 0.06, 1.42), (-0.58, 0.22, 0.96), 0.14, 0.11, 6)
    # Hollow chest cavity for the corrupted heart crystal
    elems.append({"co": (0.0, 0.28, 1.66), "r": 0.34, "neg": True})
    mk_metaball("sylvanok_body", elems, m_bark, resolution=0.032, displace=0.034, disp_freq=8.5, seed=7.3, tint_fn=bark_tint, bark_streaks=True)

    # --- 2. Grasping Clawed Root-Feet (Splayed Roots Gripping Ground at Z=0) ---
    for s, fx, fy in ((-1, -0.34, 0.02), (1, 0.36, -0.04)):
        for k, ang in enumerate((-0.75, -0.25, 0.28, 0.82, 2.65)):
            a = ang * s + (0.0 if s > 0 else 0.0)
            dx = math.sin(a) * 0.32
            dy = math.cos(a) * 0.34
            mk_tube(f"root_foot_{s}_{k}", [
                ((fx + dx * 0.15, fy + dy * 0.15, 0.26), 0.068),
                ((fx + dx * 0.65, fy + dy * 0.65, 0.10), 0.048),
                ((fx + dx, fy + dy, 0.02), 0.018),
            ], m_bark, seg=14, ridge=0.08, spline_steps=3, tint_fn=bark_tint)

    # --- 3. Split Wooden Rib-Trunk & Pulsing Violet-Emerald Corrupted Heart Crystal ---
    mk_sphere("heart_cavity_dk", 0.22, m_bark_dk, loc=(0.0, 0.04, 1.66), scale=(1.05, 0.72, 1.25), seg=20, ring=14)
    # Central pulsing violet crystal heart + radial crystal shards
    mk_crystal("heart_crys_main", 0.14, 0.38, m_crys_v, loc=(0.0, 0.18, 1.66), rot=(0.12, 0.06, 0.2), sides=6)
    for idx, (ox, oz, rx, ry, h_c) in enumerate((
        (-0.08, 0.08, 0.22, -0.45, 0.24),
        (0.09, 0.07, 0.18, 0.48, 0.25),
        (-0.07, -0.10, -0.25, -0.38, 0.22),
        (0.08, -0.09, -0.20, 0.42, 0.21),
    )):
        mk_crystal(f"heart_shard_{idx}", 0.068, h_c, m_crys_v, loc=(ox, 0.20, 1.66 + oz), rot=(rx, ry, idx), sides=6)
    # 5 pairs of curved gnarled wooden ribs arching over the heart
    for s in (-1, 1):
        for k in range(5):
            zk = 1.44 + k * 0.11
            arc_r = 0.26 + math.sin(k * 0.65) * 0.06
            mk_tube(f"wood_rib_{s}_{k}", [
                ((s * 0.28, 0.02, zk + 0.04), 0.042),
                ((s * arc_r, 0.20, zk + 0.02), 0.034),
                ((s * 0.11, 0.27, zk - 0.02), 0.022),
            ], m_bark, seg=12, ridge=0.08, spline_steps=3, tint_fn=bark_tint)

    # --- 4. Glowing Emerald Thorny Vines Wrapping Torso & Limbs ---
    mk_tube("vine_chest_1", [(-0.26, 0.14, 1.38), (-0.12, 0.28, 1.56), (0.14, 0.28, 1.76), (0.30, 0.14, 1.92)], m_vine, seg=10, spline_steps=4)
    mk_tube("vine_chest_2", [(0.24, 0.14, 1.40), (0.08, 0.29, 1.62), (-0.16, 0.27, 1.82), (-0.30, 0.12, 1.96)], m_vine, seg=10, spline_steps=4)
    mk_tube("vine_arm_r", [(0.56, 0.16, 1.72), (0.78, 0.20, 1.46), (0.58, 0.28, 1.18), (0.76, 0.34, 0.94)], m_vine, seg=10, spline_steps=4)
    mk_tube("vine_leg_l", [(-0.22, 0.14, 1.04), (-0.42, 0.18, 0.72), (-0.24, 0.16, 0.42), (-0.42, 0.10, 0.18)], m_vine, seg=10, spline_steps=4)

    # --- 5. Giant Gnarled Claw-Hands & Bark Forearm Spikes ---
    # Right giant crusher hand (4 huge hooked wooden claws)
    for fi, ang in enumerate((-0.42, -0.14, 0.16, 0.44)):
        p0 = Vector((0.68 + ang * 0.14, 0.28 + abs(ang) * 0.05, 0.88))
        p1 = p0 + Vector((ang * 0.16 - 0.06, 0.14, -0.22))
        p2 = p1 + Vector((-0.14, 0.06, -0.18))
        mk_tube(f"claw_r_{fi}", [(p0, 0.048), (p1, 0.032), (p2, 0.010)], m_bark, seg=12, ridge=0.06, spline_steps=3)
    # Bark spikes along right forearm
    for k in range(4):
        mk_crystal(f"arm_sp_r_{k}", 0.048, 0.22, m_bark, loc=(0.82, 0.12 + k * 0.04, 1.42 - k * 0.14), rot=(0.2, 1.1, 0), sides=5)
    # Left leaner hand (3 jagged root-claws)
    for fi, ang in enumerate((-0.32, 0.0, 0.32)):
        p0 = Vector((-0.58 + ang * 0.10, 0.22, 0.96))
        p1 = p0 + Vector((ang * 0.12 + 0.05, 0.10, -0.18))
        p2 = p1 + Vector((0.08, 0.04, -0.14))
        mk_tube(f"claw_l_{fi}", [(p0, 0.036), (p1, 0.024), (p2, 0.008)], m_bark, seg=10, ridge=0.06, spline_steps=3)

    # --- 6. Carved Dead-Wood Bark Face & Glowing Violet Eyes ---
    hc = Vector((0.0, 0.08, 2.24))
    mk_sphere("head_wood", 0.19, m_bark, loc=hc, scale=(0.86, 0.96, 1.24), sculpt=0.14, freq=8.0, seed=4.4, seg=26, ring=16, tint_fn=bark_tint)
    # Carved brow ridges & jagged root-beard
    for s in (-1, 1):
        mk_tube(f"brow_wood_{s}", [(0.0, 0.24, 2.30), (s * 0.11, 0.25, 2.34), (s * 0.18, 0.18, 2.30)], m_bark, seg=10)
        mk_sphere(f"eye_syl_{s}", 0.032, m_crys_v, loc=hc + Vector((s * 0.068, 0.175, 0.03)), scale=(1.3, 0.7, 0.72), seg=14, ring=10)
    # Jagged wooden beard fangs
    for k in range(-2, 3):
        mk_crystal(f"beard_root_{k}", 0.028, 0.16 - abs(k) * 0.02, m_bark, loc=(k * 0.036, 0.21, 2.02), rot=(math.pi + 0.15, 0, 0), sides=5)

    # --- 7. Colossal Branching Antler Canopy + Violet/Emerald Crystals & Cursed Blossoms ---
    for s in (-1, 1):
        # Main sweeping antler branch
        b_main = [
            (s * 0.10, 0.06, 2.38),
            (s * 0.34, 0.02, 2.58),
            (s * 0.64, -0.02, 2.74),
            (s * 0.84, 0.02, 2.98),
        ]
        mk_tube(f"antler_main_{s}", [(p, 0.072 - i * 0.015) for i, p in enumerate(b_main)], m_bark, seg=20, ridge=0.07, sub=1, spline_steps=4, tint_fn=bark_tint)
        # Inner tall fork
        b_fork1 = [
            (s * 0.34, 0.02, 2.58),
            (s * 0.36, 0.06, 2.86),
            (s * 0.28, 0.08, 3.08),
        ]
        mk_tube(f"antler_f1_{s}", [(p, 0.048 - i * 0.014) for i, p in enumerate(b_fork1)], m_bark, seg=18, ridge=0.06, sub=1, spline_steps=3)
        # Outer sweeping fork
        b_fork2 = [
            (s * 0.62, -0.02, 2.72),
            (s * 0.88, -0.04, 2.66),
            (s * 1.02, 0.00, 2.82),
        ]
        mk_tube(f"antler_f2_{s}", [(p, 0.042 - i * 0.012) for i, p in enumerate(b_fork2)], m_bark, seg=16, ridge=0.06, sub=1, spline_steps=3)
        # Shoulder crystal clusters (violet + emerald)
        for ci, (cx, cy, cz, cr, ch, mat_c) in enumerate((
            (s * 0.44, 0.02, 2.12, 0.075, 0.28, m_crys_v),
            (s * 0.56, -0.04, 2.08, 0.062, 0.24, m_crys_v),
            (s * 0.36, -0.08, 2.16, 0.052, 0.20, m_crys_e),
        )):
            mk_crystal(f"sh_crys_{s}_{ci}", cr, ch, mat_c, loc=(cx, cy, cz), rot=(0.15, s * (0.3 + ci * 0.2), ci), sides=6)
        # Glowing cursed blossoms & crystal buds on antler canopy
        mk_blossom(f"blossom_1_{s}", (s * 0.64, 0.04, 2.76), (s * 0.2, 0.8, 0.5), 0.11, m_crys_v, m_crys_e, petals=6)
        mk_blossom(f"blossom_2_{s}", (s * 0.38, 0.08, 2.88), (s * 0.1, 0.8, 0.6), 0.095, m_crys_v, m_crys_e, petals=6)
        mk_crystal(f"tip_em_{s}", 0.042, 0.14, m_crys_e, loc=(s * 0.84, 0.03, 3.00), rot=(0.1, s * 0.25, 0), sides=5)
        mk_crystal(f"tip_vio_{s}", 0.038, 0.13, m_crys_v, loc=(s * 1.02, 0.02, 2.84), rot=(0.1, s * 0.45, 0), sides=5)

    export_glb("dj_sylvanok.glb", 3.00)


# ==============================================================================
# 5. ABYSMALIS, EMPEREUR DU DONJON (dj_abysmalis.glb) — 3.15m
# ==============================================================================
def build_dj_abysmalis():
    clear_scene()
    m_scale = make_mat("scale_obsidian_abys", hex_rgb("#1c1b22"), rough=0.46, metal=0.22, tex_kind="skin", nrm_str=1.7)
    m_plate = make_mat("plate_imperial_abys", hex_rgb("#18171f"), rough=0.26, metal=0.78, tex_kind="metal", nrm_str=1.35)
    m_gold = make_mat("gold_imperial_abys", hex_rgb("#d6a84c"), rough=0.22, metal=0.82, tex_kind="metal", nrm_str=1.25)
    m_crimson = make_mat("cloth_crimson_wing", hex_rgb("#6e1318"), rough=0.60, tex_kind="cloth", nrm_str=1.45)
    m_glow_red = make_mat("glow_crimson_abys", hex_rgb("#ff3222"), rough=0.06, emit=hex_rgb("#ff2618"), emit_str=5.4)
    m_glow_gold = make_mat("glow_gold_abys", hex_rgb("#ffc038"), rough=0.06, emit=hex_rgb("#ffaa18"), emit_str=5.6)
    m_eclipse = make_mat("eclipse_core_abys", hex_rgb("#050408"), rough=0.95)

    def wing_tint(co, n, tz):
        s = 0.68 + 0.40 * smoothstep(-0.2, 0.85, n.z)
        # darker obsidian near wing bones, richer crimson toward trailing edges
        edge = smoothstep(0.3, 1.2, abs(co.x))
        return (s * (1.0 + 0.18 * edge), s * 0.88, s * 0.88)

    # --- 1. Supreme Upright Bipedal Humanoid-Draconic Body & Imperial Plate Armor ---
    # Armored draconic legs & clawed imperial sabatons (grounded firmly at Z=0)
    for s in (-1, 1):
        hip = Vector((s * 0.22, 0.0, 1.18))
        knee = Vector((s * 0.26, 0.08, 0.66))
        ankle = Vector((s * 0.27, -0.02, 0.16))
        mk_limb(f"abys_thigh_{s}", hip, knee, 0.165, 0.132, m_plate, seg=28, rings=10, bulge=0.14, sub=1)
        mk_limb(f"abys_shin_{s}", knee, ankle, 0.128, 0.092, m_plate, seg=28, rings=10, bulge=0.12, sub=1)
        # Gold-trimmed angular knee cop
        mk_box(f"abys_knee_{s}", 0.17, 0.14, 0.20, m_plate, loc=knee + Vector((0, 0.10, 0.02)), rot=(-0.15, 0, -s * 0.12), bevel=0.22, segs=2, arch_y=0.05)
        mk_box(f"abys_knee_g_{s}", 0.18, 0.05, 0.04, m_gold, loc=knee + Vector((0, 0.17, 0.09)), rot=(-0.15, 0, -s * 0.12), bevel=0.18, segs=1)
        # Armored draconic clawed foot (3 forward claws + armored instep)
        mk_box(f"abys_foot_{s}", 0.18, 0.26, 0.11, m_plate, loc=(s * 0.27, 0.06, 0.065), rot=(0, 0, -s * 0.12), bevel=0.24, segs=2)
        for ci, cx in enumerate((-0.065, 0.0, 0.065)):
            mk_crystal(f"abys_fclaw_{s}_{ci}", 0.028, 0.15, m_gold, loc=(s * 0.27 + cx, 0.24, 0.045), rot=(math.pi * 0.48, 0, -s * 0.12), sides=5)

    # Sculpted imperial armored torso (Heroic V-taper)
    torso_secs = [
        ((0.0, 0.0, 1.14), 0.23, 0.18, None, 0.02),
        ((0.0, 0.0, 1.38), 0.21, 0.17, None, 0.03),
        ((0.0, 0.02, 1.68), 0.30, 0.23, None, 0.06),
        ((0.0, 0.02, 1.98), 0.36, 0.25, None, 0.05),
        ((0.0, 0.0, 2.12), 0.22, 0.18, None, 0.02),
    ]
    mk_loft("abys_cuirass", torso_secs, m_plate, seg=36, cap_ends=True, sub=1)
    # Ornate gilded chest filigree ribs, collar & central crimson gem
    for dz, rw in ((1.92, 0.34), (1.72, 0.29), (1.50, 0.23)):
        mk_torus(f"chest_gold_{dz:.2f}", (0.0, 0.04, dz), rw, 0.022, m_gold, rot=(0.12, 0, 0), seg=32, rseg=8, arc=math.pi * 0.95)
    mk_crystal("chest_crimson_gem", 0.052, 0.14, m_glow_red, loc=(0.0, 0.27, 1.84), rot=(0.15, 0, 0), sides=6)
    # Imperial gold belt, crimson royal tabard & layered armored tassets
    mk_torus("abys_belt", (0.0, 0.0, 1.24), 0.26, 0.044, m_gold, seg=34, rseg=10)
    mk_crystal("belt_crimson_gem", 0.046, 0.12, m_glow_red, loc=(0.0, 0.28, 1.24), sides=6)
    mk_cape("abys_tabard", (0.0, 0.24, 1.20), 0.24, 0.20, 0.78, -0.04, m_crimson, folds=3, tatter=0.05, thick=0.022, seed=1.1, nx=14, nz=10)
    for s in (-1, 1):
        for k in range(2):
            mk_box(f"abys_tasset_{s}_{k}", 0.16, 0.24, 0.26, m_plate,
                   loc=(s * (0.28 + k * 0.03), 0.06 - k * 0.10, 1.04 - k * 0.08),
                   rot=(0.06, s * 0.22, s * 0.16), bevel=0.18, segs=2)

    # --- 2. Grand Imperial Pauldrons & Commanding Armored Arms ---
    for s in (-1, 1):
        sh = Vector((s * 0.44, 0.0, 2.02))
        el = Vector((s * 0.56, 0.06, 1.62))
        wr = Vector((s * 0.64, 0.24, 1.34))
        # Domed obsidian & gold pauldron with upward imperial spike
        mk_sphere(f"abys_pauld_{s}", 0.22, m_plate, loc=sh + Vector((s * 0.04, 0, 0.04)), scale=(1.15, 1.02, 0.82), seg=26, ring=14)
        mk_torus(f"abys_pauld_g_{s}", sh + Vector((s * 0.04, 0, -0.02)), 0.23, 0.024, m_gold, rot=(0.08, s * 0.22, 0), seg=28, rseg=8)
        mk_crystal(f"abys_pauld_sp_{s}", 0.046, 0.24, m_gold, loc=sh + Vector((s * 0.20, 0.0, 0.18)), rot=(0.0, s * 0.55, 0), sides=6)
        # Arms & armored gauntlets
        mk_limb(f"abys_uarm_{s}", sh, el, 0.115, 0.095, m_scale, seg=26, rings=9, bulge=0.12, sub=1)
        mk_limb(f"abys_farm_{s}", el, wr, 0.098, 0.075, m_plate, seg=26, rings=9, bulge=0.10, sub=1)
        mk_box(f"abys_hand_{s}", 0.10, 0.12, 0.08, m_plate, loc=wr, bevel=0.26, segs=2)
        for fi in range(4):
            fx = (fi - 1.5) * 0.026
            mk_crystal(f"abys_claw_{s}_{fi}", 0.016, 0.095, m_gold, loc=wr + Vector((s * 0.03 + fx, 0.08, -0.05)), rot=(math.pi * 0.72, 0, 0), sides=5)

    # --- 3. Spiked Obsidian Draconic Tail ---
    tail_pts = [
        ((0.0, -0.18, 1.18), 0.145),
        ((0.04, -0.44, 0.92), 0.115),
        ((0.16, -0.76, 0.62), 0.086),
        ((0.36, -1.04, 0.36), 0.058),
        ((0.62, -1.18, 0.22), 0.026),
    ]
    mk_tube("abys_tail", tail_pts, m_scale, seg=24, ridge=0.06, sub=1, spline_steps=4)
    for k in range(6):
        t = (k + 1) / 7.0
        p0 = Vector(tail_pts[min(3, int(t * 4))][0]).lerp(Vector(tail_pts[min(4, int(t * 4) + 1)][0]), (t * 4) % 1.0)
        mk_crystal(f"tail_sp_{k}", 0.026, 0.13 - k * 0.012, m_gold, loc=p0 + Vector((0, -0.02, 0.08)), rot=(-0.45, 0.15, 0), sides=5)

    # --- 4. Regal Sculpted Horned Obsidian Dragon-Emperor Head & Floating Shattered Crown ---
    mk_limb("abys_neck", (0.0, 0.0, 2.08), (0.0, 0.04, 2.34), 0.14, 0.12, m_scale, seg=22, rings=5)
    hc = Vector((0.0, 0.06, 2.44))
    # Sculpted regal draconic cranium & snout
    mk_sphere("abys_skull", 0.165, m_scale, loc=hc, scale=(0.92, 1.18, 0.98), seg=28, ring=18)
    snout_secs = [
        ((0.0, 0.14, 2.44), 0.115, 0.105, (math.pi * 0.5, 0, 0), 0.02),
        ((0.0, 0.26, 2.42), 0.085, 0.075, (math.pi * 0.5, 0, 0), 0.02),
        ((0.0, 0.36, 2.41), 0.055, 0.048, (math.pi * 0.5, 0, 0), 0.01),
    ]
    mk_loft("abys_snout", snout_secs, m_scale, seg=22, cap_ends=True)
    # Lower jaw & fine fangs
    mk_box("abys_jaw", 0.11, 0.24, 0.055, m_scale, loc=(0.0, 0.22, 2.34), rot=(0.12, 0, 0), bevel=0.28, segs=2)
    for s in (-1, 1):
        # Blazing golden imperial dragon eyes
        mk_sphere(f"abys_eye_{s}", 0.028, m_glow_gold, loc=(s * 0.078, 0.20, 2.47), scale=(1.2, 0.85, 0.68), seg=14, ring=10)
        # Grand sweeping imperial obsidian horns
        mk_tube(f"abys_horn_main_{s}", [
            ((s * 0.10, 0.04, 2.54), 0.054),
            ((s * 0.24, -0.06, 2.72), 0.042),
            ((s * 0.32, -0.14, 2.94), 0.026),
            ((s * 0.26, -0.16, 3.12), 0.008),
        ], m_scale, seg=18, ridge=0.05, spline_steps=4)
        # Swept cheek/temple crest horns
        mk_tube(f"abys_horn_chk_{s}", [
            ((s * 0.14, 0.06, 2.44), 0.034),
            ((s * 0.28, -0.04, 2.52), 0.022),
            ((s * 0.36, -0.10, 2.60), 0.008),
        ], m_scale, seg=14, ridge=0.04, spline_steps=3)

    # Shattered Floating Crimson-Gold Cosmic Crown above head
    crown_z = 2.76
    for seg_i in range(5):
        a0 = seg_i * (2.0 * math.pi / 5.0) + 0.12
        a1 = a0 + 0.92
        am = (a0 + a1) * 0.5
        # Floating golden crown arc fragment
        mk_torus(f"crown_frag_{seg_i}", (0.0, 0.06, crown_z + (seg_i % 2) * 0.025), 0.19, 0.018, m_gold, rot=(0.0, 0.0, a0), seg=12, rseg=8, arc=(a1 - a0))
        # Pointed crown spire + crimson shatter gem
        mk_crystal(f"crown_spire_{seg_i}", 0.026, 0.15 if seg_i == 0 else 0.11, m_gold,
                   loc=(math.cos(am) * 0.19, 0.06 + math.sin(am) * 0.19, crown_z + 0.07), sides=5)
        mk_crystal(f"crown_gem_{seg_i}", 0.018, 0.06, m_glow_red,
                   loc=(math.cos(a1 + 0.14) * 0.19, 0.06 + math.sin(a1 + 0.14) * 0.19, crown_z + 0.01), sides=4)

    # --- 5. Dual Eclipsed Crimson-Gold Halo Behind Head ---
    halo_c = Vector((0.0, -0.16, 2.54))
    mk_cyl("eclipse_disc", 0.34, 0.34, 0.024, m_eclipse, loc=halo_c, rot=(math.pi * 0.5, 0, 0), seg=44, rings=2)
    mk_torus("eclipse_corona_in", halo_c, 0.355, 0.028, m_glow_gold, rot=(math.pi * 0.5, 0, 0), seg=48, rseg=10)
    mk_torus("eclipse_corona_out", halo_c + Vector((0, -0.01, 0)), 0.39, 0.022, m_glow_red, rot=(math.pi * 0.5, 0, 0), seg=48, rseg=10)
    for i in range(12):
        a = 2.0 * math.pi * i / 12.0
        p0 = halo_c + Vector((math.cos(a) * 0.38, -0.01, math.sin(a) * 0.38))
        p1 = halo_c + Vector((math.cos(a) * 0.50, -0.01, math.sin(a) * 0.50))
        mk_blade(f"eclipse_ray_{i}", p0, p1, 0.028, 0.010, m_glow_red, steps=4)

    # --- 6. FOUR Massive Tattered Regal Obsidian-Crimson Wings Fanned Behind ---
    for s in (-1, 1):
        # UPPER GRAND WINGS
        w_root = Vector((s * 0.16, -0.22, 1.98))
        w_elbow = Vector((s * 0.56, -0.34, 2.38))
        w_wrist = Vector((s * 0.96, -0.28, 2.86))
        w_tip1 = Vector((s * 1.44, -0.20, 2.94))
        w_tip2 = Vector((s * 1.38, -0.26, 2.32))
        w_tip3 = Vector((s * 1.12, -0.30, 1.72))
        w_tip4 = Vector((s * 0.68, -0.30, 1.38))
        # Wing arm & spiked thumb claw
        mk_tube(f"uwing_arm_{s}", [(w_root, 0.068), (w_elbow, 0.056), (w_wrist, 0.044)], m_scale, seg=16, spline_steps=3)
        mk_crystal(f"uwing_thumb_{s}", 0.036, 0.18, m_gold, loc=w_wrist + Vector((0, 0.04, 0.10)), rot=(0.25, -s * 0.2, 0), sides=5)
        # 4 long curved wing-finger spars
        for fi, tip in enumerate((w_tip1, w_tip2, w_tip3, w_tip4)):
            mid = w_wrist.lerp(tip, 0.5) + Vector((s * 0.05, 0.04, 0.05))
            mk_tube(f"uwing_spar_{s}_{fi}", [(w_wrist, 0.032 - fi * 0.004), (mid, 0.022), (tip, 0.010)], m_scale, seg=12, spline_steps=3)
        # 4 sculpted tattered crimson wing membrane panels
        mk_wing_panel(f"uwing_mem1_{s}", [w_wrist, w_tip1], [w_wrist, w_tip2], m_crimson, scallop=0.14, thick=0.016, seed=1.0 + s, tint_fn=wing_tint)
        mk_wing_panel(f"uwing_mem2_{s}", [w_wrist, w_tip2], [w_wrist, w_tip3], m_crimson, scallop=0.16, thick=0.016, seed=2.0 + s, tint_fn=wing_tint)
        mk_wing_panel(f"uwing_mem3_{s}", [w_wrist, w_tip3], [w_wrist, w_tip4], m_crimson, scallop=0.15, thick=0.016, seed=3.0 + s, tint_fn=wing_tint)
        mk_wing_panel(f"uwing_mem4_{s}", [w_elbow, w_tip4], [w_root, Vector((s * 0.26, -0.26, 1.48))], m_crimson, scallop=0.12, thick=0.016, seed=4.0 + s, tint_fn=wing_tint)

        # LOWER SECONDARY WINGS
        lw_root = Vector((s * 0.16, -0.24, 1.66))
        lw_wrist = Vector((s * 0.68, -0.34, 1.62))
        lw_t1 = Vector((s * 1.18, -0.28, 1.56))
        lw_t2 = Vector((s * 1.04, -0.32, 1.10))
        lw_t3 = Vector((s * 0.62, -0.30, 0.92))
        mk_tube(f"lwing_arm_{s}", [(lw_root, 0.048), (lw_wrist, 0.032)], m_scale, seg=14, spline_steps=2)
        for fi, tip in enumerate((lw_t1, lw_t2, lw_t3)):
            mk_tube(f"lwing_spar_{s}_{fi}", [(lw_wrist, 0.022), (tip, 0.009)], m_scale, seg=10, spline_steps=2)
        mk_wing_panel(f"lwing_mem1_{s}", [lw_wrist, lw_t1], [lw_wrist, lw_t2], m_crimson, scallop=0.11, thick=0.014, seed=5.0 + s, tint_fn=wing_tint)
        mk_wing_panel(f"lwing_mem2_{s}", [lw_wrist, lw_t2], [lw_wrist, lw_t3], m_crimson, scallop=0.10, thick=0.014, seed=6.0 + s, tint_fn=wing_tint)

    # --- 7. Four Floating Imperial Crimson Energy Blades Flanking the Emperor ---
    for s in (-1, 1):
        for bi, (bx, by, bz, tilt_y) in enumerate((
            (s * 0.86, 0.12, 1.44, s * 0.34),
            (s * 1.06, 0.02, 1.24, s * 0.52),
        )):
            p_base = Vector((bx, by, bz))
            dir_v = Vector((math.sin(tilt_y), 0.12, -math.cos(tilt_y))).normalized()
            p_tip = p_base + dir_v * 0.64
            p_hilt = p_base - dir_v * 0.16
            mk_limb(f"fblade_hilt_{s}_{bi}", p_hilt, p_base, 0.018, 0.022, m_gold, seg=12, rings=3)
            q_b = Vector((0, 0, -1)).rotation_difference(dir_v).to_euler()
            mk_box(f"fblade_guard_{s}_{bi}", 0.16, 0.045, 0.045, m_gold, loc=p_base, rot=q_b, bevel=0.2, segs=2)
            mk_blade(f"fblade_ener_{s}_{bi}", p_base, p_tip, 0.056, 0.016, m_glow_red, steps=10)

    export_glb("dj_abysmalis.glb", 3.15)


BUILDERS = {
    "dj_vulkrag": build_dj_vulkrag,
    "dj_chronovex": build_dj_chronovex,
    "dj_nyxaroth": build_dj_nyxaroth,
    "dj_sylvanok": build_dj_sylvanok,
    "dj_abysmalis": build_dj_abysmalis,
}


def main():
    argv = sys.argv
    targets = argv[argv.index("--") + 1:] if "--" in argv else list(BUILDERS.keys())
    for t in targets:
        if t in BUILDERS:
            print(f"\n=== Building {t} ===")
            BUILDERS[t]()
        else:
            print(f"[WARN] Unknown target: {t}")


if __name__ == "__main__":
    main()
