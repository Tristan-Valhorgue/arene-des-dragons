# -*- coding: utf-8 -*-
"""Générateur Blender 5.3 UHQ V5 PBR 1024×1024 (Normal + Roughness + Cavity AO + UV tri-planaires) :
Donjon Boss Lot 2 — 5 Boss AAA (25k–50k polys chacun) :
  1. dj_vulkrag.glb    — Vulkrag, Titan Forgeron (3.05m)
  2. dj_chronovex.glb  — Chronovex, Archonte du Temps (2.85m)
  3. dj_nyxaroth.glb   — Nyxaroth, Assassin du Néant (2.68m)
  4. dj_sylvanok.glb   — Sylvanok, Tréant Corrompu (3.00m)
  5. dj_abysmalis.glb  — Abysmalis, Empereur Dragonoïde (3.15m)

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


def make_mat(name, col, rough=0.58, metal=0.0, emit=None, emit_str=0.0, tex_kind=None, nrm_str=1.4, alpha=1.0):
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = min(0.84, metal)
    if alpha < 0.99:
        bsdf.inputs["Alpha"].default_value = alpha
        if hasattr(m, "blend_method"):
            m.blend_method = "BLEND"

    if tex_kind is None and not (emit and emit_str > 1.5) and alpha >= 0.99:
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


def paint_cavity(ob, tint_fn=None, ao_min=0.38, ao_max=1.14, seed=1.0, xform=None):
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
            c_val = max(-0.45, min(0.45, cav.get(vi, 0.0) * 1.8))
            micro = fbm(co.x, co.y, co.z, 20.0, seed) * 0.09
            s = max(0.24, min(1.20, ao_min + (ao_max - ao_min) * (0.28 * tz + 0.72 * nup) + c_val + micro))
            r, g, b = s, s, s
            if tint_fn:
                wco = mw @ co
                wn = (rm @ n).normalized()
                tr, tg, tb = tint_fn(wco, wn, tz)
                r, g, b = r * tr, g * tg, b * tb
            ca.data[li].color = (max(0.0, min(1.0, r)), max(0.0, min(1.0, g)), max(0.0, min(1.0, b)), 1.0)


def add_bm(name, bm, mat, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=True, seed=1.0, tint_fn=None, sub=0, ao_min=0.38, ao_max=1.14):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if sub > 0 and len(bm.faces) < 2600:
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
def mk_sphere(name, r, mat, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), seg=24, ring=16, sculpt=0.0, freq=7.0, seed=1.0, smooth=True, tint_fn=None, sub=0, ao_min=0.38, ao_max=1.14):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=ring, radius=r)
    if sculpt > 0:
        for v in bm.verts:
            v.co *= 1.0 + fbm(v.co.x / max(r, 0.05), v.co.y / max(r, 0.05), v.co.z / max(r, 0.05), freq, seed) * sculpt
    return add_bm(name, bm, mat, loc, rot, scale, smooth=smooth, seed=seed, tint_fn=tint_fn, sub=sub, ao_min=ao_min, ao_max=ao_max)


def mk_box(name, sx, sy, sz, mat, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.14, segs=2, arch_y=0.0, v_drop=0.0, smooth=True, seed=1.0, sub=0, tint_fn=None, ao_min=0.38, ao_max=1.14):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    if arch_y or v_drop:
        bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=2, use_grid_fill=True)
    for v in bm.verts:
        nx = v.co.x * 2.0
        nz = v.co.z * 2.0
        v.co.x *= sx
        v.co.y *= sy
        v.co.z *= sz
        if arch_y:
            v.co.y += (1.0 - nx * nx) * arch_y
        if v_drop:
            v.co.z -= (1.0 - abs(nx)) * v_drop * (0.5 - 0.5 * nz)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(sx, sy, sz) * bevel, segments=segs, affect="EDGES", clamp_overlap=True)
    return add_bm(name, bm, mat, loc, rot, smooth=smooth, seed=seed, sub=sub, tint_fn=tint_fn, ao_min=ao_min, ao_max=ao_max)


def mk_rock_block(name, sx, sy, sz, mat, loc=(0, 0, 0), rot=(0, 0, 0), sculpt=0.14, seed=1.0, tint_fn=None, ao_min=0.25, ao_max=0.95, sub=1):
    """Bloc de basalte volcanique anguleux et fracturé (aspect roche ciselée, pas boule molle)."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=2, use_grid_fill=True)
    for v in bm.verts:
        nx, ny, nz = v.co.x * 2.0, v.co.y * 2.0, v.co.z * 2.0
        # légère facettisation anguleuse
        d = fbm(nx * 1.4, ny * 1.4, nz * 1.4, 4.2, seed) * sculpt
        v.co.x = v.co.x * sx * (1.0 + d)
        v.co.y = v.co.y * sy * (1.0 + d * 0.9)
        v.co.z = v.co.z * sz * (1.0 + d * 0.85)
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(sx, sy, sz) * 0.06, segments=1, affect="EDGES", clamp_overlap=True)
    return add_bm(name, bm, mat, loc, rot, smooth=False, seed=seed, sub=sub, tint_fn=tint_fn, ao_min=ao_min, ao_max=ao_max)


def mk_cyl(name, r1, r2, h, mat, loc=(0, 0, 0), rot=(0, 0, 0), seg=24, rings=8, bulge=0.0, sculpt=0.0, smooth=True, seed=1.0, sub=0, tint_fn=None, ao_min=0.38, ao_max=1.14):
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
    return add_bm(name, bm, mat, loc, rot, smooth=smooth, seed=seed, sub=sub, tint_fn=tint_fn, ao_min=ao_min, ao_max=ao_max)


def mk_limb(name, p1, p2, r1, r2, mat, seg=22, rings=7, bulge=0.14, sculpt=0.0, smooth=True, seed=1.0, sub=0, tint_fn=None, ao_min=0.38, ao_max=1.14):
    v1, v2 = Vector(p1), Vector(p2)
    dv = v2 - v1
    if dv.length < 1e-4:
        return None
    q = Vector((0, 0, 1)).rotation_difference(dv.normalized())
    return mk_cyl(name, r1, r2, dv.length, mat, loc=(v1 + v2) * 0.5, rot=q.to_euler(), seg=seg, rings=rings, bulge=bulge, sculpt=sculpt, smooth=smooth, seed=seed, sub=sub, tint_fn=tint_fn, ao_min=ao_min, ao_max=ao_max)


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


