# -*- coding: utf-8 -*-
"""Générateur Blender 5.3 UHQ V5 PBR 1024×1024 (Normal + Roughness + Cavity AO + UV tri-planaires) :
Donjon Boss Lot 1 — 5 Boss de Donjon Ultra-Haute Qualité (25k–50k polys chacun) :
  1. dj_valkor.glb    — Valkor, Roi des Catacombes (Roi-Liche Squelettique, H=2.85m)
  2. dj_glaciaris.glb — Glaciaris, Sentinelle du Puits (Scolopendre Abyssal de Glace, H=2.90m)
  3. dj_malefor.glb   — Inquisiteur Maléfor (Maître Épéiste Gothique, H=2.78m)
  4. dj_thalassor.glb — Thalassor, Hydre des Profondeurs (Hydre Marine à 3 Têtes, H=2.95m)
  5. dj_mycora.glb    — Mycora, Reine des Spores (Reine Araignée-Fongique, H=2.65m)

Pipeline V5 PBR strict :
  - tex_pbr_10/{fur,skin,wood,stone,ice,cloth,metal}_{nrm,rgh}.png
  - Un seul ShaderNodeMix(MULTIPLY) : BaseColor * VertexColor 'Col'
  - IMG_CACHE.clear() dans clear_scene()
  - Tri-planar UVs, face +Y dans Blender -> -Y après rot_z=pi -> +Z en glTF, pieds à Z=0
  - export_image_format="JPEG", export_image_quality=88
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
        elif any(k in nl for k in ("skin", "scale", "flesh", "sinew", "hydra", "belly")):
            tex_kind = "skin"
        elif any(k in nl for k in ("wood", "bark", "haft", "root", "stalk")):
            tex_kind = "wood"
        elif any(k in nl for k in ("stone", "coral", "bone", "horn", "chitin", "skull")):
            tex_kind = "stone"
        elif any(k in nl for k in ("ice", "crys", "glass", "amethyst", "fang", "fin", "gill")):
            tex_kind = "ice"
        elif any(k in nl for k in ("steel", "metal", "gold", "brass", "obs", "armor", "blade", "silver", "iron", "crown", "halo")):
            tex_kind = "metal"
        elif any(k in nl for k in ("cloth", "coat", "robe", "leather", "cape", "cloak", "tabard", "cap")):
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


def paint_cavity(ob, tint_fn=None, ao_min=0.40, ao_max=1.18, seed=1.0, xform=None):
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
            micro = fbm(co.x, co.y, co.z, 20.0, seed) * 0.10
            s = max(0.30, min(1.22, ao_min + (ao_max - ao_min) * (0.28 * tz + 0.72 * nup) + c_val + micro))
            r, g, b = s, s, s
            if tint_fn:
                wco = mw @ co
                wn = (rm @ n).normalized()
                tr, tg, tb = tint_fn(wco, wn, tz)
                r, g, b = r * tr, g * tg, b * tb
            ca.data[li].color = (max(0.0, min(1.0, r)), max(0.0, min(1.0, g)), max(0.0, min(1.0, b)), 1.0)


def add_bm(name, bm, mat, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=True, seed=1.0, tint_fn=None, sub=1, ao_min=0.40, ao_max=1.18):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if sub > 0 and len(bm.faces) < 2200:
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
def mk_sphere(name, r, mat, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), seg=24, ring=16, sculpt=0.0, freq=7.0, seed=1.0, smooth=True, tint_fn=None, sub=0):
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


def mk_cyl(name, r1, r2, h, mat, loc=(0, 0, 0), rot=(0, 0, 0), seg=22, rings=6, bulge=0.0, sculpt=0.0, smooth=True, seed=1.0, sub=0, tint_fn=None):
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


def mk_limb(name, p1, p2, r1, r2, mat, seg=18, rings=6, bulge=0.14, sculpt=0.0, sub=0, tint_fn=None):
    v1, v2 = Vector(p1), Vector(p2)
    dv = v2 - v1
    if dv.length < 1e-4:
        return None
    q = Vector((0, 0, 1)).rotation_difference(dv.normalized())
    return mk_cyl(name, r1, r2, dv.length, mat, loc=(v1 + v2) * 0.5, rot=q.to_euler(), seg=seg, rings=rings, bulge=bulge, sculpt=sculpt, sub=sub, tint_fn=tint_fn)


def mk_crystal(name, r, h, mat, loc=(0, 0, 0), rot=(0, 0, 0), sides=6, sub=0, tint_fn=None, smooth=False):
    bm = bmesh.new()
    top = bm.verts.new((0, 0, h * 0.65))
    bot = bm.verts.new((0, 0, -h * 0.35))
    ring = [bm.verts.new((math.cos(2 * math.pi * i / sides) * r * (0.88 + 0.22 * (i % 2)),
                          math.sin(2 * math.pi * i / sides) * r * (0.88 + 0.22 * (i % 2)), 0)) for i in range(sides)]
    for i in range(sides):
        ni = (i + 1) % sides
        bm.faces.new((ring[i], ring[ni], top))
        bm.faces.new((ring[ni], ring[i], bot))
    return add_bm(name, bm, mat, loc, rot, smooth=smooth, sub=sub, tint_fn=tint_fn)


def mk_cone(name, r_base, h, mat, loc=(0, 0, 0), rot=(0, 0, 0), seg=14, sub=0, smooth=True, tint_fn=None):
    bm = bmesh.new()
    tip = bm.verts.new((0, 0, h))
    ring = [bm.verts.new((math.cos(2 * math.pi * i / seg) * r_base, math.sin(2 * math.pi * i / seg) * r_base, 0)) for i in range(seg)]
    for i in range(seg):
        ni = (i + 1) % seg
        bm.faces.new((ring[i], ring[ni], tip))
    bm.faces.new(list(reversed(ring)))
    return add_bm(name, bm, mat, loc, rot, smooth=smooth, sub=sub, tint_fn=tint_fn)


def mk_tube(name, pts_r, mat, seg=14, ridge=0.0, sub=0, smooth_spline=True, tint_fn=None, smooth=True, spline_steps=3):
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
        rings.append([bm.verts.new(p + (side * math.cos(2 * math.pi * i / seg) + up2 * math.sin(2 * math.pi * i / seg)) * max(0.003, r)) for i in range(seg)])
    for j in range(n - 1):
        for i in range(seg):
            ni = (i + 1) % seg
            bm.faces.new((rings[j][i], rings[j][ni], rings[j+1][ni], rings[j+1][i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return add_bm(name, bm, mat, smooth=smooth, sub=sub, tint_fn=tint_fn)


def mk_torus(name, center, major, minor, mat, rot=(0, 0, 0), seg=28, rseg=10, sub=0, arc=2.0 * math.pi, tint_fn=None):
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


def mk_robe(name, r_top, r_bot, h, z_mid, mat, seg=36, folds=9, tatter=0.11, seed=1.0, sub=1, tint_fn=None, thick=0.022, y_scale=0.88, y_shift=0.0, front_split=0.0):
    bm = bmesh.new()
    rings = []
    n_rings = 14
    for j in range(n_rings + 1):
        t = j / float(n_rings)
        z = z_mid + h * (0.5 - t)
        r = r_top * (1.0 - t) + r_bot * t
        rv = []
        for i in range(seg + (1 if front_split > 0 else 0)):
            if front_split > 0:
                # Angle from pi/2 + front_split to 2*pi + pi/2 - front_split (open in front +Y!)
                a0 = math.pi * 0.5 + front_split * (0.35 + 0.65 * t)
                a1 = math.pi * 2.5 - front_split * (0.35 + 0.65 * t)
                a = a0 + (a1 - a0) * (i / float(seg))
            else:
                a = 2.0 * math.pi * i / seg
            fold = 1.0 + math.sin(a * folds + seed) * 0.11 * (t ** 0.85) + math.cos(a * (folds * 2 + 1) - t * 3.5) * 0.035 * t
            dz = -abs(math.sin(a * 5.0 + seed * 2.0)) * tatter * (t ** 2)
            rv.append(bm.verts.new((math.cos(a) * r * fold, math.sin(a) * r * fold * y_scale + y_shift * (t ** 1.4), z + dz)))
        rings.append(rv)
    for j in range(n_rings):
        for i in range(seg):
            ni = (i + 1) % seg if front_split <= 0 else (i + 1)
            bm.faces.new((rings[j][i], rings[j][ni], rings[j+1][ni], rings[j+1][i]))
    if thick > 0:
        bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick)
    return add_bm(name, bm, mat, seed=seed, sub=sub, tint_fn=tint_fn)


def mk_cape(name, p_top, w_top, w_bot, h, sweep_back, mat, folds=8, tatter=0.12, thick=0.024, seed=2.0, tint_fn=None, sub=1):
    pt = Vector(p_top)
    bm = bmesh.new()
    nx, nz = 22, 16
    grid = []
    for j in range(nz + 1):
        tz = j / float(nz)
        w = w_top * (1.0 - tz) + w_bot * tz
        z = pt.z - h * tz
        y_base = pt.y - sweep_back * (tz ** 1.25)
        row = []
        for i in range(nx + 1):
            tx = (i / float(nx)) * 2.0 - 1.0
            arch = (1.0 - tx * tx) * (-0.09 - 0.11 * tz)
            pleat = math.sin(tx * math.pi * folds * 0.5 + seed) * 0.048 * (0.25 + 0.75 * tz)
            dz = -abs(math.sin(tx * 5.2 + seed)) * tatter * (tz ** 1.7)
            row.append(bm.verts.new((pt.x + tx * w * 0.5, y_base + arch + pleat, z + dz)))
        grid.append(row)
    for j in range(nz):
        for i in range(nx):
            bm.faces.new((grid[j][i], grid[j][i+1], grid[j+1][i+1], grid[j+1][i]))
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick)
    return add_bm(name, bm, mat, smooth=True, seed=seed, tint_fn=tint_fn, sub=sub)


def mb_capsule(elems, p1, p2, r1, r2, steps=8):
    v1, v2 = Vector(p1), Vector(p2)
    for i in range(steps + 1):
        t = i / max(1, steps)
        p = v1.lerp(v2, t)
        r = (r1 * (1.0 - t) + r2 * t) * 1.48
        elems.append({"co": (p.x, p.y, p.z), "r": r})


def mk_metaball(name, elems, mat, resolution=0.040, displace=0.015, disp_freq=10.0, seed=1.0, tint_fn=None, ao_min=0.40, ao_max=1.18):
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
            d = (fbm(co.x, co.y, co.z, disp_freq, seed) * 0.78 +
                 fbm(co.x * 2.8, co.y * 2.8, co.z * 2.8, disp_freq * 2.1, seed + 5.0) * 0.28) * displace
            v.co += v.normal * d
    return add_bm(name, bm, mat, seed=seed, tint_fn=tint_fn, sub=0, ao_min=ao_min, ao_max=ao_max)


def mk_loft(name, sections, mat, seg=26, cap_ends=True, smooth=True, seed=1.0, tint_fn=None, sub=0):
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


def mk_blade(name, p_base, p_tip, width, thick, mat, curve=0.0, hook=0.0, steps=12, smooth=False, seed=1.0, tint_fn=None, width_fn=None, flat_normal=None):
    a, b = Vector(p_base), Vector(p_tip)
    d = b - a
    if d.length < 1e-4:
        return None
    z_ax = d.normalized()
    if flat_normal is not None:
        t_ax = Vector(flat_normal).normalized()
        w_ax = t_ax.cross(z_ax)
        if w_ax.length < 1e-4:
            up = Vector((0, 0, 1)) if abs(z_ax.z) < 0.90 else Vector((1, 0, 0))
            w_ax = z_ax.cross(up).normalized()
        else:
            w_ax.normalize()
        t_ax = z_ax.cross(w_ax).normalized()
    else:
        up = Vector((0, 0, 1)) if abs(z_ax.z) < 0.90 else Vector((1, 0, 0))
        w_ax = z_ax.cross(up).normalized()
        t_ax = z_ax.cross(w_ax).normalized()

    bm = bmesh.new()
    rings = []
    for k in range(steps):
        t = k / float(steps)
        w = width * (width_fn(t) if width_fn else (1.0 - 0.58 * (t ** 1.5)) * (0.86 + 0.26 * math.sin(math.pi * t)))
        th = thick * (1.0 - 0.55 * t)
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


def mk_fin_web(name, pts_inner, pts_outer, mat, thick=0.014, seed=1.0, tint_fn=None, sub=1):
    bm = bmesh.new()
    n = min(len(pts_inner), len(pts_outer))
    vi = [bm.verts.new(Vector(p)) for p in pts_inner[:n]]
    vo = [bm.verts.new(Vector(p)) for p in pts_outer[:n]]
    for i in range(n - 1):
        bm.faces.new((vi[i], vo[i], vo[i+1], vi[i+1]))
    if thick > 0:
        bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick)
    return add_bm(name, bm, mat, smooth=True, seed=seed, tint_fn=tint_fn, sub=sub)


def mk_plate_arc(name, center, r, h, arc_ang, thick, mat, rot=(0, 0, 0), seg=18, taper_top=0.88, flare_bot=1.06, seed=1.0, tint_fn=None, sub=1):
    bm = bmesh.new()
    xform = Matrix.Translation(Vector(center)) @ Euler(rot).to_matrix().to_4x4()
    rows = []
    nz = 5
    for j in range(nz + 1):
        tz = j / float(nz)
        z = -h * 0.5 + h * tz
        rr = r * (flare_bot * (1.0 - tz) + taper_top * tz)
        row = []
        for i in range(seg + 1):
            a = -arc_ang * 0.5 + arc_ang * (i / float(seg))
            row.append(bm.verts.new(xform @ Vector((math.sin(a) * rr, math.cos(a) * rr, z))))
        rows.append(row)
    for j in range(nz):
        for i in range(seg):
            bm.faces.new((rows[j][i], rows[j][i+1], rows[j+1][i+1], rows[j+1][i]))
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick)
    return add_bm(name, bm, mat, smooth=True, seed=seed, tint_fn=tint_fn, sub=sub)


def mk_skull_gaunt(prefix, loc, scale, mat_bone, mat_eye, mat_dark, rot=(0, 0, 0), tint_fn=None, jaw_open=0.0):
    """Gaunt, menacing sculpted human skull — ZERO puffy ball cheekbones!
    Deeply sunken pitch-black eye sockets, blazing protruding irises, sharp angular brow ridge,
    dark nasal cavity, gaunt zygomatic arches, and recessed articulated jaw & teeth."""
    c = Vector(loc)
    R = Euler(rot).to_matrix()
    def P(v):
        return c + R @ (Vector(v) * scale)

    # 1) Sculpted elongated cranium (tapered at temples, slightly wider at parietals)
    mk_loft(f"{prefix}_cran", [
        (P((0, -0.04, -0.04)), 0.088 * scale, 0.115 * scale, rot, 0.0),
        (P((0, -0.025, 0.03)), 0.118 * scale, 0.138 * scale, rot, 0.015 * scale),
        (P((0, -0.020, 0.10)), 0.128 * scale, 0.145 * scale, rot, 0.010 * scale),
        (P((0, -0.025, 0.165)), 0.095 * scale, 0.110 * scale, rot, 0.0),
        (P((0, -0.030, 0.195)), 0.035 * scale, 0.042 * scale, rot, 0.0),
    ], mat_bone, seg=22, sub=0, tint_fn=tint_fn)

    # 2) Sharp angular V-shaped brow ridge (menacing scowl!)
    for s in (-1, 1):
        mk_box(f"{prefix}_brow_{s}", 0.098 * scale, 0.056 * scale, 0.032 * scale, mat_bone,
               loc=P((s * 0.046, 0.106, 0.068)),
               rot=(rot[0] + 0.12, rot[1] + s * 0.22, rot[2] - s * 0.20), bevel=0.28, sub=0, tint_fn=tint_fn)
    # Central glabella bridge
    mk_box(f"{prefix}_glab", 0.032 * scale, 0.052 * scale, 0.048 * scale, mat_bone,
           loc=P((0, 0.114, 0.052)), rot=rot, bevel=0.25, sub=0, tint_fn=tint_fn)

    # 3) Deeply sunken pitch-black eye sockets + protruding blazing golden-violet irises
    for s in (-1, 1):
        # Deep dark eye socket cavity
        mk_sphere(f"{prefix}_sock_{s}", 0.042 * scale, mat_dark,
                  loc=P((s * 0.048, 0.096, 0.026)), scale=(1.05, 0.65, 0.92), rot=rot, seg=14, ring=10)
        # Thin sharp lower orbital bone rim & sleek gaunt zygomatic arch (NO puffy spheres!)
        mk_tube(f"{prefix}_orb_{s}", [
            (P((s * 0.016, 0.110, 0.002)), 0.012 * scale),
            (P((s * 0.058, 0.104, -0.008)), 0.014 * scale),
            (P((s * 0.096, 0.072, 0.008)), 0.016 * scale),
            (P((s * 0.108, 0.008, 0.014)), 0.013 * scale),
            (P((s * 0.098, -0.052, 0.010)), 0.011 * scale),
        ], mat_bone, seg=10, sub=0, tint_fn=tint_fn)
        # Blazing glowing iris protruding cleanly inside the pitch-black socket
        mk_sphere(f"{prefix}_eye_{s}", 0.020 * scale, mat_eye,
                  loc=P((s * 0.047, 0.116, 0.026)), scale=(1.0, 0.85, 0.92), seg=12, ring=8)

    # 4) Narrow nasal bridge & dark triangular nasal cavity
    mk_box(f"{prefix}_nbridge", 0.024 * scale, 0.044 * scale, 0.042 * scale, mat_bone,
           loc=P((0, 0.118, 0.022)), rot=(rot[0] - 0.18, rot[1], rot[2]), bevel=0.22, sub=0, tint_fn=tint_fn)
    mk_crystal(f"{prefix}_ncav", 0.024 * scale, 0.052 * scale, mat_dark,
               loc=P((0, 0.118, -0.016)), rot=rot, sides=4)

    # 5) Gaunt tapered maxilla + dark inner mouth + upper teeth
    mk_box(f"{prefix}_max", 0.108 * scale, 0.082 * scale, 0.052 * scale, mat_bone,
           loc=P((0, 0.072, -0.054)), rot=rot, bevel=0.30, sub=0, tint_fn=tint_fn)
    mk_sphere(f"{prefix}_mouth_bg", 0.058 * scale, mat_dark,
              loc=P((0, 0.068, -0.096)), scale=(0.95, 0.90, 0.80), seg=12, ring=8)
    for ti in range(-3, 4):
        ang_t = ti * 0.22
        mk_box(f"{prefix}_ut_{ti}", 0.012 * scale, 0.014 * scale, 0.026 * scale, mat_bone,
               loc=P((math.sin(ang_t) * 0.058, 0.064 + math.cos(ang_t) * 0.052, -0.084)),
               rot=(rot[0], rot[1], rot[2] - ang_t), bevel=0.20, sub=0, tint_fn=tint_fn)

    # 6) Recessed angular mandible (jaw) + lower teeth
    j_drop = jaw_open * 0.048 * scale
    mk_box(f"{prefix}_jaw", 0.096 * scale, 0.092 * scale, 0.036 * scale, mat_bone,
           loc=P((0, 0.064, -0.128 - j_drop)), rot=(rot[0] + jaw_open * 0.30, rot[1], rot[2]), bevel=0.30, sub=0, tint_fn=tint_fn)
    for s in (-1, 1):
        mk_tube(f"{prefix}_jram_{s}", [
            (P((s * 0.046, 0.062, -0.125 - j_drop)), 0.016 * scale),
            (P((s * 0.072, 0.010, -0.102 - j_drop * 0.6)), 0.018 * scale),
            (P((s * 0.082, -0.024, -0.022)), 0.015 * scale),
        ], mat_bone, seg=10, sub=0, tint_fn=tint_fn)
    for ti in range(-2, 3):
        ang_t = ti * 0.22
        mk_box(f"{prefix}_lt_{ti}", 0.011 * scale, 0.012 * scale, 0.022 * scale, mat_bone,
               loc=P((math.sin(ang_t) * 0.050, 0.060 + math.cos(ang_t) * 0.048, -0.108 - j_drop)),
               rot=(rot[0], rot[1], rot[2] - ang_t), bevel=0.20, sub=0, tint_fn=tint_fn)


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
# 1. VALKOR, ROI DES CATACOMBES (dj_valkor.glb) — H=2.85m
# ==============================================================================
def build_dj_valkor():
    clear_scene()
    m_bone = make_mat("bone_valkor_ivory", hex_rgb("#dfd2b4"), rough=0.42, tex_kind="stone", nrm_str=1.55)
    m_socket = make_mat("socket_valkor_dark", hex_rgb("#06040a"), rough=0.95)
    m_obs = make_mat("obs_valkor_armor", hex_rgb("#222530"), rough=0.28, metal=0.78, tex_kind="metal", nrm_str=1.55)
    m_gold = make_mat("gold_valkor_trim", hex_rgb("#d6aa46"), rough=0.20, metal=0.84, tex_kind="metal", nrm_str=1.45)
    m_robe = make_mat("robe_valkor_purple", hex_rgb("#261834"), rough=0.82, tex_kind="cloth", nrm_str=1.60)
    m_amethyst = make_mat("amethyst_valkor_heart", hex_rgb("#d86cff"), rough=0.08, metal=0.12, emit=hex_rgb("#b432ff"), emit_str=4.6, tex_kind="ice", nrm_str=1.3)
    m_eye = make_mat("eye_valkor_glow", hex_rgb("#ffe88a"), rough=0.04, emit=hex_rgb("#ffaeff"), emit_str=5.2)
    m_spec = make_mat("skull_spectral_glow", hex_rgb("#a88cff"), rough=0.22, emit=hex_rgb("#7e4eff"), emit_str=2.2, tex_kind="stone", nrm_str=1.2)
    m_haft = make_mat("wood_valkor_haft", hex_rgb("#3e2e26"), rough=0.56, tex_kind="wood", nrm_str=1.5)

    def bone_tint(co, n, tz):
        s = 0.72 + 0.38 * smoothstep(-0.3, 0.75, n.z)
        return (s * 1.03, s * 0.99, s * 0.91)

    def robe_tint(co, n, tz):
        s = 0.62 + 0.46 * smoothstep(0.0, 2.0, co.z)
        return (s * 0.96, s * 0.84, s * 1.12)

    # 1) Skeletal Legs & Articulated Bony Feet (Z=0)
    for s, stride in ((-1, -0.02), (1, 0.04)):
        hip = Vector((s * 0.16, stride * 0.2, 1.08))
        knee = Vector((s * 0.18, stride * 0.6 + 0.05, 0.60))
        ankle = Vector((s * 0.19, stride, 0.11))
        mk_limb(f"val_fem_{s}", hip, knee, 0.042, 0.036, m_bone, seg=14, bulge=-0.10, tint_fn=bone_tint)
        mk_sphere(f"val_hip_j_{s}", 0.050, m_bone, loc=hip, seg=14, ring=10, tint_fn=bone_tint)
        mk_sphere(f"val_knee_j_{s}", 0.054, m_bone, loc=knee + Vector((0, 0.02, 0)), scale=(0.95, 0.9, 1.1), seg=14, ring=10, tint_fn=bone_tint)
        mk_limb(f"val_tib_{s}", knee, ankle, 0.034, 0.026, m_bone, seg=14, bulge=-0.08, tint_fn=bone_tint)
        mk_limb(f"val_fib_{s}", knee + Vector((s * 0.024, -0.015, -0.02)), ankle + Vector((s * 0.020, -0.01, 0.02)), 0.015, 0.013, m_bone, seg=10, tint_fn=bone_tint)
        mk_sphere(f"val_ank_{s}", 0.040, m_bone, loc=ankle, seg=12, ring=8, tint_fn=bone_tint)
        mk_box(f"val_heel_{s}", 0.072, 0.14, 0.052, m_bone, loc=(s * 0.19, stride + 0.03, 0.032), bevel=0.28, sub=0, tint_fn=bone_tint)
        for ti in range(5):
            tx = (ti - 2) * 0.018
            tb = Vector((s * 0.19 + tx, stride + 0.09, 0.024))
            tt = Vector((s * 0.19 + tx * 1.18, stride + 0.21 - abs(ti - 2) * 0.012, 0.014))
            mk_limb(f"val_toe_{s}_{ti}", tb, tt, 0.011, 0.007, m_bone, seg=8, tint_fn=bone_tint)

    # 2) Pelvis, Ornate Gothic Belt, Layered Pointed Tassets & Split Royal Robe
    mk_box("val_pelvis", 0.34, 0.18, 0.16, m_bone, loc=(0, -0.02, 1.12), bevel=0.30, sub=0, tint_fn=bone_tint)
    mk_torus("val_belt", (0, -0.01, 1.18), 0.215, 0.034, m_obs, seg=28, rseg=10)
    mk_torus("val_belt_g1", (0, -0.01, 1.210), 0.224, 0.012, m_gold, seg=28, rseg=8)
    mk_torus("val_belt_g2", (0, -0.01, 1.150), 0.224, 0.012, m_gold, seg=28, rseg=8)
    # Ornate pointed gold belt buckle with glowing amethyst gem
    mk_crystal("val_buckle", 0.074, 0.17, m_gold, loc=(0, 0.215, 1.17), rot=(0.14, 0, 0), sides=6)
    mk_crystal("val_buckle_gem", 0.032, 0.085, m_amethyst, loc=(0, 0.246, 1.17), rot=(0.14, 0, 0), sides=6)

    # Layered pointed hip tassets (3 beveled tiers per side with gold trim)
    for s in (-1, 1):
        for ti in range(3):
            tz = 1.06 - ti * 0.135
            tw = 0.20 - ti * 0.022
            mk_box(f"val_tas_{s}_{ti}", tw, 0.032, 0.145, m_obs, loc=(s * (0.23 + ti * 0.028), 0.06 - ti * 0.01, tz), rot=(0.08, s * -0.24, s * -0.42), bevel=0.22, sub=0)
            mk_box(f"val_tas_g_{s}_{ti}", tw + 0.018, 0.020, 0.022, m_gold, loc=(s * (0.236 + ti * 0.028), 0.070 - ti * 0.01, tz - 0.065), rot=(0.08, s * -0.24, s * -0.42), bevel=0.20, sub=0)

    # Split tattered royal obsidian-purple robe (open in front to show gaunt skeletal legs!)
    mk_robe("val_robe_lower", 0.22, 0.46, 1.04, 0.67, m_robe, seg=32, folds=9, tatter=0.15, seed=3.1, sub=1, tint_fn=robe_tint, y_scale=0.84, y_shift=-0.08, front_split=0.52)
    # Front tattered purple tabard strip with ornate gold border
    mk_cape("val_tabard_front", (0, 0.20, 1.13), 0.15, 0.21, 0.86, -0.04, m_robe, folds=3, tatter=0.15, thick=0.018, seed=1.4, tint_fn=robe_tint, sub=1)
    for s in (-1, 1):
        mk_tube(f"val_tab_trim_{s}", [
            ((s * 0.072, 0.212, 1.12), 0.008),
            ((s * 0.086, 0.225, 0.72), 0.008),
            ((s * 0.100, 0.235, 0.34), 0.007),
        ], m_gold, seg=8)
    # Sweeping tattered royal mantle/cape from shoulders with gold clasp chain
    mk_cape("val_cape", (0, -0.14, 1.86), 0.60, 1.06, 1.66, 0.42, m_robe, folds=9, tatter=0.18, thick=0.024, seed=5.2, tint_fn=robe_tint, sub=1)
    # High upturned royal obsidian-purple collar with gold trim behind neck!
    mk_plate_arc("val_collar", (0, -0.02, 1.98), 0.21, 0.26, 3.65, 0.024, m_robe, rot=(-0.18, 0, math.pi), seg=20, taper_top=1.22, flare_bot=0.90, sub=1, tint_fn=robe_tint)
    mk_torus("val_collar_gold", (0, -0.04, 2.11), 0.245, 0.013, m_gold, rot=(-0.18, 0, math.pi * 0.5 + 1.32), seg=22, rseg=8, arc=3.65)

    # 3) Spine, OPEN Gilded Ivory Ribcage & LARGE BLAZING AMETHYST PHYLACTERY HEART
    for vi in range(12):
        vt = vi / 11.0
        vz = 1.18 + vt * 0.78
        vy = -0.08 - math.sin(vt * math.pi) * 0.05
        mk_cyl(f"val_vert_{vi}", 0.042, 0.038, 0.054, m_bone, loc=(0, vy, vz), seg=12, rings=2, tint_fn=bone_tint)
        mk_crystal(f"val_vsp_{vi}", 0.020, 0.072, m_bone, loc=(0, vy - 0.05, vz), rot=(-1.15, 0, 0), sides=4, tint_fn=bone_tint)

    # Small upper manubrium collar ONLY (NO solid sternum blocking the heart!)
    mk_box("val_manubrium", 0.11, 0.036, 0.068, m_bone, loc=(0, 0.165, 1.82), rot=(0.08, 0, 0), bevel=0.30, sub=0, tint_fn=bone_tint)
    mk_crystal("val_man_gold", 0.036, 0.075, m_gold, loc=(0, 0.186, 1.82), rot=(0.08, 0, 0), sides=6)

    # 8 pairs of curved ivory ribs PARTING OPEN in front so the Phylactery Heart blazes unobstructed!
    for ri in range(8):
        rt = ri / 7.0
        rz = 1.30 + rt * 0.48
        rw = 0.20 + math.sin(rt * math.pi) * 0.115
        rf = 0.15 + math.sin(rt * math.pi) * 0.055
        # Wide open front gap (x = ±0.115 to ±0.15) around the heart!
        front_gap = 0.145 if (2 <= ri <= 6) else 0.115
        for s in (-1, 1):
            mk_tube(f"val_rib_{s}_{ri}", [
                ((s * 0.035, -0.10, rz + 0.02), 0.018),
                ((s * rw, -0.02, rz + 0.005), 0.021),
                ((s * (rw * 0.88), rf * 0.86, rz - 0.012), 0.018),
                ((s * front_gap, rf * 1.02, rz - 0.022), 0.014),
            ], m_bone, seg=10, sub=0, tint_fn=bone_tint)
            # Gold tip caps on the parted rib ends
            mk_sphere(f"val_rib_g_{s}_{ri}", 0.016, m_gold, loc=(s * front_gap, rf * 1.02, rz - 0.022), seg=8, ring=6)

    # Clavicles
    for s in (-1, 1):
        mk_tube(f"val_clav_{s}", [((s * 0.04, 0.16, 1.84), 0.020), ((s * 0.19, 0.10, 1.87), 0.022), ((s * 0.35, 0.02, 1.84), 0.026)], m_bone, seg=10, tint_fn=bone_tint)

    # LARGE BLAZING MULTIFACETED AMETHYST PHYLACTERY HEART (100% visible from front!)
    h_ctr_c = Vector((0, 0.085, 1.56))
    mk_crystal("val_heart_main", 0.135, 0.34, m_amethyst, loc=h_ctr_c, rot=(0.08, 0.04, 0.15), sides=8)
    for ki, ang in enumerate((0.3, 1.25, 2.2, 3.2, 4.2, 5.2)):
        mk_crystal(f"val_heart_sh_{ki}", 0.048, 0.18, m_amethyst,
                   loc=h_ctr_c + Vector((math.cos(ang) * 0.075, math.sin(ang) * 0.045 + 0.02, (ki % 2 - 0.5) * 0.06)),
                   rot=(math.sin(ang) * 0.55, math.cos(ang) * 0.55, ang), sides=6)
    # Glowing amethyst energy veins weaving out around the heart into the ribcage
    for s in (-1, 1):
        for vi, vz in enumerate((1.44, 1.56, 1.68)):
            mk_tube(f"val_hvein_{s}_{vi}", [
                (h_ctr_c + Vector((s * 0.04, 0.03, (vi - 1) * 0.06)), 0.014),
                ((s * 0.14, 0.14, vz), 0.010),
                ((s * 0.22, 0.06, vz + 0.02), 0.006),
            ], m_amethyst, seg=8)
    # Delicate gold filigree frame rings orbiting the phylactery (open, never blocking!)
    mk_torus("val_heart_cage1", h_ctr_c, 0.142, 0.009, m_gold, rot=(0.55, 0.35, 0), seg=24, rseg=8)
    mk_torus("val_heart_cage2", h_ctr_c, 0.142, 0.009, m_gold, rot=(-0.55, 0.35, 0.8), seg=24, rseg=8)

    # 4) Ornate Horned Obsidian-and-Gold Pauldrons (sculpted layered silhouette)
    for s in (-1, 1):
        mk_sphere(f"val_pauld_1_{s}", 0.185, m_obs, loc=(s * 0.38, 0.0, 1.87), scale=(1.22, 1.05, 0.72), rot=(0, s * 0.28, 0), seg=22, ring=14, sub=0)
        mk_torus(f"val_pauld_rim_{s}", (s * 0.39, 0.0, 1.81), 0.175, 0.016, m_gold, rot=(0, s * 0.28, 0), seg=24, rseg=8)
        mk_plate_arc(f"val_pauld_2_{s}", (s * 0.42, 0.0, 1.72), 0.16, 0.105, 2.6, 0.020, m_obs, rot=(0, s * 0.18, s * 1.57), seg=14, sub=1)
        mk_torus(f"val_pauld_g2_{s}", (s * 0.42, 0.0, 1.67), 0.15, 0.012, m_gold, rot=(0, s * 0.18, 0), seg=22, rseg=8)
        # Sweeping obsidian-and-gold horn rising dramatically from shoulder
        mk_tube(f"val_sh_horn_{s}", [
            ((s * 0.36, 0.0, 1.95), 0.050),
            ((s * 0.48, -0.02, 2.12), 0.032),
            ((s * 0.54, -0.04, 2.30), 0.008),
        ], m_gold, seg=12, sub=0)
        # Sharp outer shoulder flange
        mk_crystal(f"val_sh_flange_{s}", 0.052, 0.22, m_obs, loc=(s * 0.54, 0.0, 1.82), rot=(0, s * 1.15, 0), sides=4)
        for ri in range(4):
            ang = -0.8 + ri * 0.53
            mk_sphere(f"val_riv_{s}_{ri}", 0.014, m_gold, loc=(s * (0.38 + math.cos(ang) * 0.14), math.sin(ang) * 0.14, 1.91), seg=8, ring=6)

    # 5) Skeletal Arms & Ornate Vambrace Gauntlets
    l_sh, l_el, l_wr = Vector((-0.38, 0.0, 1.78)), Vector((-0.49, -0.04, 1.42)), Vector((-0.47, 0.14, 1.08))
    mk_limb("val_l_hum", l_sh, l_el, 0.038, 0.032, m_bone, seg=14, bulge=-0.08, tint_fn=bone_tint)
    mk_sphere("val_l_el", 0.048, m_obs, loc=l_el, seg=14, ring=10)
    mk_limb("val_l_rad", l_el, l_wr, 0.034, 0.026, m_bone, seg=12, tint_fn=bone_tint)
    mk_limb("val_l_vam", l_el.lerp(l_wr, 0.18), l_wr, 0.062, 0.048, m_obs, seg=16, bulge=0.10)
    mk_torus("val_l_vg", l_wr, 0.052, 0.012, m_gold, rot=(0.4, 0.1, 0), seg=18, rseg=8)
    mk_box("val_l_hand", 0.054, 0.080, 0.044, m_bone, loc=l_wr + Vector((0, 0.04, -0.04)), bevel=0.28, sub=0, tint_fn=bone_tint)
    for fi in range(5):
        fx = (fi - 2) * 0.014
        fb = l_wr + Vector((fx, 0.06, -0.06))
        mk_limb(f"val_l_fng_{fi}", fb, fb + Vector((fx * 0.3, 0.04, -0.10 + abs(fi - 2) * 0.015)), 0.009, 0.005, m_bone, seg=8, tint_fn=bone_tint)

    r_sh, r_el, r_wr = Vector((0.38, 0.0, 1.78)), Vector((0.52, 0.06, 1.45)), Vector((0.58, 0.30, 1.60))
    mk_limb("val_r_hum", r_sh, r_el, 0.038, 0.032, m_bone, seg=14, bulge=-0.08, tint_fn=bone_tint)
    mk_sphere("val_r_el", 0.048, m_obs, loc=r_el, seg=14, ring=10)
    mk_limb("val_r_rad", r_el, r_wr, 0.034, 0.026, m_bone, seg=12, tint_fn=bone_tint)
    mk_limb("val_r_vam", r_el.lerp(r_wr, 0.18), r_wr, 0.062, 0.048, m_obs, seg=16, bulge=0.10)
    mk_torus("val_r_vg", r_wr, 0.052, 0.012, m_gold, rot=(0.8, 0.2, 0), seg=18, rseg=8)
    mk_sphere("val_r_fist", 0.056, m_bone, loc=r_wr + Vector((0.02, 0.02, 0.0)), scale=(1.0, 1.1, 1.15), seg=14, ring=10, tint_fn=bone_tint)

    # 6) Razor-Sharp Ornate Bone-and-Gold Crescent Halberd (oriented cleanly in X-Z plane!)
    staff_bot = Vector((0.58, 0.24, 0.04))
    staff_top = Vector((0.64, 0.34, 2.38))
    mk_limb("val_staff_shaft", staff_bot, staff_top, 0.026, 0.030, m_haft, seg=16, rings=8, bulge=0.05)
    for ri, rt in enumerate((0.05, 0.26, 0.54, 0.72, 0.88, 0.96)):
        rp = staff_bot.lerp(staff_top, rt)
        mk_torus(f"val_staff_ring_{ri}", rp, 0.040, 0.012, m_gold, rot=(-0.04, 0.03, 0), seg=18, rseg=8)
    mk_crystal("val_staff_pom", 0.042, 0.16, m_amethyst, loc=staff_bot + Vector((0, 0, 0.02)), rot=(math.pi, 0, 0), sides=6)

    # Halberd Head: facing X-Z plane so the entire crescent silhouette + amethyst core is crystal clear!
    hc = staff_top + Vector((0.01, 0.02, 0.14))
    # Tall central obsidian-and-gold spear spire
    mk_blade("val_halb_spire", hc + Vector((0, 0, -0.06)), hc + Vector((0.02, 0.02, 0.56)), 0.072, 0.024, m_obs, steps=10, flat_normal=(0, 1, 0))
    mk_blade("val_halb_spire_g", hc + Vector((0, 0, -0.02)), hc + Vector((0.01, 0.02, 0.34)), 0.034, 0.028, m_gold, steps=8, flat_normal=(0, 1, 0))
    # Blazing Amethyst Core Crystal in ornate gold frame
    mk_crystal("val_halb_gem", 0.082, 0.22, m_amethyst, loc=hc, rot=(0, 0, 0), sides=6)
    mk_torus("val_halb_col", hc, 0.098, 0.018, m_gold, rot=(1.57, 0, 0), seg=24, rseg=8)
    # Sweeping Razor-Sharp Crescent Axe Blade (+X side, sculpted arc in X-Z plane!)
    c_in, c_out = [], []
    for ci in range(9):
        ct = ci / 8.0
        ang = -1.25 + ct * 2.50
        r_in = 0.105 + 0.04 * math.cos(ang)
        r_out = 0.28 + 0.09 * math.sin(ct * math.pi)
        c_in.append(hc + Vector((r_in * math.cos(ang) + 0.02, 0.0, r_in * math.sin(ang) * 1.15)))
        c_out.append(hc + Vector((r_out * math.cos(ang) + 0.05, 0.0, r_out * math.sin(ang) * 1.25)))
    mk_fin_web("val_halb_crescent", c_in, c_out, m_obs, thick=0.018, sub=1)
    # Ornate gold inner & outer crescent trim so the blade gleams sharply
    mk_tube("val_halb_cres_gold", [(p, 0.014) for p in c_in], m_gold, seg=10)
    mk_tube("val_halb_cres_edge", [(p, 0.010) for p in c_out], m_gold, seg=8)
    # Opposing curved gilded counter-beak (-X side)
    b_in = [hc + Vector((-0.07, 0, 0.09)), hc + Vector((-0.09, 0, 0.0)), hc + Vector((-0.07, 0, -0.09))]
    b_out = [hc + Vector((-0.24, 0, 0.16)), hc + Vector((-0.28, 0, 0.02)), hc + Vector((-0.22, 0, -0.14))]
    mk_fin_web("val_halb_beak", b_in, b_out, m_gold, thick=0.016, sub=1)

    # 7) Gaunt Sculpted Human Skull & Floating 8-Point Golden Crown
    mk_limb("val_neck", (0, -0.05, 1.88), (0, 0.0, 2.08), 0.042, 0.038, m_bone, seg=14, tint_fn=bone_tint)
    mk_skull_gaunt("val_head", (0, 0.02, 2.22), 1.20, m_bone, m_eye, m_socket, rot=(-0.05, 0, 0), tint_fn=bone_tint, jaw_open=0.14)

    crown_z = 2.48
    mk_torus("val_crown_base", (0, 0.01, crown_z), 0.165, 0.022, m_gold, seg=32, rseg=10)
    mk_torus("val_crown_top", (0, 0.01, crown_z + 0.048), 0.175, 0.012, m_gold, seg=32, rseg=8)
    for ci in range(8):
        ang = ci * (2.0 * math.pi / 8.0) + math.pi * 0.5
        is_front = (ci == 0)
        is_card = (ci % 2 == 0)
        sh = 0.25 if is_front else (0.16 if is_card else 0.11)
        px, py = math.cos(ang) * 0.172, 0.01 + math.sin(ang) * 0.172
        mk_crystal(f"val_cr_sp_{ci}", 0.026 if is_front else 0.018, sh, m_gold, loc=(px, py, crown_z + 0.05 + sh * 0.32), rot=(0, 0, ang), sides=4)
        if is_card:
            mk_crystal(f"val_cr_gem_{ci}", 0.018 if is_front else 0.013, 0.055 if is_front else 0.038, m_amethyst, loc=(px * 1.08, 0.01 + math.sin(ang) * 0.186, crown_z + 0.03), sides=6)

    # 8) 3 Gaunt Floating Spectral Skulls orbiting Valkor
    orbit_specs = [
        ("val_orb1", (-0.64, 0.20, 2.34), 0.65, (0.05, 0.12, -0.35)),
        ("val_orb2", (-0.76, -0.08, 1.72), 0.60, (-0.08, -0.10, -0.45)),
        ("val_orb3", (0.76, -0.18, 1.15), 0.62, (0.10, -0.12, 0.42)),
    ]
    for oname, oloc, osc, orot in orbit_specs:
        mk_skull_gaunt(oname, oloc, osc, m_spec, m_amethyst, m_socket, rot=orot, jaw_open=0.30)
        op = Vector(oloc)
        mk_tube(f"{oname}_wisp", [
            (op + Vector((0, -0.06, -0.04)), 0.048 * osc),
            (op + Vector((-op.x * 0.18, -0.22, -0.18)), 0.028 * osc),
            (op + Vector((-op.x * 0.34, -0.38, -0.34)), 0.008 * osc),
        ], m_amethyst, seg=10, sub=0)

    export_glb("dj_valkor.glb", 2.85)


# ==============================================================================
# 2. GLACIARIS, SENTINELLE DU PUITS (dj_glaciaris.glb) — H=2.90m
# ==============================================================================
def build_dj_glaciaris():
    clear_scene()
    m_chitin = make_mat("chitin_glac_arctic", hex_rgb("#14263a"), rough=0.34, metal=0.38, tex_kind="stone", nrm_str=1.65)
    m_metal = make_mat("metal_glac_frost", hex_rgb("#4a708a"), rough=0.24, metal=0.68, tex_kind="metal", nrm_str=1.55)
    m_ice = make_mat("ice_glac_glacier", hex_rgb("#67e8f9"), rough=0.08, metal=0.14, emit=hex_rgb("#22d3ee"), emit_str=1.15, tex_kind="ice", nrm_str=1.50)
    m_core = make_mat("glow_glac_cyan", hex_rgb("#b0fbff"), rough=0.05, emit=hex_rgb("#00e5ff"), emit_str=4.8)
    m_maw = make_mat("maw_glac_dark", hex_rgb("#07121c"), rough=0.85)

    def chitin_tint(co, n, tz):
        s = 0.68 + 0.44 * smoothstep(-0.3, 0.85, n.z)
        return (s * 0.84, s * 0.98, s * 1.15)

    def ice_tint(co, n, tz):
        s = 0.80 + 0.36 * smoothstep(-0.2, 0.9, n.z)
        return (s * 0.88, s * 1.02, s * 1.10)

    # 15-point rearing S-curve spine: coiled tail -> vertical rearing chest -> forward-arching neck & head
    spine_pts = [
        (0.42, -1.32, 0.42),   # 0 tail base
        (0.32, -1.06, 0.28),   # 1
        (0.18, -0.78, 0.25),   # 2
        (0.06, -0.48, 0.24),   # 3
        (-0.02, -0.18, 0.26),  # 4
        (-0.04, 0.12, 0.34),   # 5
        (-0.02, 0.34, 0.56),   # 6 start rearing
        (0.00, 0.42, 0.86),    # 7 rearing vertical
        (0.00, 0.36, 1.18),    # 8
        (0.00, 0.22, 1.50),    # 9
        (0.00, 0.08, 1.82),    # 10 upper arch back
        (0.00, 0.06, 2.12),    # 11
        (0.00, 0.20, 2.34),    # 12 neck crest
        (0.00, 0.46, 2.36),    # 13 neck forward
        (0.00, 0.72, 2.24),    # 14 head mount
    ]
    spine_vecs = [Vector(p) for p in spine_pts]
    n_seg = len(spine_vecs)

    # Blazing cyan energy spine core visible as sharp glowing seams between segments!
    mk_tube("glac_core_spine", [(p, 0.125 + 0.03 * math.sin(i / float(n_seg) * math.pi)) for i, p in enumerate(spine_vecs)], m_core, seg=14, sub=0)

    # Build 14 overlapping WIDE BEVELED ARMORED CARAPACE PLATES (ZERO round grey balls!)
    for i in range(n_seg - 1):
        p0 = spine_vecs[i]
        p1 = spine_vecs[i + 1]
        mid = p0.lerp(p1, 0.5)
        tang = (p1 - p0).normalized()
        side = tang.cross(Vector((0, 0, 1)))
        if side.length < 0.2:
            side = Vector((1, 0, 0))
        else:
            side.normalize()
        if side.x < 0:
            side = -side
        dorsal = side.cross(tang).normalized()
        if i <= 5 and dorsal.z < 0:
            dorsal = -dorsal
        if i >= 6 and dorsal.y > 0.45 and dorsal.z < 0.2:
            dorsal = -dorsal
        R_seg = Matrix((side, tang, dorsal)).transposed().to_euler()

        t_s = i / float(n_seg - 2)
        seg_w = 0.36 + 0.16 * math.sin(t_s * math.pi)
        seg_h = 0.20 + 0.08 * math.sin(t_s * math.pi)
        seg_l = (p1 - p0).length * 0.88  # Crisp glowing cyan seam between overlapping armored plates!

        # Blazing cyan core glow seam ring right at the joint gap between segments
        mk_torus(f"glac_gap_glow_{i}", p0, seg_w * 0.38, 0.022, m_core, rot=R_seg, seg=16, rseg=6)

        # Wide beveled overlapping VENTRAL (front-facing!) armored carapace plate (arctic chitin + cyan-ice bevel trim)
        mk_box(f"glac_stern_{i}", seg_w * 1.18, seg_l * 0.96, seg_h * 0.62, m_chitin,
               loc=mid - dorsal * (seg_h * 0.42), rot=R_seg, bevel=0.22, arch_y=0.04, sub=0, tint_fn=chitin_tint)
        # Sculpted frost-metal chevron breastplate ridge on the front of each segment
        mk_box(f"glac_chev_{i}", seg_w * 0.74, seg_l * 0.72, seg_h * 0.26, m_metal,
               loc=mid - dorsal * (seg_h * 0.72), rot=R_seg, bevel=0.28, sub=0, tint_fn=chitin_tint)
        # Sharp faceted translucent cyan-ice crystal side flanges edging every plate!
        for s in (-1, 1):
            mk_crystal(f"glac_flange_{i}_{s}", 0.044, seg_w * 0.52, m_ice,
                       loc=mid + side * (s * seg_w * 0.62) - dorsal * (seg_h * 0.12),
                       rot=(R_seg[0], R_seg[1] + s * 1.25, R_seg[2]), sides=4, tint_fn=ice_tint)

        # Wide beveled overlapping DORSAL carapace tergite plate (navy-arctic chitin + ice rim)
        mk_box(f"glac_terg_{i}", seg_w * 1.44, seg_l * 1.05, seg_h * 0.56, m_chitin,
               loc=mid + dorsal * (seg_h * 0.44), rot=R_seg, bevel=0.20, arch_y=0.04, sub=0, tint_fn=chitin_tint)
        mk_box(f"glac_terg_ice_{i}", seg_w * 1.26, seg_l * 0.75, seg_h * 0.28, m_ice,
               loc=mid + dorsal * (seg_h * 0.72), rot=R_seg, bevel=0.24, sub=0, tint_fn=ice_tint)

        # Prominent Jagged Dorsal Ice Crystal Ridge running the full length of the spine!
        sp_base = mid + dorsal * (seg_h * 0.84)
        sp_dir = (dorsal * 0.82 - tang * 0.56).normalized()
        q_sp = Vector((0, 0, 1)).rotation_difference(sp_dir)
        mk_crystal(f"glac_dsp_c_{i}", 0.048 + 0.020 * math.sin(t_s * math.pi), 0.30 + 0.16 * math.sin(t_s * math.pi),
                   m_ice, loc=sp_base + sp_dir * 0.10, rot=q_sp.to_euler(), sides=5, tint_fn=ice_tint)
        for s in (-1, 1):
            fl_dir = (dorsal * 0.68 + side * (s * 0.55) - tang * 0.36).normalized()
            q_fl = Vector((0, 0, 1)).rotation_difference(fl_dir)
            mk_crystal(f"glac_dsp_s_{i}_{s}", 0.032, 0.20 + 0.10 * math.sin(t_s * math.pi),
                       m_ice, loc=sp_base + side * (s * seg_w * 0.52), rot=q_fl.to_euler(), sides=5, tint_fn=ice_tint)

        # 26 Sleek Articulated Razor Legs (dark chitin + glowing cyan knee joints + blazing ice-crystal tips!)
        if 1 <= i <= 13:
            for s in (-1, 1):
                coxa = mid + side * (s * seg_w * 0.64) - dorsal * (seg_h * 0.16)
                mk_sphere(f"glac_coxa_{i}_{s}", 0.056, m_chitin, loc=coxa, seg=10, ring=8, tint_fn=chitin_tint)
                if i <= 6:
                    spread = 0.46 + (6 - abs(i - 3.5)) * 0.05
                    knee = Vector((coxa.x + s * spread * 0.72, coxa.y + 0.06, max(0.46, coxa.z + 0.24)))
                    shin = Vector((coxa.x + s * spread * 1.24, coxa.y + 0.12, 0.24))
                    tip = Vector((coxa.x + s * spread * 1.48, coxa.y + 0.16, 0.0))
                else:
                    rt = (i - 6) / 7.0
                    spread = 0.50 - rt * 0.08
                    knee = coxa + side * (s * spread * 0.66) + Vector((0, 0.12 + rt * 0.14, 0.14 - rt * 0.06))
                    shin = knee + side * (s * spread * 0.48) + Vector((0, 0.16 + rt * 0.12, -0.18))
                    tip = shin + side * (s * 0.14) + Vector((0, 0.14 + rt * 0.10, -0.24))
                mk_limb(f"glac_fem_{i}_{s}", coxa, knee, 0.046, 0.036, m_chitin, seg=10, bulge=0.10, tint_fn=chitin_tint)
                mk_sphere(f"glac_kn_{i}_{s}", 0.042, m_core, loc=knee, seg=8, ring=6)
                mk_limb(f"glac_tib_{i}_{s}", knee, shin, 0.036, 0.026, m_metal, seg=10, bulge=0.06)
                mk_blade(f"glac_claw_{i}_{s}", shin, tip, 0.042, 0.018, m_ice, steps=6, tint_fn=ice_tint)

    # Fierce Angular Armored Insectoid Head (facing +Y -> -Y after rot_z -> +Z front in glTF!)
    hp = spine_vecs[-1]
    # Angular faceted dark-chitin head shield (NOT a round blob!)
    mk_box("glac_head_brow", 0.52, 0.42, 0.24, m_chitin, loc=hp + Vector((0, 0.16, 0.08)), rot=(0.24, 0, 0), bevel=0.22, arch_y=0.06, sub=0, tint_fn=chitin_tint)
    mk_box("glac_head_snout", 0.34, 0.34, 0.18, m_chitin, loc=hp + Vector((0, 0.34, -0.02)), rot=(0.32, 0, 0), bevel=0.24, sub=0, tint_fn=chitin_tint)
    # Angular armored cheek shields flaring outward
    for s in (-1, 1):
        mk_box(f"glac_cheek_{s}", 0.14, 0.34, 0.20, m_chitin, loc=hp + Vector((s * 0.26, 0.16, 0.00)), rot=(0.18, s * 0.28, s * -0.35), bevel=0.22, sub=0, tint_fn=chitin_tint)
        # Faceted translucent ice brow ridge framing the eyes
        mk_crystal(f"glac_hbrow_{s}", 0.055, 0.32, m_ice, loc=hp + Vector((s * 0.18, 0.22, 0.22)), rot=(-0.55, s * 0.48, 0), sides=5, tint_fn=ice_tint)
    mk_crystal("glac_hcrest_c", 0.078, 0.42, m_ice, loc=hp + Vector((0, 0.12, 0.28)), rot=(-0.48, 0, 0), sides=6, tint_fn=ice_tint)

    # 6 BLAZING CYAN GLOWING EYES IN A MENACING V-PATTERN (clearly OUTSIDE front face!)
    for s in (-1, 1):
        for ei, (ex, ey, ez, er) in enumerate([
            (0.095, 0.48, -0.01, 0.040),  # Inner lower main eye
            (0.175, 0.43, 0.045, 0.036),  # Mid V-eye
            (0.245, 0.36, 0.105, 0.030),  # Outer upper V-eye
        ]):
            mk_sphere(f"glac_eye_{s}_{ei}", er, m_core, loc=hp + Vector((s * ex, ey, ez)), seg=12, ring=8)

    # Recessed dark fanged mouth cavity + rows of jagged ice fangs
    mk_sphere("glac_maw", 0.11, m_maw, loc=hp + Vector((0, 0.26, -0.15)), scale=(1.1, 0.75, 0.65), seg=12, ring=8)
    for ti in range(-3, 4):
        tx = ti * 0.042
        mk_crystal(f"glac_fang_u_{ti}", 0.018, 0.12 - abs(ti) * 0.012, m_ice,
                   loc=hp + Vector((tx, 0.48 - abs(ti) * 0.02, -0.12)), rot=(math.pi + 0.15, 0, 0), sides=4)

    # Massive Curved Jagged Translucent-Ice Mandibles (Forcipules) with BLAZING CYAN inner edges!
    for s in (-1, 1):
        mk_tube(f"glac_mand_{s}", [
            (hp + Vector((s * 0.24, 0.24, -0.12)), 0.072),
            (hp + Vector((s * 0.42, 0.42, -0.22)), 0.056),
            (hp + Vector((s * 0.32, 0.64, -0.32)), 0.036),
            (hp + Vector((s * 0.10, 0.72, -0.36)), 0.008),
        ], m_ice, seg=12, sub=0, tint_fn=ice_tint)
        # Blazing cyan glowing inner mandible edge & serrated teeth
        mk_tube(f"glac_mand_glow_{s}", [
            (hp + Vector((s * 0.22, 0.30, -0.14)), 0.022),
            (hp + Vector((s * 0.34, 0.46, -0.24)), 0.020),
            (hp + Vector((s * 0.25, 0.62, -0.32)), 0.016),
            (hp + Vector((s * 0.11, 0.70, -0.35)), 0.006),
        ], m_core, seg=8, sub=0)
        for ti in range(3):
            mk_crystal(f"glac_mtooth_{s}_{ti}", 0.020, 0.095, m_core,
                       loc=hp + Vector((s * (0.28 - ti * 0.05), 0.38 + ti * 0.10, -0.22 - ti * 0.04)),
                       rot=(0.35, s * -1.25, 0), sides=4)

    # Long Swept-Back Segmented Crystal Antennae
    for s in (-1, 1):
        mk_tube(f"glac_ant_{s}", [
            (hp + Vector((s * 0.16, 0.26, 0.18)), 0.038),
            (hp + Vector((s * 0.32, 0.16, 0.44)), 0.028),
            (hp + Vector((s * 0.42, -0.04, 0.70)), 0.018),
            (hp + Vector((s * 0.50, -0.28, 0.88)), 0.006),
        ], m_ice, seg=10, ridge=0.18, sub=0, tint_fn=ice_tint)

    # Bifurcated Ice-Pincer Tail (Cerci)
    t_pos = spine_vecs[0]
    for s in (-1, 1):
        mk_tube(f"glac_tail_pinc_{s}", [
            (t_pos + Vector((s * 0.10, -0.04, 0.02)), 0.056),
            (t_pos + Vector((s * 0.26, -0.32, 0.26)), 0.038),
            (t_pos + Vector((s * 0.20, -0.56, 0.58)), 0.020),
            (t_pos + Vector((s * 0.08, -0.62, 0.82)), 0.006),
        ], m_ice, seg=10, sub=0, tint_fn=ice_tint)

    export_glb("dj_glaciaris.glb", 2.90)


# ==============================================================================
# 3. INQUISITEUR MALÉFOR (dj_malefor.glb) — H=2.78m
# ==============================================================================
def build_dj_malefor():
    clear_scene()
    m_steel = make_mat("steel_mal_black", hex_rgb("#343b48"), rough=0.25, metal=0.80, tex_kind="metal", nrm_str=1.55)
    m_gold = make_mat("gold_mal_burnished", hex_rgb("#d6a840"), rough=0.20, metal=0.84, tex_kind="metal", nrm_str=1.45)
    m_mail = make_mat("metal_mal_chain", hex_rgb("#20242d"), rough=0.50, metal=0.64, tex_kind="metal", nrm_str=1.65)
    m_cloak = make_mat("cloak_mal_crimson", hex_rgb("#64161c"), rough=0.80, tex_kind="cloth", nrm_str=1.60)
    m_leather = make_mat("leather_mal_belt", hex_rgb("#38231a"), rough=0.66, tex_kind="cloth", nrm_str=1.40)
    m_solar = make_mat("glow_mal_solar", hex_rgb("#ffe26a"), rough=0.05, emit=hex_rgb("#ffaa14"), emit_str=4.8)
    m_edge = make_mat("glow_mal_edge", hex_rgb("#ffd24c"), rough=0.08, emit=hex_rgb("#ff9810"), emit_str=3.6)

    def steel_tint(co, n, tz):
        s = 0.74 + 0.42 * smoothstep(-0.3, 0.85, n.z)
        return (s * 0.94, s * 0.97, s * 1.05)

    def cloak_tint(co, n, tz):
        s = 0.60 + 0.46 * smoothstep(0.0, 2.0, co.z)
        return (s * 1.10, s * 0.85, s * 0.85)

    # 1) Heroic V-Tapered Gothic Greaves, Sabatons, Winged Knee Poleyns & Thigh Cuisses
    for s, stride in ((-1, -0.05), (1, 0.07)):
        hip = Vector((s * 0.17, stride * 0.25, 1.08))
        knee = Vector((s * 0.22, stride * 0.8 + 0.07, 0.58))
        ankle = Vector((s * 0.23, stride, 0.13))
        mk_limb(f"mal_th_{s}", hip, knee, 0.118, 0.092, m_steel, seg=18, bulge=0.14, tint_fn=steel_tint)
        mk_torus(f"mal_th_g_{s}", hip.lerp(knee, 0.78), 0.098, 0.011, m_gold, rot=(0.1, 0, 0), seg=20, rseg=8)
        mk_limb(f"mal_sh_{s}", knee, ankle, 0.092, 0.068, m_steel, seg=18, bulge=0.12, tint_fn=steel_tint)
        mk_box(f"mal_keel_{s}", 0.026, 0.036, 0.36, m_gold, loc=knee.lerp(ankle, 0.52) + Vector((0, 0.082, 0)), rot=(0.14, 0, 0), bevel=0.25, sub=0)
        mk_crystal(f"mal_pol_{s}", 0.082, 0.18, m_steel, loc=knee + Vector((0, 0.075, 0.0)), rot=(0.15, 0, 0), sides=6, tint_fn=steel_tint)
        mk_box(f"mal_pwing_{s}", 0.020, 0.11, 0.11, m_gold, loc=knee + Vector((s * 0.10, 0.02, 0.0)), rot=(0, s * 0.25, 0), bevel=0.25, sub=0)
        rot_z = -s * 0.16
        mk_box(f"mal_foot_{s}", 0.120, 0.25, 0.105, m_steel, loc=(s * 0.23, stride + 0.06, 0.056), rot=(0, 0, rot_z), bevel=0.30, segs=2, sub=0, tint_fn=steel_tint)
        mk_cone(f"mal_toe_{s}", 0.058, 0.16, m_steel, loc=(s * 0.23 - math.sin(rot_z) * 0.14, stride + 0.17, 0.046), rot=(-1.57, 0, rot_z), seg=12, tint_fn=steel_tint)
        mk_torus(f"mal_sab_g_{s}", (s * 0.23, stride + 0.08, 0.092), 0.065, 0.010, m_gold, rot=(0.35, 0, rot_z), seg=18, rseg=8)

    # 2) Sleek Heroic V-Tapered Fluted Gothic Cuirass, Gold Belt & Layered Tassets
    mk_loft("mal_cuirass", [
        ((0, -0.02, 1.08), 0.19, 0.14, (0, 0, 0), 0.02),
        ((0, 0.00, 1.24), 0.18, 0.14, (0, 0, 0), 0.04),
        ((0, 0.02, 1.48), 0.26, 0.19, (0, 0, 0), 0.07),
        ((0, 0.02, 1.72), 0.33, 0.21, (0, 0, 0), 0.08),
        ((0, 0.00, 1.88), 0.24, 0.16, (0, 0, 0), 0.03),
    ], m_steel, seg=28, sub=1, tint_fn=steel_tint)
    # Ornate burnished gold gothic filigree ridges on cuirass
    for s in (-1, 1):
        mk_tube(f"mal_chest_g_{s}", [
            ((0, 0.265, 1.46), 0.014),
            ((s * 0.15, 0.245, 1.63), 0.015),
            ((s * 0.29, 0.150, 1.79), 0.014),
        ], m_gold, seg=10)
        mk_tube(f"mal_chest_g2_{s}", [
            ((0, 0.225, 1.28), 0.012),
            ((s * 0.16, 0.205, 1.40), 0.013),
        ], m_gold, seg=10)
    mk_tube("mal_chest_keel", [((0, 0.22, 1.22), 0.011), ((0, 0.275, 1.54), 0.014), ((0, 0.285, 1.78), 0.012)], m_gold, seg=10)

    # Tapered waist belt, gold buckle, chainmail fauld & layered tassets
    mk_torus("mal_belt", (0, 0.0, 1.18), 0.215, 0.034, m_leather, seg=28, rseg=10)
    mk_torus("mal_belt_g", (0, 0.0, 1.18), 0.222, 0.010, m_gold, seg=28, rseg=8)
    mk_box("mal_buckle", 0.095, 0.048, 0.095, m_gold, loc=(0, 0.238, 1.18), bevel=0.22, sub=0)
    mk_robe("mal_mail_skirt", 0.19, 0.27, 0.42, 0.96, m_mail, seg=24, folds=6, tatter=0.03, sub=0, thick=0.016)
    for s in (-1, 1):
        for ti in range(3):
            tz = 1.06 - ti * 0.125
            mk_plate_arc(f"mal_tas_{s}_{ti}", (s * (0.14 + ti * 0.022), 0.02, tz), 0.175 + ti * 0.015, 0.12, 1.45, 0.020, m_steel, rot=(0.06, s * -0.18, s * 1.15), seg=14, sub=1, tint_fn=steel_tint)
            mk_torus(f"mal_tas_g_{s}_{ti}", (s * (0.14 + ti * 0.022), 0.02, tz - 0.056), 0.186 + ti * 0.015, 0.009, m_gold, rot=(0.06, s * -0.18, s * 1.15), seg=16, rseg=8, arc=1.45)

    # 3) Crimson-Black Mantle Scarf, Long Split Front Tabard & Dramatic Tattered Flowing Cape
    mk_torus("mal_scarf", (0, 0.0, 1.90), 0.22, 0.062, m_cloak, seg=28, rseg=12, tint_fn=cloak_tint)
    # Split crimson-black front tabard (two tapering panels with gold trim)
    for s in (-1, 1):
        mk_cape(f"mal_tabard_{s}", (s * 0.068, 0.20, 1.14), 0.11, 0.15, 0.80, -0.04, m_cloak, folds=3, tatter=0.14, thick=0.016, seed=2.2 + s, tint_fn=cloak_tint, sub=1)
    mk_cape("mal_cape", (0, -0.16, 1.88), 0.64, 1.12, 1.68, 0.46, m_cloak, folds=9, tatter=0.18, thick=0.026, seed=4.5, tint_fn=cloak_tint, sub=1)

    # 4) Wide Layered Fluted Gothic Pauldrons with Gold Filigree & 3 Spikes
    for s in (-1, 1):
        mk_sphere(f"mal_p1_{s}", 0.195, m_steel, loc=(s * 0.39, 0.0, 1.84), scale=(1.18, 1.04, 0.78), rot=(0, s * 0.24, 0), seg=22, ring=14, tint_fn=steel_tint)
        mk_torus(f"mal_p1_g_{s}", (s * 0.39, 0.0, 1.77), 0.186, 0.014, m_gold, rot=(0, s * 0.24, 0), seg=24, rseg=8)
        for li in range(2):
            mk_plate_arc(f"mal_plame_{s}_{li}", (s * (0.43 + li * 0.02), 0.0, 1.68 - li * 0.085), 0.152, 0.085, 2.5, 0.018, m_steel, rot=(0, s * 0.16, s * 1.57), seg=14, sub=1, tint_fn=steel_tint)
            mk_torus(f"mal_plame_g_{s}_{li}", (s * (0.41 + li * 0.015), 0.0, 1.64 - li * 0.085), 0.136, 0.008, m_gold, rot=(0, s * 0.16, 0), seg=20, rseg=6)
        for ki, (dx, dy, dz, rx, ry, sh) in enumerate([
            (0.44, 0.02, 1.98, 0.08, 0.38, 0.22),
            (0.52, -0.04, 1.90, -0.10, 0.72, 0.19),
            (0.34, -0.08, 2.00, -0.22, 0.18, 0.16),
        ]):
            mk_cone(f"mal_psp_{s}_{ki}", 0.024, sh, m_steel, loc=(s * dx, dy, dz), rot=(rx, s * ry, 0), seg=10, tint_fn=steel_tint)

    # 5) Iconic Tall Pointed Soulsborne Cathedral Helm + BLAZING GOLDEN T-VISOR SLIT + Spiked Halo
    mk_cyl("mal_gorget", 0.125, 0.105, 0.14, m_steel, loc=(0, 0.0, 1.96), seg=20, tint_fn=steel_tint)
    # Tall pointed gothic cathedral helm (front keel reaches y ≈ 0.215 at z=2.16)
    mk_loft("mal_helm", [
        ((0, 0.0, 2.02), 0.130, 0.140, (0, 0, 0), 0.035),
        ((0, 0.01, 2.16), 0.150, 0.160, (0, 0, 0), 0.045),
        ((0, 0.00, 2.30), 0.138, 0.150, (0, 0, 0), 0.040),
        ((0, -0.01, 2.43), 0.078, 0.092, (0, 0, 0), 0.035),
        ((0, -0.02, 2.53), 0.018, 0.026, (0, 0, 0), 0.018),
    ], m_steel, seg=26, sub=1, tint_fn=steel_tint)
    # Raised golden cathedral crest rib over the crown (stops ABOVE visor so it never blocks!)
    mk_tube("mal_helm_crest", [
        ((0, 0.195, 2.24), 0.014),
        ((0, 0.185, 2.36), 0.018),
        ((0, 0.02, 2.54), 0.020),
        ((0, -0.14, 2.36), 0.016),
        ((0, -0.17, 2.10), 0.012),
    ], m_gold, seg=10)

    # BLAZING SOLAR-GOLD T-VISOR SLIT (placed cleanly IN FRONT of the helm front surface y=0.220..0.242!)
    # Two sharp angled golden eye slits meeting at the brow bridge + bold vertical nasal slit!
    for s in (-1, 1):
        mk_box(f"mal_visor_eye_{s}", 0.088, 0.034, 0.026, m_solar,
               loc=(s * 0.044, 0.216 - 0.012, 2.205),
               rot=(0.0, s * 0.18, -s * 0.34), bevel=0.22, sub=0)
        # Beveled gold filigree brow & cheek frame around the blazing T-visor
        mk_tube(f"mal_visor_brow_{s}", [
            ((0, 0.222, 2.228), 0.009),
            ((s * 0.085, 0.198, 2.238), 0.009),
            ((s * 0.125, 0.145, 2.18), 0.008),
            ((s * 0.112, 0.125, 2.06), 0.009),
        ], m_gold, seg=8)
    # Vertical T-visor nasal slit (protruding cleanly in front of the helm keel!)
    mk_box("mal_visor_v", 0.026, 0.044, 0.148, m_solar, loc=(0, 0.214, 2.132), rot=(0.06, 0, 0), bevel=0.22, sub=0)

    # Dramatic Ornate Spiked Golden Judgment Halo behind helm
    halo_c = Vector((0, -0.12, 2.36))
    mk_torus("mal_halo_outer", halo_c, 0.31, 0.020, m_gold, rot=(1.57, 0, 0), seg=36, rseg=10)
    mk_torus("mal_halo_inner", halo_c, 0.26, 0.012, m_gold, rot=(1.57, 0, 0), seg=32, rseg=8)
    for hi in range(9):
        ang = -0.35 + hi * ((math.pi + 0.70) / 8.0)
        is_maj = (hi % 2 == 0)
        sh = 0.26 if hi == 4 else (0.20 if is_maj else 0.13)
        px, pz = math.cos(ang) * 0.31, math.sin(ang) * 0.31
        mk_cone(f"mal_hsp_{hi}", 0.024 if is_maj else 0.016, sh, m_gold, loc=(px, -0.12, 2.36 + pz), rot=(0, -(math.pi * 0.5 - ang), 0), seg=10)

    # 6) Arms & COLOSSAL WIDE TWO-HANDED GOTHIC GREATSWORD (flat of blade facing +Y front!)
    hilt_bot = Vector((-0.06, 0.42, 1.18))
    hilt_top = Vector((0.18, 0.46, 1.56))
    sw_dir = (hilt_top - hilt_bot).normalized()
    q_sw = Vector((0, 0, 1)).rotation_difference(sw_dir)

    r_sh, r_el, r_hd = Vector((0.39, 0.0, 1.76)), Vector((0.48, 0.16, 1.44)), hilt_bot.lerp(hilt_top, 0.78)
    l_sh, l_el, l_hd = Vector((-0.39, 0.0, 1.76)), Vector((-0.44, 0.18, 1.38)), hilt_bot.lerp(hilt_top, 0.26)
    for pref, sh, el, hd in (("r", r_sh, r_el, r_hd), ("l", l_sh, l_el, l_hd)):
        mk_limb(f"mal_{pref}_uarm", sh, el, 0.086, 0.070, m_steel, seg=16, bulge=0.12, tint_fn=steel_tint)
        mk_sphere(f"mal_{pref}_elb", 0.076, m_steel, loc=el, seg=14, ring=10, tint_fn=steel_tint)
        mk_limb(f"mal_{pref}_farm", el, hd, 0.072, 0.056, m_steel, seg=16, bulge=0.10, tint_fn=steel_tint)
        mk_torus(f"mal_{pref}_cuff", el.lerp(hd, 0.72), 0.066, 0.012, m_gold, rot=(0.5, 0.3, 0), seg=18, rseg=8)
        mk_sphere(f"mal_{pref}_gaunt", 0.068, m_steel, loc=hd, scale=(1.05, 1.15, 1.05), seg=14, ring=10, tint_fn=steel_tint)

    # Colossal Gothic Greatsword Hilt & Ornate Crossguard
    mk_limb("mal_sw_grip", hilt_bot, hilt_top, 0.026, 0.028, m_leather, seg=14)
    mk_crystal("mal_sw_pom", 0.052, 0.12, m_gold, loc=hilt_bot - sw_dir * 0.04, rot=q_sw.to_euler(), sides=6)
    cg_pos = hilt_top + sw_dir * 0.02
    cg_side = Vector((0, 1, 0)).cross(sw_dir).normalized()
    mk_limb("mal_sw_guard", cg_pos - cg_side * 0.34, cg_pos + cg_side * 0.34, 0.026, 0.026, m_gold, seg=14, bulge=0.48)
    for s in (-1, 1):
        mk_crystal(f"mal_sw_quil_{s}", 0.032, 0.13, m_gold, loc=cg_pos + cg_side * (s * 0.34), rot=(0, s * 1.25, 0), sides=6)
    mk_crystal("mal_sw_cg_gem", 0.044, 0.11, m_solar, loc=cg_pos + Vector((0, 0.032, 0)), rot=q_sw.to_euler(), sides=6)

    # COLOSSAL WIDE FULLERED GREATSWORD BLADE (flat_normal=(0, 1, 0) so the ENTIRE broad blade faces front!)
    blade_base = cg_pos + sw_dir * 0.03
    blade_tip = cg_pos + sw_dir * 1.56
    w_fn = lambda t: (1.0 - 0.18 * t) if t < 0.80 else max(0.06, (1.0 - t) / 0.20 * 0.82)
    # Inner gleaming dark-steel core
    mk_blade("mal_sw_blade", blade_base, blade_tip, 0.096, 0.026, m_steel, steps=16, width_fn=w_fn, flat_normal=(0, 1, 0), tint_fn=steel_tint)
    # BLAZING SOLAR-GOLD GLOWING RUNE EDGE (sharp luminous bevel!)
    mk_blade("mal_sw_edge", blade_base + sw_dir * 0.04, blade_tip + sw_dir * 0.03, 0.112, 0.014, m_edge, steps=16, width_fn=w_fn, flat_normal=(0, 1, 0))
    # BLAZING SOLAR-GOLD DIAMOND RUNES protruding cleanly along BOTH front & back faces of the blade fuller!
    for ri in range(11):
        rt = 0.07 + ri * 0.068
        rp = blade_base.lerp(blade_tip, rt)
        mk_crystal(f"mal_sw_rune_{ri}", 0.024, 0.068, m_solar, loc=rp, rot=q_sw.to_euler(), sides=4)

    export_glb("dj_malefor.glb", 2.78)


# ==============================================================================
# 4. THALASSOR, HYDRE DES PROFONDEURS (dj_thalassor.glb) — H=2.95m
# ==============================================================================
def build_dj_thalassor():
    clear_scene()
    m_scale = make_mat("skin_thal_abyss", hex_rgb("#0c3348"), rough=0.30, metal=0.28, tex_kind="skin", nrm_str=1.65)
    m_belly = make_mat("belly_thal_slate", hex_rgb("#3e6870"), rough=0.42, tex_kind="skin", nrm_str=1.45)
    m_fin = make_mat("fin_thal_biolum", hex_rgb("#28f0e0"), rough=0.16, emit=hex_rgb("#00d8cc"), emit_str=1.9, tex_kind="ice", nrm_str=1.35)
    m_eye = make_mat("eye_thal_cyan", hex_rgb("#b0ffff"), rough=0.05, emit=hex_rgb("#18f2ff"), emit_str=4.6)
    m_fang = make_mat("fang_thal_bone", hex_rgb("#efe6cf"), rough=0.20, tex_kind="stone", nrm_str=1.20)
    m_coral = make_mat("coral_thal_encrust", hex_rgb("#9e5644"), rough=0.72, tex_kind="stone", nrm_str=1.65)
    m_mouth = make_mat("skin_thal_maw", hex_rgb("#3a1222"), rough=0.52, tex_kind="skin", nrm_str=1.30)

    def scale_tint(co, n, tz):
        s = 0.64 + 0.48 * smoothstep(-0.3, 0.85, n.z)
        return (s * 0.82, s * 1.00, s * 1.12)

    def fin_tint(co, n, tz):
        s = 0.78 + 0.36 * smoothstep(-0.2, 0.85, n.z)
        return (s * 0.86, s * 1.06, s * 1.08)

    # 1) SEAMLESS METABALL TORSO + NECK JUNCTION + SHOULDER ROOTS (ZERO horizontal collar seam!)
    mb_elems = []
    # Coiled heavy chest & mid-torso
    mb_capsule(mb_elems, (0.0, 0.24, 0.56), (0.0, 0.00, 0.34), 0.34, 0.32, steps=5)
    mb_capsule(mb_elems, (0.0, 0.00, 0.34), (0.28, -0.44, 0.28), 0.32, 0.27, steps=5)
    # Seamless flaring roots of ALL 3 necks rising out of the chest!
    mb_capsule(mb_elems, (0.00, 0.22, 0.56), (0.00, 0.31, 1.32), 0.24, 0.155, steps=7)     # Center neck root
    mb_capsule(mb_elems, (-0.12, 0.20, 0.56), (-0.48, 0.21, 1.24), 0.21, 0.138, steps=7)   # Left neck root
    mb_capsule(mb_elems, (0.12, 0.20, 0.56), (0.50, 0.23, 1.22), 0.21, 0.138, steps=7)     # Right neck root
    # Shoulder muscle roots for forelimbs
    for s in (-1, 1):
        mb_capsule(mb_elems, (s * 0.22, 0.20, 0.52), (s * 0.44, 0.28, 0.42), 0.18, 0.11, steps=4)
    mk_metaball("thal_torso_blend", mb_elems, m_scale, resolution=0.029, displace=0.016, disp_freq=11.0, seed=4.2, tint_fn=scale_tint)

    # Sweeping S-coil aquatic tail extending smoothly from the metaball torso
    tail_curve = [
        ((0.18, -0.28, 0.30), 0.33),
        ((0.46, -0.68, 0.26), 0.28),
        ((0.56, -0.96, 0.24), 0.24),
        ((0.18, -1.20, 0.21), 0.20),
        ((-0.34, -1.20, 0.19), 0.17),
        ((-0.80, -0.92, 0.19), 0.14),
        ((-1.04, -0.46, 0.28), 0.10),
        ((-1.08, -0.14, 0.54), 0.055),
    ]
    mk_tube("thal_tail", tail_curve, m_scale, seg=28, ridge=0.045, sub=1, spline_steps=4, tint_fn=scale_tint)

    # Overlapping Ventral Belly Scutes along lower chest
    for bi in range(7):
        bt = bi / 6.0
        bz = 0.22 + bt * 0.66
        by = 0.28 + math.sin(bt * math.pi) * 0.22
        mk_box(f"thal_scute_{bi}", 0.36 - bt * 0.06, 0.09, 0.075, m_belly, loc=(0, by + 0.12, bz), rot=(0.25 - bt * 0.35, 0, 0), bevel=0.32, sub=0)

    # Tall Scalloped Bioluminescent Dorsal Fin Crest along tail + Crescent Fluke
    t_in, t_out = [], []
    for idx in range(len(tail_curve)):
        p, r = Vector(tail_curve[idx][0]), tail_curve[idx][1]
        fh = 0.18 + 0.16 * math.sin(idx / float(len(tail_curve) - 1) * math.pi)
        t_in.append(p + Vector((0, 0, r * 0.72)))
        t_out.append(p + Vector((0, 0, r * 0.72 + fh)))
    mk_fin_web("thal_tail_dorsal", t_in, t_out, m_fin, thick=0.016, tint_fn=fin_tint, sub=1)
    tp = Vector(tail_curve[-1][0])
    mk_fin_web("thal_tail_fluke",
               [tp + Vector((0, -0.08, -0.06)), tp, tp + Vector((0, 0.05, 0.08))],
               [tp + Vector((-0.20, -0.24, 0.30)), tp + Vector((-0.08, 0.04, 0.36)), tp + Vector((0.06, 0.24, 0.44))],
               m_fin, thick=0.014, tint_fn=fin_tint, sub=1)

    # Two Muscular Webbed Aquatic Fore-Limbs bracing forward-outward (Z=0)
    for s in (-1, 1):
        sh = Vector((s * 0.38, 0.24, 0.50))
        el = Vector((s * 0.60, 0.32, 0.28))
        paw = Vector((s * 0.74, 0.52, 0.05))
        mk_limb(f"thal_arm_{s}", sh, el, 0.125, 0.098, m_scale, seg=16, bulge=0.14, tint_fn=scale_tint)
        mk_limb(f"thal_farm_{s}", el, paw, 0.098, 0.076, m_scale, seg=16, bulge=0.10, tint_fn=scale_tint)
        mk_sphere(f"thal_paw_{s}", 0.092, m_scale, loc=paw, scale=(1.2, 1.3, 0.55), seg=14, ring=8, tint_fn=scale_tint)
        toe_tips = []
        for ti, ang in enumerate((-0.45, -0.15, 0.15, 0.45)):
            tdir = Vector((s * math.cos(ang) * 0.22, math.sin(ang) * 0.14 + 0.18, -0.03))
            tt = paw + tdir
            tt.z = 0.014
            toe_tips.append(tt)
            mk_limb(f"thal_toe_{s}_{ti}", paw, tt, 0.022, 0.010, m_scale, seg=8, tint_fn=scale_tint)
            mk_cone(f"thal_claw_{s}_{ti}", 0.014, 0.068, m_fang, loc=tt, rot=(1.4, 0, -s * 0.5), seg=8)
        mk_fin_web(f"thal_web_{s}", [paw + Vector((0, 0, 0.01))] * 4, toe_tips, m_fin, thick=0.010, tint_fn=fin_tint, sub=0)
        mk_fin_web(f"thal_efin_{s}", [sh, el], [sh + Vector((s * 0.20, -0.14, 0.08)), el + Vector((s * 0.24, -0.16, 0.02))], m_fin, thick=0.012, tint_fn=fin_tint, sub=0)

    # Reef Coral & Barnacle Encrustations on shoulders & lower back
    for ci, cp in enumerate([(0.34, 0.04, 0.68), (-0.34, 0.04, 0.66), (0.30, -0.34, 0.48), (-0.22, -0.18, 0.56), (0.48, -0.66, 0.44)]):
        vcp = Vector(cp)
        for bi in range(3):
            ang = bi * 2.1 + ci
            mk_cone(f"thal_barn_{ci}_{bi}", 0.038, 0.062, m_coral, loc=vcp + Vector((math.cos(ang) * 0.042, math.sin(ang) * 0.042, 0)), rot=(0.25 * math.sin(ang), 0.25 * math.cos(ang), 0), seg=8)
        mk_tube(f"thal_cor_{ci}", [(vcp, 0.022), (vcp + Vector((0.03 * (1 if ci % 2 else -1), -0.02, 0.12)), 0.014), (vcp + Vector((0.06 * (1 if ci % 2 else -1), -0.04, 0.20)), 0.007)], m_coral, seg=8)

    # 2) THREE Sinuous Muscular Necks + FIERCE ANGULAR DRACONIC SEA-SERPENT SKULLS
    def build_hydra_neck_and_head(hid, neck_pts, head_yaw, head_pitch, scale_h=1.0):
        # Upper muscular neck tube seamlessly continuing from metaball root
        mk_tube(f"thal_neck_{hid}", neck_pts, m_scale, seg=24, ridge=0.04, sub=1, spline_steps=4, tint_fn=scale_tint)
        # Sculpted ventral belly scutes & glowing cyan bioluminescent flank spots along neck!
        for si in range(1, len(neck_pts) - 1):
            p, r = Vector(neck_pts[si][0]), neck_pts[si][1]
            mk_sphere(f"thal_nsc_{hid}_{si}", r * 0.85, m_belly,
                      loc=p + Vector((0, r * 0.36, 0)), scale=(0.80, 0.58, 0.52), seg=14, ring=10)
            for s in (-1, 1):
                mk_sphere(f"thal_spot_{hid}_{si}_{s}", 0.024 * scale_h, m_eye,
                          loc=p + Vector((s * r * 0.94, r * 0.18, 0.04)), scale=(0.6, 1.2, 0.9), seg=8, ring=6)
        # Tall Serrated Bioluminescent Dorsal Neck Fin Crest
        fin_in, fin_out = [], []
        for si in range(len(neck_pts)):
            p, r = Vector(neck_pts[si][0]), neck_pts[si][1]
            t = si / float(len(neck_pts) - 1)
            fh = (0.16 + 0.20 * math.sin(t * math.pi)) * scale_h
            bdir = Vector((-math.sin(head_yaw) * 0.4, -0.88, 0.35)).normalized()
            fin_in.append(p + bdir * (r * 0.72))
            fin_out.append(p + bdir * (r * 0.72 + fh))
        mk_fin_web(f"thal_nfin_{hid}", fin_in, fin_out, m_fin, thick=0.014, tint_fn=fin_tint, sub=1)
        for si in range(1, len(fin_in)):
            mk_limb(f"thal_nray_{hid}_{si}", fin_in[si], fin_out[si] + Vector((0, -0.05, 0.05)), 0.012, 0.005, m_scale, seg=8)

        # FIERCE ANGULAR DRACONIC SEA-SERPENT SKULL (NO smooth sock-puppet!)
        hp = Vector(neck_pts[-1][0])
        R = Euler((head_pitch, 0.0, head_yaw)).to_matrix()
        def HP(v):
            return hp + R @ (Vector(v) * scale_h)
        h_rot = (head_pitch, 0.0, head_yaw)

        # Angular sculpted cranium & beveled draconic snout
        mk_box(f"thal_cran_{hid}", 0.30 * scale_h, 0.30 * scale_h, 0.20 * scale_h, m_scale,
               loc=HP((0, 0.04, 0.06)), rot=h_rot, bevel=0.22, arch_y=0.04 * scale_h, sub=0, tint_fn=scale_tint)
        mk_box(f"thal_snout_{hid}", 0.21 * scale_h, 0.34 * scale_h, 0.13 * scale_h, m_scale,
               loc=HP((0, 0.30, 0.02)), rot=(head_pitch - 0.06, 0, head_yaw), bevel=0.24, sub=0, tint_fn=scale_tint)
        mk_box(f"thal_snout_tip_{hid}", 0.14 * scale_h, 0.16 * scale_h, 0.10 * scale_h, m_scale,
               loc=HP((0, 0.48, 0.00)), rot=(head_pitch - 0.10, 0, head_yaw), bevel=0.26, sub=0, tint_fn=scale_tint)
        # Nasal horn ridge & nostril flares
        mk_crystal(f"thal_nhorn_{hid}", 0.028 * scale_h, 0.12 * scale_h, m_scale,
                   loc=HP((0, 0.46, 0.075)), rot=(head_pitch - 0.55, 0, head_yaw), sides=4, tint_fn=scale_tint)

        # Wide roaring angular lower jaw + dark crimson-abyssal maw + forked tongue
        mk_box(f"thal_jaw_{hid}", 0.20 * scale_h, 0.42 * scale_h, 0.085 * scale_h, m_scale,
               loc=HP((0, 0.22, -0.17)), rot=(head_pitch + 0.52, 0, head_yaw), bevel=0.26, sub=0, tint_fn=scale_tint)
        mk_sphere(f"thal_maw_{hid}", 0.115 * scale_h, m_mouth, loc=HP((0, 0.14, -0.06)), scale=(0.9, 1.3, 0.72), rot=h_rot, seg=14, ring=10)
        mk_tube(f"thal_tng_{hid}", [
            (HP((0, 0.08, -0.09)), 0.040 * scale_h),
            (HP((0, 0.26, -0.15)), 0.026 * scale_h),
            (HP((0, 0.42, -0.22)), 0.010 * scale_h),
        ], m_mouth, seg=10)

        # LARGE BLAZING CYAN GLOWING EYES (clearly visible from front & 3/4!) + Swept Armored Brow Horns ABOVE them
        for s in (-1, 1):
            mk_sphere(f"thal_eye_{hid}_{s}", 0.042 * scale_h, m_eye,
                      loc=HP((s * 0.128, 0.22, 0.068)), scale=(0.95, 1.15, 0.90), seg=12, ring=8)
            # Swept-back armored brow horn ridge framing ABOVE the eye (never covering it!)
            mk_tube(f"thal_brow_{hid}_{s}", [
                (HP((s * 0.085, 0.29, 0.112)), 0.024 * scale_h),
                (HP((s * 0.155, 0.16, 0.145)), 0.028 * scale_h),
                (HP((s * 0.195, -0.06, 0.205)), 0.012 * scale_h),
            ], m_scale, seg=10, sub=0, tint_fn=scale_tint)
            # Angular armored cheek plate under eye
            mk_box(f"thal_chk_{hid}_{s}", 0.055 * scale_h, 0.20 * scale_h, 0.070 * scale_h, m_scale,
                   loc=HP((s * 0.135, 0.12, -0.01)), rot=(head_pitch, s * 0.20, head_yaw), bevel=0.24, sub=0, tint_fn=scale_tint)

        # Curved Wet-Bone Ivory Fangs (upper + lower menacing rows!)
        for s in (-1, 1):
            for fi, (fx, fy, fz, fl) in enumerate([
                (0.056, 0.48, -0.03, 0.135),
                (0.072, 0.38, -0.03, 0.100),
                (0.082, 0.28, -0.02, 0.088),
                (0.086, 0.18, -0.01, 0.075),
            ]):
                mk_cone(f"thal_ufang_{hid}_{s}_{fi}", 0.017 * scale_h, fl * scale_h, m_fang,
                        loc=HP((s * fx, fy, fz)), rot=(head_pitch + math.pi + 0.12, 0, head_yaw), seg=8)
            for fi, (fx, fy, fz, fl) in enumerate([
                (0.048, 0.39, -0.25, 0.105),
                (0.064, 0.29, -0.20, 0.082),
                (0.074, 0.19, -0.15, 0.068),
            ]):
                mk_cone(f"thal_lfang_{hid}_{s}_{fi}", 0.015 * scale_h, fl * scale_h, m_fang,
                        loc=HP((s * fx, fy, fz)), rot=(head_pitch + 0.38, 0, head_yaw), seg=8)

        # MULTI-SPINED TRANSLUCENT BIOLUMINESCENT CYAN-TEAL FLARING CHEEK FRILLS (5 curved spines + scalloped web!)
        for s in (-1, 1):
            f_in, f_out = [], []
            frill_angles = [0.85, 0.42, 0.0, -0.42, -0.82]
            for ri, fa in enumerate(frill_angles):
                pin = HP((s * 0.145, 0.02 - ri * 0.015, 0.02 + math.sin(fa) * 0.13))
                flen = (0.24 + 0.08 * math.cos(fa * 1.4)) * scale_h
                pout = HP((s * (0.145 + math.cos(fa * 0.6) * flen), -0.18 - abs(fa) * 0.05, 0.04 + math.sin(fa) * (flen * 1.10)))
                f_in.append(pin)
                f_out.append(pout)
                mk_limb(f"thal_fray_{hid}_{s}_{ri}", pin, pout, 0.014 * scale_h, 0.005 * scale_h, m_scale, seg=8)
                mk_cone(f"thal_fsp_{hid}_{s}_{ri}", 0.010 * scale_h, 0.075 * scale_h, m_eye,
                        loc=pout, rot=(head_pitch - 0.3, s * (1.2 - fa * 0.5), head_yaw), seg=6)
            mk_fin_web(f"thal_frill_{hid}_{s}", f_in, f_out, m_fin, thick=0.012, tint_fn=fin_tint, sub=1)

        # Tall Spined Crown Dorsal Crest
        c_in = [HP((0, 0.16, 0.13)), HP((0, 0.02, 0.15)), HP((0, -0.14, 0.10))]
        c_out = [HP((0, 0.10, 0.32)), HP((0, -0.12, 0.38)), HP((0, -0.28, 0.26))]
        mk_fin_web(f"thal_hcrest_{hid}", c_in, c_out, m_fin, thick=0.012, tint_fn=fin_tint, sub=1)
        for ri in range(3):
            mk_limb(f"thal_cray_{hid}_{ri}", c_in[ri], c_out[ri], 0.013 * scale_h, 0.005 * scale_h, m_scale, seg=8)

    # Center Alpha Head
    build_hydra_neck_and_head("center", [
        ((0.00, 0.32, 1.12), 0.195),
        ((0.00, 0.24, 1.62), 0.172),
        ((0.00, 0.14, 2.08), 0.156),
        ((0.00, 0.24, 2.46), 0.145),
        ((0.00, 0.44, 2.58), 0.140),
    ], head_yaw=0.0, head_pitch=-0.10, scale_h=1.12)

    # Left Flanking Head
    build_hydra_neck_and_head("left", [
        ((-0.38, 0.24, 1.08), 0.175),
        ((-0.66, 0.14, 1.54), 0.152),
        ((-0.78, 0.18, 1.94), 0.140),
        ((-0.72, 0.38, 2.20), 0.132),
    ], head_yaw=0.38, head_pitch=-0.14, scale_h=1.00)

    # Right Flanking Head
    build_hydra_neck_and_head("right", [
        ((0.40, 0.25, 1.06), 0.175),
        ((0.70, 0.16, 1.50), 0.152),
        ((0.82, 0.20, 1.92), 0.140),
        ((0.74, 0.40, 2.22), 0.132),
    ], head_yaw=-0.40, head_pitch=-0.12, scale_h=1.02)

    export_glb("dj_thalassor.glb", 2.95)


# ==============================================================================
# 5. MYCORA, REINE DES SPORES (dj_mycora.glb) — H=2.65m
# ==============================================================================
def build_dj_mycora():
    clear_scene()
    m_chitin = make_mat("chitin_myc_forest", hex_rgb("#16281c"), rough=0.28, metal=0.26, tex_kind="stone", nrm_str=1.65)
    m_abd = make_mat("skin_myc_abdomen", hex_rgb("#261832"), rough=0.44, tex_kind="skin", nrm_str=1.55)
    m_cap = make_mat("cap_myc_purple", hex_rgb("#3b156e"), rough=0.56, emit=hex_rgb("#240848"), emit_str=0.35, tex_kind="cloth", nrm_str=1.55)
    m_lime = make_mat("eye_myc_lime", hex_rgb("#c4ff46"), rough=0.10, emit=hex_rgb("#7eff12"), emit_str=4.8)
    m_gill = make_mat("gill_myc_lime", hex_rgb("#9aff3c"), rough=0.20, emit=hex_rgb("#64eb14"), emit_str=3.0)
    m_mag = make_mat("spore_myc_magenta", hex_rgb("#ff3cc8"), rough=0.20, emit=hex_rgb("#e818a8"), emit_str=3.4)
    m_stalk = make_mat("stalk_myc_glow", hex_rgb("#3c742c"), rough=0.42, emit=hex_rgb("#3cc81c"), emit_str=1.35, tex_kind="wood", nrm_str=1.45)

    def chitin_tint(co, n, tz):
        s = 0.66 + 0.46 * smoothstep(-0.3, 0.85, n.z)
        return (s * 0.86, s * 1.06, s * 0.90)

    def cap_tint(co, n, tz):
        s = 0.62 + 0.48 * smoothstep(-0.2, 0.9, n.z)
        return (s * 1.04, s * 0.82, s * 1.14)

    # 1) Bulbous Veined Spider Abdomen & Armored Chitin Plates
    mk_sphere("myc_abdomen", 0.56, m_abd, loc=(0, -0.44, 0.94), scale=(1.04, 1.24, 0.96), seg=32, ring=22, sculpt=0.045, seed=3.4, sub=1)
    for bi in range(4):
        bz = 0.70 + bi * 0.16
        by = -0.96 + abs(bi - 1.5) * 0.08
        mk_torus(f"myc_abd_band_{bi}", (0, by + 0.14, bz), 0.48 - abs(bi - 1.5) * 0.06, 0.036, m_chitin, rot=(0.35, 0, 0), seg=22, rseg=8, arc=math.pi, tint_fn=chitin_tint)
    mk_cone("myc_spinneret", 0.095, 0.24, m_chitin, loc=(0, -1.08, 0.80), rot=(1.75, 0, 0), seg=12, tint_fn=chitin_tint)

    # Large Luminous Magenta Spore Pustules on abdomen flanks
    pustules = [
        (0.46, -0.32, 1.16, 0.165), (-0.46, -0.32, 1.16, 0.165),
        (0.50, -0.62, 1.02, 0.145), (-0.50, -0.62, 1.02, 0.145),
        (0.32, -0.12, 1.22, 0.132), (-0.32, -0.12, 1.22, 0.132),
        (0.28, -0.84, 1.12, 0.120), (-0.28, -0.84, 1.12, 0.120),
    ]
    for pi, (px, py, pz, pr) in enumerate(pustules):
        mk_sphere(f"myc_pust_{pi}", pr, m_mag, loc=(px, py, pz), scale=(1.0, 1.05, 0.85), seg=14, ring=10, sculpt=0.06, seed=pi * 2.1)

    # Glowing Toxic-Lime Mycelial Veins crawling across abdomen
    for vi in range(8):
        ang = -1.4 + vi * 0.40
        mk_tube(f"myc_vein_{vi}", [
            ((math.sin(ang) * 0.20, -0.36, 1.44), 0.022),
            ((math.sin(ang) * 0.52, -0.44 + math.cos(ang) * 0.18, 1.10), 0.018),
            ((math.sin(ang) * 0.56, -0.52 + math.cos(ang) * 0.22, 0.76), 0.012),
        ], m_gill, seg=8)

    # 2) DRAMATIC UNDULATING DARK-VIOLET UMBRELLA MUSHROOM CANOPY (NO smooth bun & yellow cylinder!)
    # Organically flared fluted bioluminescent stalk seamlessly fanning into the gills!
    cap_c = Vector((0, -0.34, 1.92))
    bm_st = bmesh.new()
    st_rings = []
    n_st_s, n_st_r = 28, 8
    for j in range(n_st_r + 1):
        t = j / float(n_st_r)
        z = 1.26 + t * 0.68
        # Tucked organic base inside abdomen -> pinched waist -> wide flaring gill-bell top!
        rr = 0.22 * ((1.0 - t) ** 1.4) + 0.17 + 0.36 * (t ** 2.6)
        rv = []
        for i in range(n_st_s):
            a = 2.0 * math.pi * i / n_st_s
            flute = 1.0 + math.sin(a * 14.0) * (0.04 + 0.06 * t)
            rv.append(bm_st.verts.new((math.cos(a) * rr * flute, -0.34 + math.sin(a) * rr * flute * 0.96, z)))
        st_rings.append(rv)
    for j in range(n_st_r):
        for i in range(n_st_s):
            ni = (i + 1) % n_st_s
            bm_st.faces.new((st_rings[j][i], st_rings[j][ni], st_rings[j+1][ni], st_rings[j+1][i]))
    add_bm("myc_stalk_fluted", bm_st, m_stalk, smooth=True, seed=2.2, sub=1)

    # Sculpted Wide Umbrella Dark-Violet Mushroom Canopy with Peaked Bell-Dome & Undulating Wavy Rim!
    bm_cap = bmesh.new()
    n_rad, n_ring = 40, 12
    cap_rings = []
    for j in range(n_ring + 1):
        t = j / float(n_ring)
        if t <= 0.84:
            u = t / 0.84
            # Wide undulating umbrella profile with subtle bell-peak at center!
            rr = 0.03 + 1.16 * (u ** 0.82)
            zz = 0.68 * ((1.0 - u) ** 1.25) + 0.14 * math.sin(u * math.pi)
        else:
            u = (t - 0.84) / 0.16
            rr = 1.19 - 0.14 * u
            zz = -0.08 * math.sin(u * math.pi * 0.6)
        rv = []
        for i in range(n_rad):
            a = 2.0 * math.pi * i / n_rad
            wave = (math.sin(a * 6.0 + 0.4) * 0.065 + math.cos(a * 11.0 - 0.8) * 0.030) * (t ** 1.4)
            r_loc = rr * (1.0 + wave)
            z_loc = zz + wave * 0.85
            rv.append(bm_cap.verts.new(cap_c + Vector((math.cos(a) * r_loc, math.sin(a) * r_loc * 0.95, z_loc))))
        cap_rings.append(rv)
    for j in range(n_ring):
        for i in range(n_rad):
            ni = (i + 1) % n_rad
            bm_cap.faces.new((cap_rings[j][i], cap_rings[j][ni], cap_rings[j+1][ni], cap_rings[j+1][i]))
    apex = bm_cap.verts.new(cap_c + Vector((0, 0, 0.72)))
    for i in range(n_rad):
        ni = (i + 1) % n_rad
        bm_cap.faces.new((cap_rings[0][ni], cap_rings[0][i], apex))
    add_bm("myc_cap_dome", bm_cap, m_cap, smooth=True, seed=7.1, tint_fn=cap_tint, sub=1)

    # 22 Glowing Luminous Magenta & Toxic-Lime Spore Pustules/Warts across the dark-violet canopy!
    for wi in range(22):
        ang = wi * 2.399
        u = 0.18 + (wi % 7) * 0.115
        rad = 0.03 + 1.14 * (u ** 0.82)
        wz = cap_c.z + 0.68 * ((1.0 - u) ** 1.25) + 0.14 * math.sin(u * math.pi)
        mk_sphere(f"myc_wart_{wi}", 0.056 + (wi % 3) * 0.018, m_mag if wi % 2 == 0 else m_lime,
                  loc=(math.cos(ang) * rad, cap_c.y + math.sin(ang) * rad * 0.95, wz), scale=(1.05, 1.05, 0.58), seg=10, ring=8)

    # 8 Radial Glowing Toxic-Lime Veins crawling from the cap peak down to the wavy rim
    for vi in range(8):
        ang = 2.0 * math.pi * vi / 8.0 + 0.2
        vpts = []
        for k in range(5):
            u = 0.10 + k * 0.20
            rad = 0.03 + 1.15 * (u ** 0.82)
            wz = cap_c.z + 0.68 * ((1.0 - u) ** 1.25) + 0.14 * math.sin(u * math.pi) + 0.015
            vpts.append(((math.cos(ang + math.sin(k * 1.4) * 0.12) * rad, cap_c.y + math.sin(ang + math.sin(k * 1.4) * 0.12) * rad * 0.95, wz), 0.015 - k * 0.0018))
        mk_tube(f"myc_cap_vein_{vi}", vpts, m_gill, seg=8)

    # 44 Curved Radial Glowing Toxic-Lime Gills fanning underneath the cap!
    for gi in range(44):
        ang = 2.0 * math.pi * gi / 44.0
        ca, sa = math.cos(ang), math.sin(ang)
        p_in = cap_c + Vector((ca * 0.24, sa * 0.23, -0.06))
        p_out = cap_c + Vector((ca * 1.06, sa * 1.00, 0.00))
        mk_blade(f"myc_gill_{gi}", p_in, p_out, 0.070, 0.012, m_gill, steps=5, smooth=True, flat_normal=(-sa, ca, 0))

    # 22 Organic Curved Hanging Luminescent Slime Tendrils around cap rim
    for ti in range(22):
        ang = 2.0 * math.pi * ti / 22.0 + 0.1
        ca, sa = math.cos(ang), math.sin(ang)
        rx = ca * 1.09
        ry = cap_c.y + sa * 1.03
        tlen = 0.22 + (ti % 4) * 0.10
        sway = 0.05 * math.sin(ti * 1.7)
        mk_tube(f"myc_drip_{ti}", [
            ((rx, ry, cap_c.z - 0.02), 0.024),
            ((rx * 1.03 + sway, ry + sway, cap_c.z - tlen * 0.52), 0.013),
            ((rx * 1.01 - sway * 0.5, ry, cap_c.z - tlen), 0.007),
        ], m_gill, seg=8)
        mk_sphere(f"myc_drop_{ti}", 0.026, m_lime, loc=(rx * 1.01 - sway * 0.5, ry, cap_c.z - tlen - 0.014), scale=(0.85, 0.85, 1.30), seg=8, ring=6)

    # Mini Glowing Mushrooms sprouting on shoulders
    for mi, (mx, my, mz, mr) in enumerate([(0.34, 0.04, 1.08, 0.08), (-0.34, 0.04, 1.08, 0.08), (0.24, -0.08, 1.22, 0.065), (-0.24, -0.08, 1.22, 0.065)]):
        mk_cyl(f"myc_minst_{mi}", mr * 0.26, mr * 0.20, mr * 1.8, m_gill, loc=(mx, my, mz + mr * 0.8), seg=8)
        mk_sphere(f"myc_mincp_{mi}", mr, m_cap, loc=(mx, my, mz + mr * 1.7), scale=(1.1, 1.1, 0.55), seg=12, ring=8)

    # 3) MENACING ANGULAR DARK-EMERALD SPIDER HEAD & 4 LARGE BLAZING TOXIC-LIME EYES!
    # Angular faceted carapace cephalothorax (extends to y ≈ 0.56 at front)
    mk_box("myc_ceph_core", 0.62, 0.62, 0.44, m_chitin, loc=(0, 0.22, 0.78), rot=(0.12, 0, 0), bevel=0.28, arch_y=0.06, sub=1, tint_fn=chitin_tint)
    mk_box("myc_ceph_face", 0.44, 0.34, 0.34, m_chitin, loc=(0, 0.46, 0.76), rot=(0.20, 0, 0), bevel=0.26, sub=1, tint_fn=chitin_tint)
    # Sharp chitin crown horns & angular brow ridges
    for s in (-1, 1):
        mk_crystal(f"myc_hhorn_{s}", 0.058, 0.28, m_chitin, loc=(s * 0.20, 0.30, 1.06), rot=(-0.42, s * 0.44, 0), sides=5, tint_fn=chitin_tint)
        mk_crystal(f"myc_hsp_{s}", 0.038, 0.18, m_chitin, loc=(s * 0.30, 0.42, 0.90), rot=(0.25, s * 0.68, 0), sides=5, tint_fn=chitin_tint)
        # Angular brow ridge sitting ABOVE the eyes
        mk_box(f"myc_brow_{s}", 0.16, 0.08, 0.042, m_chitin, loc=(s * 0.14, 0.58, 0.935), rot=(0.18, s * 0.26, -s * 0.26), bevel=0.25, sub=0, tint_fn=chitin_tint)

    # 4 LARGE BLAZING TOXIC-LIME SPIDER EYES (placed prominently OUTSIDE front face y=0.63..0.66!)
    for s in (-1, 1):
        # 2 LARGE central forward-facing main spider eyes
        mk_sphere(f"myc_eye_m_{s}", 0.064, m_lime, loc=(s * 0.105, 0.648, 0.805), scale=(1.0, 0.85, 1.0), seg=14, ring=10)
        # 2 upper-outer flanking spider eyes
        mk_sphere(f"myc_eye_s_{s}", 0.042, m_lime, loc=(s * 0.215, 0.595, 0.870), scale=(1.0, 0.85, 1.0), seg=12, ring=8)

    # Sharp Curved Armored Chelicerae (Mandibles) + Blazing Venomous Fangs + Pedipalps
    for s in (-1, 1):
        mk_tube(f"myc_mand_{s}", [
            ((s * 0.11, 0.58, 0.68), 0.056),
            ((s * 0.14, 0.72, 0.54), 0.038),
            ((s * 0.06, 0.76, 0.38), 0.014),
        ], m_chitin, seg=10, tint_fn=chitin_tint)
        mk_cone(f"myc_fang_{s}", 0.022, 0.14, m_lime, loc=(s * 0.06, 0.76, 0.38), rot=(2.9, s * -0.25, 0), seg=8)
        mk_tube(f"myc_palp_{s}", [
            ((s * 0.24, 0.52, 0.68), 0.040),
            ((s * 0.34, 0.68, 0.56), 0.026),
            ((s * 0.26, 0.80, 0.40), 0.012),
        ], m_chitin, seg=10, tint_fn=chitin_tint)

    # 4) 6 Sleek Multi-Jointed Armored Spider Legs with Glowing Toxic-Lime Knee Joints & Razor Tips (Z=0)
    leg_specs = [
        (0, 0.38, 0.68, 0.80, 1.32, 1.06, 1.06, 0.72, 1.24, 1.20),
        (1, 0.14, 0.82, 0.22, 1.38, 1.26, 0.26, 0.74, 1.48, 0.28),
        (2, -0.10, 0.74, -0.44, 1.28, 1.16, -0.78, 0.68, 1.36, -0.98),
    ]
    for li, hy, kx, ky, kz, sx, sy, sz, fx, fy in leg_specs:
        for s in (-1, 1):
            hip = Vector((s * 0.30, hy, 0.72))
            knee = Vector((s * kx, ky, kz))
            shin = Vector((s * sx, sy, sz))
            foot = Vector((s * fx, fy, 0.0))
            mk_sphere(f"myc_coxa_{li}_{s}", 0.090, m_chitin, loc=hip, seg=12, ring=8, tint_fn=chitin_tint)
            mk_limb(f"myc_fem_{li}_{s}", hip, knee, 0.080, 0.060, m_chitin, seg=18, bulge=0.14, sub=1, tint_fn=chitin_tint)
            # Glowing toxic-lime knee joint!
            mk_sphere(f"myc_kn_{li}_{s}", 0.072, m_lime, loc=knee, seg=14, ring=10)
            mk_cone(f"myc_knsp_{li}_{s}", 0.030, 0.18, m_chitin, loc=knee + Vector((0, 0, 0.05)), rot=(0.15, s * 0.35, 0), seg=10, tint_fn=chitin_tint)
            mk_limb(f"myc_tib_{li}_{s}", knee, shin, 0.060, 0.042, m_chitin, seg=18, bulge=0.10, sub=1, tint_fn=chitin_tint)
            mk_sphere(f"myc_shj_{li}_{s}", 0.048, m_gill, loc=shin, seg=10, ring=8)
            for bi in (0.35, 0.65):
                bp = knee.lerp(shin, bi)
                mk_cone(f"myc_barb_{li}_{s}_{int(bi*10)}", 0.018, 0.090, m_chitin, loc=bp, rot=(0.4, s * 1.1, 0), seg=8, tint_fn=chitin_tint)
            mk_blade(f"myc_tars_{li}_{s}", shin, foot, 0.046, 0.022, m_chitin, steps=8, tint_fn=chitin_tint)
            mk_torus(f"myc_lv_{li}_{s}", knee.lerp(shin, 0.35), 0.058, 0.010, m_lime, rot=(0.4, s * 0.6, 0), seg=14, rseg=6)

    # 5) Drifting Bioluminescent Spore Orbs around Canopy
    for oi in range(14):
        ang = oi * 2.399
        rad = 1.08 + (oi % 3) * 0.22
        oz = 1.45 + (oi % 5) * 0.26
        mk_sphere(f"myc_orb_{oi}", 0.026 + (oi % 3) * 0.010, m_lime if oi % 2 == 0 else m_mag,
                  loc=(math.cos(ang) * rad, -0.20 + math.sin(ang) * rad, oz), seg=10, ring=8)

    export_glb("dj_mycora.glb", 2.65)


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    builders = {
        "valkor": build_dj_valkor,
        "glaciaris": build_dj_glaciaris,
        "malefor": build_dj_malefor,
        "thalassor": build_dj_thalassor,
        "mycora": build_dj_mycora,
    }
    targets = argv if argv else list(builders.keys())
    for k in targets:
        if k in builders:
            builders[k]()
    print(f"=== DONE: {len(targets)} Donjon Bosses exported successfully ===")
