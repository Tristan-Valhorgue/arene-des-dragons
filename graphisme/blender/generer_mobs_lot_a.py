# -*- coding: utf-8 -*-
"""Générateur Blender 5.3 V5 PBR 1024×1024 (Normal + Roughness + Cavity AO + UV tri-planaires) :
Lot A — 8 mobs Reptiles & Bêtes à silhouettes anatomiques sculptées :
  1. salamandre.glb  (Salamandre de lave)
  2. cobra.glb       (Cobra des sables)
  3. basilic.glb     (Basilic des ruines)
  4. sanglier.glb    (Sanglier de fer)
  5. hyene.glb       (Hyène des cendres)
  6. loup.glb        (Loup des cendres)
  7. ours.glb        (Ours de givre)
  8. tigre.glb       (Tigre des lianes)

Pipeline V5 PBR strict (identique à generer_plage_et_10_nouveaux.py) :
  - tex_pbr_10/{fur,skin,wood,stone,ice,cloth,metal}_{nrm,rgh}.png
  - Un seul ShaderNodeMix(MULTIPLY) : BaseColor * VertexColor 'Col'
  - IMG_CACHE.clear() dans clear_scene()
  - Pas de export_colors, export_image_format="JPEG", export_image_quality=86
  - Face vers +Z en glTF / -Y dans Blender, pieds à Z=0, hauteur normalisée ~1.8–2.5m
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector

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
    return tuple((int(h[i:i + 2], 16) / 255.0) ** 2.2 for i in (0, 2, 4))


def lerp_rgb(c1, c2, t):
    t = max(0.0, min(1.0, t))
    return (c1[0] * (1.0 - t) + c2[0] * t,
            c1[1] * (1.0 - t) + c2[1] * t,
            c1[2] * (1.0 - t) + c2[2] * t)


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
        if any(k in nl for k in ("fur", "mane", "beard", "feather", "plume")):
            tex_kind = "fur"
        elif any(k in nl for k in ("skin", "scale", "croc", "flesh")):
            tex_kind = "skin"
        elif any(k in nl for k in ("wood", "bark", "haft")):
            tex_kind = "wood"
        elif any(k in nl for k in ("stone", "coral", "sand", "bone", "horn", "ivory", "claw", "fang", "tusk", "hoof")):
            tex_kind = "stone"
        elif any(k in nl for k in ("ice", "crys", "glass", "jelly")):
            tex_kind = "ice"
        elif any(k in nl for k in ("steel", "metal", "gold", "brass", "copper", "obs", "armor", "blade", "iron")):
            tex_kind = "metal"
        elif any(k in nl for k in ("cloth", "coat", "robe", "leather", "cape", "hat", "sakura")):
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


def paint_cavity(ob, tint_fn=None, ao_min=0.40, ao_max=1.06, seed=1.0):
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
            c_val = max(-0.45, min(0.45, cav.get(vi, 0.0) * 1.8))
            micro = fbm(co.x, co.y, co.z, 20.0, seed) * 0.09
            s = max(0.32, min(1.14, ao_min + (ao_max - ao_min) * (0.28 * tz + 0.72 * nup) + c_val + micro))
            r, g, b = s, s, s
            if tint_fn:
                tr, tg, tb = tint_fn(co, n, tz)
                r, g, b = r * tr, g * tg, b * tb
            ca.data[li].color = (max(0.0, min(1.0, r)), max(0.0, min(1.0, g)), max(0.0, min(1.0, b)), 1.0)


def add_bm(name, bm, mat, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=True, seed=1.0, tint_fn=None, sub=1, ao_min=0.40, ao_max=1.06):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if sub > 0 and len(bm.faces) < 1200:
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
    paint_cavity(ob, tint_fn=tint_fn, ao_min=ao_min, ao_max=ao_max, seed=seed)
    return ob


def mk_sphere(name, r, mat, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), seg=20, ring=14, sculpt=0.0, freq=7.0, seed=1.0, smooth=True, tint_fn=None, sub=0):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=ring, radius=r)
    if sculpt > 0:
        for v in bm.verts:
            v.co *= 1.0 + fbm(v.co.x / max(r, 0.05), v.co.y / max(r, 0.05), v.co.z / max(r, 0.05), freq, seed) * sculpt
    return add_bm(name, bm, mat, loc, rot, scale, smooth=smooth, seed=seed, tint_fn=tint_fn, sub=sub)


def mk_box(name, sx, sy, sz, mat, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.14, segs=2, arch_y=0.0, arch_z=0.0, sculpt=0.0, smooth=True, seed=1.0, tint_fn=None, sub=0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    if arch_y or arch_z or sculpt:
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
        if sculpt > 0:
            v.co += v.co.normalized() * fbm(v.co.x * 5, v.co.y * 5, v.co.z * 5, 4.5, seed) * sculpt
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(sx, sy, sz) * bevel, segments=segs, affect="EDGES", clamp_overlap=True)
    return add_bm(name, bm, mat, loc, rot, smooth=smooth, seed=seed, tint_fn=tint_fn, sub=sub)


def mk_cyl(name, r1, r2, h, mat, loc=(0, 0, 0), rot=(0, 0, 0), seg=20, rings=5, bulge=0.0, sculpt=0.0, smooth=True, seed=1.0, tint_fn=None, sub=0):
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
            bm.faces.new((rv_all[j][i], rv_all[j][ni], rv_all[j + 1][ni], rv_all[j + 1][i]))
    bm.faces.new(list(reversed(rv_all[0])))
    bm.faces.new(rv_all[-1])
    return add_bm(name, bm, mat, loc, rot, smooth=smooth, seed=seed, tint_fn=tint_fn, sub=sub)


def mk_limb(name, p1, p2, r1, r2, mat, seg=14, bulge=0.14, sculpt=0.0, tint_fn=None, sub=0):
    v1, v2 = Vector(p1), Vector(p2)
    dv = v2 - v1
    if dv.length < 1e-4:
        return None
    q = Vector((0, 0, 1)).rotation_difference(dv.normalized())
    return mk_cyl(name, r1, r2, dv.length, mat, loc=(v1 + v2) * 0.5, rot=q.to_euler(), seg=seg, rings=5, bulge=bulge, sculpt=sculpt, tint_fn=tint_fn, sub=sub)


def mk_crystal(name, r, h, mat, loc=(0, 0, 0), rot=(0, 0, 0), sides=6, smooth=False, sub=0):
    bm = bmesh.new()
    top = bm.verts.new((0, 0, h * 0.65))
    bot = bm.verts.new((0, 0, -h * 0.35))
    ring = [bm.verts.new((math.cos(2 * math.pi * i / sides) * r * (0.88 + 0.22 * (i % 2)),
                          math.sin(2 * math.pi * i / sides) * r * (0.88 + 0.22 * (i % 2)), 0)) for i in range(sides)]
    for i in range(sides):
        ni = (i + 1) % sides
        bm.faces.new((ring[i], ring[ni], top))
        bm.faces.new((ring[ni], ring[i], bot))
    return add_bm(name, bm, mat, loc, rot, smooth=smooth, sub=sub)


def catmull_rom(pts, steps_per_seg=4):
    n = len(pts)
    if n < 2:
        return pts
    out = []
    for i in range(n - 1):
        p0 = pts[max(0, i - 1)]
        p1 = pts[i]
        p2 = pts[i + 1]
        p3 = pts[min(n - 1, i + 2)]
        sub_n = steps_per_seg if i < n - 2 else steps_per_seg + 1
        for k in range(sub_n):
            t = k / steps_per_seg
            t2, t3 = t * t, t * t * t
            def iv(a, b, c, d):
                return 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3)
            out.append((iv(p0[0], p1[0], p2[0], p3[0]),
                        max(0.003, iv(p0[1], p1[1], p2[1], p3[1])),
                        max(0.2, iv(p0[2], p1[2], p2[2], p3[2])),
                        max(0.2, iv(p0[3], p1[3], p2[3], p3[3])),
                        iv(p0[4], p1[4], p2[4], p3[4])))
    return out


def mk_spline_tube(name, ctrl_pts, mat, seg=18, steps=4, ridge=0.0, ridge_freq=2.2,
                   init_side=Vector((1, 0, 0)), sculpt=0.0, seed=1.0, tint_fn=None,
                   sub=0, closed_caps=True, scale_rib=0.0, ao_min=0.40, ao_max=1.06):
    norm_pts = []
    for item in ctrl_pts:
        pt = Vector(item[0])
        rad = item[1]
        sx = item[2] if len(item) > 2 else 1.0
        sy = item[3] if len(item) > 3 else 1.0
        cup = item[4] if len(item) > 4 else 0.0
        norm_pts.append((pt, rad, sx, sy, cup))

    samples = catmull_rom(norm_pts, steps_per_seg=steps)
    bm = bmesh.new()
    rings = []
    n = len(samples)

    tang0 = (samples[1][0] - samples[0][0]).normalized()
    side = init_side - tang0 * init_side.dot(tang0)
    if side.length < 1e-4:
        side = tang0.cross(Vector((0, 0, 1)))
        if side.length < 1e-4:
            side = tang0.cross(Vector((0, 1, 0)))
    side.normalize()
    prev_tang = tang0

    for idx, (p, rad, sx, sy, cup) in enumerate(samples):
        if idx == 0:
            tang = (samples[1][0] - samples[0][0]).normalized()
        elif idx == n - 1:
            tang = (samples[-1][0] - samples[-2][0]).normalized()
        else:
            tang = (samples[idx + 1][0] - samples[idx - 1][0]).normalized()
        if tang.length < 1e-5:
            tang = prev_tang
        rot_q = prev_tang.rotation_difference(tang)
        side = (rot_q @ side).normalized()
        up2 = tang.cross(side).normalized()
        prev_tang = tang

        r_mod = rad * (1.0 + math.sin(idx * ridge_freq) * ridge)
        rv = []
        for i in range(seg):
            a = 2.0 * math.pi * i / seg
            ca, sa = math.cos(a), math.sin(a)
            sc_bump = 0.0
            if scale_rib > 0:
                if sa > 0.25:
                    sc_bump = math.sin(idx * 1.45) * scale_rib * 0.7
                else:
                    sc_bump = (math.sin(idx * 2.1 + i * 1.6) * math.cos(i * 1.6 - idx * 1.2)) * scale_rib
            rr = max(0.003, r_mod * (1.0 + sc_bump))
            local = side * (ca * rr * sx) + up2 * (sa * rr * sy + cup * (ca * ca) * rr)
            if sculpt > 0:
                local += local.normalized() * fbm(p.x + local.x, p.y + local.y, p.z + local.z, 12.0, seed) * sculpt
            rv.append(bm.verts.new(p + local))
        rings.append(rv)

    for j in range(n - 1):
        for i in range(seg):
            ni = (i + 1) % seg
            bm.faces.new((rings[j][i], rings[j][ni], rings[j + 1][ni], rings[j + 1][i]))
    if closed_caps:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    return add_bm(name, bm, mat, smooth=True, seed=seed, tint_fn=tint_fn, sub=sub, ao_min=ao_min, ao_max=ao_max)


def mk_fin_blade(name, base_p, tip_p, width, thick, mat, sweep=0.12, seed=1.0, tint_fn=None):
    b, t = Vector(base_p), Vector(tip_p)
    d = t - b
    mid = b.lerp(t, 0.52) + Vector((0, -sweep * d.length, d.length * 0.08))
    return mk_spline_tube(
        name,
        [(b, thick * 1.1, width / max(thick, 1e-3), 1.0, 0.0),
         (mid, thick * 0.76, (width * 0.75) / max(thick, 1e-3), 1.0, 0.0),
         (t, 0.004, 1.0, 1.0, 0.0)],
        mat, seg=10, steps=3, seed=seed, tint_fn=tint_fn, sub=0
    )


def mk_fur_lock(name, p1, p2, w, h, mat, droop=0.03, seed=1.0, tint_fn=None):
    v1, v2 = Vector(p1), Vector(p2)
    vm = v1.lerp(v2, 0.5) + Vector((0, 0, droop))
    return mk_spline_tube(
        name,
        [(v1, h, w / max(h, 1e-3), 1.0, 0.0),
         (vm, h * 0.72, (w * 0.85) / max(h, 1e-3), 1.0, 0.0),
         (v2, 0.004, 1.0, 1.0, 0.0)],
        mat, seg=8, steps=2, seed=seed, tint_fn=tint_fn, sub=0
    )


def add_socket_eye(name, eye_loc, brow_loc, brow_rot, r_eye, m_eye, m_brow, brow_col=None, brow_size=(0.08, 0.14, 0.04)):
    """Œil encastré sous une arcade sourcilière organique fuselée (zéro rectangle collé)."""
    mk_sphere(name, r_eye, m_eye, loc=eye_loc, seg=14, ring=10, sub=0)
    mk_sphere(f"{name}_brow", 1.0, m_brow, loc=brow_loc, rot=brow_rot,
              scale=(brow_size[0] * 0.55, brow_size[1] * 0.55, brow_size[2] * 0.55),
              seg=14, ring=10, tint_fn=(lambda co, n, tz: brow_col) if brow_col else None, sub=0)


def mb_capsule(elems, p1, p2, r1, r2, steps=8):
    v1, v2 = Vector(p1), Vector(p2)
    for i in range(steps + 1):
        t = i / steps
        p = v1.lerp(v2, t)
        r = (r1 * (1.0 - t) + r2 * t) * 1.46
        elems.append({"co": (p.x, p.y, p.z), "r": max(0.018, r)})


def build_metaball_body(name, elems, mat, resolution=0.038, displace=0.022, disp_freq=13.0,
                        seed=1.0, tint_fn=None, style="muscle", ao_min=0.40, ao_max=1.06):
    mb = bpy.data.metaballs.new(name + "_mb")
    mb.resolution = resolution
    mb.render_resolution = resolution
    mb.threshold = 0.58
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
            if style == "fur":
                d = (fbm(co.x * 2.4, co.y * 1.6, co.z * 2.2, disp_freq, seed) * 0.62 +
                     math.sin(co.x * 46.0 + co.z * 24.0 + math.sin(co.y * 20.0) * 2.0) * 0.22 +
                     fbm(co.x * 5.0, co.y * 4.0, co.z * 5.0, disp_freq * 2.0, seed + 4.0) * 0.22) * displace
            elif style == "scales":
                w1 = fbm(co.x, co.y, co.z, disp_freq, seed)
                hex_sc = math.sin(co.y * 28.0 + math.sin(co.x * 26.0) * 1.4) * math.cos(co.x * 28.0 + co.z * 18.0)
                d = (w1 * 0.50 + hex_sc * 0.35) * displace
            elif style == "volcanic":
                w1 = fbm(co.x, co.y, co.z, disp_freq, seed)
                crack = abs(fbm(co.x * 2.0, co.y * 2.0, co.z * 2.0, disp_freq * 1.3, seed + 7.0))
                d = ((crack - 0.30) * 1.45 + w1 * 0.35) * displace
            else:
                d = (fbm(co.x, co.y, co.z, disp_freq, seed) * 0.72 +
                     fbm(co.x * 2.8, co.y * 2.8, co.z * 2.8, disp_freq * 2.1, seed + 6.0) * 0.28) * displace
            v.co += v.normal * d
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()

    for p in me.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.data.materials.append(mat)
    paint_cavity(ob, tint_fn=tint_fn, ao_min=ao_min, ao_max=ao_max, seed=seed)
    return ob


def add_claw_paw(prefix, ankle_p, dir_xy, toes, toe_len, claw_len, m_skin, m_claw, paw_col, spread=0.52, r_toe=0.028):
    """Doigts colorés assortis à la patte + griffes recourbées ancrées à Z~0."""
    ax, ay, az = ankle_p
    base_ang = math.atan2(dir_xy[1], dir_xy[0])
    tf = (lambda co, n, tz, c=paw_col: c) if paw_col is not None else None
    for i in range(toes):
        t = (i / max(1, toes - 1)) - 0.5
        ang = base_ang + t * spread
        dx, dy = math.cos(ang), math.sin(ang)
        p_kn = (ax + dx * toe_len * 0.55, ay + dy * toe_len * 0.55, max(0.030, az * 0.65))
        p_end = (ax + dx * toe_len, ay + dy * toe_len, 0.026)
        p_cl = (ax + dx * (toe_len + claw_len), ay + dy * (toe_len + claw_len), 0.008)
        mk_limb(f"{prefix}_t{i}", ankle_p, p_kn, r_toe * 1.1, r_toe * 0.85, m_skin, seg=8, bulge=0.1, tint_fn=tf, sub=0)
        mk_spline_tube(
            f"{prefix}_c{i}",
            [(p_kn, r_toe * 0.82), (p_end, r_toe * 0.58),
             ((p_end[0] + dx * claw_len * 0.5, p_end[1] + dy * claw_len * 0.5, 0.030), r_toe * 0.42),
             (p_cl, 0.004)],
            m_claw, seg=8, steps=2, sub=0
        )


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
    print(f"[OK] {filename}: {len(ob.data.vertices)} verts, {len(ob.data.polygons)} faces, {os.path.getsize(path)/1024.0:.1f} KB")


# ==============================================================================
# 1. SALAMANDRE DE LAVE (croûte #2a1c18 fissurée de magma #ff7a2a / #ffcf5a)
# ==============================================================================
def build_salamandre():
    clear_scene()
    c_crust = hex_rgb("#2a1c18")
    c_char = hex_rgb("#1c120e")
    c_ember = hex_rgb("#ff7a2a")
    c_core = hex_rgb("#ffcf5a")

    m_body = make_mat("skin_sal_crust", (1.0, 1.0, 1.0), rough=0.72, tex_kind="stone", nrm_str=1.65)
    m_magma = make_mat("magma_glow", hex_rgb("#ff5810"), rough=0.18, emit=hex_rgb("#ff4800"), emit_str=2.4)
    m_core = make_mat("magma_core", c_core, rough=0.10, emit=c_core, emit_str=3.2)
    m_claw = make_mat("claw_obs", hex_rgb("#161010"), rough=0.22, metal=0.28, tex_kind="metal")
    m_tooth = make_mat("fang_ivory", hex_rgb("#f0e4cc"), rough=0.26, tex_kind="stone")
    m_eye = make_mat("eye_gold", hex_rgb("#ffe14d"), rough=0.06, emit=hex_rgb("#ffb810"), emit_str=3.4)

    elems = []
    mb_capsule(elems, (0, -0.45, 0.38), (0, 0.08, 0.44), 0.22, 0.27, 7)
    mb_capsule(elems, (0, 0.08, 0.44), (0, 0.48, 0.56), 0.27, 0.22, 6)
    mb_capsule(elems, (0, 0.48, 0.56), (0, 0.78, 0.78), 0.21, 0.16, 6)
    elems += [
        {"co": (0, 0.88, 0.84), "r": 0.24},
        {"co": (-0.11, 0.88, 0.83), "r": 0.16}, {"co": (0.11, 0.88, 0.83), "r": 0.16},
        {"co": (0, 1.08, 0.81), "r": 0.18},
        {"co": (0, 1.24, 0.78), "r": 0.135},
    ]
    for s in (-1, 1):
        mb_capsule(elems, (s * 0.18, 0.42, 0.48), (s * 0.48, 0.34, 0.36), 0.13, 0.105, 5)
        mb_capsule(elems, (s * 0.48, 0.34, 0.36), (s * 0.46, 0.54, 0.07), 0.10, 0.08, 5)
        elems.append({"co": (s * 0.46, 0.58, 0.06), "r": 0.12})
        mb_capsule(elems, (s * 0.18, -0.38, 0.38), (s * 0.50, -0.32, 0.34), 0.145, 0.11, 5)
        mb_capsule(elems, (s * 0.50, -0.32, 0.34), (s * 0.48, -0.44, 0.07), 0.105, 0.08, 5)
        elems.append({"co": (s * 0.48, -0.40, 0.06), "r": 0.12})

    def sal_tint(co, n, tz):
        # 80% croûte basaltique sombre #2a1c18, failles continues de magma ardent #ff7a2a / #ffcf5a
        w = abs(math.sin(co.y * 5.8 + fbm(co.x, co.y, co.z, 4.5, 11.0) * 3.8 + co.z * 3.0))
        w2 = abs(fbm(co.x * 2.5, co.y * 2.5, co.z * 2.5, 4.2, 23.0))
        fiss = max(smoothstep(0.16, 0.03, w), smoothstep(0.06, 0.01, w2))
        if co.z < 0.32 and n.z < -0.25 and abs(co.x) < 0.22 and co.y > -0.42:
            fiss = max(fiss, 0.85)
        col = lerp_rgb(c_crust, c_char, smoothstep(0.3, 0.8, n.z) * 0.45)
        col = lerp_rgb(col, c_ember, fiss * 0.96)
        if fiss > 0.72:
            col = lerp_rgb(col, c_core, (fiss - 0.72) * 2.8)
        return col

    build_metaball_body("sal_body", elems, m_body, resolution=0.036, displace=0.022, disp_freq=10.5, seed=11.0, tint_fn=sal_tint, style="volcanic", ao_min=0.42, ao_max=1.04)

    tail_pts = [
        ((0.00, -0.46, 0.38), 0.19, 1.05, 0.92, 0.0),
        ((0.12, -0.78, 0.30), 0.15, 1.0, 0.9, 0.0),
        ((0.28, -1.06, 0.34), 0.11, 0.95, 0.95, 0.0),
        ((0.14, -1.28, 0.62), 0.08, 0.9, 1.0, 0.0),
        ((-0.14, -1.32, 0.98), 0.055, 0.9, 1.0, 0.0),
        ((-0.24, -1.18, 1.24), 0.026, 0.85, 1.0, 0.0),
    ]
    mk_spline_tube("sal_tail", tail_pts, m_body, seg=14, steps=4, ridge=0.06, init_side=Vector((1, 0, 0)), tint_fn=sal_tint, scale_rib=0.05)

    # Fissures de magma incandescentes incrustées le long des flancs & épaules
    for s in (-1, 1):
        mk_spline_tube(f"lava_flank_{s}", [
            ((s * 0.19, 0.36, 0.56), 0.020), ((s * 0.27, 0.08, 0.46), 0.024),
            ((s * 0.25, -0.18, 0.42), 0.018), ((s * 0.17, -0.40, 0.36), 0.014)
        ], m_magma, seg=8, steps=3)
        mk_spline_tube(f"lava_leg_{s}", [
            ((s * 0.25, 0.40, 0.45), 0.016), ((s * 0.46, 0.36, 0.35), 0.014), ((s * 0.46, 0.48, 0.18), 0.010)
        ], m_core, seg=7, steps=2)

    mk_box("jaw_low", 0.24, 0.44, 0.075, m_body, loc=(0, 1.06, 0.65), rot=(0.24, 0, 0), bevel=0.35, tint_fn=sal_tint)
    mk_sphere("throat_glow", 0.085, m_core, loc=(0, 1.02, 0.72), scale=(0.95, 1.5, 0.45), sub=0)
    for s in (-1, 1):
        add_socket_eye(f"eye_{s}", (s * 0.11, 0.99, 0.86), (s * 0.125, 0.98, 0.91), (-0.12, s * 0.25, 0),
                       0.032, m_eye, m_body, brow_col=c_crust, brow_size=(0.065, 0.14, 0.042))
        mk_fin_blade(f"horn_head_{s}", (s * 0.12, 0.84, 0.92), (s * 0.21, 0.64, 1.04), 0.036, 0.028, m_body, sweep=-0.04, tint_fn=sal_tint)
        mk_fin_blade(f"cheek_sp_{s}", (s * 0.17, 0.82, 0.80), (s * 0.26, 0.68, 0.88), 0.032, 0.024, m_magma, sweep=-0.04)
        for ti in range(4):
            ty = 1.00 + ti * 0.075
            tx = s * (0.105 - ti * 0.014)
            mk_fin_blade(f"tu_{s}_{ti}", (tx, ty, 0.75), (tx, ty + 0.01, 0.68), 0.012, 0.012, m_tooth, sweep=0.0)
            mk_fin_blade(f"td_{s}_{ti}", (tx * 0.92, ty - 0.02, 0.64), (tx * 0.92, ty - 0.01, 0.70), 0.011, 0.011, m_tooth, sweep=0.0)
        add_claw_paw(f"fpaw_{s}", (s * 0.46, 0.58, 0.06), (s * 0.18, 1.0), 4, 0.15, 0.08, m_body, m_claw, c_crust, spread=1.05, r_toe=0.026)
        add_claw_paw(f"bpaw_{s}", (s * 0.48, -0.40, 0.06), (s * 0.35, 0.9), 4, 0.15, 0.08, m_body, m_claw, c_crust, spread=1.05, r_toe=0.026)

    crest_pts = [
        ((0.00, 0.80, 0.96), 0.18, 0.035), ((0.00, 0.66, 0.82), 0.24, 0.042),
        ((0.00, 0.46, 0.74), 0.30, 0.048), ((0.00, 0.24, 0.70), 0.34, 0.052),
        ((0.00, 0.00, 0.67), 0.32, 0.050), ((0.00, -0.24, 0.62), 0.27, 0.044),
        ((0.04, -0.48, 0.52), 0.23, 0.038), ((0.15, -0.76, 0.41), 0.19, 0.032),
        ((0.26, -1.04, 0.42), 0.16, 0.026), ((0.12, -1.25, 0.68), 0.14, 0.022),
        ((-0.14, -1.30, 1.04), 0.12, 0.018),
    ]
    for idx, (bp, h, th) in enumerate(crest_pts):
        tip = (bp[0], bp[1] - h * 0.38, bp[2] + h)
        mk_fin_blade(f"crest_m_{idx}", bp, tip, th * 1.4, th, m_magma, sweep=0.22)
        mk_fin_blade(f"crest_c_{idx}", (bp[0], bp[1], bp[2] + 0.02), (tip[0], tip[1] + 0.01, tip[2] - h * 0.22), th * 0.65, th * 0.50, m_core, sweep=0.18)

    export_glb("salamandre.glb", 1.82)


# ==============================================================================
# 2. COBRA DES SABLES (capuchon large haute résolution à lunettes, tête profilée)
# ==============================================================================
def build_cobra():
    clear_scene()
    c_gold = hex_rgb("#c9a85a")
    c_cream = hex_rgb("#f1e3c4")
    c_brown = hex_rgb("#7a5a2a")
    c_dark = hex_rgb("#2a1c0c")

    m_body = make_mat("skin_cobra", (1.0, 1.0, 1.0), rough=0.44, tex_kind="skin", nrm_str=1.55)
    m_fang = make_mat("fang_cobra", c_cream, rough=0.20, tex_kind="stone")
    m_tongue = make_mat("skin_tongue", hex_rgb("#b82436"), rough=0.35, tex_kind="skin")
    m_eye = make_mat("eye_red", hex_rgb("#ff3a5a"), rough=0.06, emit=hex_rgb("#ff1840"), emit_str=3.8)

    # Anneaux enroulés serrés (spirale compacte au sol)
    coil_pts = [
        ((0.40, -0.32, 0.04), 0.025, 1.05, 0.85, 0.0),
        ((0.58, 0.14, 0.05), 0.052, 1.08, 0.85, 0.0),
        ((0.28, 0.54, 0.07), 0.082, 1.10, 0.85, 0.0),
        ((-0.34, 0.54, 0.085), 0.108, 1.10, 0.85, 0.0),
        ((-0.58, 0.02, 0.098), 0.128, 1.10, 0.85, 0.0),
        ((-0.26, -0.48, 0.110), 0.145, 1.10, 0.85, 0.0),
        ((0.36, -0.46, 0.120), 0.155, 1.10, 0.85, 0.0),
        ((0.44, 0.08, 0.165), 0.158, 1.08, 0.88, 0.0),
        ((0.12, 0.36, 0.240), 0.156, 1.05, 0.92, 0.0),
        ((-0.18, 0.16, 0.320), 0.152, 1.02, 0.95, 0.0),
        ((-0.06, -0.10, 0.400), 0.148, 1.0, 1.0, 0.0),
        ((0.00, -0.14, 0.480), 0.145, 1.0, 1.0, 0.0),
    ]

    def coil_tint(co, n, tz):
        if n.z < -0.18:
            return c_cream
        band = math.sin(co.x * 5.8 + co.y * 5.8 + co.z * 9.0)
        return lerp_rgb(c_gold, c_brown, smoothstep(-0.15, 0.45, band))

    mk_spline_tube("cobra_coils", coil_pts, m_body, seg=20, steps=4, init_side=Vector((0, 1, 0)),
                   tint_fn=coil_tint, scale_rib=0.04, ao_min=0.44, ao_max=1.06)

    # Capuchon haute densité (seg=44, steps=7) pour des motifs nets
    neck_pts = [
        ((0.00, -0.14, 0.46), 0.145, 1.00, 1.00, 0.00),
        ((0.00, -0.15, 0.74), 0.142, 1.08, 0.95, 0.00),
        ((0.00, -0.09, 1.04), 0.145, 1.55, 0.72, 0.10),
        ((0.00, 0.00, 1.36),  0.152, 2.95, 0.52, 0.45),
        ((0.00, 0.08, 1.64),  0.155, 3.55, 0.46, 0.62),
        ((0.00, 0.16, 1.90),  0.145, 2.60, 0.52, 0.36),
        ((0.00, 0.25, 2.08),  0.122, 1.25, 0.80, 0.05),
        ((0.00, 0.33, 2.16),  0.118, 1.08, 0.88, 0.00),
    ]

    def hood_tint(co, n, tz):
        # Ventre avant : écailles crème + bandes sombres horizontales nettes (#7a5a2a)
        if n.y > 0.18:
            is_band = smoothstep(0.55, 0.78, math.sin(co.z * 11.5 - 0.4))
            col = lerp_rgb(c_cream, c_brown, is_band * 0.88)
            edge = smoothstep(0.20, 0.42, abs(co.x))
            return lerp_rgb(col, c_gold, edge * 0.80)
        # Dos du capuchon : ocelles en "lunettes" lissées par smoothstep
        if 1.30 < co.z < 1.96 and n.y < -0.10:
            dx = abs(co.x) - 0.175
            dz = (co.z - 1.65) * 1.15
            d_eye = math.sqrt(dx * dx + dz * dz)
            u_z = 1.50 + (co.x * co.x) * 1.9
            d_u = abs(co.z - u_z) if abs(co.x) < 0.18 else 1.0
            cream_m = max(smoothstep(0.095, 0.072, d_eye) * smoothstep(0.032, 0.052, d_eye),
                          smoothstep(0.028, 0.014, d_u) * smoothstep(0.185, 0.155, abs(co.x)))
            dark_m = max(smoothstep(0.048, 0.030, d_eye),
                         smoothstep(0.132, 0.108, d_eye) * smoothstep(0.075, 0.096, d_eye),
                         smoothstep(0.048, 0.030, d_u) * smoothstep(0.20, 0.17, abs(co.x)))
            col = lerp_rgb(c_gold, c_dark, dark_m)
            return lerp_rgb(col, c_cream, cream_m)
        band = math.sin(co.z * 12.0)
        return lerp_rgb(c_gold, c_brown, smoothstep(0.35, 0.85, band) * 0.60)

    mk_spline_tube("cobra_hood", neck_pts, m_body, seg=64, steps=11, init_side=Vector((1, 0, 0)),
                   tint_fn=hood_tint, scale_rib=0.030, ao_min=0.45, ao_max=1.06)

    # Tête de cobra lisse & angulaire sculptée par spline (zéro boules disjointes !)
    mk_spline_tube("cobra_head", [
        ((0.0, 0.28, 2.15), 0.125, 1.18, 0.82, 0.0),
        ((0.0, 0.44, 2.17), 0.132, 1.24, 0.72, 0.0),
        ((0.0, 0.60, 2.14), 0.098, 1.05, 0.65, 0.0),
        ((0.0, 0.72, 2.11), 0.056, 0.90, 0.58, 0.0),
    ], m_body, seg=20, steps=4, init_side=Vector((1, 0, 0)),
       tint_fn=lambda co, n, tz: c_cream if n.z < -0.25 else lerp_rgb(c_gold, c_brown, smoothstep(0.06, 0.22, abs(co.x))))

    # Mâchoire inférieure abaissée en angle d'attaque
    mk_spline_tube("cobra_jaw", [
        ((0.0, 0.34, 2.06), 0.080, 1.28, 0.55, 0.0),
        ((0.0, 0.54, 1.95), 0.064, 1.10, 0.48, 0.0),
        ((0.0, 0.70, 1.88), 0.036, 0.90, 0.42, 0.0),
    ], m_body, seg=14, steps=3, init_side=Vector((1, 0, 0)), tint_fn=lambda co, n, tz: c_cream)

    mk_spline_tube("tongue_stem", [((0, 0.54, 2.02), 0.010), ((0, 0.76, 1.98), 0.008)], m_tongue, seg=8, steps=2)
    for s in (-1, 1):
        mk_spline_tube(f"tongue_f_{s}", [((0, 0.75, 1.98), 0.007), ((s * 0.038, 0.87, 1.96), 0.003)], m_tongue, seg=6, steps=2)
        add_socket_eye(f"eye_{s}", (s * 0.125, 0.51, 2.165), (s * 0.122, 0.50, 2.205), (-0.08, s * 0.25, 0),
                       0.028, m_eye, m_body, brow_col=c_brown, brow_size=(0.06, 0.14, 0.032))
        mk_spline_tube(f"fang_u_{s}", [
            ((s * 0.048, 0.65, 2.09), 0.016), ((s * 0.050, 0.68, 2.02), 0.011), ((s * 0.046, 0.65, 1.94), 0.003),
        ], m_fang, seg=10, steps=3)
        mk_fin_blade(f"fang_d_{s}", (s * 0.036, 0.64, 1.91), (s * 0.036, 0.63, 1.96), 0.009, 0.009, m_fang, sweep=0.0)

    export_glb("cobra.glb", 2.38)


# ==============================================================================
# 3. BASILIC DES RUINES (pyramide enroulée compacte, large collerette écailleuse)
# ==============================================================================
def build_basilic():
    clear_scene()
    c_em = hex_rgb("#3a5a3a")
    c_brz = hex_rgb("#c9c08a")
    c_dk = hex_rgb("#1c2e1c")
    c_purp = hex_rgb("#7a2ad0")

    m_scale = make_mat("scale_bas", (1.0, 1.0, 1.0), rough=0.44, tex_kind="skin", nrm_str=1.65)
    m_bronze = make_mat("horn_bronze", c_brz, rough=0.32, metal=0.35, tex_kind="stone")
    m_spine = make_mat("spine_purp", c_purp, rough=0.22, emit=c_purp, emit_str=1.25, tex_kind="ice")
    m_eye = make_mat("eye_bas", hex_rgb("#ffe14d"), rough=0.06, emit=hex_rgb("#ffc800"), emit_str=3.8)
    m_fang = make_mat("fang_bas", hex_rgb("#ede6d0"), rough=0.24, tex_kind="stone")

    def bas_tint(co, n, tz):
        if n.z < -0.22 or (co.z > 0.7 and n.y > 0.35):
            ring = math.sin((co.z + co.x + co.y) * 14.0)
            return lerp_rgb(c_brz, c_em, smoothstep(0.4, 0.9, ring) * 0.35)
        band = math.sin(co.y * 9.0 + co.z * 9.0 + math.cos(co.x * 8.0) * 1.2)
        col = lerp_rgb(c_em, c_dk, smoothstep(0.35, 0.85, band) * 0.65)
        if abs(n.x) > 0.65 and band < -0.2:
            col = lerp_rgb(col, c_brz, 0.42)
        return col

    # Anneaux enroulés compacts en pyramide serrée
    coil_pts = [
        ((-0.48, -0.38, 0.05), 0.04, 1.0, 0.9, 0.0),
        ((-0.70, 0.14, 0.08), 0.08, 1.05, 0.9, 0.0),
        ((-0.34, 0.62, 0.11), 0.125, 1.08, 0.9, 0.0),
        ((0.36, 0.62, 0.14), 0.165, 1.08, 0.9, 0.0),
        ((0.68, 0.04, 0.17), 0.195, 1.10, 0.9, 0.0),
        ((0.32, -0.58, 0.20), 0.215, 1.10, 0.9, 0.0),
        ((-0.38, -0.56, 0.24), 0.225, 1.10, 0.9, 0.0),
        ((-0.52, 0.06, 0.34), 0.222, 1.08, 0.92, 0.0),
        ((-0.14, 0.42, 0.46), 0.212, 1.05, 0.95, 0.0),
        ((0.22, 0.24, 0.58), 0.202, 1.0, 1.0, 0.0),
        ((0.04, -0.10, 0.72), 0.192, 1.0, 1.0, 0.0),
        ((0.00, -0.16, 0.96), 0.184, 1.05, 0.95, 0.0),
        ((0.00, -0.08, 1.30), 0.172, 1.08, 0.92, 0.0),
        ((0.00, 0.08, 1.62), 0.160, 1.05, 0.94, 0.0),
        ((0.00, 0.24, 1.88), 0.152, 1.04, 0.96, 0.0),
    ]
    mk_spline_tube("bas_body", coil_pts, m_scale, seg=22, steps=4, ridge=0.05, init_side=Vector((0, 1, 0)),
                   tint_fn=bas_tint, scale_rib=0.075, ao_min=0.40, ao_max=1.06)

    # Tête draconique-serpentine lisse et solide (spline sans aucune boule isolée !)
    mk_spline_tube("bas_head", [
        ((0.0, 0.20, 1.90), 0.175, 1.25, 0.88, 0.0),
        ((0.0, 0.40, 1.94), 0.185, 1.28, 0.82, 0.0),
        ((0.0, 0.60, 1.91), 0.142, 1.12, 0.75, 0.0),
        ((0.0, 0.78, 1.88), 0.088, 0.95, 0.68, 0.0),
    ], m_scale, seg=22, steps=4, init_side=Vector((1, 0, 0)), tint_fn=bas_tint, scale_rib=0.05)

    mk_spline_tube("bas_jaw", [
        ((0.0, 0.28, 1.79), 0.110, 1.30, 0.56, 0.0),
        ((0.0, 0.52, 1.69), 0.090, 1.15, 0.50, 0.0),
        ((0.0, 0.74, 1.63), 0.054, 0.95, 0.45, 0.0),
    ], m_scale, seg=14, steps=3, init_side=Vector((1, 0, 0)), tint_fn=lambda co, n, tz: c_brz)

    # Large collerette écailleuse déployée autour du cou (éventail latéral et dorsal complet)
    for i in range(13):
        t = (i / 12.0) - 0.5
        ang = t * 2.75  # Eventail large de -157° à +157° autour de la nuque & des côtés
        dx = math.sin(ang)
        dz = math.cos(ang)
        base = Vector((dx * 0.16, 0.24, 1.86 + dz * 0.12))
        tip = Vector((dx * 0.72, 0.12, 1.86 + dz * 0.50))
        mk_fin_blade(f"frill_rib_{i}", base, tip, 0.055, 0.036, m_bronze if i % 2 == 0 else m_scale,
                     sweep=0.05, tint_fn=None if i % 2 == 0 else bas_tint)
        if i < 12:
            ang2 = ((i + 0.5) / 12.0 - 0.5) * 2.75
            m_b = Vector((math.sin(ang2) * 0.16, 0.22, 1.86 + math.cos(ang2) * 0.11))
            m_t = Vector((math.sin(ang2) * 0.56, 0.14, 1.86 + math.cos(ang2) * 0.38))
            mk_fin_blade(f"frill_web_{i}", m_b, m_t, 0.10, 0.020, m_spine, sweep=0.03)

    for s in (-1, 1):
        mk_spline_tube(f"crown_horn_{s}", [
            ((s * 0.11, 0.34, 2.04), 0.052), ((s * 0.24, 0.18, 2.28), 0.036),
            ((s * 0.30, 0.00, 2.48), 0.018), ((s * 0.22, -0.14, 2.64), 0.005),
        ], m_bronze, seg=12, steps=3)
        mk_spline_tube(f"brow_horn_{s}", [
            ((s * 0.13, 0.48, 2.02), 0.030), ((s * 0.22, 0.42, 2.16), 0.016), ((s * 0.25, 0.34, 2.26), 0.004),
        ], m_spine, seg=10, steps=2)
        add_socket_eye(f"eye_{s}", (s * 0.175, 0.52, 1.945), (s * 0.170, 0.51, 1.995), (-0.10, s * 0.26, 0),
                       0.034, m_eye, m_scale, brow_col=c_dk, brow_size=(0.075, 0.16, 0.040))
        for ti in range(4):
            ty = 0.54 + ti * 0.062
            tx = s * (0.088 - ti * 0.012)
            mk_fin_blade(f"bf_u_{s}_{ti}", (tx, ty, 1.83), (tx, ty + 0.01, 1.76), 0.012, 0.012, m_fang, sweep=0.0)
            mk_fin_blade(f"bf_d_{s}_{ti}", (tx * 0.9, ty - 0.02, 1.69), (tx * 0.9, ty - 0.01, 1.75), 0.010, 0.010, m_fang, sweep=0.0)
    mk_fin_blade("crown_mid", (0, 0.38, 2.06), (0, 0.26, 2.42), 0.038, 0.038, m_spine, sweep=0.08)

    spine_locs = [
        ((0, 0.12, 1.84), (0, -0.14, 2.04), 0.040),
        ((0, -0.02, 1.54), (0, -0.30, 1.68), 0.044),
        ((0, -0.14, 1.22), (0, -0.42, 1.30), 0.044),
        ((0, -0.20, 0.90), (0, -0.46, 0.94), 0.040),
        ((0.22, 0.24, 0.74), (0.34, 0.32, 0.92), 0.036),
        ((-0.14, 0.42, 0.62), (-0.24, 0.54, 0.80), 0.036),
        ((-0.52, 0.06, 0.50), (-0.70, 0.06, 0.68), 0.034),
        ((-0.38, -0.56, 0.42), (-0.48, -0.74, 0.60), 0.034),
        ((0.32, -0.58, 0.38), (0.44, -0.74, 0.56), 0.032),
        ((0.68, 0.04, 0.34), (0.86, 0.04, 0.50), 0.030),
        ((0.36, 0.62, 0.30), (0.46, 0.78, 0.45), 0.028),
    ]
    for idx, (sp_b, sp_t, th) in enumerate(spine_locs):
        mk_fin_blade(f"bsp_{idx}", sp_b, sp_t, th * 0.95, th, m_spine, sweep=0.05)

    export_glb("basilic.glb", 2.45)


# ==============================================================================
# 4. SANGLIER DE FER (plaques galbées, chanfrein ajusté, crinière complète)
# ==============================================================================
def build_sanglier():
    clear_scene()
    c_hide = hex_rgb("#4a3a30")
    c_mane = hex_rgb("#6a5a4a")
    c_dark = hex_rgb("#241c16")
    c_ivory = hex_rgb("#e9dcc0")

    m_fur = make_mat("fur_boar", (1.0, 1.0, 1.0), rough=0.88, tex_kind="fur", nrm_str=1.65)
    m_iron = make_mat("metal_iron", hex_rgb("#424852"), rough=0.28, metal=0.78, tex_kind="metal")
    m_rivet = make_mat("metal_stud", hex_rgb("#887e6c"), rough=0.24, metal=0.80, tex_kind="metal")
    m_ivory = make_mat("ivory_tusk", c_ivory, rough=0.28, tex_kind="stone")
    m_hoof = make_mat("hoof_dark", hex_rgb("#1c1816"), rough=0.45, tex_kind="stone")
    m_snout = make_mat("skin_snout", hex_rgb("#5a3e36"), rough=0.68, tex_kind="skin")
    m_eye = make_mat("eye_boar", hex_rgb("#ff7a2a"), rough=0.08, emit=hex_rgb("#ff5a10"), emit_str=3.8)

    elems = []
    mb_capsule(elems, (0, -0.58, 0.72), (0, 0.24, 0.88), 0.36, 0.49, 8)
    mb_capsule(elems, (0, 0.22, 0.96), (0, 0.68, 0.90), 0.44, 0.35, 6)
    elems += [
        {"co": (0, 0.84, 0.84), "r": 0.33},
        {"co": (0, 1.06, 0.76), "r": 0.24},
        {"co": (0, 1.24, 0.70), "r": 0.17},
    ]
    for s in (-1, 1):
        mb_capsule(elems, (s * 0.30, 0.34, 0.78), (s * 0.34, 0.38, 0.42), 0.19, 0.125, 6)
        mb_capsule(elems, (s * 0.34, 0.38, 0.42), (s * 0.33, 0.42, 0.14), 0.12, 0.092, 5)
        mb_capsule(elems, (s * 0.27, -0.52, 0.72), (s * 0.31, -0.58, 0.40), 0.20, 0.125, 6)
        mb_capsule(elems, (s * 0.31, -0.58, 0.40), (s * 0.30, -0.52, 0.14), 0.115, 0.090, 5)

    def boar_tint(co, n, tz):
        base = lerp_rgb(c_hide, c_mane, smoothstep(0.5, 1.1, co.z))
        if co.z < 0.35 or co.y > 1.14:
            base = lerp_rgb(base, c_dark, 0.65)
        if n.z > 0.65 and abs(co.x) < 0.22:
            base = lerp_rgb(base, c_mane, 0.55)
        return base

    build_metaball_body("boar_body", elems, m_fur, resolution=0.040, displace=0.026, disp_freq=13.0, seed=41.0, tint_fn=boar_tint, style="fur")

    mk_cyl("snout_disc", 0.13, 0.15, 0.10, m_snout, loc=(0, 1.35, 0.69), rot=(math.pi * 0.48, 0, 0), seg=18, bulge=0.1)
    mk_box("jaw_low", 0.20, 0.34, 0.10, m_fur, loc=(0, 1.06, 0.58), rot=(0.14, 0, 0), bevel=0.35, tint_fn=lambda co, n, tz: c_dark)
    for s in (-1, 1):
        mk_sphere(f"nostril_{s}", 0.030, m_hoof, loc=(s * 0.052, 1.39, 0.70), sub=0)
        add_socket_eye(f"eye_{s}", (s * 0.165, 0.97, 0.87), (s * 0.175, 0.96, 0.92), (-0.10, s * 0.25, 0),
                       0.028, m_eye, m_fur, brow_col=c_dark, brow_size=(0.06, 0.14, 0.04))
        mk_fin_blade(f"ear_{s}", (s * 0.21, 0.76, 0.98), (s * 0.42, 0.58, 1.18), 0.11, 0.032, m_fur, sweep=0.06, tint_fn=boar_tint)

        # 4 grandes défenses recourbées d'ivoire
        mk_spline_tube(f"tusk_main_{s}", [
            ((s * 0.11, 1.16, 0.62), 0.044), ((s * 0.26, 1.24, 0.72), 0.038),
            ((s * 0.34, 1.18, 0.94), 0.024), ((s * 0.26, 1.06, 1.14), 0.005),
        ], m_ivory, seg=12, steps=4)
        mk_spline_tube(f"tusk_upper_{s}", [
            ((s * 0.12, 1.14, 0.70), 0.032), ((s * 0.24, 1.18, 0.79), 0.025), ((s * 0.28, 1.12, 0.92), 0.004),
        ], m_ivory, seg=10, steps=3)

        for ly, name_p in [(0.42, "f"), (-0.52, "b")]:
            for hside in (-1, 1):
                mk_cyl(f"hoof_{name_p}_{s}_{hside}", 0.048, 0.040, 0.12, m_hoof,
                       loc=(s * 0.33 + hside * 0.038, ly + 0.03, 0.06), rot=(0.12, 0, 0), seg=10)

        # Plaques d'épaule forgées bien dégagées hors de la fourrure épaisse + chanfrein collé au museau
        mk_box(f"sh_pauld_{s}", 0.09, 0.50, 0.46, m_iron, loc=(s * 0.55, 0.30, 0.90),
               rot=(0.12, s * 0.24, s * 0.16), bevel=0.22, arch_z=0.05)
        mk_box(f"sh_sub_{s}", 0.08, 0.40, 0.34, m_iron, loc=(s * 0.52, -0.02, 0.84),
               rot=(-0.05, s * 0.28, s * 0.08), bevel=0.22)
        mk_crystal(f"sh_sp_{s}", 0.042, 0.20, m_rivet, loc=(s * 0.54, 0.30, 1.14), rot=(0.0, s * 0.65, 0), sides=6)
        for ri, ry in enumerate((0.14, 0.30, 0.46)):
            mk_sphere(f"riv_{s}_{ri}", 0.026, m_rivet, loc=(s * 0.59, ry, 0.84 + ri * 0.05), sub=0)

    # Chanfrein en fer ajusté directement sur le pont nasal
    mk_box("head_plate", 0.24, 0.38, 0.065, m_iron, loc=(0, 1.02, 0.88), rot=(0.40, 0, 0), bevel=0.24, arch_z=0.04)

    # Crinière dorsale hérissée complète (du sommet du crâne par-dessus la bosse jusqu'à la croupe)
    for i in range(16):
        t = i / 15.0
        y = 0.80 - t * 1.48
        z = 1.14 + math.sin(t * math.pi * 0.72) * 0.26 - t * 0.26
        h = 0.24 + math.sin(t * math.pi * 0.75) * 0.14
        for ox in (-0.05, 0.0, 0.05):
            if ox != 0.0 and i % 2 == 1:
                continue
            mk_fur_lock(f"mane_{i}_{ox}", (ox, y, z - 0.06), (ox * 1.7, y - 0.18, z + h), 0.048, 0.064, m_fur,
                        tint_fn=lambda co, n, tz: c_mane if tz > 0.5 else c_hide)

    mk_spline_tube("boar_tail", [
        ((0, -0.82, 0.78), 0.032), ((0.06, -1.04, 0.66), 0.022), ((-0.04, -1.16, 0.54), 0.036)
    ], m_fur, seg=8, steps=3, tint_fn=lambda co, n, tz: c_dark)

    export_glb("sanglier.glb", 1.90)


# ==============================================================================
# 5. HYÈNE DES CENDRES (épaules hautes/croupe basse, vrai pelage ocre taché, yeux encastrés)
# ==============================================================================
def build_hyene():
    clear_scene()
    c_sand = hex_rgb("#b8985a")
    c_cream = hex_rgb("#d9c9a0")
    c_spot = hex_rgb("#3a2a1c")

    m_fur = make_mat("fur_hyena", (1.0, 1.0, 1.0), rough=0.84, tex_kind="fur", nrm_str=1.6)
    m_tooth = make_mat("fang_hyena", hex_rgb("#e9dcc0"), rough=0.25, tex_kind="stone")
    m_claw = make_mat("claw_hyena", hex_rgb("#261c14"), rough=0.35, tex_kind="stone")
    m_mouth = make_mat("skin_mouth", hex_rgb("#48181c"), rough=0.45, tex_kind="skin")
    m_eye = make_mat("eye_hyena", hex_rgb("#ffe14d"), rough=0.06, emit=hex_rgb("#ffc820"), emit_str=3.6)

    elems = []
    mb_capsule(elems, (0, -0.58, 0.76), (0, -0.10, 0.90), 0.25, 0.30, 6)
    mb_capsule(elems, (0, -0.10, 0.90), (0, 0.42, 1.12), 0.30, 0.36, 7)
    mb_capsule(elems, (0, 0.42, 1.12), (0, 0.76, 1.24), 0.27, 0.24, 6)
    elems += [
        {"co": (0, 0.90, 1.28), "r": 0.25},
        {"co": (-0.09, 0.92, 1.22), "r": 0.16}, {"co": (0.09, 0.92, 1.22), "r": 0.16},
        {"co": (0, 1.08, 1.21), "r": 0.165},
        {"co": (0, 1.20, 1.19), "r": 0.125},
    ]
    for s in (-1, 1):
        mb_capsule(elems, (s * 0.22, 0.44, 1.04), (s * 0.24, 0.42, 0.56), 0.14, 0.098, 6)
        mb_capsule(elems, (s * 0.24, 0.42, 0.56), (s * 0.23, 0.50, 0.09), 0.095, 0.072, 6)
        elems.append({"co": (s * 0.23, 0.54, 0.06), "r": 0.090})
        mb_capsule(elems, (s * 0.20, -0.54, 0.74), (s * 0.22, -0.44, 0.46), 0.145, 0.092, 5)
        mb_capsule(elems, (s * 0.22, -0.44, 0.46), (s * 0.22, -0.64, 0.26), 0.088, 0.070, 5)
        mb_capsule(elems, (s * 0.22, -0.64, 0.26), (s * 0.21, -0.56, 0.08), 0.070, 0.062, 4)
        elems.append({"co": (s * 0.21, -0.52, 0.06), "r": 0.082})

    def hyena_tint(co, n, tz):
        # Dos & flancs sable chaud #b8985a, ventre & gorge crème #d9c9a0, taches/rayures nettes #3a2a1c
        belly_t = smoothstep(-0.15, -0.55, n.z)
        base = lerp_rgb(c_sand, c_cream, belly_t * 0.82)
        if co.y > 1.04 or co.z < 0.26:
            return lerp_rgb(base, c_spot, 0.85)
        spot_n = fbm(co.x * 4.4, co.y * 4.4, co.z * 4.4, 4.2, 52.0)
        stripe = math.sin(co.y * 15.0 + co.z * 5.0 + spot_n * 3.0)
        is_spot = smoothstep(0.16, 0.42, spot_n) * 0.88
        if 0.02 < co.y < 0.72 and abs(co.x) > 0.12:
            is_spot = max(is_spot, smoothstep(0.45, 0.85, stripe) * 0.75)
        return lerp_rgb(base, c_spot, is_spot)

    build_metaball_body("hyena_body", elems, m_fur, resolution=0.036, displace=0.022, disp_freq=14.0, seed=52.0, tint_fn=hyena_tint, style="fur", ao_min=0.45, ao_max=0.98)

    mk_spline_tube("hyena_jaw", [
        ((0, 0.90, 1.15), 0.11, 1.15, 0.65, 0.0),
        ((0, 1.06, 1.06), 0.09, 1.05, 0.55, 0.0),
        ((0, 1.18, 1.01), 0.055, 0.95, 0.50, 0.0),
    ], m_fur, seg=12, steps=3, tint_fn=lambda co, n, tz: c_spot)
    mk_sphere("tongue", 0.055, m_mouth, loc=(0, 1.08, 1.08), scale=(0.8, 1.3, 0.35), sub=0)
    mk_sphere("nose", 0.044, m_claw, loc=(0, 1.24, 1.20), scale=(1.1, 0.9, 0.8), sub=0)

    for s in (-1, 1):
        add_socket_eye(f"eye_{s}", (s * 0.095, 1.04, 1.29), (s * 0.100, 1.02, 1.335), (-0.12, s * 0.28, 0),
                       0.025, m_eye, m_fur, brow_col=c_sand, brow_size=(0.08, 0.14, 0.05))
        mk_sphere(f"ear_out_{s}", 0.115, m_fur, loc=(s * 0.15, 0.84, 1.47), rot=(-0.18, s * 0.25, s * 0.25),
                  scale=(0.35, 0.85, 1.15), tint_fn=lambda co, n, tz: c_sand if n.y > 0 else c_spot)
        mk_fin_blade(f"cf_u_{s}", (s * 0.060, 1.14, 1.15), (s * 0.058, 1.15, 1.07), 0.015, 0.015, m_tooth, sweep=0.0)
        mk_fin_blade(f"cf_d_{s}", (s * 0.050, 1.13, 1.03), (s * 0.048, 1.14, 1.10), 0.013, 0.013, m_tooth, sweep=0.0)
        for ti in range(3):
            mk_fin_blade(f"mol_{s}_{ti}", (s * 0.066, 1.02 + ti * 0.04, 1.15), (s * 0.066, 1.02 + ti * 0.04, 1.10), 0.011, 0.011, m_tooth, sweep=0.0)
        add_claw_paw(f"hfp_{s}", (s * 0.23, 0.54, 0.06), (0.0, 1.0), 4, 0.10, 0.045, m_fur, m_claw, c_spot, spread=0.65, r_toe=0.020)
        add_claw_paw(f"hbp_{s}", (s * 0.21, -0.52, 0.06), (0.0, 1.0), 4, 0.09, 0.042, m_fur, m_claw, c_spot, spread=0.65, r_toe=0.019)

    for i in range(14):
        t = i / 13.0
        y = 0.80 - t * 1.32
        z = 1.40 - t * 0.56
        h = 0.24 - t * 0.10
        mk_fur_lock(f"hmane_{i}", (0.0, y, z - 0.06), (0.0, y - 0.16, z + h), 0.038, 0.056, m_fur,
                    tint_fn=lambda co, n, tz: c_spot if tz > 0.35 else c_sand)

    mk_spline_tube("hyena_tail", [
        ((0, -0.76, 0.76), 0.048), ((0.03, -0.96, 0.58), 0.062),
        ((0.0, -1.06, 0.36), 0.054), ((-0.02, -1.02, 0.20), 0.022),
    ], m_fur, seg=12, steps=3, tint_fn=lambda co, n, tz: c_spot if co.z < 0.45 else c_sand)

    export_glb("hyene.glb", 1.85)


# ==============================================================================
# 6. LOUP DES CENDRES (museau plein continu, collerette de fourrure épaisse, crocs)
# ==============================================================================
def build_loup():
    clear_scene()
    c_mid = hex_rgb("#5a5048")
    c_light = hex_rgb("#8a7f72")
    c_dark = hex_rgb("#2a2420")

    m_fur = make_mat("fur_wolf", (1.0, 1.0, 1.0), rough=0.84, tex_kind="fur", nrm_str=1.6)
    m_fang = make_mat("fang_wolf", hex_rgb("#f0e8d4"), rough=0.22, tex_kind="stone")
    m_claw = make_mat("claw_wolf", hex_rgb("#221c18"), rough=0.30, tex_kind="stone")
    m_eye = make_mat("eye_wolf", hex_rgb("#ffb347"), rough=0.06, emit=hex_rgb("#ff9820"), emit_str=3.8)

    # Corps élancé + cou noble + crâne plein + collerette intégrée (zéro nez flottant !)
    elems = []
    mb_capsule(elems, (0, -0.66, 0.88), (0, -0.14, 0.90), 0.22, 0.24, 6)
    mb_capsule(elems, (0, -0.14, 0.90), (0, 0.44, 0.98), 0.24, 0.34, 7)
    mb_capsule(elems, (0, 0.44, 1.02), (0, 0.78, 1.32), 0.28, 0.22, 6)
    # Volume de collerette organique directement sculpté autour du cou
    mb_capsule(elems, (0, 0.56, 1.12), (0, 0.66, 1.22), 0.34, 0.30, 4)
    # Crâne plein + arcades
    elems += [
        {"co": (0, 0.88, 1.36), "r": 0.23},
        {"co": (-0.08, 0.92, 1.35), "r": 0.16}, {"co": (0.08, 0.92, 1.35), "r": 0.16},
        {"co": (0, 1.04, 1.32), "r": 0.17},
    ]
    for s in (-1, 1):
        mb_capsule(elems, (s * 0.20, 0.42, 0.90), (s * 0.21, 0.36, 0.50), 0.115, 0.075, 5)
        mb_capsule(elems, (s * 0.21, 0.36, 0.50), (s * 0.20, 0.44, 0.09), 0.072, 0.055, 5)
        elems.append({"co": (s * 0.20, 0.48, 0.06), "r": 0.075})
        mb_capsule(elems, (s * 0.18, -0.60, 0.88), (s * 0.20, -0.46, 0.52), 0.13, 0.08, 5)
        mb_capsule(elems, (s * 0.20, -0.46, 0.52), (s * 0.20, -0.72, 0.28), 0.076, 0.058, 5)
        mb_capsule(elems, (s * 0.20, -0.72, 0.28), (s * 0.19, -0.62, 0.08), 0.056, 0.050, 4)
        elems.append({"co": (s * 0.19, -0.58, 0.06), "r": 0.072})

    def wolf_tint(co, n, tz):
        if n.z > 0.35 and abs(co.x) < 0.24:
            return lerp_rgb(c_mid, c_dark, smoothstep(0.35, 0.85, n.z))
        if n.z < -0.15 or (0.38 < co.y < 0.85 and co.z < 1.24):
            return lerp_rgb(c_mid, c_light, 0.80)
        return c_mid

    build_metaball_body("wolf_body", elems, m_fur, resolution=0.036, displace=0.022, disp_freq=14.0, seed=63.0, tint_fn=wolf_tint, style="fur")

    # Museau supérieur plein & élancé (Catmull-Rom) soudé au crâne + mâchoire inférieure
    mk_spline_tube("wolf_snout_u", [
        ((0, 0.92, 1.35), 0.145, 1.05, 0.72, 0.0),
        ((0, 1.14, 1.31), 0.105, 0.95, 0.65, 0.0),
        ((0, 1.34, 1.27), 0.074, 0.90, 0.60, 0.0),
        ((0, 1.46, 1.25), 0.048, 0.88, 0.55, 0.0),
    ], m_fur, seg=16, steps=4, tint_fn=lambda co, n, tz: c_dark if n.z > 0.0 else c_light)

    mk_spline_tube("wolf_jaw", [
        ((0, 0.94, 1.26), 0.088, 1.05, 0.55, 0.0),
        ((0, 1.18, 1.19), 0.064, 0.92, 0.48, 0.0),
        ((0, 1.40, 1.15), 0.038, 0.82, 0.44, 0.0),
    ], m_fur, seg=12, steps=3, tint_fn=lambda co, n, tz: c_light)
    mk_sphere("wolf_nose", 0.044, m_claw, loc=(0, 1.47, 1.26), scale=(1.0, 0.9, 0.8), sub=0)

    # Collerette de fourrure épaisse galbée autour du cou (mèches plaquées à 28°, pas hérissées en porc-épic)
    for layer, (y_off, z_off, rad_r, length, n_tufts) in enumerate([
        (0.62, 1.18, 0.25, 0.28, 14),
        (0.50, 1.06, 0.30, 0.32, 16),
    ]):
        for i in range(n_tufts):
            a = i * math.pi * 2.0 / n_tufts + layer * 0.22
            bx = math.sin(a) * rad_r * 0.88
            bz = z_off + math.cos(a) * rad_r * 0.88
            by = y_off + math.cos(a) * 0.06
            tx = math.sin(a) * (rad_r + 0.07)
            tz_t = bz + math.cos(a) * 0.05 - 0.09
            ty = by - length
            col_tuft = c_light if (math.cos(a) < 0.25 or layer == 0) else c_mid
            mk_fur_lock(f"ruff_{layer}_{i}", (bx, by, bz), (tx, ty, tz_t), 0.068, 0.052, m_fur, droop=-0.02,
                        tint_fn=lambda co, n, tz, ct=col_tuft: lerp_rgb(c_dark, ct, 0.4 + 0.6 * tz))

    for s in (-1, 1):
        add_socket_eye(f"eye_{s}", (s * 0.088, 1.08, 1.365), (s * 0.092, 1.06, 1.405), (-0.14, s * 0.26, 0),
                       0.024, m_eye, m_fur, brow_col=c_mid, brow_size=(0.07, 0.13, 0.045))
        mk_fin_blade(f"w_ear_{s}", (s * 0.11, 0.84, 1.46), (s * 0.20, 0.86, 1.78), 0.078, 0.038, m_fur, sweep=-0.03,
                     tint_fn=lambda co, n, tz: c_light if n.y > 0.1 else c_dark)
        mk_fur_lock(f"w_cheek_{s}", (s * 0.14, 0.92, 1.28), (s * 0.24, 0.68, 1.22), 0.052, 0.045, m_fur, tint_fn=lambda co, n, tz: c_light)
        mk_fin_blade(f"wf_u_{s}", (s * 0.044, 1.36, 1.24), (s * 0.042, 1.37, 1.16), 0.012, 0.012, m_fang, sweep=0.0)
        mk_fin_blade(f"wf_d_{s}", (s * 0.036, 1.34, 1.16), (s * 0.035, 1.35, 1.22), 0.010, 0.010, m_fang, sweep=0.0)
        add_claw_paw(f"wfp_{s}", (s * 0.20, 0.48, 0.06), (0.0, 1.0), 4, 0.10, 0.045, m_fur, m_claw, c_light, spread=0.58, r_toe=0.018)
        add_claw_paw(f"wbp_{s}", (s * 0.19, -0.58, 0.06), (0.0, 1.0), 4, 0.095, 0.042, m_fur, m_claw, c_light, spread=0.58, r_toe=0.017)

    mk_spline_tube("wolf_tail", [
        ((0, -0.82, 0.86), 0.075), ((0, -1.06, 0.80), 0.115),
        ((0, -1.32, 0.68), 0.125), ((0, -1.54, 0.56), 0.088), ((0, -1.70, 0.50), 0.025),
    ], m_fur, seg=14, steps=4, sculpt=0.028, tint_fn=lambda co, n, tz: c_dark if (n.z > 0.2 or co.y < -1.45) else c_light)

    export_glb("loup.glb", 1.95)


# ==============================================================================
# 7. OURS DE GIVRE (épaules voûtées, plaques + pics de glace, yeux encastrés)
# ==============================================================================
def build_ours():
    clear_scene()
    c_white = hex_rgb("#f4f7f9")
    c_mid = hex_rgb("#dfe6ea")
    c_shad = hex_rgb("#9aa6ae")

    m_fur = make_mat("fur_bear", (1.0, 1.0, 1.0), rough=0.86, tex_kind="fur", nrm_str=1.65)
    m_ice = make_mat("ice_armor", hex_rgb("#a8e4ff"), rough=0.12, metal=0.16, emit=hex_rgb("#48b8ff"), emit_str=0.45, tex_kind="ice")
    m_ice_core = make_mat("ice_shard", hex_rgb("#78cfff"), rough=0.10, metal=0.20, emit=hex_rgb("#3898e8"), emit_str=0.75, tex_kind="ice")
    m_claw = make_mat("claw_bear", hex_rgb("#1c242c"), rough=0.25, metal=0.15, tex_kind="stone")
    m_fang = make_mat("fang_bear", hex_rgb("#eef2f6"), rough=0.22, tex_kind="stone")
    m_eye = make_mat("eye_ice", hex_rgb("#3a6fb5"), rough=0.05, emit=hex_rgb("#4a96f5"), emit_str=3.8)

    elems = []
    mb_capsule(elems, (0, -0.72, 0.94), (0, -0.08, 1.04), 0.44, 0.54, 7)
    mb_capsule(elems, (0, -0.08, 1.04), (0, 0.52, 1.32), 0.54, 0.58, 8)
    mb_capsule(elems, (0, 0.46, 1.48), (0, 0.88, 1.32), 0.46, 0.34, 6)
    elems += [
        {"co": (0, 1.04, 1.28), "r": 0.35},
        {"co": (-0.13, 1.06, 1.26), "r": 0.22}, {"co": (0.13, 1.06, 1.26), "r": 0.22},
        {"co": (0, 1.26, 1.22), "r": 0.21},
        {"co": (0, 1.40, 1.19), "r": 0.165},
    ]
    for s in (-1, 1):
        mb_capsule(elems, (s * 0.42, 0.46, 1.16), (s * 0.48, 0.48, 0.64), 0.25, 0.21, 6)
        mb_capsule(elems, (s * 0.48, 0.48, 0.64), (s * 0.46, 0.54, 0.16), 0.20, 0.18, 6)
        elems.append({"co": (s * 0.46, 0.62, 0.12), "r": 0.22})
        mb_capsule(elems, (s * 0.38, -0.62, 0.94), (s * 0.42, -0.58, 0.52), 0.25, 0.19, 6)
        mb_capsule(elems, (s * 0.42, -0.58, 0.52), (s * 0.40, -0.52, 0.15), 0.18, 0.16, 5)
        elems.append({"co": (s * 0.40, -0.44, 0.12), "r": 0.20})

    def bear_tint(co, n, tz):
        col = lerp_rgb(c_shad, c_mid, smoothstep(-0.3, 0.4, n.z))
        col = lerp_rgb(col, c_white, smoothstep(0.35, 0.9, n.z))
        if co.z < 0.35:
            col = lerp_rgb(col, c_shad, 0.55)
        return col

    build_metaball_body("bear_body", elems, m_fur, resolution=0.042, displace=0.028, disp_freq=11.0, seed=74.0, tint_fn=bear_tint, style="fur")

    mk_spline_tube("bear_jaw", [
        ((0, 1.06, 1.12), 0.14, 1.15, 0.62, 0.0),
        ((0, 1.28, 1.02), 0.11, 1.05, 0.56, 0.0),
        ((0, 1.42, 0.97), 0.075, 0.95, 0.50, 0.0),
    ], m_fur, seg=14, steps=3, tint_fn=lambda co, n, tz: c_shad)
    mk_sphere("bear_nose", 0.062, m_claw, loc=(0, 1.50, 1.20), scale=(1.15, 0.9, 0.8), sub=0)

    for s in (-1, 1):
        add_socket_eye(f"eye_{s}", (s * 0.135, 1.25, 1.32), (s * 0.145, 1.24, 1.37), (-0.10, s * 0.25, 0),
                       0.030, m_eye, m_fur, brow_col=c_mid, brow_size=(0.07, 0.15, 0.045))
        mk_sphere(f"ear_{s}", 0.115, m_fur, loc=(s * 0.25, 0.98, 1.58), scale=(0.45, 0.85, 0.95), rot=(0, s * 0.25, 0), tint_fn=lambda co, n, tz: c_mid)
        mk_fin_blade(f"bf_u_{s}", (s * 0.068, 1.38, 1.11), (s * 0.066, 1.39, 1.02), 0.018, 0.018, m_fang, sweep=0.0)
        mk_fin_blade(f"bf_d_{s}", (s * 0.056, 1.36, 0.99), (s * 0.055, 1.37, 1.06), 0.016, 0.016, m_fang, sweep=0.0)
        add_claw_paw(f"bfp_{s}", (s * 0.46, 0.68, 0.10), (0.0, 1.0), 5, 0.13, 0.10, m_fur, m_claw, c_mid, spread=0.68, r_toe=0.030)
        add_claw_paw(f"bbp_{s}", (s * 0.40, -0.38, 0.10), (0.0, 1.0), 5, 0.12, 0.09, m_fur, m_claw, c_mid, spread=0.68, r_toe=0.028)

        # Plaques de glace cristallines lamellaires sur les épaules & flancs + grands pics de glace dorsaux
        mk_crystal(f"ice_plate_{s}", 0.26, 0.58, m_ice, loc=(s * 0.52, 0.38, 1.48), rot=(-0.45, s * 0.68, 0.2), sides=6)
        mk_crystal(f"ice_plate2_{s}", 0.22, 0.48, m_ice_core, loc=(s * 0.48, 0.04, 1.40), rot=(-0.55, s * 0.72, 0.1), sides=6)
        for idx, (ix, iy, iz, ir, ih, rx, ry) in enumerate([
            (0.28, 0.48, 1.88, 0.16, 0.72, -0.35, 0.36),
            (0.46, 0.34, 1.72, 0.13, 0.56, -0.30, 0.65),
            (0.18, 0.12, 1.78, 0.14, 0.64, -0.45, 0.22),
            (0.32, -0.18, 1.62, 0.12, 0.52, -0.55, 0.40),
            (0.22, -0.48, 1.48, 0.10, 0.42, -0.68, 0.25),
        ]):
            mk_crystal(f"ice_sp_{s}_{idx}", ir, ih, m_ice if idx % 2 == 0 else m_ice_core, loc=(s * ix, iy, iz), rot=(rx, s * ry, 0), sides=6)

    mk_crystal("ice_crest_0", 0.18, 0.78, m_ice, loc=(0, 0.40, 1.94), rot=(-0.42, 0, 0), sides=6)
    mk_crystal("ice_crest_1", 0.15, 0.64, m_ice_core, loc=(0, 0.02, 1.82), rot=(-0.55, 0, 0), sides=6)
    mk_sphere("bear_tail", 0.14, m_fur, loc=(0, -1.08, 0.94), scale=(0.85, 1.15, 0.85), sculpt=0.14, tint_fn=lambda co, n, tz: c_white)

    export_glb("ours.glb", 2.42)


# ==============================================================================
# 8. TIGRE DES LIANES (museau plein, favoris de fourrure, rayures, queue courbée)
# ==============================================================================
def build_tigre():
    clear_scene()
    c_orange = hex_rgb("#c9792a")
    c_belly = hex_rgb("#f1e3c4")
    c_stripe = hex_rgb("#1c140e")

    m_fur = make_mat("fur_tiger", (1.0, 1.0, 1.0), rough=0.80, tex_kind="fur", nrm_str=1.55)
    m_fang = make_mat("fang_tiger", hex_rgb("#f4eedc"), rough=0.20, tex_kind="stone")
    m_claw = make_mat("claw_tiger", hex_rgb("#dcd2bc"), rough=0.28, tex_kind="stone")
    m_nose = make_mat("skin_nose", hex_rgb("#9e4a44"), rough=0.45, tex_kind="skin")
    m_eye = make_mat("eye_tiger", hex_rgb("#b7f36b"), rough=0.06, emit=hex_rgb("#8be836"), emit_str=3.8)

    elems = []
    mb_capsule(elems, (0, -0.68, 0.84), (0, -0.14, 0.84), 0.25, 0.24, 6)
    mb_capsule(elems, (0, -0.14, 0.84), (0, 0.44, 0.96), 0.24, 0.32, 7)
    mb_capsule(elems, (0, 0.44, 1.00), (0, 0.80, 1.14), 0.28, 0.24, 6)
    elems += [
        {"co": (0, 0.96, 1.18), "r": 0.27},
        {"co": (-0.12, 0.96, 1.14), "r": 0.17}, {"co": (0.12, 0.96, 1.14), "r": 0.17},
        {"co": (0, 1.14, 1.13), "r": 0.185},
        {"co": (-0.06, 1.22, 1.11), "r": 0.135}, {"co": (0.06, 1.22, 1.11), "r": 0.135},
    ]
    for s in (-1, 1):
        mb_capsule(elems, (s * 0.24, 0.46, 0.94), (s * 0.26, 0.42, 0.50), 0.145, 0.105, 6)
        mb_capsule(elems, (s * 0.26, 0.42, 0.50), (s * 0.25, 0.52, 0.09), 0.10, 0.082, 5)
        elems.append({"co": (s * 0.25, 0.58, 0.07), "r": 0.11})
        mb_capsule(elems, (s * 0.22, -0.62, 0.84), (s * 0.24, -0.48, 0.48), 0.155, 0.10, 5)
        mb_capsule(elems, (s * 0.24, -0.48, 0.48), (s * 0.23, -0.74, 0.26), 0.095, 0.075, 5)
        mb_capsule(elems, (s * 0.23, -0.74, 0.26), (s * 0.22, -0.62, 0.08), 0.074, 0.068, 4)
        elems.append({"co": (s * 0.22, -0.56, 0.07), "r": 0.10})

    def tiger_tint(co, n, tz):
        # Transition douce vers ventre crème #f1e3c4 (pas de découpe brutale sur les pattes)
        b_z = smoothstep(-0.18, -0.52, n.z)
        b_chest = smoothstep(0.32, 0.55, co.y) * smoothstep(1.06, 0.85, co.z) * smoothstep(0.24, 0.06, abs(co.x)) * smoothstep(0.25, 0.65, n.y)
        b_chin = smoothstep(1.08, 1.18, co.y) * smoothstep(1.16, 1.04, co.z) * smoothstep(0.18, 0.04, abs(co.x))
        belly_t = max(b_z, b_chest, b_chin)
        warp = fbm(co.x * 2.2, co.y * 2.2, co.z * 2.2, 4.0, 85.0) * 0.12
        band = math.sin(co.y * 17.5 + abs(co.x) * 4.0 + co.z * 3.5 + warp * 10.0)
        is_stripe = smoothstep(0.42, 0.76, band)
        coat = lerp_rgb(c_orange, c_stripe, is_stripe * 0.92)
        return lerp_rgb(coat, c_belly, belly_t * 0.94)

    build_metaball_body("tiger_body", elems, m_fur, resolution=0.036, displace=0.020, disp_freq=14.0, seed=85.0, tint_fn=tiger_tint, style="fur")

    mk_spline_tube("tiger_jaw", [
        ((0, 0.98, 1.06), 0.105, 1.15, 0.55, 0.0),
        ((0, 1.15, 0.99), 0.088, 1.05, 0.50, 0.0),
        ((0, 1.26, 0.96), 0.056, 0.95, 0.45, 0.0),
    ], m_fur, seg=12, steps=3, tint_fn=lambda co, n, tz: c_belly)
    mk_sphere("tiger_nose", 0.042, m_nose, loc=(0, 1.31, 1.13), scale=(1.15, 0.85, 0.78), sub=0)

    for s in (-1, 1):
        add_socket_eye(f"eye_{s}", (s * 0.102, 1.14, 1.195), (s * 0.106, 1.12, 1.235), (-0.12, s * 0.26, 0),
                       0.027, m_eye, m_fur, brow_col=c_orange, brow_size=(0.075, 0.13, 0.045))
        # Oreilles rondes de tigre posées sur les côtés de la couronne (moins hautes)
        mk_sphere(f"ear_{s}", 0.082, m_fur, loc=(s * 0.19, 0.92, 1.35), rot=(0.15, s * 0.42, 0),
                  scale=(0.38, 0.80, 0.95), tint_fn=lambda co, n, tz: c_belly if n.y > 0.1 else c_stripe)
        # Favoris fournis de fourrure de tigre sur les joues
        for fi, (fz, fdx, fdy, fdz) in enumerate([
            (1.13, 0.17, -0.17, -0.03), (1.07, 0.16, -0.18, -0.06),
            (1.18, 0.15, -0.16, 0.01), (1.03, 0.13, -0.16, -0.09),
        ]):
            mk_fur_lock(f"whisker_ruff_{s}_{fi}", (s * 0.15, 1.00, fz), (s * (0.15 + fdx), 1.00 + fdy, fz + fdz),
                        0.050, 0.044, m_fur, tint_fn=lambda co, n, tz, idx=fi: c_orange if idx % 2 == 0 else c_belly)
        mk_spline_tube(f"tf_u_{s}", [
            ((s * 0.058, 1.24, 1.08), 0.017), ((s * 0.056, 1.25, 1.02), 0.012), ((s * 0.054, 1.24, 0.95), 0.003),
        ], m_fang, seg=10, steps=2)
        mk_fin_blade(f"tf_d_{s}", (s * 0.044, 1.22, 0.98), (s * 0.043, 1.23, 1.05), 0.012, 0.012, m_fang, sweep=0.0)
        add_claw_paw(f"tfp_{s}", (s * 0.25, 0.58, 0.07), (0.0, 1.0), 4, 0.10, 0.055, m_fur, m_claw, c_belly, spread=0.65, r_toe=0.024)
        add_claw_paw(f"tbp_{s}", (s * 0.22, -0.56, 0.07), (0.0, 1.0), 4, 0.095, 0.050, m_fur, m_claw, c_belly, spread=0.65, r_toe=0.022)

    mk_spline_tube("tiger_tail", [
        ((0.00, -0.86, 0.86), 0.062), ((0.06, -1.16, 0.72), 0.054),
        ((0.14, -1.46, 0.68), 0.048), ((0.10, -1.72, 0.88), 0.044),
        ((-0.02, -1.82, 1.18), 0.036), ((-0.08, -1.72, 1.38), 0.022),
    ], m_fur, seg=12, steps=4, tint_fn=lambda co, n, tz: c_stripe if math.sin((co.y - co.z) * 18.0) > 0.2 else c_orange)

    export_glb("tigre.glb", 1.88)


BUILDERS = {
    "salamandre": build_salamandre,
    "cobra": build_cobra,
    "basilic": build_basilic,
    "sanglier": build_sanglier,
    "hyene": build_hyene,
    "loup": build_loup,
    "ours": build_ours,
    "tigre": build_tigre,
}

if __name__ == "__main__":
    targets = list(BUILDERS.keys())
    if "--" in sys.argv:
        args = [a.lower() for a in sys.argv[sys.argv.index("--") + 1:]]
        if args:
            targets = [t for t in args if t in BUILDERS]
    for tid in targets:
        BUILDERS[tid]()
    print(f"DONE MOBS LOT A ({len(targets)} models)!")