def mk_tube(name, pts_r, mat, seg=16, ridge=0.0, twist=0.0, sub=0, smooth_spline=True, tint_fn=None, smooth=True, spline_steps=4, default_r=0.024, ao_min=0.38, ao_max=1.14):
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
        rv = []
        for i in range(seg):
            a = 2.0 * math.pi * i / seg + twist * idx
            r = rad * (1.0 + math.sin(idx * 2.4 + a * 3.0) * ridge)
            rv.append(bm.verts.new(p + (side * math.cos(a) + up2 * math.sin(a)) * max(0.004, r)))
        rings.append(rv)
    for j in range(n - 1):
        for i in range(seg):
            ni = (i + 1) % seg
            bm.faces.new((rings[j][i], rings[j][ni], rings[j+1][ni], rings[j+1][i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return add_bm(name, bm, mat, smooth=smooth, sub=sub, tint_fn=tint_fn, ao_min=ao_min, ao_max=ao_max)


def mk_torus(name, center, major, minor, mat, rot=(0, 0, 0), seg=32, rseg=10, sub=0, arc=2.0 * math.pi, tint_fn=None):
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


def mk_robe(name, r_top, r_bot, h, z_mid, mat, seg=44, folds=8, tatter=0.10, seed=1.0, sub=0, tint_fn=None, thick=0.020, y_scale=0.88, y_shift=0.0, n_rings=18):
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


def mk_loft(name, sections, mat, seg=28, cap_ends=True, smooth=True, seed=1.0, tint_fn=None, sub=0, ao_min=0.38, ao_max=1.14):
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
    return add_bm(name, bm, mat, smooth=smooth, seed=seed, tint_fn=tint_fn, sub=sub, ao_min=ao_min, ao_max=ao_max)


def mk_open_hood(name, center, r_x, r_y, h_hood, mat, thick=0.026, peak_back=0.14, peak_up=0.18, seg_u=26, seg_v=14, tint_fn=None):
    """Capuche pointue OUVERTE DEVANT (+Y) pour laisser 100% visible le masque et les yeux !"""
    c = Vector(center)
    bm = bmesh.new()
    grid = []
    # v goes from bottom rim (0) to top crown (1)
    # u goes around the back from right cheek (-0.28*pi) through back (-0.5*pi -> -pi -> -1.5*pi) to left cheek
    # Wait: in XY plane, +Y is pi/2, -Y is -pi/2 (or 3pi/2), +X is 0, -X is pi.
    # We want OPEN front around +Y (pi/2). So arc covers from (pi/2 + open_half) to (2.5*pi - open_half).
    for iv in range(seg_v + 1):
        tv = iv / float(seg_v)
        # arch profile: wider at middle, narrows to pointed peak at top
        z = c.z - h_hood * 0.42 + h_hood * tv + (tv ** 2.2) * peak_up
        # opening angle narrows near top brow peak so hood overhangs forehead
        open_half = 0.34 * math.pi * (1.0 - 0.55 * (tv ** 1.6))
        a_start = math.pi * 0.5 + open_half
        a_end = math.pi * 2.5 - open_half
        rad_sc = (0.94 + 0.16 * math.sin(tv * math.pi)) * (1.0 - 0.58 * (tv ** 2.4))
        row = []
        for iu in range(seg_u + 1):
            tu = iu / float(seg_u)
            a = a_start + (a_end - a_start) * tu
            ca, sa = math.cos(a), math.sin(a)
            # pull back peak towards -Y at top
            y_pull = -peak_back * (tv ** 1.9) * max(0.0, -sa * 0.7 + 0.3)
            # slight overhang brow forward at top-front rim
            y_brow = 0.055 * math.sin(tv * math.pi) * max(0.0, sa)
            # subtle cloth drape folds
            fold = 1.0 + math.sin(tu * math.pi * 6.0) * 0.03 * (1.0 - tv * 0.5)
            px = c.x + ca * r_x * rad_sc * fold
            py = c.y + sa * r_y * rad_sc * fold + y_pull + y_brow
            row.append(bm.verts.new((px, py, z)))
        grid.append(row)
    for iv in range(seg_v):
        for iu in range(seg_u):
            bm.faces.new((grid[iv][iu], grid[iv][iu + 1], grid[iv + 1][iu + 1], grid[iv + 1][iu]))
    # close top pointed apex nicely
    apex = bm.verts.new((c.x, c.y - peak_back * 1.15, c.z + h_hood * 0.62 + peak_up))
    for iu in range(seg_u):
        bm.faces.new((grid[-1][iu], grid[-1][iu + 1], apex))
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick)
    return add_bm(name, bm, mat, smooth=True, sub=0, tint_fn=tint_fn)


def mk_mask_sculpt(name, center, w, h, d, mat, chin_taper=0.45, cheek_sharp=0.22, brow_ridge=0.025, nose_h=0.035, seg_u=20, seg_v=18, tint_fn=None):
    """Masque facial sculpté anguleux et noble (front +Y) : arcades sourcilières, arête nasale, pommettes et menton en V."""
    c = Vector(center)
    bm = bmesh.new()
    grid = []
    for iv in range(seg_v + 1):
        tv = iv / float(seg_v)  # 0=chin, 1=forehead
        z = c.z + (tv - 0.5) * h
        # V-tapered jaw to broad cheekbones to rounded brow
        if tv < 0.45:
            w_t = chin_taper + (1.0 - chin_taper) * (tv / 0.45) ** 0.72
        else:
            w_t = 1.0 - 0.16 * ((tv - 0.45) / 0.55) ** 1.6
        row = []
        for iu in range(seg_u + 1):
            tu = (iu / float(seg_u)) * 2.0 - 1.0  # -1..1
            a = tu * math.pi * 0.48
            lx = math.sin(a) * w * 0.5 * w_t
            ly = math.cos(a) * d
            # sharp angular cheekbone facet
            ly += cheek_sharp * d * math.exp(-((tv - 0.50) / 0.18) ** 2) * (1.0 - abs(tu) * 0.5)
            # sculpted brow ridge
            ly += brow_ridge * math.exp(-((tv - 0.72) / 0.08) ** 2) * (1.0 - 0.35 * tu * tu)
            # recessed eye sockets
            eye_l = math.exp(-((tu + 0.34) / 0.16) ** 2 - ((tv - 0.60) / 0.08) ** 2)
            eye_r = math.exp(-((tu - 0.34) / 0.16) ** 2 - ((tv - 0.60) / 0.08) ** 2)
            ly -= 0.026 * (eye_l + eye_r)
            # crisp central nose ridge
            nose = math.exp(-(tu / 0.12) ** 2) * smoothstep(0.30, 0.42, tv) * smoothstep(0.76, 0.64, tv)
            ly += nose_h * nose
            # subtle V-keel at chin
            ly += 0.015 * (1.0 - abs(tu)) * smoothstep(0.32, 0.05, tv)
            row.append(bm.verts.new((c.x + lx, c.y + ly, z)))
        grid.append(row)
    for iv in range(seg_v):
        for iu in range(seg_u):
            bm.faces.new((grid[iv][iu], grid[iv][iu + 1], grid[iv + 1][iu + 1], grid[iv + 1][iu]))
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.016)
    return add_bm(name, bm, mat, smooth=True, sub=0, tint_fn=tint_fn)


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


def mk_cape(name, p_top, w_top, w_bot, h, sweep_back, mat, folds=7, tatter=0.09, thick=0.020, seed=2.0, tint_fn=None, nx=20, nz=14, sweep_x=0.0):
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
            arch = (1.0 - tx * tx) * (-0.07 - 0.08 * tz)
            pleat = math.sin(tx * math.pi * folds * 0.5 + seed) * 0.038 * (0.25 + 0.75 * tz)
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
        mk_torus(f"{name}_{i}", p, link_r, link_t, mat, rot=(r_x, 0.0, tang_a), seg=12, rseg=6)


def mk_gear(name, center, r_outer, r_inner, thick, teeth, mat, rot=(math.pi * 0.5, 0, 0)):
    mk_torus(name + "_rim", center, (r_outer + r_inner) * 0.5, (r_outer - r_inner) * 0.42, mat, rot=rot, seg=32, rseg=8)
    R = Euler(rot).to_matrix()
    c = Vector(center)
    tooth_w = 2.0 * math.pi * r_outer / (teeth * 2.3)
    tooth_h = (r_outer - r_inner) * 0.52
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
    mk_sphere(name + "_c", r * 0.26, mat_core, loc=c + n * (r * 0.10), seg=10, ring=7)
    for i in range(petals):
        a = 2.0 * math.pi * i / petals
        d_local = Vector((math.cos(a) * r, math.sin(a) * r, r * 0.36))
        p_tip = c + R @ d_local
        mk_blade(f"{name}_p{i}", c, p_tip, r * 0.32, r * 0.07, mat_petal, hook=r * 0.14, steps=4, smooth=True)


def mk_wing_panel(name, spar_a, spar_b, mat, scallop=0.16, thick=0.015, steps_u=11, steps_v=8, seed=1.0, tint_fn=None):
    bm = bmesh.new()
    grid = []
    for iv in range(steps_v + 1):
        tv = iv / float(steps_v)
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
            arch = math.sin(tu * math.pi)
            billow = arch * (0.04 + 0.055 * tv)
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


def mk_flame_cluster(name, base_loc, tilt_vec, mat_outer, mat_inner, scale=1.0):
    """Langues de flammes déchiquetées et élancées (pour les cheminées de Vulkrag)."""
    b = Vector(base_loc)
    tv = Vector(tilt_vec).normalized()
    specs = [
        (0.0, 0.0, 0.42, 0.075, 0.04, mat_outer),
        (0.05, -0.03, 0.34, 0.060, -0.05, mat_outer),
        (-0.05, 0.02, 0.31, 0.056, 0.06, mat_outer),
        (0.02, 0.04, 0.25, 0.048, -0.03, mat_inner),
        (-0.02, -0.02, 0.28, 0.052, 0.03, mat_inner),
    ]
    for i, (ox, oy, fh, fw, cv, mat_f) in enumerate(specs):
        p0 = b + Vector((ox * scale, oy * scale, -0.02))
        p1 = p0 + tv * (fh * scale) + Vector((ox * 0.5 * scale, oy * 0.5 * scale, 0.0))
        mk_blade(f"{name}_fl_{i}", p0, p1, fw * scale, fw * 0.36 * scale, mat_f, curve=cv * scale, hook=0.03 * scale, steps=7, smooth=True)


def mk_thorny_vine(name, pts_r, mat_vine, mat_thorn, n_thorns=8, seed=1.0):
    """Liane organique courbe hérissée de petites épines émeraude lumineuses."""
    mk_tube(name, pts_r, mat_vine, seg=10, ridge=0.05, spline_steps=4)
    pts = [Vector(p[0]) for p in pts_r]
    if len(pts) < 2:
        return
    for i in range(n_thorns):
        t = (i + 0.5) / float(n_thorns)
        seg_f = t * (len(pts) - 1)
        idx = min(len(pts) - 2, int(seg_f))
        frac = seg_f - idx
        p = pts[idx].lerp(pts[idx + 1], frac)
        tang = (pts[idx + 1] - pts[idx]).normalized()
        up = Vector((0, 0, 1)) if abs(tang.z) < 0.85 else Vector((1, 0, 0))
        side = tang.cross(up).normalized()
        up2 = side.cross(tang).normalized()
        ang = i * 2.1 + seed
        dir_t = (side * math.cos(ang) + up2 * math.sin(ang) + tang * 0.35).normalized()
        q = Vector((0, 0, 1)).rotation_difference(dir_t).to_euler()
        mk_crystal(f"{name}_th_{i}", 0.015, 0.075, mat_thorn, loc=p + dir_t * 0.025, rot=q, sides=4)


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
# 1. VULKRAG, TITAN FORGERON (dj_vulkrag.glb) — 3.05m
# ==============================================================================
def build_dj_vulkrag():
    clear_scene()
    # Dark charcoal-black cracked volcanic basalt (NOT brown!)
    m_basalt = make_mat("stone_basalt_vulkrag", hex_rgb("#181212"), rough=0.82, tex_kind="stone", nrm_str=2.0)
    m_basalt_dk = make_mat("stone_basalt_char", hex_rgb("#100d0e"), rough=0.88, tex_kind="stone", nrm_str=2.1)
    # Hammered dark forged iron (catches steel highlights, not pitch-black blob)
    m_iron = make_mat("iron_hammered_vulkrag", hex_rgb("#484b54"), rough=0.40, metal=0.74, tex_kind="metal", nrm_str=1.55)
    m_iron_dark = make_mat("iron_dark_vulkrag", hex_rgb("#2b2d34"), rough=0.48, metal=0.68, tex_kind="metal", nrm_str=1.50)
    # Incandescent orange-gold magma veins & furnace heart
    m_lava = make_mat("glow_lava_vulkrag", hex_rgb("#ff4e08"), rough=0.18, emit=hex_rgb("#ff4805"), emit_str=4.2)
    m_gold_core = make_mat("glow_forge_gold", hex_rgb("#ffae1a"), rough=0.12, emit=hex_rgb("#ff9810"), emit_str=4.4)
    m_leather = make_mat("cloth_apron_vulkrag", hex_rgb("#2a1e18"), rough=0.82, tex_kind="cloth", nrm_str=1.5)
    m_horn = make_mat("horn_vulkrag", hex_rgb("#685240"), rough=0.50, tex_kind="stone", nrm_str=1.45)

    def basalt_tint(co, n, tz):
        s = 0.58 + 0.36 * smoothstep(-0.2, 0.85, n.z)
        return (s * 0.98, s * 0.93, s * 0.94)

    # --- 1. Articulated Cracked-Basalt Titan Torso with GENUINELY OPEN Furnace Chamber ---
    # Inner dark back-core spine behind furnace (y = -0.18)
    mk_rock_block("torso_back_core", 0.68, 0.32, 0.88, m_basalt_dk, loc=(0.0, -0.18, 1.66), sculpt=0.12, seed=1.1, tint_fn=basalt_tint)
    # Upper volcanic basalt pectoral & trap rock plates (z = 1.84..2.24)
    for s in (-1, 1):
        mk_rock_block(f"pec_rock_{s}", 0.36, 0.38, 0.34, m_basalt, loc=(s * 0.24, 0.06, 2.02), rot=(0.08, s * 0.10, -s * 0.14), sculpt=0.15, seed=2.0 + s, tint_fn=basalt_tint)
        mk_rock_block(f"trap_rock_{s}", 0.30, 0.30, 0.24, m_basalt, loc=(s * 0.26, -0.06, 2.22), rot=(-0.12, -s * 0.28, 0), sculpt=0.14, seed=3.0 + s, tint_fn=basalt_tint)
        # Side rib basalt pillars flanking the open furnace chamber
        mk_rock_block(f"rib_pillar_{s}", 0.22, 0.34, 0.52, m_basalt, loc=(s * 0.36, 0.02, 1.60), rot=(0.04, -s * 0.08, -s * 0.16), sculpt=0.15, seed=4.0 + s, tint_fn=basalt_tint)
        # Back shoulder boulder plates
        mk_rock_block(f"back_plate_{s}", 0.36, 0.26, 0.44, m_basalt, loc=(s * 0.24, -0.24, 1.94), rot=(-0.12, s * 0.12, s * 0.14), sculpt=0.16, seed=5.0 + s, tint_fn=basalt_tint)
    # Lower pelvis & waist volcanic rock block
    mk_rock_block("pelvis_rock", 0.64, 0.42, 0.28, m_basalt, loc=(0.0, 0.0, 1.18), sculpt=0.13, seed=6.1, tint_fn=basalt_tint)

    # --- 2. WIDE Dramatic Glowing Molten Furnace Chamber & Heavy Dark-Iron Cage ---
    # Deep blazing orange-gold magma furnace core (recessed cleanly BEHIND all 7 iron cage bars!)
    mk_cyl("furnace_glow_inner", 0.27, 0.29, 0.44, m_gold_core, loc=(0.0, 0.05, 1.58), seg=24, rings=6, bulge=0.12)
    mk_sphere("furnace_glow_front", 0.25, m_gold_core, loc=(0.0, 0.14, 1.58), scale=(1.20, 0.48, 0.88), seg=24, ring=16)
    mk_sphere("furnace_glow_rim", 0.29, m_lava, loc=(0.0, 0.10, 1.58), scale=(1.26, 0.52, 0.96), seg=22, ring=14)
    # Heavy dark-iron riveted furnace frame (top & bottom curved arches + side posts)
    for z_f, r_f in ((1.82, 0.36), (1.35, 0.35)):
        mk_torus(f"furnace_arch_{z_f:.2f}", (0.0, 0.06, z_f), r_f, 0.042, m_iron, rot=(0.0, 0.0, 0.15), seg=28, rseg=10, arc=math.pi * 0.90)
        for ri in range(-3, 4):
            a = math.pi * 0.5 + ri * 0.22
            mk_sphere(f"f_rivet_{z_f:.2f}_{ri}", 0.018, m_iron_dark, loc=(math.cos(a) * (r_f + 0.03), 0.06 + math.sin(a) * (r_f + 0.03), z_f), seg=8, ring=6)
    # 7 heavy curved forged iron vertical cage bars clearly in front of the blazing molten core
    for i in range(-3, 4):
        ang = i * 0.21
        x0 = math.sin(ang) * 0.34
        y0 = 0.11 + math.cos(ang) * 0.28
        mk_tube(f"furnace_bar_{i}", [
            ((x0 * 0.92, y0 - 0.01, 1.35), 0.022),
            ((x0, y0 + 0.045, 1.58), 0.025),
            ((x0 * 0.94, y0 - 0.01, 1.82), 0.022),
        ], m_iron_dark, seg=12, spline_steps=3)

    # --- 3. Blazing Incandescent Magma Veins Across Chest, Back, Shoulders, Arms & Thighs ---
    # Chest Y-crack above furnace
    mk_tube("magma_chest_c", [((0.0, 0.24, 1.82), 0.024), ((0.0, 0.28, 2.02), 0.028), ((0.0, 0.23, 2.20), 0.018)], m_lava, seg=10, spline_steps=3)
    for s in (-1, 1):
        mk_tube(f"magma_chest_br_{s}", [((0.0, 0.28, 2.02), 0.024), ((s * 0.18, 0.26, 2.08), 0.020), ((s * 0.36, 0.20, 2.16), 0.016)], m_lava, seg=10, spline_steps=3)
        mk_tube(f"magma_chest_lo_{s}", [((s * 0.28, 0.22, 1.84), 0.018), ((s * 0.42, 0.16, 1.72), 0.016), ((s * 0.44, 0.12, 1.52), 0.014)], m_lava, seg=8, spline_steps=3)
        # Back spine magma cracks
        mk_tube(f"magma_back_br_{s}", [((0.0, -0.37, 1.88), 0.022), ((s * 0.24, -0.36, 1.98), 0.018), ((s * 0.40, -0.30, 1.86), 0.014)], m_lava, seg=8)
    mk_tube("magma_back_spine", [((0.0, -0.35, 1.32), 0.024), ((0.0, -0.39, 1.68), 0.030), ((0.0, -0.37, 2.12), 0.022)], m_lava, seg=10)

    # --- 4. Faceted Basalt Pillar Legs, Magma Leg Cracks & Heavy Iron-Shod Boots ---
    for s, fy in ((-1, 0.08), (1, -0.04)):
        x = s * 0.34
        # Faceted volcanic rock thigh & calf blocks
        mk_rock_block(f"thigh_rk_{s}", 0.34, 0.36, 0.54, m_basalt, loc=(x, fy + 0.04, 0.92), rot=(0.06, -s * 0.05, -s * 0.10), sculpt=0.14, seed=10.0 + s, tint_fn=basalt_tint)
        mk_rock_block(f"shin_rk_{s}", 0.30, 0.32, 0.48, m_basalt, loc=(x + s * 0.02, fy + 0.02, 0.44), rot=(-0.05, 0, -s * 0.10), sculpt=0.13, seed=12.0 + s, tint_fn=basalt_tint)
        # Glowing magma veins snaking down outer/front thigh & shin
        mk_tube(f"magma_leg_f_{s}", [
            ((x, fy + 0.22, 1.10), 0.020),
            ((x + s * 0.06, fy + 0.23, 0.86), 0.022),
            ((x - s * 0.02, fy + 0.22, 0.64), 0.018),
            ((x + s * 0.05, fy + 0.20, 0.38), 0.018),
        ], m_lava, seg=8, spline_steps=3)
        mk_tube(f"magma_leg_s_{s}", [
            ((x + s * 0.18, fy + 0.04, 1.02), 0.018),
            ((x + s * 0.20, fy + 0.06, 0.72), 0.020),
            ((x + s * 0.18, fy + 0.02, 0.42), 0.016),
        ], m_lava, seg=8, spline_steps=3)
        # Heavy iron-shod segmented boots & spiked knee plates
        mk_box(f"boot_sole_{s}", 0.34, 0.50, 0.12, m_iron_dark, loc=(x + s * 0.02, fy + 0.08, 0.06), rot=(0, 0, -s * 0.14), bevel=0.20, segs=2)
        mk_box(f"boot_toe_{s}", 0.30, 0.26, 0.16, m_iron, loc=(x, fy + 0.24, 0.11), rot=(0.14, 0, -s * 0.14), bevel=0.22, segs=2)
        mk_box(f"greave_front_{s}", 0.26, 0.16, 0.40, m_iron_dark, loc=(x + s * 0.02, fy + 0.14, 0.38), rot=(0.06, 0, -s * 0.12), bevel=0.18, segs=2, arch_y=0.05)
        mk_box(f"knee_plate_{s}", 0.26, 0.16, 0.24, m_iron, loc=(x + s * 0.02, fy + 0.20, 0.66), rot=(-0.18, 0, -s * 0.12), bevel=0.20, segs=2, arch_y=0.06)
        mk_crystal(f"knee_spike_{s}", 0.042, 0.16, m_iron, loc=(x + s * 0.02, fy + 0.30, 0.68), rot=(math.pi * 0.42, 0, 0), sides=6)

    # --- 5. Massive Forged Iron Belt, Chains, Leather Blacksmith Apron & Tassets ---
    mk_torus("belt_ring", (0.0, 0.02, 1.24), 0.39, 0.062, m_iron, seg=32, rseg=10)
    mk_box("belt_buckle", 0.24, 0.12, 0.20, m_iron, loc=(0.0, 0.41, 1.24), bevel=0.18, segs=2)
    mk_box("belt_glow", 0.11, 0.06, 0.10, m_gold_core, loc=(0.0, 0.46, 1.24), bevel=0.14, segs=1)
    mk_cape("apron_front", (0.0, 0.38, 1.18), 0.36, 0.26, 0.68, -0.05, m_leather, folds=4, tatter=0.12, thick=0.026, seed=2.2, nx=14, nz=10)
    mk_cape("apron_back", (0.0, -0.34, 1.18), 0.44, 0.36, 0.62, 0.08, m_leather, folds=5, tatter=0.10, thick=0.026, seed=4.5, nx=14, nz=10)
    for s in (-1, 1):
        for k in range(2):
            mk_box(f"tasset_{s}_{k}", 0.20, 0.28, 0.28, m_iron_dark,
                   loc=(s * (0.38 + k * 0.02), 0.08 - k * 0.14, 1.02 - k * 0.08),
                   rot=(0.08, s * 0.24, s * 0.2), bevel=0.16, segs=2)

    # --- 6. Angular Layered Iron Pauldrons & TALL Volcanic Chimney Stacks with Jagged Flames ---
    for s in (-1, 1):
        # Layered angular hammered-iron pauldron (not shiny black sphere!)
        mk_box(f"pauld_upper_{s}", 0.50, 0.48, 0.26, m_iron, loc=(s * 0.66, 0.0, 2.12), rot=(0.06, s * 0.34, 0), bevel=0.24, segs=3, arch_y=0.08)
        mk_box(f"pauld_lower_{s}", 0.44, 0.42, 0.18, m_iron_dark, loc=(s * 0.72, 0.0, 1.94), rot=(0.06, s * 0.44, 0), bevel=0.22, segs=2, arch_y=0.06)
        mk_torus(f"pauld_trim_{s}", (s * 0.66, 0.0, 2.04), 0.28, 0.030, m_iron_dark, rot=(0.06, s * 0.34, 0), seg=24, rseg=8)
        # Forged pauldron spikes
        mk_crystal(f"pauld_sp1_{s}", 0.056, 0.28, m_iron, loc=(s * 0.88, 0.04, 2.28), rot=(0.0, s * 0.62, 0), sides=6)
        mk_crystal(f"pauld_sp2_{s}", 0.046, 0.22, m_iron, loc=(s * 0.72, -0.16, 2.34), rot=(-0.35, s * 0.38, 0), sides=6)

        # TALL ANGULAR HEXAGONAL VOLCANIC CHIMNEY STACKS (replaces orange eggs!)
        p_ch0 = Vector((s * 0.38, -0.22, 2.18))
        p_ch1 = Vector((s * 0.56, -0.34, 2.86))
        ch_dir = (p_ch1 - p_ch0).normalized()
        q_ch = Vector((0, 0, 1)).rotation_difference(ch_dir).to_euler()
        # Angular 8-sided iron-and-basalt stack
        mk_limb(f"chimney_shaft_{s}", p_ch0, p_ch1, 0.155, 0.125, m_iron_dark, seg=8, rings=6, bulge=-0.04, smooth=False)
        # Flared angular iron grate collar & iron reinforcing bands
        mk_cyl(f"chimney_flare_{s}", 0.125, 0.165, 0.14, m_iron, loc=p_ch1 - ch_dir * 0.04, rot=q_ch, seg=8, rings=2, smooth=False)
        mk_torus(f"chimney_band_{s}", p_ch0.lerp(p_ch1, 0.50), 0.148, 0.024, m_iron, rot=q_ch, seg=8, rseg=6)
        mk_torus(f"chimney_grate_{s}", p_ch1 + ch_dir * 0.02, 0.145, 0.026, m_lava, rot=q_ch, seg=12, rseg=6)
        # Glowing magma ember core + jagged rising flame wisps
        mk_cyl(f"chimney_ember_{s}", 0.11, 0.09, 0.06, m_gold_core, loc=p_ch1 + ch_dir * 0.01, rot=q_ch, seg=12, rings=2)
        mk_flame_cluster(f"chimney_flames_{s}", p_ch1 + ch_dir * 0.03, ch_dir + Vector((s * 0.08, -0.10, 0.4)), m_lava, m_gold_core, scale=1.05)

    # --- 7. Massive Articulated Basalt Arms with Magma Veins & Heavy Chains ---
    # Left arm (low-left grip on hammer), Right arm (mid-right grip on hammer)
    sh_l, el_l, ha_l = Vector((-0.62, 0.0, 1.98)), Vector((-0.78, 0.14, 1.54)), Vector((-0.44, 0.44, 1.24))
    sh_r, el_r, ha_r = Vector((0.62, 0.0, 1.98)), Vector((0.78, 0.16, 1.60)), Vector((0.36, 0.48, 1.58))
    for tag, s, sh, el, ha in (("l", -1, sh_l, el_l, ha_l), ("r", 1, sh_r, el_r, ha_r)):
        mk_limb(f"uarm_rk_{tag}", sh, el, 0.185, 0.155, m_basalt, seg=10, rings=5, bulge=0.14, sculpt=0.16, smooth=False, seed=20.0 + s, tint_fn=basalt_tint, ao_min=0.25, ao_max=0.95)
        mk_limb(f"farm_rk_{tag}", el, ha, 0.165, 0.140, m_basalt, seg=10, rings=5, bulge=0.12, sculpt=0.15, smooth=False, seed=24.0 + s, tint_fn=basalt_tint, ao_min=0.25, ao_max=0.95)
        # Glowing magma vein along outer bicep & forearm
        mk_tube(f"magma_arm_{tag}", [
            (sh + Vector((s * 0.16, 0.06, -0.08)), 0.020),
            (el + Vector((s * 0.16, 0.08, 0.02)), 0.022),
            (el.lerp(ha, 0.65) + Vector((s * 0.10, 0.12, 0.04)), 0.018),
        ], m_lava, seg=8, spline_steps=3)
        # Armored elbow & heavy forged iron gauntlet
        mk_box(f"elbow_ir_{tag}", 0.20, 0.20, 0.18, m_iron, loc=el + Vector((s * 0.08, -0.06, 0)), bevel=0.22, segs=2)
        mk_box(f"gauntlet_{tag}", 0.22, 0.24, 0.20, m_iron, loc=ha, bevel=0.24, segs=2)
    # Heavy forged iron chains around waist & forearms
    mk_chain_loop("chain_waist", (0.0, 0.02, 1.24), 0.45, 0.43, 0.04, 18, 0.050, 0.016, m_iron)
    mk_chain_loop("chain_arm_l", el_l.lerp(ha_l, 0.45), 0.19, 0.19, 0.05, 10, 0.042, 0.014, m_iron)
    mk_chain_loop("chain_arm_r", el_r.lerp(ha_r, 0.45), 0.19, 0.19, 0.05, 10, 0.042, 0.014, m_iron)

    # --- 8. Menacing Horned Hammered-Iron Blacksmith Mask / Helmet (Raised Clear of Traps!) ---
    # Armored basalt neck collar with magma glow
    mk_cyl("vulkrag_neck", 0.22, 0.18, 0.24, m_basalt_dk, loc=(0.0, 0.02, 2.28), seg=16, rings=4)
    mk_torus("neck_collar_iron", (0.0, 0.03, 2.24), 0.26, 0.045, m_iron, rot=(0.12, 0, 0), seg=24, rseg=8)
    head_c = Vector((0.0, 0.08, 2.52))
    # Riveted hammered-iron dome & central crest ridge
    mk_sphere("helm_dome", 0.22, m_iron, loc=head_c + Vector((0, 0, 0.05)), scale=(0.94, 1.04, 1.12), seg=24, ring=16)
    mk_box("helm_crest", 0.055, 0.34, 0.16, m_iron_dark, loc=head_c + Vector((0, 0.01, 0.23)), bevel=0.22, segs=2)
    # Dark inner shadow core behind T-visor
    mk_sphere("helm_inner_void", 0.17, m_basalt_dk, loc=head_c + Vector((0, 0.06, -0.02)), seg=16, ring=12)
    # Heavy angular brow plate, tapered cheekplates & T-nasal bar
    mk_box("helm_brow_c", 0.28, 0.14, 0.075, m_iron, loc=head_c + Vector((0.0, 0.19, 0.09)), rot=(0.18, 0, 0), bevel=0.20, segs=2, arch_y=0.04)
    mk_box("helm_nasal", 0.056, 0.11, 0.22, m_iron, loc=head_c + Vector((0.0, 0.22, -0.03)), rot=(-0.08, 0, 0), bevel=0.20, segs=2)
    for s in (-1, 1):
        mk_box(f"helm_cheek_{s}", 0.13, 0.18, 0.26, m_iron, loc=head_c + Vector((s * 0.12, 0.15, -0.07)), rot=(0.10, -s * 0.12, -s * 0.34), bevel=0.18, segs=2)
        # Blazing fierce ember visor eyes
        mk_sphere(f"eye_ember_{s}", 0.036, m_gold_core, loc=head_c + Vector((s * 0.076, 0.225, 0.025)), scale=(1.55, 0.55, 0.48), rot=(0, -s * 0.20, -s * 0.18), seg=12, ring=8)
        # Heavy striated curved volcanic iron-bone horns
        mk_tube(f"helm_horn_{s}", [
            ((s * 0.18, 0.08, 2.58), 0.068),
            ((s * 0.36, 0.10, 2.68), 0.054),
            ((s * 0.42, 0.13, 2.88), 0.034),
            ((s * 0.30, 0.16, 3.08), 0.010),
        ], m_horn, seg=16, ridge=0.06, spline_steps=4)
        mk_torus(f"horn_collar_{s}", (s * 0.20, 0.08, 2.59), 0.074, 0.022, m_iron_dark, rot=(0, math.pi * 0.45 * s, 0), seg=16, rseg=8)

    # --- 9. Colossal Double-Headed Dark-Basalt & Molten-Gold Runic Anvil-Warhammer ---
    h_dir = (ha_r - ha_l).normalized()
    p_pommel = ha_l - h_dir * 0.52
    p_head_c = ha_r + h_dir * 0.62
    mk_limb("hammer_haft", p_pommel, p_head_c + h_dir * 0.20, 0.056, 0.066, m_iron_dark, seg=16, rings=8, bulge=0.05)
    q_haft = Vector((0, 0, 1)).rotation_difference(h_dir).to_euler()
    R_h = Euler(q_haft).to_matrix()
    mk_sphere("hammer_pommel", 0.095, m_iron, loc=p_pommel, seg=16, ring=12)
    mk_crystal("hammer_top_spike", 0.065, 0.24, m_iron, loc=p_head_c + h_dir * 0.28, rot=q_haft, sides=6)
    # Massive chamfered anvil-warhammer head (oriented perpendicular to shaft along local Y)
    mk_box("hammer_head_core", 0.38, 0.78, 0.38, m_basalt, loc=p_head_c, rot=q_haft, bevel=0.14, segs=2, smooth=False, ao_min=0.25, ao_max=0.95)
    for side in (-1, 1):
        # Heavy forged iron anvil striking caps
        mk_box(f"hammer_cap_{side}", 0.42, 0.18, 0.42, m_iron, loc=p_head_c + R_h @ Vector((0, side * 0.32, 0)), rot=q_haft, bevel=0.16, segs=2)
        # Blazing molten lava fissure collars
        mk_box(f"hammer_lava_band_{side}", 0.40, 0.055, 0.40, m_lava, loc=p_head_c + R_h @ Vector((0, side * 0.21, 0)), rot=q_haft, bevel=0.10, segs=1)
        # Glowing molten-gold runic strike face
        mk_box(f"hammer_rune_face_{side}", 0.24, 0.03, 0.24, m_gold_core, loc=p_head_c + R_h @ Vector((0, side * 0.415, 0)), rot=q_haft, bevel=0.12, segs=1)
    # Blazing forge-gold diamond rune on both broad sides of the hammer
    for xs in (-1, 1):
        mk_torus(f"hammer_rune_diam_{xs}", p_head_c + R_h @ Vector((xs * 0.205, 0, 0)), 0.105, 0.022, m_gold_core,
                 rot=(q_haft.x, q_haft.y + math.pi * 0.5, q_haft.z), seg=4, rseg=8)
    mk_box("hammer_core_seam", 0.41, 0.48, 0.075, m_lava, loc=p_head_c, rot=q_haft, bevel=0.10, segs=1)

    export_glb("dj_vulkrag.glb", 3.05)


# ==============================================================================
# 2. CHRONOVEX, ARCHONTE DU TEMPS (dj_chronovex.glb) — 2.85m
# ==============================================================================
def build_dj_chronovex():
    clear_scene()
    m_indigo = make_mat("cloth_indigo_chrono", hex_rgb("#131036"), rough=0.72, tex_kind="cloth", nrm_str=1.35)
    m_indigo_dark = make_mat("cloth_indigo_deep", hex_rgb("#0b0922"), rough=0.78, tex_kind="cloth", nrm_str=1.35)
    m_gold = make_mat("gold_chrono", hex_rgb("#d8aa4a"), rough=0.22, metal=0.82, tex_kind="metal", nrm_str=1.25)
    m_brass = make_mat("brass_chrono", hex_rgb("#8e6b2e"), rough=0.34, metal=0.76, tex_kind="metal", nrm_str=1.30)
    m_void = make_mat("void_head_chrono", hex_rgb("#0a0c24"), rough=0.42, emit=hex_rgb("#1a2055"), emit_str=0.45)
    # Blazing warm luminous golden sand!
    m_sand = make_mat("glow_sand_chrono", hex_rgb("#f5b800"), rough=0.20, emit=hex_rgb("#f5a600"), emit_str=3.5)
    m_star_eye = make_mat("glow_star_eye_chrono", hex_rgb("#fff6b0"), rough=0.05, emit=hex_rgb("#fde047"), emit_str=5.5)
    # Ultra-clean translucent crystal glass so the blazing golden sand shines right through!
    m_glass = make_mat("glass_hourglass_chrono", hex_rgb("#e0f2fe"), rough=0.08, metal=0.10, alpha=0.20)
    m_arcane = make_mat("glow_indigo_chrono", hex_rgb("#8b6cff"), rough=0.06, emit=hex_rgb("#7048ff"), emit_str=4.6)

    def indigo_tint(co, n, tz):
        s = 0.72 + 0.38 * smoothstep(-0.2, 0.85, n.z)
        hem = smoothstep(0.32, 0.02, co.z)
        return (s * (0.94 + 0.42 * hem), s * (0.96 + 0.30 * hem), s * (1.08 - 0.16 * hem))

    # --- 1. Tall Sleek Starry Midnight-Indigo Ceremonial Robes with Gold Filigree Hem ---
    mk_robe("robe_inner", 0.20, 0.50, 1.32, 0.68, m_indigo_dark, seg=52, folds=8, tatter=0.12, seed=1.4, sub=1, thick=0.020, y_scale=0.82, y_shift=-0.05, n_rings=20)
    mk_cape("robe_front_c", (0.0, 0.21, 1.34), 0.22, 0.30, 1.24, -0.06, m_indigo, folds=3, tatter=0.08, thick=0.020, seed=2.0, tint_fn=indigo_tint, nx=24, nz=20)
    # Gold vertical filigree trim borders down front robe panel
    for s in (-1, 1):
        mk_tube(f"robe_trim_f_{s}", [
            ((s * 0.10, 0.22, 1.32), 0.012),
            ((s * 0.13, 0.25, 0.74), 0.012),
            ((s * 0.15, 0.26, 0.14), 0.012),
        ], m_gold, seg=10, spline_steps=3)
    mk_cape("robe_back_c", (0.0, -0.20, 1.36), 0.40, 0.82, 1.28, 0.22, m_indigo, folds=7, tatter=0.13, thick=0.020, seed=5.1, tint_fn=indigo_tint, nx=24, nz=18)
    for s in (-1, 1):
        mk_cape(f"robe_side_{s}", (s * 0.22, 0.0, 1.34), 0.24, 0.44, 1.26, 0.08, m_indigo, folds=4, tatter=0.11, thick=0.020, seed=3.0 + s, tint_fn=indigo_tint, nx=16, nz=14, sweep_x=s * 0.22)
    # Delicate levitation chronometric gold base ring at Z=0.015
    mk_torus("base_chrono_ring", (0.0, 0.0, 0.016), 0.42, 0.011, m_gold, seg=48, rseg=8)

    # --- 2. Ornate Gold-and-Indigo Filigree Chest Arch Framing Open Hourglass Cavity ---
    mk_cyl("waist_core", 0.21, 0.18, 0.22, m_indigo_dark, loc=(0.0, 0.0, 1.36), seg=28, rings=5)
    mk_torus("waist_gold_rim", (0.0, 0.0, 1.44), 0.21, 0.026, m_gold, seg=32, rseg=8)
    mk_box("waist_gold_v", 0.24, 0.11, 0.26, m_gold, loc=(0.0, 0.20, 1.36), rot=(0.16, 0, 0), bevel=0.22, segs=2, v_drop=0.10)
    mk_crystal("waist_gem", 0.042, 0.12, m_arcane, loc=(0.0, 0.27, 1.38), rot=(0.15, 0, 0), sides=6)

    for s in (-1, 1):
        # Sweeping filigree gold arch framing the hourglass
        mk_tube(f"torso_arch_{s}", [
            ((s * 0.16, 0.05, 1.44), 0.028),
            ((s * 0.26, 0.06, 1.66), 0.032),
            ((s * 0.25, 0.05, 1.94), 0.034),
            ((s * 0.15, 0.04, 2.08), 0.028),
        ], m_gold, seg=14, spline_steps=4)
        mk_tube(f"torso_rib_bk_{s}", [
            ((s * 0.15, -0.13, 1.44), 0.038),
            ((s * 0.22, -0.17, 1.72), 0.044),
            ((s * 0.18, -0.13, 2.04), 0.040),
        ], m_indigo, seg=12, spline_steps=3)
    mk_cyl("torso_spine_bk", 0.10, 0.13, 0.62, m_indigo_dark, loc=(0.0, -0.18, 1.74), seg=20, rings=5)

    # --- 3. Blazing Luminous Golden Sand Hourglass Core (100% Visible!) ---
    hg_z = 1.75
    # Blazing warm luminous gold sand (upper cone, thin falling stream, lower mound)
    mk_cyl("sand_lower", 0.138, 0.020, 0.16, m_sand, loc=(0.0, 0.05, hg_z - 0.15), seg=24, rings=6, bulge=0.18)
    mk_sphere("sand_lower_dome", 0.11, m_sand, loc=(0.0, 0.05, hg_z - 0.18), scale=(1.15, 1.15, 0.65), seg=20, ring=12)
    mk_cyl("sand_stream", 0.019, 0.019, 0.25, m_sand, loc=(0.0, 0.05, hg_z - 0.01), seg=14, rings=4)
    mk_cyl("sand_upper", 0.020, 0.132, 0.14, m_sand, loc=(0.0, 0.05, hg_z + 0.15), seg=24, rings=6, bulge=0.10)
    # Translucent crystal hourglass shell (Alpha=0.20 so golden sand glows vividly inside)
    hg_secs = [
        ((0.0, 0.05, hg_z - 0.24), 0.145, 0.145, None, 0),
        ((0.0, 0.05, hg_z - 0.17), 0.162, 0.162, None, 0),
        ((0.0, 0.05, hg_z - 0.07), 0.085, 0.085, None, 0),
        ((0.0, 0.05, hg_z),        0.030, 0.030, None, 0),
        ((0.0, 0.05, hg_z + 0.07), 0.085, 0.085, None, 0),
        ((0.0, 0.05, hg_z + 0.17), 0.162, 0.162, None, 0),
        ((0.0, 0.05, hg_z + 0.24), 0.145, 0.145, None, 0),
    ]
    mk_loft("hourglass_glass", hg_secs, m_glass, seg=24, cap_ends=False)
    # Ornate filigree gold caps & 4 slim vertical gold struts
    for dz in (-0.25, 0.25):
        mk_cyl(f"hg_cap_{dz:.2f}", 0.165, 0.165, 0.034, m_gold, loc=(0.0, 0.05, hg_z + dz), seg=24, rings=2)
        mk_torus(f"hg_ring_{dz:.2f}", (0.0, 0.05, hg_z + dz), 0.172, 0.014, m_gold, seg=28, rseg=8)
    for i in range(4):
        a = math.pi * 0.25 + i * math.pi * 0.5
        sx, sy = math.cos(a) * 0.165, 0.05 + math.sin(a) * 0.165
        mk_limb(f"hg_strut_{i}", (sx, sy, hg_z - 0.25), (sx, sy, hg_z + 0.25), 0.011, 0.011, m_gold, seg=8, rings=4, bulge=0.0)

    # --- 4. Sculpted Layered Gothic-Celestial Shoulders & Collar ---
    mk_cyl("chest_collar", 0.21, 0.29, 0.17, m_indigo, loc=(0.0, 0.0, 2.09), seg=28, rings=4)
    mk_torus("collar_gold", (0.0, 0.0, 2.16), 0.23, 0.022, m_gold, seg=28, rseg=8)
    mk_crystal("collar_gem", 0.040, 0.11, m_arcane, loc=(0.0, 0.25, 2.07), rot=(0.2, 0, 0), sides=6)
    for s in (-1, 1):
        # Sweeping sculpted arched gothic pauldrons (not flat rectangular planks!)
        mk_box(f"pauld_hi_{s}", 0.36, 0.28, 0.10, m_indigo, loc=(s * 0.40, 0.0, 2.12), rot=(0.08, s * 0.26, -s * 0.14), bevel=0.28, segs=3, arch_y=0.08, v_drop=0.06)
        mk_box(f"pauld_trim_{s}", 0.38, 0.30, 0.032, m_gold, loc=(s * 0.41, 0.0, 2.165), rot=(0.08, s * 0.26, -s * 0.14), bevel=0.22, segs=2, arch_y=0.08, v_drop=0.06)
        mk_box(f"pauld_lo_{s}", 0.28, 0.24, 0.11, m_indigo_dark, loc=(s * 0.45, 0.0, 1.97), rot=(0.05, s * 0.34, -s * 0.10), bevel=0.26, segs=2, arch_y=0.06)
        mk_crystal(f"pauld_tip_{s}", 0.028, 0.14, m_gold, loc=(s * 0.58, 0.02, 2.18), rot=(0, s * 1.15, 0), sides=4)

    # --- 5. REGAL SCULPTED ANTIQUE-GOLD CELESTIAL MASK & STARRY INDIGO HOOD ---
    hc = Vector((0.0, 0.03, 2.40))
    # Starry midnight-indigo hood/cowl framing the back & sides (OPEN in front!)
    mk_open_hood("chrono_hood", hc + Vector((0.0, -0.02, 0.02)), 0.195, 0.20, 0.34, m_indigo, thick=0.022, peak_back=0.08, peak_up=0.06, seg_u=22, seg_v=12)
    # Recessed dark starry void cranium sitting BEHIND the gold mask (never protruding past mask!)
    mk_sphere("head_void", 0.138, m_void, loc=hc + Vector((0, -0.015, 0.01)), scale=(0.88, 0.92, 1.12), seg=24, ring=16)
    # SHARP ANGULAR SCULPTED ANTIQUE-GOLD CELESTIAL MASK sitting proudly in front (+Y)!
    mk_mask_sculpt("chrono_gold_mask", hc + Vector((0.0, 0.055, 0.0)), w=0.225, h=0.285, d=0.115, mat=m_gold,
                   chin_taper=0.38, cheek_sharp=0.24, brow_ridge=0.028, nose_h=0.042, seg_u=22, seg_v=18)
    # Hollow dark-indigo eye slits with blazing golden star-light points inside
    for s in (-1, 1):
        mk_sphere(f"mask_eye_slit_{s}", 0.026, m_void, loc=hc + Vector((s * 0.046, 0.155, 0.026)), scale=(1.55, 0.45, 0.52), rot=(0, -s * 0.16, -s * 0.22), seg=12, ring=8)
        mk_sphere(f"mask_eye_star_{s}", 0.013, m_star_eye, loc=hc + Vector((s * 0.046, 0.166, 0.026)), scale=(1.3, 0.5, 0.8), seg=10, ring=8)
    # High regal gold sunburst crown crest & thin tilted golden orbital halo
    for i in range(-3, 4):
        ang = i * 0.26
        r_len = 0.15 - abs(i) * 0.022
        p0 = hc + Vector((math.sin(ang) * 0.11, 0.12, 0.12 + math.cos(ang) * 0.04))
        p1 = p0 + Vector((math.sin(ang) * r_len, 0.01, math.cos(ang) * r_len))
        mk_blade(f"sunburst_ray_{i}", p0, p1, 0.018, 0.008, m_gold, steps=4)
    mk_torus("head_orbit_halo", hc + Vector((0, 0.02, 0.01)), 0.245, 0.014, m_gold, rot=(0.52, 0.40, 0.0), seg=36, rseg=8)
    mk_torus("head_crown_arc", hc + Vector((0, -0.01, 0.08)), 0.205, 0.010, m_gold, rot=(math.pi * 0.5, 0.0, 0.0), seg=32, rseg=8)

    # --- 6. Sharp Thin Concentric Golden Astrolabe Rings, Gears & Clock Hands ---
    ring_c = Vector((0.0, -0.25, 2.08))
    ring_rot = (math.pi * 0.5, 0.0, 0.0)
    # Sleek, sharp, refined outer clock dial rings (NOT chunky donuts!)
    mk_torus("astro_outer_a", ring_c, 0.78, 0.022, m_gold, rot=ring_rot, seg=56, rseg=10)
    mk_torus("astro_outer_b", ring_c, 0.70, 0.014, m_brass, rot=ring_rot, seg=48, rseg=8)
    for i in range(12):
        a = 2.0 * math.pi * i / 12.0
        px = math.cos(a) * 0.74
        pz = math.sin(a) * 0.74
        mk_box(f"clock_tick_{i}", 0.022, 0.036, 0.068, m_gold, loc=ring_c + Vector((px, 0.01, pz)), rot=(0, -a + math.pi * 0.5, 0), bevel=0.14, segs=1)
        if i % 3 == 0:
            mk_crystal(f"clock_gem_{i}", 0.026, 0.082, m_arcane, loc=ring_c + Vector((math.cos(a) * 0.78, 0.032, math.sin(a) * 0.78)), rot=(math.pi * 0.5, 0, 0), sides=6)
    for i in range(8):
        a = 2.0 * math.pi * i / 8.0 + math.pi * 0.125
        p0 = ring_c + Vector((math.cos(a) * 0.78, 0.0, math.sin(a) * 0.78))
        p1 = ring_c + Vector((math.cos(a) * 1.04, 0.0, math.sin(a) * 1.04))
        mk_blade(f"astro_spike_{i}", p0, p1, 0.032, 0.012, m_gold, steps=4)

    mk_gear("astro_mid_gear", ring_c + Vector((0, 0.015, 0)), 0.54, 0.49, 0.020, 24, m_brass, rot=ring_rot)
    mk_torus("astro_inner", ring_c + Vector((0, 0.03, 0)), 0.36, 0.016, m_gold, rot=ring_rot, seg=40, rseg=8)
    for idx, (gx, gz, gr) in enumerate(((-0.46, 0.38, 0.12), (0.48, 0.34, 0.13), (0.44, -0.36, 0.11), (-0.42, -0.34, 0.10))):
        mk_gear(f"sub_gear_{idx}", ring_c + Vector((gx, -0.015, gz)), gr, gr * 0.70, 0.018, 12, m_brass, rot=ring_rot)
    # Razor-sharp ornate golden clock hands
    mk_blade("clock_hand_min", ring_c + Vector((0, 0.035, 0)), ring_c + Vector((0.72, 0.035, 0.68)), 0.034, 0.012, m_gold, steps=7)
    mk_blade("clock_hand_hr", ring_c + Vector((0, 0.035, 0)), ring_c + Vector((-0.52, 0.035, 0.40)), 0.042, 0.014, m_gold, steps=6)

    # --- 7. Detached Hovering Runic Gauntlets & Glowing Arcane Rings ---
    for s in (-1, 1):
        p_fore0 = Vector((s * 0.54, 0.10, 1.62))
        p_fore1 = Vector((s * 0.66, 0.24, 1.32))
        mk_torus(f"arcane_ring_hi_{s}", p_fore0.lerp(p_fore1, 0.32), 0.145, 0.011, m_arcane, rot=(0.4, s * 0.35, 0), seg=28, rseg=8)
        mk_torus(f"arcane_ring_lo_{s}", p_fore0.lerp(p_fore1, 0.66), 0.115, 0.009, m_arcane, rot=(0.4, s * 0.35, 0), seg=24, rseg=8)
        mk_limb(f"vambrace_{s}", p_fore0, p_fore1, 0.082, 0.062, m_indigo, seg=20, rings=5, bulge=0.10)
        mk_limb(f"vambrace_trim_{s}", p_fore0, p_fore0.lerp(p_fore1, 0.20), 0.092, 0.086, m_gold, seg=20, rings=2, bulge=0.0)
        mk_box(f"palm_{s}", 0.085, 0.105, 0.055, m_gold, loc=p_fore1 + Vector((s * 0.03, 0.04, -0.05)), rot=(0.45, -s * 0.3, 0), bevel=0.28, segs=2)
        for fi in range(4):
            fx = (fi - 1.5) * 0.022
            f0 = p_fore1 + Vector((s * 0.03 + fx, 0.06, -0.09))
            f1 = f0 + Vector((s * 0.02 + fx * 0.4, 0.05, -0.10))
            mk_limb(f"finger_{s}_{fi}", f0, f1, 0.011, 0.007, m_gold, seg=8, rings=3, bulge=0.0)
        mk_sphere(f"palm_orb_{s}", 0.040, m_arcane, loc=p_fore1 + Vector((s * 0.06, 0.11, -0.06)), seg=16, ring=10)

    export_glb("dj_chronovex.glb", 2.85)


# ==============================================================================
# 3. NYXAROTH, ASSASSIN DU NÉANT (dj_nyxaroth.glb) — 2.68m
# ==============================================================================
def build_dj_nyxaroth():
    clear_scene()
    m_leather = make_mat("cloth_leather_nyx", hex_rgb("#191722"), rough=0.60, metal=0.18, tex_kind="cloth", nrm_str=1.5)
    m_obs = make_mat("obs_plate_nyx", hex_rgb("#2c2a3a"), rough=0.34, metal=0.68, tex_kind="metal", nrm_str=1.4)
    m_steel_dk = make_mat("steel_blade_nyx", hex_rgb("#1c1a28"), rough=0.26, metal=0.80, tex_kind="metal", nrm_str=1.2)
    m_silk = make_mat("cloth_silk_amethyst", hex_rgb("#3e244c"), rough=0.78, tex_kind="cloth", nrm_str=1.45)
    m_blade_edge = make_mat("glow_void_blade", hex_rgb("#e040ff"), rough=0.08, emit=hex_rgb("#d024ff"), emit_str=4.6)
    m_eye = make_mat("glow_nyx_eye", hex_rgb("#ff58f0"), rough=0.04, emit=hex_rgb("#e828ff"), emit_str=5.4)
    m_wisp = make_mat("glow_soul_wisp", hex_rgb("#9e6eff"), rough=0.08, emit=hex_rgb("#8044ff"), emit_str=4.4)

    def silk_tint(co, n, tz):
        s = 0.66 + 0.42 * smoothstep(-0.2, 0.85, n.z)
        return (s * 1.04, s * 0.88, s * 1.12)

    # --- 1. Lean Agile Athletic Assassin Limbs in Dynamic Predator Stance ---
    hip_l, knee_l, ank_l = Vector((-0.20, 0.06, 1.08)), Vector((-0.30, 0.28, 0.60)), Vector((-0.34, 0.18, 0.12))
    hip_r, knee_r, ank_r = Vector((0.20, -0.05, 1.08)), Vector((0.32, 0.14, 0.60)), Vector((0.36, -0.08, 0.12))
    for tag, hp, kn, ak, yaw in (("l", hip_l, knee_l, ank_l, 0.18), ("r", hip_r, knee_r, ank_r, -0.24)):
        # Lean tapered athletic thighs & shins (NO thick sausages!)
        mk_limb(f"thigh_{tag}", hp, kn, 0.108, 0.080, m_leather, seg=24, rings=9, bulge=0.14, sub=1)
        mk_limb(f"shin_{tag}", kn, ak, 0.078, 0.054, m_obs, seg=24, rings=9, bulge=0.12, sub=1)
        # Amethyst cloth leg wraps around upper thigh
        mk_torus(f"leg_wrap_{tag}", hp.lerp(kn, 0.55), 0.098, 0.016, m_silk, rot=(0.35, 0, yaw), seg=20, rseg=6)
        # Sharp angular V-shaped obsidian knee guard
        mk_box(f"knee_g_{tag}", 0.115, 0.095, 0.165, m_obs, loc=kn + Vector((0, 0.07, 0.02)), rot=(-0.22, 0, yaw), bevel=0.20, segs=2, arch_y=0.04, v_drop=0.06)
        # Sleek pointed armored assassin boot
        mk_box(f"boot_{tag}", 0.125, 0.30, 0.095, m_obs, loc=ak + Vector((0, 0.08, -0.065)), rot=(0, 0, yaw), bevel=0.26, segs=2)
        mk_crystal(f"boot_toe_{tag}", 0.055, 0.18, m_obs, loc=ak + Vector((-math.sin(yaw) * 0.16, 0.21, -0.075)), rot=(math.pi * 0.48, 0, yaw), sides=5)

    # --- 2. Lean V-Tapered Athletic Torso & Layered Obsidian Chevron Armor ---
    torso_secs = [
        ((0.0, 0.02, 1.08), 0.18, 0.13, (0.14, 0, 0), 0.01),
        ((0.0, 0.05, 1.28), 0.16, 0.12, (0.16, 0, 0), 0.02),
        ((0.0, 0.10, 1.56), 0.23, 0.16, (0.18, 0, 0), 0.04),
        ((0.0, 0.14, 1.80), 0.27, 0.17, (0.18, 0, 0), 0.03),
        ((0.0, 0.14, 1.92), 0.14, 0.12, (0.15, 0, 0), 0.01),
    ]
    mk_loft("nyx_torso", torso_secs, m_leather, seg=32, cap_ends=True, sub=1)
    # Sleek V-chevron obsidian chest armor plates
    for k in range(4):
        zk = 1.34 + k * 0.115
        yk = 0.185 + k * 0.028
        wk = 0.28 + k * 0.048
        mk_box(f"chest_chev_{k}", wk, 0.085, 0.088, m_obs, loc=(0.0, yk, zk), rot=(0.20, 0, 0), bevel=0.22, segs=2, arch_y=0.06, v_drop=0.055)
    # Crossed dark leather chest straps & utility belt
    mk_tube("strap_1", [((-0.20, 0.22, 1.82), 0.016), ((0.0, 0.27, 1.54), 0.016), ((0.18, 0.18, 1.24), 0.016)], m_leather, seg=10)
    mk_tube("strap_2", [((0.20, 0.22, 1.82), 0.016), ((0.0, 0.27, 1.54), 0.016), ((-0.18, 0.18, 1.24), 0.016)], m_leather, seg=10)
    mk_torus("nyx_belt", (0.0, 0.04, 1.18), 0.195, 0.034, m_leather, rot=(0.15, 0, 0), seg=28, rseg=8)
    mk_box("nyx_buckle", 0.09, 0.05, 0.075, m_obs, loc=(0.0, 0.24, 1.17), bevel=0.20, segs=2)
    for s in (-1, 1):
        mk_box(f"pouch_{s}", 0.075, 0.10, 0.12, m_leather, loc=(s * 0.22, 0.04, 1.14), rot=(0, 0, s * 0.2), bevel=0.22, segs=2)

    # --- 3. Sleek Layered Obsidian Pauldrons & Agile Arms ---
    sh_l, el_l, wr_l = Vector((-0.30, 0.12, 1.78)), Vector((-0.48, 0.26, 1.46)), Vector((-0.22, 0.50, 1.44))
    sh_r, el_r, wr_r = Vector((0.30, 0.12, 1.78)), Vector((0.52, 0.18, 1.44)), Vector((0.42, 0.44, 1.22))
    for tag, s, sh, el, wr in (("l", -1, sh_l, el_l, wr_l), ("r", 1, sh_r, el_r, wr_r)):
        for k in range(3):
            mk_box(f"pauld_{tag}_{k}", 0.20 - k * 0.018, 0.22 - k * 0.015, 0.065, m_obs,
                   loc=sh + Vector((s * (0.04 + k * 0.025), 0.0, 0.05 - k * 0.06)),
                   rot=(0.08, s * (0.38 + k * 0.08), -s * 0.12), bevel=0.26, segs=2, arch_y=0.05)
        mk_limb(f"uarm_{tag}", sh, el, 0.076, 0.062, m_leather, seg=22, rings=8, bulge=0.12, sub=1)
        mk_limb(f"farm_{tag}", el, wr, 0.064, 0.048, m_obs, seg=22, rings=8, bulge=0.10, sub=1)
        mk_box(f"elbow_g_{tag}", 0.075, 0.085, 0.10, m_obs, loc=el + Vector((s * 0.035, -0.045, 0)), bevel=0.24, segs=2)
        mk_box(f"hand_{tag}", 0.075, 0.095, 0.065, m_obs, loc=wr, bevel=0.28, segs=2)

    # --- 4. OPEN-FRONT POINTED VOID HOOD + OBSIDIAN HALF-MASK + 3 BLAZING EYES ---
    hc = Vector((0.0, 0.18, 2.08))
    # Genuinely OPEN-FRONT sculpted pointed void hood (front +Y is 100% OPEN!)
    mk_open_hood("void_hood", hc + Vector((0.0, -0.02, 0.01)), 0.215, 0.225, 0.34, m_leather,
                 thick=0.024, peak_back=0.16, peak_up=0.14, seg_u=36, seg_v=20)
    # Deep pitch-black inner shadow head behind mask
    mk_sphere("nyx_inner_shadow", 0.132, m_leather, loc=hc + Vector((0.0, -0.01, 0.0)), scale=(0.86, 0.90, 1.12), seg=24, ring=16, ao_min=0.15, ao_max=0.35)
    # Sharp sculpted obsidian half-mask sitting clearly inside the open hood cavity
    mk_mask_sculpt("nyx_obsidian_mask", hc + Vector((0.0, 0.065, -0.01)), w=0.215, h=0.265, d=0.110, mat=m_obs,
                   chin_taper=0.32, cheek_sharp=0.28, brow_ridge=0.024, nose_h=0.040, seg_u=30, seg_v=24)
    # 3 UNMISTAKABLE BLAZING CRIMSON-VIOLET EYES (emit_str=5.4, proud of mask surface!)
    for s in (-1, 1):
        mk_sphere(f"nyx_eye_{s}", 0.032, m_eye, loc=hc + Vector((s * 0.048, 0.182, 0.022)),
                  scale=(1.65, 0.52, 0.46), rot=(0, -s * 0.32, -s * 0.26), seg=14, ring=10)
    mk_crystal("nyx_third_eye", 0.026, 0.088, m_eye, loc=hc + Vector((0.0, 0.188, 0.088)), rot=(-0.10, 0, 0), sides=4)

    # --- 5. Sleek Billowing Tattered Amethyst Shadow Scarf & Split Coat-Tails ---
    mk_torus("scarf_wrap_1", (0.0, 0.15, 1.91), 0.185, 0.052, m_silk, rot=(0.20, 0, 0), seg=28, rseg=8, tint_fn=silk_tint)
    mk_torus("scarf_wrap_2", (0.0, 0.14, 1.85), 0.205, 0.044, m_silk, rot=(0.25, 0.08, 0), seg=28, rseg=8, tint_fn=silk_tint)
    mk_cape("scarf_tail_1", (0.14, 0.04, 1.88), 0.20, 0.32, 0.96, 0.54, m_silk, folds=5, tatter=0.16, thick=0.016, seed=1.9, tint_fn=silk_tint, nx=32, nz=24, sweep_x=0.48)
    mk_cape("scarf_tail_2", (-0.12, 0.02, 1.86), 0.18, 0.26, 0.84, 0.38, m_silk, folds=4, tatter=0.15, thick=0.016, seed=4.2, tint_fn=silk_tint, nx=28, nz=22, sweep_x=-0.20)
    mk_cape("coattail_back", (0.0, -0.15, 1.18), 0.38, 0.72, 0.88, 0.30, m_silk, folds=7, tatter=0.16, thick=0.018, seed=6.3, tint_fn=silk_tint, nx=36, nz=26)
    for s in (-1, 1):
        mk_cape(f"coattail_flank_{s}", (s * 0.20, 0.04, 1.18), 0.20, 0.34, 0.78, 0.14, m_leather, folds=3, tatter=0.14, thick=0.018, seed=2.7 + s, nx=22, nz=18, sweep_x=s * 0.22)

    # --- 6. Razor-Sharp Curved Blackened-Steel Shadow Daggers with Blazing Crimson-Violet Edges ---
    def build_shadow_dagger(tag, p_hilt, p_guard, p_tip, curve_val):
        mk_limb(f"dag_{tag}_hilt", p_hilt, p_guard, 0.018, 0.022, m_leather, seg=14, rings=4)
        mk_sphere(f"dag_{tag}_pommel", 0.028, m_obs, loc=p_hilt, seg=12, ring=8)
        d_ax = (p_tip - p_guard).normalized()
        q_g = Vector((0, 0, 1)).rotation_difference(d_ax).to_euler()
        mk_box(f"dag_{tag}_guard", 0.14, 0.038, 0.034, m_obs, loc=p_guard, rot=q_g, bevel=0.22, segs=2)
        # Razor-sharp blackened-steel main spine
        mk_blade(f"dag_{tag}_steel", p_guard, p_tip, 0.074, 0.015, m_steel_dk, curve=curve_val, hook=0.04, steps=16,
                 width_fn=lambda t: (1.0 - 0.70 * (t ** 1.3)) * (0.95 + 0.38 * math.sin(math.pi * t)))
        # Blazing crimson-violet glowing cutting edge offset slightly along curve
        up = Vector((0, 0, 1)) if abs(d_ax.z) < 0.90 else Vector((1, 0, 0))
        w_ax = d_ax.cross(up).normalized()
        edge_shift = w_ax * (0.024 if curve_val >= 0 else -0.024)
        mk_blade(f"dag_{tag}_edge", p_guard + d_ax * 0.04 + edge_shift, p_tip + edge_shift * 0.3, 0.046, 0.009, m_blade_edge,
                 curve=curve_val * 1.15, hook=0.04, steps=16,
                 width_fn=lambda t: (1.0 - 0.72 * (t ** 1.2)) * (0.92 + 0.38 * math.sin(math.pi * t)))

    build_shadow_dagger("l", wr_l + Vector((-0.10, -0.06, -0.08)), wr_l + Vector((0.05, 0.05, 0.05)), wr_l + Vector((0.46, 0.36, 0.46)), 0.12)
    build_shadow_dagger("r", wr_r + Vector((-0.08, -0.05, 0.08)), wr_r + Vector((0.06, 0.04, -0.03)), wr_r + Vector((0.54, 0.30, -0.28)), -0.12)

    # --- 7. Four Delicate Glowing Violet-Crimson Soul Wisps ---
    wisp_coords = [
        (-0.62, 0.16, 2.18, 0.052),
        (0.60, 0.20, 2.26, 0.056),
        (-0.68, 0.24, 1.36, 0.048),
        (0.70, 0.16, 1.50, 0.052),
    ]
    for idx, (wx, wy, wz, wr) in enumerate(wisp_coords):
        mk_sphere(f"wisp_core_{idx}", wr * 0.72, m_eye, loc=(wx, wy, wz), seg=14, ring=10)
        mk_tube(f"wisp_tail_{idx}", [
            ((wx, wy, wz - wr * 0.2), wr * 0.52),
            ((wx + (0.035 if idx % 2 == 0 else -0.035), wy - 0.03, wz + wr * 1.5), wr * 0.26),
            ((wx - (0.025 if idx % 2 == 0 else -0.025), wy - 0.06, wz + wr * 3.1), wr * 0.05),
        ], m_wisp, seg=10, spline_steps=3)

    export_glb("dj_nyxaroth.glb", 2.68)


# ==============================================================================
# 4. SYLVANOK, TRÉANT CORROMPU (dj_sylvanok.glb) — 3.00m
# ==============================================================================
def build_dj_sylvanok():
    clear_scene()
    # Dark ebony/charcoal ancient oak bark (NOT clay brown!)
    m_bark = make_mat("wood_bark_sylvanok", hex_rgb("#1e1612"), rough=0.88, tex_kind="wood", nrm_str=2.1)
    m_bark_dk = make_mat("wood_heart_sylvanok", hex_rgb("#100c0a"), rough=0.92, tex_kind="wood", nrm_str=2.0)
    m_moss = make_mat("moss_sylvanok", hex_rgb("#243d1c"), rough=0.88, tex_kind="fur", nrm_str=1.55)
    m_vine = make_mat("vine_dark_sylvanok", hex_rgb("#1b4a26"), rough=0.55, emit=hex_rgb("#126b2c"), emit_str=0.65, tex_kind="wood", nrm_str=1.35)
    m_crys_v = make_mat("crys_violet_sylvanok", hex_rgb("#c848ff"), rough=0.06, metal=0.14, emit=hex_rgb("#b024ff"), emit_str=4.6, tex_kind="ice", nrm_str=1.2)
    m_crys_eye = make_mat("crys_eye_sylvanok", hex_rgb("#df68ff"), rough=0.04, emit=hex_rgb("#c838ff"), emit_str=5.0)
    m_crys_e = make_mat("crys_emerald_sylvanok", hex_rgb("#34f57e"), rough=0.08, metal=0.12, emit=hex_rgb("#1ee868"), emit_str=3.8, tex_kind="ice", nrm_str=1.1)

    def bark_tint(co, n, tz):
        s = 0.56 + 0.40 * smoothstep(-0.25, 0.85, n.z)
        moss = smoothstep(0.55, 0.94, n.z) * 0.25
        return (s * (0.98 - moss * 0.4), s * (0.94 + moss * 0.7), s * (0.90 - moss * 0.4))

    # --- 1. Dramatic Asymmetric Twisted Dark-Ebony Oak Colossus (NO Clay Teddy-Blob!) ---
    # Braided fibrous spine & back trunk (hollow in front for the chest crystal!)
    for idx, (ox, r_sc) in enumerate(((-0.14, 1.0), (0.0, 1.15), (0.16, 1.08))):
        mk_tube(f"spine_trunk_{idx}", [
            ((ox * 0.9, -0.14, 1.08), 0.115 * r_sc),
            ((ox * 1.1, -0.22, 1.52), 0.130 * r_sc),
            ((ox * 1.2 + 0.04, -0.20, 1.98), 0.145 * r_sc),
            ((ox * 0.7 + 0.02, -0.10, 2.24), 0.110 * r_sc),
        ], m_bark, seg=18, ridge=0.14, twist=0.22, sub=1, spline_steps=4, tint_fn=bark_tint, ao_min=0.26, ao_max=0.98)

    # Narrow twisted root-waist & pelvis
    mk_cyl("pelvis_wood", 0.24, 0.21, 0.30, m_bark, loc=(0.0, -0.04, 1.14), seg=24, rings=7, sculpt=0.18, seed=2.2, sub=1, tint_fn=bark_tint, ao_min=0.26, ao_max=0.98)

    # Massive asymmetric shoulders (RIGHT shoulder towering & overgrown, LEFT leaner & lower)
    mk_tube("shoulder_r_bough", [
        ((0.06, -0.12, 2.02), 0.17),
        ((0.36, -0.06, 2.12), 0.21),
        ((0.58, -0.02, 2.04), 0.19),
    ], m_bark, seg=18, ridge=0.15, twist=0.25, sub=1, spline_steps=3, tint_fn=bark_tint, ao_min=0.26, ao_max=0.98)
    mk_tube("shoulder_l_bough", [
        ((-0.06, -0.12, 1.96), 0.15),
        ((-0.32, -0.08, 1.98), 0.16),
        ((-0.48, -0.04, 1.90), 0.14),
    ], m_bark, seg=18, ridge=0.14, twist=-0.22, sub=1, spline_steps=3, tint_fn=bark_tint, ao_min=0.26, ao_max=0.98)
    # Mossy bark shoulder caps
    mk_sphere("moss_sh_r", 0.16, m_moss, loc=(0.44, -0.02, 2.20), scale=(1.35, 1.0, 0.45), sculpt=0.16, seg=20, ring=12)
    mk_sphere("moss_sh_l", 0.13, m_moss, loc=(-0.38, -0.04, 2.06), scale=(1.25, 0.95, 0.42), sculpt=0.16, seg=18, ring=10)

    # --- 2. Gnarled Root-Trunk Legs & Splayed Clawed Root-Feet at Z=0 ---
    for s, fx, fy in ((-1, -0.32, 0.04), (1, 0.34, -0.04)):
        hip = Vector((s * 0.22, -0.02, 1.12))
        knee = Vector((s * 0.30, 0.10, 0.62))
        ank = Vector((fx, fy, 0.18))
        # Braided twin bark strands per leg for authentic treant wood look
        for st_i, off_x in enumerate((-0.04, 0.04)):
            mk_tube(f"leg_strand_{s}_{st_i}", [
                (hip + Vector((off_x, 0.03 * st_i, 0)), 0.115),
                (knee + Vector((-off_x * 0.8, 0.02, 0)), 0.098),
                (ank + Vector((off_x * 0.9, -0.02, 0)), 0.102),
            ], m_bark, seg=16, ridge=0.12, twist=0.25 * s, sub=1, spline_steps=3, tint_fn=bark_tint, ao_min=0.26, ao_max=0.98)
        # Splayed clawed root-feet gripping Z=0
        for k, ang in enumerate((-0.82, -0.28, 0.26, 0.82, 2.75)):
            a = ang * s
            dx = math.sin(a) * 0.36
            dy = math.cos(a) * 0.38
            mk_tube(f"root_foot_{s}_{k}", [
                ((fx + dx * 0.14, fy + dy * 0.14, 0.26), 0.068),
                ((fx + dx * 0.62, fy + dy * 0.62, 0.10), 0.045),
                ((fx + dx, fy + dy, 0.018), 0.016),
            ], m_bark, seg=14, ridge=0.10, sub=1, spline_steps=3, tint_fn=bark_tint, ao_min=0.26, ao_max=0.98)

    # --- 3. Asymmetric Arms: COLOSSAL Gnarled Right Claw-Arm vs Leaner Twisted Left Arm ---
    # Right giant claw-arm (braided twisted wood + huge hooked claws + bark forearm spikes)
    r_sh, r_el, r_wr = Vector((0.56, -0.02, 2.02)), Vector((0.82, 0.12, 1.46)), Vector((0.76, 0.30, 0.82))
    for st_i, ox in enumerate((-0.05, 0.05)):
        mk_tube(f"rarm_strand_{st_i}", [
            (r_sh + Vector((ox, 0.03, 0)), 0.135),
            (r_el + Vector((-ox, 0.04, 0)), 0.145),
            (r_wr + Vector((ox * 0.8, 0.02, 0)), 0.128),
        ], m_bark, seg=16, ridge=0.14, twist=0.28, sub=1, spline_steps=4, tint_fn=bark_tint, ao_min=0.26, ao_max=0.98)
    for fi, ang in enumerate((-0.44, -0.15, 0.16, 0.46)):
        p0 = r_wr + Vector((ang * 0.16, abs(ang) * 0.05, 0.0))
        p1 = p0 + Vector((ang * 0.18 - 0.06, 0.16, -0.24))
        p2 = p1 + Vector((-0.15, 0.06, -0.20))
        mk_tube(f"claw_r_{fi}", [(p0, 0.046), (p1, 0.030), (p2, 0.009)], m_bark, seg=12, ridge=0.08, sub=1, spline_steps=3, ao_min=0.26, ao_max=0.98)
    for k in range(5):
        mk_crystal(f"arm_sp_r_{k}", 0.046, 0.24, m_bark, loc=(0.94, 0.12 + k * 0.04, 1.48 - k * 0.14), rot=(0.2, 1.15, 0), sides=5)

    # Left leaner twisted treant arm
    l_sh, l_el, l_wr = Vector((-0.46, -0.04, 1.88)), Vector((-0.64, 0.08, 1.42)), Vector((-0.56, 0.24, 0.96))
    mk_tube("larm_main", [(l_sh, 0.115), (l_el, 0.105), (l_wr, 0.088)], m_bark, seg=16, ridge=0.14, twist=-0.25, sub=1, spline_steps=4, tint_fn=bark_tint, ao_min=0.26, ao_max=0.98)
    for fi, ang in enumerate((-0.34, 0.0, 0.34)):
        p0 = l_wr + Vector((ang * 0.10, 0.0, 0.0))
        p1 = p0 + Vector((ang * 0.12 + 0.05, 0.11, -0.18))
        p2 = p1 + Vector((0.08, 0.04, -0.14))
        mk_tube(f"claw_l_{fi}", [(p0, 0.032), (p1, 0.022), (p2, 0.008)], m_bark, seg=8, ridge=0.06, spline_steps=3, ao_min=0.26, ao_max=0.98)

    # --- 4. CLEANLY HOLLOWED SPLIT RIB-TRUNK & BLAZING MULTIFACETED VIOLET CRYSTAL HEART ---
    # Deep dark hollowed chest recess behind the crystal
    mk_sphere("heart_cavity_dk", 0.20, m_bark_dk, loc=(0.0, -0.04, 1.66), scale=(1.08, 0.65, 1.32), seg=18, ring=12, ao_min=0.15, ao_max=0.35)
    # Large multifaceted blazing violet-magenta crystal heart (centerpiece!)
    mk_crystal("heart_crys_main", 0.155, 0.44, m_crys_v, loc=(0.0, 0.16, 1.66), rot=(0.10, 0.05, 0.2), sides=6)
    for idx, (ox, oy, oz, rx, ry, h_c) in enumerate((
        (-0.09, 0.15, 0.10, 0.24, -0.52, 0.28),
        (0.10, 0.15, 0.09, 0.20, 0.54, 0.29),
        (-0.08, 0.16, -0.11, -0.26, -0.44, 0.26),
        (0.09, 0.16, -0.10, -0.22, 0.48, 0.25),
        (0.0, 0.22, 0.02, 0.35, 0.0, 0.24),
    )):
        mk_crystal(f"heart_shard_{idx}", 0.072, h_c, m_crys_v, loc=(ox, oy, 1.66 + oz), rot=(rx, ry, idx), sides=6)
    # 6 pairs of curved gnarled wooden ribs arching OPEN around the glowing violet heart
    for s in (-1, 1):
        for k in range(6):
            zk = 1.38 + k * 0.11
            arc_x = 0.28 + math.sin(k * 0.58) * 0.08
            mk_tube(f"wood_rib_{s}_{k}", [
                ((s * 0.22, -0.14, zk + 0.05), 0.044),
                ((s * arc_x, 0.14, zk + 0.02), 0.036),
                ((s * 0.13, 0.25, zk - 0.02), 0.020),
            ], m_bark, seg=14, ridge=0.10, sub=1, spline_steps=3, tint_fn=bark_tint, ao_min=0.26, ao_max=0.98)

    # --- 5. ORGANIC CURVED TWISTED THORNY VINES WRAPPING RIBS & LIMBS (Framing heart, NO X!) ---
    mk_thorny_vine("vine_torso_left", [
        ((-0.24, -0.04, 1.22), 0.016),
        ((-0.30, 0.18, 1.44), 0.015),
        ((-0.22, 0.26, 1.66), 0.014),
        ((-0.28, 0.20, 1.88), 0.015),
        ((-0.18, 0.10, 2.02), 0.014),
    ], m_vine, m_crys_e, n_thorns=8, seed=1.3)
    mk_thorny_vine("vine_torso_right", [
        ((0.24, -0.04, 1.24), 0.016),
        ((0.32, 0.18, 1.48), 0.015),
        ((0.22, 0.26, 1.72), 0.014),
        ((0.30, 0.18, 1.94), 0.015),
        ((0.18, 0.08, 2.08), 0.014),
    ], m_vine, m_crys_e, n_thorns=8, seed=2.7)
    mk_thorny_vine("vine_waist_wrap", [
        ((-0.26, 0.08, 1.32), 0.015),
        ((-0.08, 0.24, 1.36), 0.014),
        ((0.12, 0.24, 1.34), 0.014),
        ((0.28, 0.10, 1.38), 0.015),
    ], m_vine, m_crys_e, n_thorns=6, seed=3.4)
    mk_thorny_vine("vine_arm_r", [
        ((0.56, 0.16, 1.82), 0.018),
        ((0.88, 0.22, 1.52), 0.017),
        ((0.66, 0.30, 1.24), 0.016),
        ((0.86, 0.36, 0.96), 0.015),
    ], m_vine, m_crys_e, n_thorns=7, seed=4.1)
    mk_thorny_vine("vine_leg_l", [
        ((-0.20, 0.12, 1.06), 0.017),
        ((-0.42, 0.18, 0.72), 0.016),
        ((-0.22, 0.16, 0.44), 0.015),
        ((-0.40, 0.12, 0.20), 0.014),
    ], m_vine, m_crys_e, n_thorns=6, seed=5.5)

    # --- 6. Deeply Carved Menacing Wooden Skull-Face & Sunken Blazing Violet Eyes ---
    hc = Vector((0.0, 0.06, 2.26))
    mk_sphere("head_wood", 0.185, m_bark, loc=hc, scale=(0.82, 0.94, 1.28), sculpt=0.18, freq=8.5, seed=4.4, seg=24, ring=18, sub=1, tint_fn=bark_tint, ao_min=0.26, ao_max=0.98)
    # Recessed dark eye sockets & snarling hollow mouth cavity
    for s in (-1, 1):
        mk_sphere(f"eye_sock_{s}", 0.044, m_bark_dk, loc=hc + Vector((s * 0.066, 0.155, 0.032)), scale=(1.25, 0.65, 0.85), seg=12, ring=8)
        mk_sphere(f"eye_syl_{s}", 0.028, m_crys_eye, loc=hc + Vector((s * 0.066, 0.178, 0.032)), scale=(1.35, 0.55, 0.58), rot=(0, -s * 0.22, -s * 0.18), seg=12, ring=8)
        # Heavy overhanging carved wooden brow ridge & cheek root-flanges
        mk_tube(f"brow_wood_{s}", [((0.0, 0.20, 2.31), 0.032), ((s * 0.09, 0.22, 2.36), 0.034), ((s * 0.17, 0.14, 2.31), 0.024)], m_bark, seg=10, ridge=0.10, ao_min=0.26, ao_max=0.98)
        mk_tube(f"cheek_wood_{s}", [((s * 0.14, 0.12, 2.24), 0.028), ((s * 0.11, 0.18, 2.12), 0.022), ((s * 0.06, 0.18, 2.02), 0.014)], m_bark, seg=8, ao_min=0.26, ao_max=0.98)
    mk_box("mouth_void", 0.11, 0.08, 0.06, m_bark_dk, loc=hc + Vector((0.0, 0.15, -0.09)), bevel=0.2, segs=1)
    for k in range(-2, 3):
        mk_crystal(f"beard_root_{k}", 0.026, 0.17 - abs(k) * 0.02, m_bark, loc=(k * 0.034, 0.18, 2.01), rot=(math.pi + 0.12, 0, 0), sides=5)

    # --- 7. DENSE Multi-Branched Asymmetric Dead-Wood Antler Crown + Violet/Emerald Crystals ---
    for s in (-1, 1):
        asym = 1.08 if s > 0 else 0.94
        # Main sweeping antler bough
        b_main = [
            (s * 0.08, 0.04, 2.40),
            (s * 0.34 * asym, 0.0, 2.60),
            (s * 0.66 * asym, -0.04, 2.78),
            (s * 0.88 * asym, 0.0, 3.04),
        ]
        mk_tube(f"antler_main_{s}", [(p, 0.068 - i * 0.015) for i, p in enumerate(b_main)], m_bark, seg=16, ridge=0.10, sub=1, spline_steps=4, tint_fn=bark_tint, ao_min=0.26, ao_max=0.98)
        # Inner tall crown fork + twig
        b_f1 = [
            (s * 0.34 * asym, 0.0, 2.60),
            (s * 0.36 * asym, 0.05, 2.88),
            (s * 0.26 * asym, 0.08, 3.12),
        ]
        mk_tube(f"antler_f1_{s}", [(p, 0.046 - i * 0.014) for i, p in enumerate(b_f1)], m_bark, seg=14, ridge=0.08, sub=1, spline_steps=3, ao_min=0.26, ao_max=0.98)
        # Mid upward twig
        b_f1b = [
            (s * 0.36 * asym, 0.05, 2.86),
            (s * 0.50 * asym, 0.06, 3.04),
        ]
        mk_tube(f"antler_f1b_{s}", [(p, 0.028 - i * 0.014) for i, p in enumerate(b_f1b)], m_bark, seg=12, sub=1, spline_steps=2, ao_min=0.26, ao_max=0.98)
        # Outer sweeping fork + back branch
        b_f2 = [
            (s * 0.64 * asym, -0.03, 2.76),
            (s * 0.92 * asym, -0.05, 2.70),
            (s * 1.06 * asym, -0.02, 2.88),
        ]
        mk_tube(f"antler_f2_{s}", [(p, 0.040 - i * 0.012) for i, p in enumerate(b_f2)], m_bark, seg=14, ridge=0.08, sub=1, spline_steps=3, ao_min=0.26, ao_max=0.98)
        b_f3 = [
            (s * 0.48 * asym, -0.02, 2.68),
            (s * 0.56 * asym, -0.22, 2.90),
            (s * 0.62 * asym, -0.28, 3.08),
        ]
        mk_tube(f"antler_f3_{s}", [(p, 0.036 - i * 0.011) for i, p in enumerate(b_f3)], m_bark, seg=12, ridge=0.08, sub=1, spline_steps=3, ao_min=0.26, ao_max=0.98)

        # Rich shoulder crystal clusters (violet + emerald)
        for ci, (cx, cy, cz, cr, ch, mat_c) in enumerate((
            (s * 0.42, 0.02, 2.18 if s > 0 else 2.08, 0.078, 0.30, m_crys_v),
            (s * 0.56, -0.04, 2.14 if s > 0 else 2.04, 0.064, 0.25, m_crys_v),
            (s * 0.34, -0.08, 2.22 if s > 0 else 2.12, 0.052, 0.22, m_crys_e),
            (s * 0.48, 0.08, 2.14 if s > 0 else 2.04, 0.044, 0.18, m_crys_v),
        )):
            mk_crystal(f"sh_crys_{s}_{ci}", cr, ch, mat_c, loc=(cx, cy, cz), rot=(0.15, s * (0.3 + ci * 0.18), ci), sides=6)

        # Glowing cursed blossoms & crystal clusters bursting across the antler canopy
        mk_blossom(f"blossom_1_{s}", (s * 0.66 * asym, 0.04, 2.80), (s * 0.2, 0.8, 0.5), 0.115, m_crys_v, m_crys_e, petals=6)
        mk_blossom(f"blossom_2_{s}", (s * 0.36 * asym, 0.08, 2.90), (s * 0.1, 0.8, 0.6), 0.10, m_crys_v, m_crys_e, petals=6)
        mk_crystal(f"tip_em1_{s}", 0.042, 0.15, m_crys_e, loc=(s * 0.88 * asym, 0.02, 3.06), rot=(0.1, s * 0.25, 0), sides=5)
        mk_crystal(f"tip_vio1_{s}", 0.038, 0.14, m_crys_v, loc=(s * 1.06 * asym, 0.0, 2.90), rot=(0.1, s * 0.45, 0), sides=5)
        mk_crystal(f"tip_em2_{s}", 0.034, 0.13, m_crys_e, loc=(s * 0.26 * asym, 0.09, 3.14), rot=(0.1, -s * 0.15, 0), sides=5)
        mk_crystal(f"tip_vio2_{s}", 0.034, 0.12, m_crys_v, loc=(s * 0.50 * asym, 0.07, 3.06), rot=(0.1, s * 0.30, 0), sides=5)

    export_glb("dj_sylvanok.glb", 3.00)


# ==============================================================================
# 5. ABYSMALIS, EMPEREUR DRAGONOÏDE (dj_abysmalis.glb) — 3.15m
# ==============================================================================
def build_dj_abysmalis():
    clear_scene()
    m_scale = make_mat("scale_obsidian_abys", hex_rgb("#1c1b24"), rough=0.46, metal=0.22, tex_kind="skin", nrm_str=1.7)
    m_plate = make_mat("plate_imperial_abys", hex_rgb("#1e1d28"), rough=0.28, metal=0.76, tex_kind="metal", nrm_str=1.35)
    m_plate_dk = make_mat("plate_dark_abys", hex_rgb("#13121a"), rough=0.34, metal=0.72, tex_kind="metal", nrm_str=1.35)
    m_gold = make_mat("gold_imperial_abys", hex_rgb("#d8aa4a"), rough=0.22, metal=0.82, tex_kind="metal", nrm_str=1.25)
    m_crimson = make_mat("cloth_crimson_wing", hex_rgb("#74141a"), rough=0.58, tex_kind="cloth", nrm_str=1.45)
    m_glow_red = make_mat("glow_crimson_abys", hex_rgb("#ff2e1e"), rough=0.06, emit=hex_rgb("#ff2214"), emit_str=5.2)
    m_glow_gold = make_mat("glow_gold_abys", hex_rgb("#ffc838"), rough=0.05, emit=hex_rgb("#ffae14"), emit_str=5.2)
    m_tooth = make_mat("bone_fang_abys", hex_rgb("#e8dfd0"), rough=0.32)
    m_eclipse = make_mat("eclipse_core_abys", hex_rgb("#040308"), rough=0.95)

    def wing_tint(co, n, tz):
        s = 0.68 + 0.40 * smoothstep(-0.2, 0.85, n.z)
        edge = smoothstep(0.3, 1.2, abs(co.x))
        return (s * (1.0 + 0.20 * edge), s * 0.86, s * 0.86)

    # --- 1. Sleek Armored Imperial Legs, Winged Knee Cops & 3-Clawed Sabatons ---
    for s in (-1, 1):
        hip = Vector((s * 0.21, 0.0, 1.18))
        knee = Vector((s * 0.25, 0.08, 0.66))
        ankle = Vector((s * 0.26, -0.02, 0.16))
        # Tapered gothic armored cuisses & greaves (NOT thick black barrels!)
        mk_limb(f"abys_thigh_{s}", hip, knee, 0.140, 0.108, m_plate, seg=24, rings=9, bulge=0.12, sub=1)
        mk_limb(f"abys_shin_{s}", knee, ankle, 0.106, 0.076, m_plate, seg=24, rings=9, bulge=0.10, sub=1)
        # Gold vertical shin ridge trim
        mk_tube(f"shin_gold_ridge_{s}", [
            (knee + Vector((0, 0.11, -0.06)), 0.012),
            (knee.lerp(ankle, 0.5) + Vector((0, 0.10, 0)), 0.011),
            (ankle + Vector((0, 0.09, 0.06)), 0.010),
        ], m_gold, seg=8, spline_steps=2)
        # Sharp winged gothic knee cop with gold trim
        mk_box(f"abys_knee_{s}", 0.155, 0.125, 0.19, m_plate, loc=knee + Vector((0, 0.095, 0.02)), rot=(-0.16, 0, -s * 0.12), bevel=0.22, segs=2, arch_y=0.05, v_drop=0.07)
        mk_box(f"abys_knee_g_{s}", 0.165, 0.045, 0.036, m_gold, loc=knee + Vector((0, 0.165, 0.085)), rot=(-0.16, 0, -s * 0.12), bevel=0.18, segs=1, v_drop=0.04)
        # Clawed imperial draconic sabaton at Z=0
        mk_box(f"abys_foot_{s}", 0.165, 0.25, 0.10, m_plate, loc=(s * 0.26, 0.06, 0.06), rot=(0, 0, -s * 0.12), bevel=0.24, segs=2)
        for ci, cx in enumerate((-0.060, 0.0, 0.060)):
            mk_crystal(f"abys_fclaw_{s}_{ci}", 0.024, 0.15, m_gold, loc=(s * 0.26 + cx, 0.23, 0.040), rot=(math.pi * 0.48, 0, -s * 0.12), sides=5)

    # --- 2. REGAL V-TAPERED GOTHIC-IMPERIAL OBSIDIAN BREASTPLATE & GOLD FILIGREE (NO Hula-Hoops!) ---
    torso_secs = [
        ((0.0, 0.0, 1.14), 0.19, 0.15, None, 0.02),
        ((0.0, 0.0, 1.38), 0.175, 0.145, None, 0.03),
        ((0.0, 0.02, 1.66), 0.28, 0.20, None, 0.07),
        ((0.0, 0.02, 1.96), 0.36, 0.22, None, 0.06),
        ((0.0, 0.0, 2.12), 0.20, 0.16, None, 0.02),
    ]
    mk_loft("abys_cuirass", torso_secs, m_plate, seg=32, cap_ends=True, sub=1)
    # Sculpted angular V-shaped breastplate front armor with central vertical keel
    mk_box("chest_v_upper", 0.56, 0.16, 0.34, m_plate_dk, loc=(0.0, 0.17, 1.88), rot=(0.08, 0, 0), bevel=0.22, segs=2, arch_y=0.07, v_drop=0.14)
    mk_box("chest_v_mid", 0.40, 0.13, 0.26, m_plate, loc=(0.0, 0.15, 1.58), rot=(-0.06, 0, 0), bevel=0.22, segs=2, arch_y=0.06, v_drop=0.11)
    # Fine gothic gold V-filigree ribs proud of the V-breastplate contour (NOT horizontal rings!)
    for s in (-1, 1):
        mk_tube(f"chest_filigree_hi_{s}", [
            ((0.0, 0.315, 1.72), 0.017),
            ((s * 0.16, 0.290, 1.86), 0.016),
            ((s * 0.31, 0.205, 2.02), 0.017),
        ], m_gold, seg=10, spline_steps=3)
        mk_tube(f"chest_filigree_lo_{s}", [
            ((0.0, 0.275, 1.44), 0.015),
            ((s * 0.14, 0.255, 1.56), 0.014),
            ((s * 0.25, 0.195, 1.70), 0.014),
        ], m_gold, seg=10, spline_steps=3)
        # Raised gold gothic gorget collar
        mk_tube(f"gorget_gold_{s}", [
            ((0.0, 0.255, 2.04), 0.018),
            ((s * 0.16, 0.215, 2.11), 0.018),
            ((s * 0.22, 0.04, 2.14), 0.018),
        ], m_gold, seg=10, spline_steps=3)
    # Blazing crimson imperial core crystal set in gold bezel
    mk_torus("chest_gem_bezel", (0.0, 0.315, 1.85), 0.058, 0.013, m_gold, rot=(math.pi * 0.5 - 0.12, 0, 0), seg=16, rseg=6)
    mk_crystal("chest_crimson_gem", 0.050, 0.145, m_glow_red, loc=(0.0, 0.330, 1.85), rot=(0.12, 0, 0), sides=6)

    # Narrow V-shaped imperial gold belt, layered angular tassets & flowing tattered crimson battle-tabard
    for s in (-1, 1):
        mk_tube(f"belt_v_{s}", [
            ((0.0, 0.24, 1.18), 0.024),
            ((s * 0.16, 0.21, 1.24), 0.024),
            ((s * 0.24, 0.04, 1.26), 0.024),
            ((s * 0.18, -0.16, 1.25), 0.022),
            ((0.0, -0.20, 1.24), 0.022),
        ], m_gold, seg=10, spline_steps=3)
    mk_crystal("belt_crimson_gem", 0.042, 0.11, m_glow_red, loc=(0.0, 0.265, 1.19), sides=6)
    mk_cape("abys_tabard", (0.0, 0.22, 1.18), 0.24, 0.22, 0.80, -0.04, m_crimson, folds=4, tatter=0.10, thick=0.020, seed=1.1, nx=14, nz=12)
    for s in (-1, 1):
        for k in range(3):
            mk_box(f"abys_tasset_{s}_{k}", 0.15, 0.22, 0.18, m_plate,
                   loc=(s * (0.25 + k * 0.025), 0.08 - k * 0.06, 1.12 - k * 0.11),
                   rot=(0.06, s * (0.22 + k * 0.05), s * 0.16), bevel=0.18, segs=2, v_drop=0.05)
            mk_box(f"abys_tasset_g_{s}_{k}", 0.16, 0.23, 0.025, m_gold,
                   loc=(s * (0.26 + k * 0.025), 0.08 - k * 0.06, 1.03 - k * 0.11),
                   rot=(0.06, s * (0.22 + k * 0.05), s * 0.16), bevel=0.14, segs=1, v_drop=0.05)

    # --- 3. Sharp Angular Layered Gothic Pauldrons & Commanding Armored Arms ---
    for s in (-1, 1):
        sh = Vector((s * 0.42, 0.0, 2.02))
        el = Vector((s * 0.56, 0.06, 1.62))
        wr = Vector((s * 0.64, 0.24, 1.34))
        # Sharp angular layered gothic pauldron (NOT black sphere!)
        mk_box(f"abys_pauld_hi_{s}", 0.36, 0.32, 0.12, m_plate, loc=sh + Vector((s * 0.06, 0, 0.07)), rot=(0.08, s * 0.32, -s * 0.12), bevel=0.22, segs=2, arch_y=0.07, v_drop=0.06)
        mk_box(f"abys_pauld_trim_{s}", 0.38, 0.34, 0.032, m_gold, loc=sh + Vector((s * 0.07, 0, 0.12)), rot=(0.08, s * 0.32, -s * 0.12), bevel=0.18, segs=1, arch_y=0.07, v_drop=0.06)
        mk_box(f"abys_pauld_lo_{s}", 0.30, 0.26, 0.10, m_plate_dk, loc=sh + Vector((s * 0.10, 0, -0.04)), rot=(0.06, s * 0.42, -s * 0.10), bevel=0.20, segs=2, arch_y=0.05)
        mk_crystal(f"abys_pauld_sp_{s}", 0.042, 0.26, m_gold, loc=sh + Vector((s * 0.24, 0.0, 0.20)), rot=(0.0, s * 0.58, 0), sides=6)
        # Arms & gauntlets
        mk_limb(f"abys_uarm_{s}", sh, el, 0.105, 0.088, m_scale, seg=24, rings=8, bulge=0.12, sub=1)
        mk_limb(f"abys_farm_{s}", el, wr, 0.092, 0.068, m_plate, seg=24, rings=8, bulge=0.10, sub=1)
        mk_box(f"abys_elbow_{s}", 0.11, 0.11, 0.13, m_gold, loc=el + Vector((s * 0.05, -0.05, 0)), bevel=0.22, segs=2)
        mk_box(f"abys_hand_{s}", 0.095, 0.115, 0.075, m_plate, loc=wr, bevel=0.26, segs=2)
        for fi in range(4):
            fx = (fi - 1.5) * 0.025
            mk_crystal(f"abys_claw_{s}_{fi}", 0.015, 0.095, m_gold, loc=wr + Vector((s * 0.03 + fx, 0.08, -0.05)), rot=(math.pi * 0.72, 0, 0), sides=5)

    # --- 4. Spiked Obsidian Draconic Tail ---
    tail_pts = [
        ((0.0, -0.18, 1.18), 0.135),
        ((0.04, -0.44, 0.92), 0.108),
        ((0.16, -0.76, 0.62), 0.080),
        ((0.36, -1.04, 0.36), 0.054),
        ((0.62, -1.18, 0.22), 0.022),
    ]
    mk_tube("abys_tail", tail_pts, m_scale, seg=18, ridge=0.06, spline_steps=4)
    for k in range(6):
        t = (k + 1) / 7.0
        p0 = Vector(tail_pts[min(3, int(t * 4))][0]).lerp(Vector(tail_pts[min(4, int(t * 4) + 1)][0]), (t * 4) % 1.0)
        mk_crystal(f"tail_sp_{k}", 0.024, 0.13 - k * 0.012, m_gold, loc=p0 + Vector((0, -0.02, 0.08)), rot=(-0.45, 0.15, 0), sides=5)

    # --- 5. FIERCE ANGULAR SCULPTED OBSIDIAN DRAGON-EMPEROR HEAD (NO Sheep Head!) ---
    mk_limb("abys_neck", (0.0, 0.0, 2.08), (0.0, 0.05, 2.38), 0.135, 0.112, m_scale, seg=18, rings=5)
    # Armored dorsal neck scale plates
    for nk in range(3):
        mk_crystal(f"neck_crest_{nk}", 0.026, 0.10, m_scale, loc=(0.0, -0.09, 2.16 + nk * 0.08), rot=(-0.65, 0, 0), sides=5)

    hc = Vector((0.0, 0.06, 2.46))
    # Angular faceted draconic cranium
    mk_box("abys_cranium", 0.24, 0.30, 0.21, m_scale, loc=hc, rot=(-0.08, 0, 0), bevel=0.22, segs=2, arch_y=0.04)
    # Elongated tapered ridged draconic upper snout (facing +Y)
    snout_secs = [
        ((0.0, 0.16, 2.46), 0.115, 0.085, (math.pi * 0.5, 0, 0), 0.03),
        ((0.0, 0.28, 2.45), 0.086, 0.066, (math.pi * 0.5, 0, 0), 0.03),
        ((0.0, 0.40, 2.44), 0.058, 0.048, (math.pi * 0.5, 0, 0), 0.02),
        ((0.0, 0.47, 2.43), 0.036, 0.032, (math.pi * 0.5, 0, 0), 0.01),
    ]
    mk_loft("abys_snout", snout_secs, m_scale, seg=14, cap_ends=True, smooth=False)
    # Armored nasal ridge & nostril spikes
    mk_box("abys_nasal_ridge", 0.048, 0.28, 0.036, m_scale, loc=(0.0, 0.31, 2.51), rot=(-0.08, 0, 0), bevel=0.20, segs=1)
    mk_crystal("abys_nose_horn", 0.022, 0.075, m_scale, loc=(0.0, 0.44, 2.49), rot=(0.45, 0, 0), sides=4)
    # Fierce slightly open snarling lower jaw + gleaming fangs!
    mk_box("abys_jaw", 0.12, 0.29, 0.052, m_scale, loc=(0.0, 0.28, 2.34), rot=(0.18, 0, 0), bevel=0.24, segs=2)
    mk_crystal("abys_chin_spike", 0.022, 0.085, m_scale, loc=(0.0, 0.39, 2.30), rot=(math.pi * 0.68, 0, 0), sides=4)
    for s in (-1, 1):
        # Upper & lower sharp draconic fangs
        for fi, fy in enumerate((0.39, 0.33, 0.27)):
            mk_crystal(f"fang_up_{s}_{fi}", 0.011, 0.048 - fi * 0.006, m_tooth, loc=(s * (0.044 + fi * 0.012), fy, 2.39), rot=(math.pi, 0, 0), sides=4)
            mk_crystal(f"fang_lo_{s}_{fi}", 0.009, 0.036 - fi * 0.004, m_tooth, loc=(s * (0.038 + fi * 0.011), fy - 0.02, 2.365), rot=(0.15, 0, 0), sides=4)
        # Sharp armored brow ridges overhanging BLAZING GOLDEN SLIT EYES (emit_str=5.2)
        mk_tube(f"abys_brow_{s}", [
            ((s * 0.04, 0.26, 2.52), 0.024),
            ((s * 0.11, 0.21, 2.54), 0.026),
            ((s * 0.16, 0.10, 2.52), 0.020),
        ], m_scale, seg=8)
        mk_sphere(f"abys_eye_{s}", 0.026, m_glow_gold, loc=(s * 0.086, 0.225, 2.495),
                  scale=(1.45, 0.65, 0.42), rot=(0, -s * 0.26, -s * 0.30), seg=12, ring=8)
        # Swept-back fierce cheek & jawline frill spikes
        mk_crystal(f"abys_cheek_sp1_{s}", 0.028, 0.16, m_scale, loc=(s * 0.16, 0.10, 2.42), rot=(-0.45, s * 1.15, -s * 0.35), sides=5)
        mk_crystal(f"abys_cheek_sp2_{s}", 0.024, 0.14, m_scale, loc=(s * 0.14, 0.12, 2.36), rot=(-0.35, s * 1.25, -s * 0.30), sides=5)
        # Grand swept-back striated obsidian main horns
        mk_tube(f"abys_horn_main_{s}", [
            ((s * 0.10, 0.06, 2.56), 0.052),
            ((s * 0.24, -0.06, 2.74), 0.040),
            ((s * 0.32, -0.16, 2.96), 0.024),
            ((s * 0.26, -0.18, 3.14), 0.008),
        ], m_scale, seg=14, ridge=0.08, spline_steps=4)
        # Temple swept-back crest horns
        mk_tube(f"abys_horn_chk_{s}", [
            ((s * 0.14, 0.06, 2.48), 0.032),
            ((s * 0.28, -0.06, 2.56), 0.020),
            ((s * 0.38, -0.14, 2.64), 0.008),
        ], m_scale, seg=12, ridge=0.06, spline_steps=3)

    # Shattered Floating Crimson-Gold Imperial Crown hovering above head
    crown_z = 2.78
    for seg_i in range(5):
        a0 = seg_i * (2.0 * math.pi / 5.0) + 0.12
        a1 = a0 + 0.90
        am = (a0 + a1) * 0.5
        mk_torus(f"crown_frag_{seg_i}", (0.0, 0.06, crown_z + (seg_i % 2) * 0.024), 0.19, 0.016, m_gold, rot=(0.0, 0.0, a0), seg=10, rseg=6, arc=(a1 - a0))
        mk_crystal(f"crown_spire_{seg_i}", 0.024, 0.16 if seg_i == 0 else 0.11, m_gold,
                   loc=(math.cos(am) * 0.19, 0.06 + math.sin(am) * 0.19, crown_z + 0.075), sides=5)
        mk_crystal(f"crown_gem_{seg_i}", 0.018, 0.062, m_glow_red,
                   loc=(math.cos(a1 + 0.14) * 0.19, 0.06 + math.sin(a1 + 0.14) * 0.19, crown_z + 0.01), sides=4)

    # --- 6. Blazing Eclipsed Crimson-Gold Halo Behind Head ---
    halo_c = Vector((0.0, -0.16, 2.56))
    mk_cyl("eclipse_disc", 0.34, 0.34, 0.022, m_eclipse, loc=halo_c, rot=(math.pi * 0.5, 0, 0), seg=40, rings=2)
    mk_torus("eclipse_corona_in", halo_c, 0.355, 0.024, m_glow_gold, rot=(math.pi * 0.5, 0, 0), seg=44, rseg=8)
    mk_torus("eclipse_corona_out", halo_c + Vector((0, -0.01, 0)), 0.39, 0.020, m_glow_red, rot=(math.pi * 0.5, 0, 0), seg=44, rseg=8)
    for i in range(12):
        a = 2.0 * math.pi * i / 12.0
        p0 = halo_c + Vector((math.cos(a) * 0.38, -0.01, math.sin(a) * 0.38))
        p1 = halo_c + Vector((math.cos(a) * 0.52, -0.01, math.sin(a) * 0.52))
        mk_blade(f"eclipse_ray_{i}", p0, p1, 0.026, 0.009, m_glow_red, steps=4)

    # --- 7. FOUR Massive Tattered Dark-Obsidian & Crimson-Veined Wings ---
    for s in (-1, 1):
        w_root = Vector((s * 0.16, -0.22, 1.98))
        w_elbow = Vector((s * 0.56, -0.34, 2.38))
        w_wrist = Vector((s * 0.98, -0.28, 2.88))
        w_tip1 = Vector((s * 1.48, -0.20, 2.96))
        w_tip2 = Vector((s * 1.40, -0.26, 2.32))
        w_tip3 = Vector((s * 1.14, -0.30, 1.72))
        w_tip4 = Vector((s * 0.68, -0.30, 1.38))
        mk_tube(f"uwing_arm_{s}", [(w_root, 0.064), (w_elbow, 0.052), (w_wrist, 0.040)], m_scale, seg=14, spline_steps=3)
        mk_crystal(f"uwing_thumb_{s}", 0.034, 0.18, m_gold, loc=w_wrist + Vector((0, 0.04, 0.10)), rot=(0.25, -s * 0.2, 0), sides=5)
        for fi, tip in enumerate((w_tip1, w_tip2, w_tip3, w_tip4)):
            mid = w_wrist.lerp(tip, 0.5) + Vector((s * 0.05, 0.04, 0.05))
            mk_tube(f"uwing_spar_{s}_{fi}", [(w_wrist, 0.030 - fi * 0.004), (mid, 0.020), (tip, 0.009)], m_scale, seg=10, spline_steps=3)
        mk_wing_panel(f"uwing_mem1_{s}", [w_wrist, w_tip1], [w_wrist, w_tip2], m_crimson, scallop=0.15, thick=0.015, seed=1.0 + s, tint_fn=wing_tint)
        mk_wing_panel(f"uwing_mem2_{s}", [w_wrist, w_tip2], [w_wrist, w_tip3], m_crimson, scallop=0.17, thick=0.015, seed=2.0 + s, tint_fn=wing_tint)
        mk_wing_panel(f"uwing_mem3_{s}", [w_wrist, w_tip3], [w_wrist, w_tip4], m_crimson, scallop=0.16, thick=0.015, seed=3.0 + s, tint_fn=wing_tint)
        mk_wing_panel(f"uwing_mem4_{s}", [w_elbow, w_tip4], [w_root, Vector((s * 0.26, -0.26, 1.48))], m_crimson, scallop=0.13, thick=0.015, seed=4.0 + s, tint_fn=wing_tint)

        lw_root = Vector((s * 0.16, -0.24, 1.66))
        lw_wrist = Vector((s * 0.68, -0.34, 1.62))
        lw_t1 = Vector((s * 1.20, -0.28, 1.56))
        lw_t2 = Vector((s * 1.06, -0.32, 1.10))
        lw_t3 = Vector((s * 0.62, -0.30, 0.92))
        mk_tube(f"lwing_arm_{s}", [(lw_root, 0.046), (lw_wrist, 0.030)], m_scale, seg=12, spline_steps=2)
        for fi, tip in enumerate((lw_t1, lw_t2, lw_t3)):
            mk_tube(f"lwing_spar_{s}_{fi}", [(lw_wrist, 0.020), (tip, 0.008)], m_scale, seg=8, spline_steps=2)
        mk_wing_panel(f"lwing_mem1_{s}", [lw_wrist, lw_t1], [lw_wrist, lw_t2], m_crimson, scallop=0.12, thick=0.014, seed=5.0 + s, tint_fn=wing_tint)
        mk_wing_panel(f"lwing_mem2_{s}", [lw_wrist, lw_t2], [lw_wrist, lw_t3], m_crimson, scallop=0.11, thick=0.014, seed=6.0 + s, tint_fn=wing_tint)

    # --- 8. Four Sharp Ornate Crimson-Gold Floating Imperial Greatswords ---
    for s in (-1, 1):
        for bi, (bx, by, bz, tilt_y) in enumerate((
            (s * 0.86, 0.12, 1.46, s * 0.34),
            (s * 1.08, 0.02, 1.26, s * 0.52),
        )):
            p_base = Vector((bx, by, bz))
            dir_v = Vector((math.sin(tilt_y), 0.12, -math.cos(tilt_y))).normalized()
            p_tip = p_base + dir_v * 0.72
            p_hilt = p_base - dir_v * 0.18
            mk_limb(f"fblade_hilt_{s}_{bi}", p_hilt, p_base, 0.016, 0.020, m_gold, seg=10, rings=3)
            mk_sphere(f"fblade_pom_{s}_{bi}", 0.028, m_glow_red, loc=p_hilt, seg=10, ring=8)
            q_b = Vector((0, 0, -1)).rotation_difference(dir_v).to_euler()
            mk_box(f"fblade_guard_{s}_{bi}", 0.18, 0.042, 0.042, m_gold, loc=p_base, rot=q_b, bevel=0.22, segs=2, v_drop=0.03)
            # Dark obsidian fuller core + blazing crimson imperial greatsword blade
            mk_blade(f"fblade_core_{s}_{bi}", p_base, p_base + dir_v * 0.56, 0.040, 0.020, m_plate_dk, steps=10)
            mk_blade(f"fblade_ener_{s}_{bi}", p_base, p_tip, 0.078, 0.013, m_glow_red, steps=12)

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
