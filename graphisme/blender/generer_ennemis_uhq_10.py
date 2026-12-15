# -*- coding: utf-8 -*-
"""Générateur Blender 5.3 UHQ V2 — 10 ennemis sculptés (Metaballs + Voxel Remesh + Displace + Vertex Color PBR).
Orientation glTF corrigée : face vers +Z (rotation Z=pi avant export), pieds exactement à Z=0.
Chaque matériau lit le calque Color ('Col') via ShaderNodeVertexColor multiplié par Base Color
pour que Blender 5.3 exporte systématiquement l'ombrage AO, les stries de fourrure/écorce/roche et les dégradés !
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector

OUT_DIR = r"c:\Users\T\Documents\qg\arene-des-dragons\models\ennemis_aaa"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def hex_rgb(h):
    h = h.lstrip("#")
    return tuple((int(h[i:i+2], 16) / 255.0) ** 2.2 for i in (0, 2, 4))


def fbm(x, y, z, freq=4.5, seed=0.0):
    s1 = math.sin(x * freq + seed) * math.cos(y * freq * 1.13 + seed * 0.7) * math.sin(z * freq * 0.91 - seed)
    s2 = math.sin(x * freq * 2.1 - z * freq * 1.7 + seed * 1.3) * 0.5
    s3 = math.cos(y * freq * 3.3 + x * freq * 2.7 - seed * 0.5) * 0.25
    return (s1 + s2 + s3) / 1.75


def make_mat(name, col, rough=0.58, metal=0.0, emit=None, emit_str=0.0):
    """Matériau PBR qui lit le Vertex Color 'Col' pour un rendu sculpté riche dans Three.js."""
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = min(0.75, metal)

    vc = nt.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 1.0
    mix.inputs["A"].default_value = (*col, 1.0)
    nt.links.new(vc.outputs["Color"], mix.inputs["B"])
    nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])

    if emit and emit_str > 0:
        bsdf.inputs["Emission Color"].default_value = (*emit, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emit_str
    return m


def paint_mesh_rich(ob, tint_fn=None, ao_min=0.58, ao_max=1.12, seed=1.0):
    """Peint un ombrage AO profond + micro-variation organique + teinte optionnelle sur ob.data."""
    me = ob.data
    if "Col" not in me.color_attributes:
        me.color_attributes.new(name="Col", type="BYTE_COLOR", domain="CORNER")
    ca = me.color_attributes["Col"]
    verts = me.vertices
    zs = [v.co.z for v in verts]
    zmin = min(zs) if zs else 0.0
    dz = max(1e-4, (max(zs) if zs else 1.0) - zmin)
    for poly in me.polygons:
        for li in poly.loop_indices:
            v = verts[me.loops[li].vertex_index]
            co = v.co
            n = v.normal
            tz = (co.z - zmin) / dz
            nup = max(-1.0, min(1.0, n.z)) * 0.5 + 0.5
            # Crevice darkening + top-light
            micro = fbm(co.x, co.y, co.z, 9.0, seed) * 0.14
            s = max(0.38, min(1.18, ao_min + (ao_max - ao_min) * (0.35 * tz + 0.65 * nup) + micro))
            r, g, b = s, s, s
            if tint_fn:
                tr, tg, tb = tint_fn(co, n, tz)
                r, g, b = min(1.2, r * tr), min(1.2, g * tg), min(1.2, b * tb)
            ca.data[li].color = (max(0.0, min(1.0, r)), max(0.0, min(1.0, g)), max(0.0, min(1.0, b)), 1.0)


def mb_capsule(elems, p1, p2, r1, r2, steps=7):
    """Chaîne dense de metaballs chevauchantes pour un membre musculaire continu sans aucune coupure."""
    v1, v2 = Vector(p1), Vector(p2)
    for i in range(steps + 1):
        t = i / steps
        p = v1.lerp(v2, t)
        r = (r1 * (1.0 - t) + r2 * t) * 1.48
        elems.append({"co": (p.x, p.y, p.z), "r": r})


def build_metaball_body(name, elems, mat, resolution=0.06, displace=0.025, disp_freq=8.0, seed=1.0, tint_fn=None, smooth_iters=3):
    """Crée un corps organique continu sans couture via Metaballs -> Mesh -> Smooth -> Sculpt Displace."""
    mb = bpy.data.metaballs.new(name + "_mb")
    mb.resolution = resolution
    mb.render_resolution = resolution
    mb.threshold = 0.6
    for e in elems:
        el = mb.elements.new(type=e.get("type", "BALL"))
        el.co = e["co"]
        el.radius = e["r"]
        if "s" in e:
            el.size_x, el.size_y, el.size_z = e["s"]
        if "neg" in e:
            el.use_negative = e["neg"]
    m_ob = bpy.data.objects.new(name + "_mbo", mb)
    bpy.context.scene.collection.objects.link(m_ob)
    bpy.context.view_layer.update()

    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(m_ob.evaluated_get(dg))
    bpy.data.objects.remove(m_ob, do_unlink=True)
    bpy.data.metaballs.remove(mb)

    # Smooth & organic displacement in bmesh
    bm = bmesh.new()
    bm.from_mesh(me)
    if smooth_iters > 0:
        bmesh.ops.smooth_vert(bm, verts=bm.verts[:], factor=0.45, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.normal_update()
    if displace > 0:
        for v in bm.verts:
            d = fbm(v.co.x, v.co.y, v.co.z, disp_freq, seed) * displace
            v.co += v.normal * d
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()

    for p in me.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.data.materials.append(mat)
    paint_mesh_rich(ob, tint_fn=tint_fn, seed=seed)
    return ob


def add_bm(name, bm, mat, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=True, seed=1.0, tint_fn=None):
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
    ob.location = loc
    ob.rotation_euler = rot
    ob.scale = scale
    if mat:
        ob.data.materials.append(mat)
    paint_mesh_rich(ob, tint_fn=tint_fn, seed=seed)
    return ob


def mk_sphere(name, r, mat, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), seg=18, ring=12, sculpt=0.0, freq=6.0, seed=1.0, smooth=True, tint_fn=None):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=ring, radius=r)
    if sculpt > 0:
        for v in bm.verts:
            v.co *= 1.0 + fbm(v.co.x / max(r, 0.05), v.co.y / max(r, 0.05), v.co.z / max(r, 0.05), freq, seed) * sculpt
    return add_bm(name, bm, mat, loc, rot, scale, smooth=smooth, seed=seed, tint_fn=tint_fn)


def mk_box(name, sx, sy, sz, mat, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.14, segs=2, arch_y=0.0, smooth=True, tint_fn=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    if arch_y != 0.0:
        bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=2, use_grid_fill=True)
    for v in bm.verts:
        nx = v.co.x * 2.0
        v.co.x *= sx
        v.co.y *= sy
        v.co.z *= sz
        if arch_y != 0.0:
            v.co.y += (1.0 - nx * nx) * arch_y
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(sx, sy, sz) * bevel, segments=segs, affect="EDGES", clamp_overlap=True)
    return add_bm(name, bm, mat, loc, rot, smooth=smooth, tint_fn=tint_fn)


def mk_cyl(name, r1, r2, h, mat, loc=(0, 0, 0), rot=(0, 0, 0), seg=16, rings=5, bulge=0.0, sculpt=0.0, smooth=True, seed=1.0, tint_fn=None):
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
            rr = r * (1.0 + fbm(math.cos(a), math.sin(a), t * 3.0, 5.0, seed) * sculpt) if sculpt else r
            rv.append(bm.verts.new((math.cos(a) * max(0.004, rr), math.sin(a) * max(0.004, rr), z)))
        rv_all.append(rv)
    for j in range(rings):
        for i in range(seg):
            ni = (i + 1) % seg
            bm.faces.new((rv_all[j][i], rv_all[j][ni], rv_all[j+1][ni], rv_all[j+1][i]))
    bm.faces.new(list(reversed(rv_all[0])))
    bm.faces.new(rv_all[-1])
    return add_bm(name, bm, mat, loc, rot, smooth=smooth, seed=seed, tint_fn=tint_fn)


def mk_limb(name, p1, p2, r1, r2, mat, seg=14, bulge=0.14, sculpt=0.0):
    v1, v2 = Vector(p1), Vector(p2)
    dv = v2 - v1
    if dv.length < 1e-4:
        return None
    q = Vector((0, 0, 1)).rotation_difference(dv.normalized())
    return mk_cyl(name, r1, r2, dv.length, mat, loc=(v1 + v2) * 0.5, rot=q.to_euler(), seg=seg, rings=5, bulge=bulge, sculpt=sculpt)


def mk_crystal(name, r, h, mat, loc=(0, 0, 0), rot=(0, 0, 0), sides=6):
    bm = bmesh.new()
    top = bm.verts.new((0, 0, h * 0.65))
    bot = bm.verts.new((0, 0, -h * 0.35))
    ring = []
    for i in range(sides):
        a = 2.0 * math.pi * i / sides
        rr = r * (0.88 + 0.24 * (i % 2))
        ring.append(bm.verts.new((math.cos(a) * rr, math.sin(a) * rr, 0)))
    for i in range(sides):
        ni = (i + 1) % sides
        bm.faces.new((ring[i], ring[ni], top))
        bm.faces.new((ring[ni], ring[i], bot))
    return add_bm(name, bm, mat, loc, rot, smooth=False)


def mk_tube(name, pts_r, mat, seg=12, ridge=0.0):
    bm = bmesh.new()
    rings = []
    n = len(pts_r)
    for idx, (pt, rad) in enumerate(pts_r):
        p = Vector(pt)
        tang = (Vector(pts_r[min(n - 1, idx + 1)][0]) - Vector(pts_r[max(0, idx - 1)][0])).normalized()
        up = Vector((0, 0, 1)) if abs(tang.z) < 0.92 else Vector((1, 0, 0))
        side = tang.cross(up).normalized()
        up2 = side.cross(tang).normalized()
        r = rad * (1.0 + math.sin(idx * 2.4) * ridge)
        rings.append([bm.verts.new(p + (side * math.cos(2 * math.pi * i / seg) + up2 * math.sin(2 * math.pi * i / seg)) * max(0.004, r)) for i in range(seg)])
    for j in range(n - 1):
        for i in range(seg):
            ni = (i + 1) % seg
            bm.faces.new((rings[j][i], rings[j][ni], rings[j+1][ni], rings[j+1][i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return add_bm(name, bm, mat)


def mk_robe(name, r_top, r_bot, h, z_mid, mat, seg=28, folds=7, tatter=0.10, seed=1.0, tint_fn=None):
    bm = bmesh.new()
    rings = []
    for j in range(9):
        t = j / 8.0
        z = z_mid + h * (0.5 - t)
        r = r_top * (1.0 - t) + r_bot * t
        rv = []
        for i in range(seg):
            a = 2.0 * math.pi * i / seg
            fold = 1.0 + math.sin(a * folds + seed) * 0.11 * (t ** 0.8) + math.cos(a * (folds * 2) - t * 3.0) * 0.04 * t
            dz = -abs(math.sin(a * 5.0 + seed * 2.0)) * tatter * (t ** 2)
            rv.append(bm.verts.new((math.cos(a) * r * fold, math.sin(a) * r * fold * 0.86, z + dz)))
        rings.append(rv)
    for j in range(8):
        for i in range(seg):
            ni = (i + 1) % seg
            bm.faces.new((rings[j][i], rings[j][ni], rings[j+1][ni], rings[j+1][i]))
    return add_bm(name, bm, mat, seed=seed, tint_fn=tint_fn)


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
    # Rotate 180 deg around Z so Blender +Y faces glTF +Z (towards camera/opponent!)
    ob.rotation_euler = (0.0, 0.0, math.pi)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    # Normalize height & ground feet at Z=0
    zs = [v.co.z for v in ob.data.vertices]
    xs = [v.co.x for v in ob.data.vertices]
    ys = [v.co.y for v in ob.data.vertices]
    sc = target_height / max(1e-4, max(zs) - min(zs))
    cx, cy, zmin = (min(xs) + max(xs)) * 0.5, (min(ys) + max(ys)) * 0.5, min(zs)
    for v in ob.data.vertices:
        v.co.x = (v.co.x - cx) * sc
        v.co.y = (v.co.y - cy) * sc
        v.co.z = (v.co.z - zmin) * sc
    ob.data.update()
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_normals=True,
        export_materials="EXPORT",
    )
    print(f"[OK] {filename}: {len(ob.data.polygons)} polys, {os.path.getsize(path)/1024.0:.1f} KB")


# ==================== 1. YÉTI (Metaball continu + fourrure sculptée + pics de glacier) ====================
def build_yeti():
    clear_scene()
    m_fur = make_mat("fur", hex_rgb("#dce6ef"), rough=0.88)
    m_skin = make_mat("skin", hex_rgb("#657b8c"), rough=0.70)
    m_ice = make_mat("ice", hex_rgb("#7fd8ff"), rough=0.14, metal=0.12, emit=hex_rgb("#3aa6e8"), emit_str=0.45)
    m_claw = make_mat("claw", hex_rgb("#222a32"), rough=0.38)
    m_mouth = make_mat("mouth", hex_rgb("#3c1016"), rough=0.55)
    m_fang = make_mat("fang", hex_rgb("#f5eedc"), rough=0.25)
    m_eye = make_mat("eye", hex_rgb("#3aa6e8"), rough=0.08, emit=hex_rgb("#3aa6e8"), emit_str=4.0)

    # Continuous sculpted ape-beast body via dense overlapping Metaball capsules
    elems = []
    mb_capsule(elems, (0, 0.0, 0.96), (0, 0.04, 1.72), 0.34, 0.44, 6)
    mb_capsule(elems, (0, -0.10, 1.62), (0, 0.26, 2.04), 0.34, 0.24, 5)
    elems.append({"co": (0, 0.44, 1.98), "r": 0.28})
    for s in (-1, 1):
        mb_capsule(elems, (s * 0.26, 0.02, 1.68), (s * 0.62, 0.04, 1.66), 0.24, 0.23, 5)
        mb_capsule(elems, (s * 0.62, 0.04, 1.66), (s * 0.74, 0.14, 1.14), 0.21, 0.18, 6)
        mb_capsule(elems, (s * 0.74, 0.14, 1.14), (s * 0.68, 0.32, 0.62), 0.18, 0.17, 6)
        mb_capsule(elems, (s * 0.22, 0.0, 0.98), (s * 0.34, 0.06, 0.50), 0.22, 0.17, 6)
        mb_capsule(elems, (s * 0.34, 0.06, 0.50), (s * 0.34, 0.04, 0.14), 0.16, 0.15, 5)
        elems.append({"co": (s * 0.34, 0.16, 0.10), "r": 0.22})
    def yeti_tint(co, n, tz):
        # Exposed darker frost-slate chest, face & knuckles!
        if co.y > 0.38 and 1.80 < co.z < 2.22 and abs(co.x) < 0.24:
            return (0.55, 0.66, 0.76)
        if co.y > 0.28 and 1.15 < co.z < 1.72 and abs(co.x) < 0.34:
            return (0.64, 0.74, 0.82)
        if co.z < 0.65 and abs(co.x) > 0.52:
            return (0.56, 0.66, 0.75)
        return (0.95 + 0.08 * math.sin(co.z * 22.0), 0.98, 1.04)

    build_metaball_body("yeti_body", elems, m_fur, resolution=0.065, displace=0.042, disp_freq=11.0, seed=3.0, tint_fn=yeti_tint)

    # Snarling mouth cavity, brow, glowing cyan eyes, fangs, glacier shoulder spikes & claws
    mk_box("brow", 0.34, 0.14, 0.08, m_skin, loc=(0, 0.56, 2.12), bevel=0.35)
    mk_sphere("mouth", 0.11, m_mouth, loc=(0, 0.59, 1.90), scale=(1.15, 0.65, 0.9))
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.040, m_eye, loc=(s * 0.09, 0.62, 2.06), seg=12, ring=8)
        mk_crystal(f"fang_u_{s}", 0.022, 0.09, m_fang, loc=(s * 0.062, 0.64, 1.93), rot=(math.pi, 0, 0), sides=5)
        mk_crystal(f"fang_d_{s}", 0.020, 0.08, m_fang, loc=(s * 0.052, 0.64, 1.86), rot=(0, 0, 0), sides=5)
        mk_crystal(f"ice1_{s}", 0.11, 0.56, m_ice, loc=(s * 0.54, -0.04, 2.06), rot=(-0.22, s * 0.52, 0), sides=5)
        mk_crystal(f"ice2_{s}", 0.085, 0.42, m_ice, loc=(s * 0.38, -0.22, 2.18), rot=(-0.42, s * 0.28, 0), sides=5)
        mk_crystal(f"ice3_{s}", 0.075, 0.34, m_ice, loc=(s * 0.24, -0.34, 1.78), rot=(-0.72, s * 0.22, 0), sides=5)
        for c in (-1, 0, 1):
            mk_crystal(f"claw_{s}_{c}", 0.026, 0.13, m_claw, loc=(s * 0.68 + c * 0.055, 0.44, 0.48), rot=(1.9, 0, 0), sides=5)

    export_glb("yeti.glb", 2.75)


# ==================== 2. OGRE DES RACINES (Metaball musclé + mousse + massue enracinée) ====================
def build_ogre():
    clear_scene()
    m_skin = make_mat("skin", hex_rgb("#88794c"), rough=0.74)
    m_moss = make_mat("moss", hex_rgb("#3b5424"), rough=0.92)
    m_bark = make_mat("bark", hex_rgb("#4a3622"), rough=0.88)
    m_leather = make_mat("leather", hex_rgb("#3a261a"), rough=0.84)
    m_bone = make_mat("bone", hex_rgb("#e2d7bc"), rough=0.38)
    m_stone = make_mat("stone", hex_rgb("#54524e"), rough=0.82)
    m_eye = make_mat("eye", hex_rgb("#ffe14d"), rough=0.10, emit=hex_rgb("#ffaa00"), emit_str=3.6)

    elems = []
    mb_capsule(elems, (0, 0.06, 0.96), (0, 0.04, 1.70), 0.36, 0.42, 6)
    mb_capsule(elems, (0, 0.06, 1.72), (0, 0.24, 2.08), 0.24, 0.22, 4)
    elems.append({"co": (0, 0.36, 1.98), "r": 0.24})
    for s in (-1, 1):
        mb_capsule(elems, (s * 0.26, 0.02, 1.66), (s * 0.60, 0.04, 1.66), 0.22, 0.21, 5)
        mb_capsule(elems, (s * 0.60, 0.04, 1.66), (s * 0.72, 0.14, 1.16), 0.19, 0.16, 6)
        mb_capsule(elems, (s * 0.72, 0.14, 1.16), (s * 0.68, 0.32, 0.68), 0.16, 0.15, 6)
        mb_capsule(elems, (s * 0.22, 0.0, 0.92), (s * 0.30, 0.04, 0.48), 0.20, 0.16, 6)
        mb_capsule(elems, (s * 0.30, 0.04, 0.48), (s * 0.30, 0.02, 0.12), 0.15, 0.14, 5)
        elems.append({"co": (s * 0.30, 0.14, 0.10), "r": 0.20})
    def ogre_tint(co, n, tz):
        # Organic moss patches on shoulders & upper back!
        if co.z > 1.68 and abs(co.x) > 0.26 and fbm(co.x, co.y, co.z, 5.5, 4.0) > -0.05:
            return (0.48, 0.72, 0.38)
        return (1.0, 0.96, 0.88)

    build_metaball_body("ogre_body", elems, m_skin, resolution=0.065, displace=0.028, disp_freq=9.5, seed=5.0, tint_fn=ogre_tint)

    mk_robe("loincloth", 0.45, 0.54, 0.58, 0.72, m_leather, seg=20, folds=6, tatter=0.14, seed=3.0)
    mk_cyl("belt", 0.48, 0.48, 0.12, m_bark, loc=(0, 0.06, 0.98), seg=18)
    for i in (-2, -1, 1, 2):
        mk_cyl(f"bone_{i}", 0.028, 0.022, 0.24, m_bone, loc=(i * 0.16, 0.46, 0.84), rot=(0.2, i * 0.16, 0), seg=8)
    mk_box("brow", 0.32, 0.12, 0.08, m_skin, loc=(0, 0.44, 2.16), bevel=0.35)
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.036, m_eye, loc=(s * 0.088, 0.48, 2.10), seg=10, ring=8)
        mk_crystal(f"tusk_{s}", 0.030, 0.15, m_bone, loc=(s * 0.095, 0.48, 1.98), rot=(0.35, -s * 0.18, 0), sides=6)

    # Massive Gnarled Root-Wrapped Stone-Studded War Club
    p1, p2 = Vector((0.68, 0.34, 0.62)), Vector((0.88, 1.32, 1.12))
    mk_limb("club", p1, p2, 0.068, 0.20, m_bark, seg=14, bulge=0.14, sculpt=0.12)
    for i in range(6):
        a = i * math.pi / 3.0
        pos = p1.lerp(p2, 0.80) + Vector((math.cos(a) * 0.17, math.sin(a) * 0.10, math.sin(a) * 0.17))
        mk_crystal(f"cst_{i}", 0.055, 0.17, m_stone, loc=pos, rot=(math.sin(a) * 1.1, math.cos(a) * 1.1, 0), sides=5)
    vpts = [(p1.lerp(p2, t) + Vector((math.cos(t * 14) * 0.12, 0, math.sin(t * 14) * 0.12)), 0.030) for t in [i / 10.0 for i in range(11)]]
    mk_tube("club_vine", vpts, m_moss, seg=8)

    export_glb("ogre.glb", 2.82)


# ==================== 3. CHAMANE GOBELIN ====================
def build_chamane():
    clear_scene()
    m_skin = make_mat("skin", hex_rgb("#7d9936"), rough=0.70)
    m_cloak = make_mat("cloak", hex_rgb("#2e3e20"), rough=0.90)
    m_wood = make_mat("wood", hex_rgb("#4a3320"), rough=0.86)
    m_bone = make_mat("bone", hex_rgb("#e0d4b8"), rough=0.40)
    m_glow = make_mat("glow", hex_rgb("#88ff9e"), rough=0.12, emit=hex_rgb("#5cff88"), emit_str=3.4)

    mk_robe("robe", 0.23, 0.46, 0.96, 0.50, m_cloak, seg=24, folds=7, tatter=0.14, seed=4.0)
    mk_sphere("torso", 0.26, m_cloak, loc=(0, 0.06, 1.06), scale=(1.05, 0.88, 1.1), sculpt=0.10)
    mk_cyl("belt", 0.27, 0.27, 0.08, m_wood, loc=(0, 0.06, 0.84), seg=16)
    for s in (-1, 1):
        mk_sphere(f"gourd_{s}", 0.085, m_glow if s > 0 else m_wood, loc=(s * 0.28, 0.18, 0.78), scale=(0.9, 0.9, 1.2))
    # Sculpted Hood + Goblin Face + Long Notched Ears + Bone Feathers
    mk_sphere("hood", 0.27, m_cloak, loc=(0, 0.12, 1.38), scale=(1.06, 1.18, 1.10), sculpt=0.11)
    mk_crystal("hood_tip", 0.12, 0.34, m_cloak, loc=(0, -0.10, 1.54), rot=(-1.1, 0, 0), sides=6)
    mk_sphere("face", 0.18, m_skin, loc=(0, 0.27, 1.34), scale=(0.90, 0.88, 0.94), sculpt=0.06)
    mk_crystal("nose", 0.045, 0.17, m_skin, loc=(0, 0.44, 1.32), rot=(1.45, 0, 0), sides=5)
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.036, m_glow, loc=(s * 0.075, 0.40, 1.37), seg=10, ring=8)
        mk_crystal(f"ear_{s}", 0.055, 0.36, m_skin, loc=(s * 0.30, 0.16, 1.36), rot=(0.2, s * 1.32, -s * 0.25), sides=5)
        mk_crystal(f"feath_{s}", 0.035, 0.28, m_bone, loc=(s * 0.16, 0.02, 1.64), rot=(-0.35, s * 0.38, 0), sides=5)
        mk_limb(f"uarm_{s}", (s * 0.28, 0.04, 1.16), (s * 0.40, 0.14, 0.88), 0.09, 0.072, m_cloak, sculpt=0.08)
        mk_limb(f"farm_{s}", (s * 0.40, 0.14, 0.88), (s * 0.38, 0.34, 0.78), 0.070, 0.055, m_skin)
        mk_sphere(f"hand_{s}", 0.068, m_skin, loc=(s * 0.38, 0.38, 0.78))
        mk_sphere(f"foot_{s}", 0.09, m_skin, loc=(s * 0.16, 0.14, 0.06), scale=(0.8, 1.4, 0.5))

    # Totem Staff with Horned Skull & Emerald Crystal
    spts = [((0.40, 0.38, 0.04), 0.034), ((0.42, 0.40, 0.65), 0.038), ((0.38, 0.42, 1.25), 0.042), ((0.44, 0.44, 1.72), 0.046)]
    mk_tube("staff", spts, m_wood, seg=10, ridge=0.07)
    mk_sphere("skull", 0.125, m_bone, loc=(0.44, 0.46, 1.84), scale=(0.95, 1.22, 0.92), sculpt=0.06)
    for s in (-1, 1):
        mk_crystal(f"shorn_{s}", 0.032, 0.24, m_bone, loc=(0.44 + s * 0.13, 0.46, 1.96), rot=(0, s * 0.55, 0), sides=5)
    mk_crystal("sap_gem", 0.085, 0.24, m_glow, loc=(0.44, 0.46, 2.06), sides=6)

    export_glb("chamane.glb", 1.75)


# ==================== 4. BERSERKER DU NORD (Metaball musclé + pelisse de loup + hache viking) ====================
def build_berserker():
    clear_scene()
    m_skin = make_mat("skin", hex_rgb("#c9a688"), rough=0.66)
    m_fur = make_mat("fur", hex_rgb("#5a6774"), rough=0.92)
    m_steel = make_mat("steel", hex_rgb("#7e8c9a"), rough=0.30, metal=0.68)
    m_leather = make_mat("leather", hex_rgb("#3e2c22"), rough=0.82)
    m_crim = make_mat("crim", hex_rgb("#b8281c"), rough=0.58)
    m_beard = make_mat("beard", hex_rgb("#765030"), rough=0.84)
    m_eye = make_mat("eye", hex_rgb("#dff4ff"), rough=0.12, emit=hex_rgb("#88d8ff"), emit_str=2.6)

    elems = []
    mb_capsule(elems, (0, 0.02, 1.02), (0, 0.02, 1.66), 0.26, 0.32, 6)
    mb_capsule(elems, (0, 0.02, 1.66), (0, 0.06, 1.98), 0.18, 0.17, 4)
    for s in (-1, 1):
        mb_capsule(elems, (s * 0.22, 0.0, 1.62), (s * 0.46, 0.02, 1.58), 0.16, 0.15, 4)
        mb_capsule(elems, (s * 0.46, 0.02, 1.58), (s * 0.54, 0.10, 1.24), 0.14, 0.12, 5)
        mb_capsule(elems, (s * 0.54, 0.10, 1.24), (s * 0.54, 0.26, 0.92), 0.12, 0.11, 5)
    def bers_tint(co, n, tz):
        # Crimson Nordic war-paint across chest & face!
        if 1.32 < co.z < 1.64 and co.y > 0.22 and abs(co.x - (co.z - 1.48) * 0.8) < 0.08:
            return (0.95, 0.22, 0.18)
        return (1.0, 0.96, 0.92)

    build_metaball_body("bers_body", elems, m_skin, resolution=0.055, displace=0.016, disp_freq=8.0, seed=7.0, tint_fn=bers_tint)
    mk_robe("kilt", 0.32, 0.44, 0.56, 0.78, m_leather, seg=20, folds=6, tatter=0.08)
    mk_sphere("pelt", 0.36, m_fur, loc=(0, -0.06, 1.72), scale=(1.42, 0.95, 0.46), sculpt=0.14, freq=7.5, seed=5)
    mk_cyl("headband", 0.22, 0.22, 0.065, m_steel, loc=(0, 0.06, 2.06), seg=18)
    mk_crystal("beard", 0.15, 0.36, m_beard, loc=(0, 0.19, 1.78), rot=(math.pi - 0.15, 0, 0), sides=6)
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.028, m_eye, loc=(s * 0.07, 0.25, 1.98), seg=10, ring=8)
        mk_cyl(f"bracer_{s}", 0.12, 0.11, 0.32, m_steel, loc=(s * 0.54, 0.22, 0.98), rot=(0.4, 0, 0), seg=14)
        mk_limb(f"thigh_{s}", (s * 0.20, 0.0, 0.88), (s * 0.22, 0.02, 0.46), 0.16, 0.13, m_leather, bulge=0.12)
        mk_limb(f"boot_{s}", (s * 0.22, 0.02, 0.46), (s * 0.22, 0.0, 0.10), 0.145, 0.135, m_fur, sculpt=0.10)
        mk_box(f"foot_{s}", 0.18, 0.30, 0.11, m_leather, loc=(s * 0.22, 0.08, 0.06), bevel=0.25)

    # Notched Frost-Steel Viking Battle Axe
    mk_limb("axe_haft", (0.54, 0.28, 0.44), (0.58, 0.64, 1.66), 0.036, 0.042, m_crim, seg=10)
    mk_box("axe_blade", 0.055, 0.46, 0.40, m_steel, loc=(0.58, 0.76, 1.50), rot=(0.25, 0, 0), bevel=0.22, arch_y=0.06)

    export_glb("berserker.glb", 2.34)


# ==================== 5. SORCIÈRE DES MARAIS ====================
def build_sorciere():
    clear_scene()
    m_skin = make_mat("skin", hex_rgb("#99a87e"), rough=0.70)
    m_robe = make_mat("robe", hex_rgb("#223220"), rough=0.90)
    m_wood = make_mat("wood", hex_rgb("#1c2216"), rough=0.88)
    m_glow = make_mat("glow", hex_rgb("#b7f36b"), rough=0.10, emit=hex_rgb("#88ff2a"), emit_str=3.8)

    mk_robe("skirt", 0.22, 0.60, 1.30, 0.65, m_robe, seg=28, folds=9, tatter=0.16, seed=6.0)
    mk_cyl("torso", 0.19, 0.26, 0.56, m_robe, loc=(0, 0.0, 1.48), seg=18, bulge=0.10, sculpt=0.06)
    mk_robe("mantle", 0.24, 0.50, 0.55, 1.56, m_robe, seg=22, folds=7, tatter=0.12, seed=9.0)
    mk_sphere("hood", 0.27, m_robe, loc=(0, 0.02, 1.94), scale=(1.02, 1.20, 1.16), sculpt=0.10)
    mk_sphere("face", 0.15, m_skin, loc=(0, 0.16, 1.92), scale=(0.86, 0.85, 1.02))
    for i in range(7):
        a = -1.1 + i * 0.37
        mk_crystal(f"thorn_{i}", 0.026, 0.32, m_wood, loc=(math.sin(a) * 0.22, math.cos(a) * 0.22, 2.18), rot=(-0.2, math.sin(a) * 0.5, 0), sides=5)
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.032, m_glow, loc=(s * 0.062, 0.28, 1.95), seg=10, ring=8)
        mk_limb(f"uarm_{s}", (s * 0.28, 0.0, 1.66), (s * 0.42, 0.14, 1.26), 0.09, 0.07, m_robe, sculpt=0.06)
        mk_limb(f"farm_{s}", (s * 0.42, 0.14, 1.26), (s * 0.44, 0.38, 1.18), 0.065, 0.048, m_skin)
        mk_sphere(f"vial_{s}", 0.062, m_glow, loc=(s * 0.26, 0.20, 1.14), scale=(0.8, 0.8, 1.3))

    # Crooked Swamp-Root Staff + Hanging Toxic Lantern
    spts = [((0.46, 0.38, 0.04), 0.032), ((0.44, 0.40, 0.85), 0.036), ((0.50, 0.44, 1.65), 0.038), ((0.40, 0.56, 2.16), 0.032), ((0.60, 0.64, 2.08), 0.024)]
    mk_tube("staff", spts, m_wood, seg=10, ridge=0.08)
    mk_crystal("lantern", 0.10, 0.26, m_glow, loc=(0.60, 0.64, 1.88), sides=6)
    mk_cyl("lcap", 0.12, 0.04, 0.09, m_wood, loc=(0.60, 0.64, 2.03), seg=8)

    export_glb("sorciere.glb", 2.30)


# ==================== 6. PRÊTRESSE DU VOILE ====================
def build_pretresse():
    clear_scene()
    m_ivory = make_mat("ivory", hex_rgb("#e8e0ce"), rough=0.64)
    m_parch = make_mat("parch", hex_rgb("#c4b698"), rough=0.70)
    m_gold = make_mat("gold", hex_rgb("#e5b94c"), rough=0.24, metal=0.72)
    m_glow = make_mat("glow", hex_rgb("#ffd166"), rough=0.10, emit=hex_rgb("#ffc83a"), emit_str=3.5)

    mk_robe("gown", 0.24, 0.60, 1.32, 0.66, m_ivory, seg=30, folds=10, tatter=0.02, seed=2.0)
    mk_cyl("bodice", 0.20, 0.26, 0.56, m_parch, loc=(0, 0.0, 1.50), seg=18, bulge=0.08)
    mk_box("sash", 0.18, 0.06, 1.18, m_gold, loc=(0, 0.38, 0.96), rot=(-0.12, 0, 0), bevel=0.22)
    mk_robe("veil_drape", 0.26, 0.52, 0.72, 1.52, m_ivory, seg=24, folds=8, tatter=0.02, seed=5.0)
    mk_sphere("veil", 0.24, m_ivory, loc=(0, 0.0, 1.94), scale=(1.04, 1.12, 1.14), sculpt=0.05)
    mk_sphere("face", 0.15, m_parch, loc=(0, 0.14, 1.92), scale=(0.88, 0.85, 1.0))
    for i in range(20):
        a0, a1 = i * math.pi * 2 / 20, (i + 1) * math.pi * 2 / 20
        mk_limb(f"halo_{i}", (math.cos(a0) * 0.36, -0.06, 2.02 + math.sin(a0) * 0.36),
                (math.cos(a1) * 0.36, -0.06, 2.02 + math.sin(a1) * 0.36), 0.026, 0.026, m_gold, seg=8, bulge=0.0)
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.028, m_glow, loc=(s * 0.058, 0.26, 1.95), seg=10, ring=8)
        mk_sphere(f"sh_{s}", 0.16, m_gold, loc=(s * 0.34, 0.0, 1.68), scale=(1.15, 0.92, 0.65))
        mk_limb(f"uarm_{s}", (s * 0.32, 0.0, 1.64), (s * 0.42, 0.14, 1.24), 0.088, 0.072, m_ivory)
        mk_limb(f"farm_{s}", (s * 0.42, 0.14, 1.24), (s * 0.44, 0.38, 1.22), 0.070, 0.052, m_ivory)

    mk_cyl("staff", 0.032, 0.036, 2.18, m_gold, loc=(0.46, 0.40, 1.10), seg=12)
    mk_sphere("sun_orb", 0.13, m_glow, loc=(0.46, 0.40, 2.28), seg=16, ring=12)
    for i in range(8):
        a = i * math.pi / 4.0
        mk_crystal(f"sray_{i}", 0.024, 0.18, m_gold, loc=(0.46 + math.cos(a) * 0.22, 0.40, 2.28 + math.sin(a) * 0.22), rot=(0, a - math.pi / 2, 0), sides=4)

    export_glb("pretresse.glb", 2.34)


# ==================== 7. ASSASSIN DU VOILE ====================
def build_assassin():
    clear_scene()
    m_obs = make_mat("obs", hex_rgb("#1c1a28"), rough=0.46, metal=0.24)
    m_cloth = make_mat("cloth", hex_rgb("#12101c"), rough=0.82)
    m_metal = make_mat("metal", hex_rgb("#48465e"), rough=0.28, metal=0.70)
    m_rune = make_mat("rune", hex_rgb("#8b3dff"), rough=0.14, emit=hex_rgb("#a05cff"), emit_str=3.4)
    m_eye = make_mat("eye", hex_rgb("#ff3a5a"), rough=0.08, emit=hex_rgb("#ff2a4d"), emit_str=4.0)

    mk_cyl("torso", 0.20, 0.28, 0.56, m_obs, loc=(0, 0.06, 1.32), rot=(0.20, 0, 0), seg=18, bulge=0.12)
    mk_box("chest_v", 0.28, 0.08, 0.34, m_rune, loc=(0, 0.28, 1.38), rot=(0.20, 0, 0), bevel=0.2)
    mk_robe("cloak", 0.24, 0.48, 1.08, 0.94, m_cloth, seg=20, folds=6, tatter=0.16, seed=8.0)
    mk_sphere("hood", 0.24, m_cloth, loc=(0, 0.16, 1.76), scale=(0.96, 1.18, 1.14), sculpt=0.06)
    mk_crystal("hood_tip", 0.14, 0.38, m_cloth, loc=(0, -0.06, 1.92), rot=(-1.1, 0, 0), sides=6)
    mk_box("mask", 0.20, 0.14, 0.14, m_metal, loc=(0, 0.30, 1.70), bevel=0.25)
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.030, m_eye, loc=(s * 0.065, 0.35, 1.78), seg=10, ring=8)
        mk_box(f"pauld_{s}", 0.20, 0.24, 0.12, m_metal, loc=(s * 0.32, 0.08, 1.54), rot=(0, s * 0.38, 0), bevel=0.25)
        mk_limb(f"uarm_{s}", (s * 0.32, 0.08, 1.50), (s * 0.46, 0.14, 1.12), 0.095, 0.08, m_obs)
        mk_limb(f"farm_{s}", (s * 0.46, 0.14, 1.12), (s * 0.44, 0.40, 0.94), 0.08, 0.065, m_metal)
        dpts = [((s * 0.44, 0.42, 0.92), 0.034), ((s * 0.50, 0.72, 0.98), 0.040), ((s * 0.42, 1.02, 1.10), 0.012)]
        mk_tube(f"dag_{s}", dpts, m_obs, seg=6)
        mk_tube(f"dag_r_{s}", [((s * 0.46, 0.48, 0.94), 0.018), ((s * 0.49, 0.76, 1.00), 0.016)], m_rune, seg=5)
        mk_limb(f"thigh_{s}", (s * 0.16, 0.02, 0.96), (s * 0.22, 0.14, 0.50), 0.13, 0.10, m_obs)
        mk_limb(f"shin_{s}", (s * 0.22, 0.14, 0.50), (s * 0.20, -0.02, 0.10), 0.095, 0.08, m_metal)
        mk_box(f"boot_{s}", 0.14, 0.26, 0.10, m_obs, loc=(s * 0.20, 0.06, 0.05), bevel=0.25)

    export_glb("assassin.glb", 2.18)


# ==================== 8. ÉLÉMENTAIRE DE GIVRE (Crystalline Glacier Colossus) ====================
def build_givreux():
    clear_scene()
    m_ice = make_mat("ice", hex_rgb("#82c8e8"), rough=0.14, metal=0.14)
    m_deep = make_mat("deep", hex_rgb("#3e7496"), rough=0.22, metal=0.20)
    m_core = make_mat("core", hex_rgb("#bff4ff"), rough=0.06, emit=hex_rgb("#4cd8ff"), emit_str=3.8)
    m_spark = make_mat("spark", hex_rgb("#ffffff"), rough=0.05, emit=hex_rgb("#ffffff"), emit_str=4.2)

    mk_cyl("vortex", 0.08, 0.44, 1.10, m_deep, loc=(0, 0, 0.56), seg=14, rings=6, sculpt=0.18, smooth=False)
    for i in range(8):
        a = i * math.pi / 4.0
        mk_crystal(f"vshard_{i}", 0.08, 0.38, m_ice, loc=(math.cos(a) * 0.44, math.sin(a) * 0.38, 0.32 + (i % 3) * 0.24), rot=(0.4, a, 0.3), sides=5)

    mk_crystal("core", 0.28, 0.56, m_core, loc=(0, 0.04, 1.48), sides=8)
    for s in (-1, 1):
        mk_crystal(f"chest_pl_{s}", 0.28, 0.76, m_ice, loc=(s * 0.28, 0.10, 1.54), rot=(0.1, -s * 0.22, 0), sides=5)
        mk_crystal(f"sh1_{s}", 0.20, 0.74, m_ice, loc=(s * 0.58, 0.0, 1.90), rot=(0, s * 0.45, 0), sides=5)
        mk_crystal(f"sh2_{s}", 0.14, 0.52, m_deep, loc=(s * 0.72, -0.10, 1.72), rot=(-0.2, s * 0.75, 0), sides=5)
        mk_crystal(f"gaunt_{s}", 0.18, 0.60, m_ice, loc=(s * 0.76, 0.18, 1.18), rot=(0.45, s * 0.25, 0), sides=5)
        for c in (-1, 0, 1):
            mk_crystal(f"icicle_{s}_{c}", 0.035, 0.28, m_core, loc=(s * 0.76 + c * 0.065, 0.38, 0.94), rot=(1.35, 0, 0), sides=4)

    mk_crystal("head", 0.26, 0.56, m_deep, loc=(0, 0.06, 2.08), sides=6)
    for i in range(5):
        a = -0.8 + i * 0.4
        mk_crystal(f"crown_{i}", 0.058, 0.36, m_ice, loc=(math.sin(a) * 0.18, math.cos(a) * 0.14, 2.36), rot=(-0.15, math.sin(a) * 0.35, 0), sides=4)
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.040, m_spark, loc=(s * 0.088, 0.26, 2.08), seg=10, ring=8)

    export_glb("givreux.glb", 2.50)


# ==================== 9. GARDIEN DE MOUSSE (Metaball rocheux + racines + champignons lumineux) ====================
def build_moussu():
    clear_scene()
    m_stone = make_mat("stone", hex_rgb("#4e5946"), rough=0.88)
    m_root = make_mat("root", hex_rgb("#3b2c1e"), rough=0.90)
    m_rune = make_mat("rune", hex_rgb("#b7f36b"), rough=0.12, emit=hex_rgb("#88ff33"), emit_str=3.5)

    elems = []
    mb_capsule(elems, (0, 0.0, 0.94), (0, 0.0, 1.78), 0.36, 0.48, 6)
    mb_capsule(elems, (0, 0.06, 1.78), (0, 0.22, 2.08), 0.28, 0.24, 4)
    for s in (-1, 1):
        mb_capsule(elems, (s * 0.30, 0.0, 1.72), (s * 0.70, 0.02, 1.72), 0.26, 0.26, 5)
        mb_capsule(elems, (s * 0.70, 0.02, 1.72), (s * 0.82, 0.10, 1.22), 0.23, 0.20, 6)
        mb_capsule(elems, (s * 0.82, 0.10, 1.22), (s * 0.80, 0.24, 0.70), 0.20, 0.22, 6)
        mb_capsule(elems, (s * 0.26, 0.0, 0.92), (s * 0.36, 0.02, 0.44), 0.22, 0.20, 6)
        mb_capsule(elems, (s * 0.36, 0.02, 0.44), (s * 0.36, 0.08, 0.12), 0.19, 0.19, 5)
    def moss_tint(co, n, tz):
        # Thick green moss on upper surfaces, dark root-wood at waist!
        if n.z > 0.35 and co.z > 1.35:
            return (0.45, 0.82, 0.34)
        if 0.78 < co.z < 1.15:
            return (0.62, 0.48, 0.34)
        return (0.95, 0.98, 0.92)

    build_metaball_body("moussu_body", elems, m_stone, resolution=0.068, displace=0.055, disp_freq=6.5, seed=9.0, tint_fn=moss_tint)

    for i in (-1, 0, 1):
        mk_box(f"rune_{i}", 0.065, 0.09, 0.42 - abs(i) * 0.08, m_rune, loc=(i * 0.22, 0.62, 1.56), rot=(0, i * 0.22, 0), bevel=0.15)
    for (mx, my, mz, mr) in [(-0.58, 0.06, 2.16, 0.15), (-0.42, -0.08, 2.26, 0.11), (0.54, 0.08, 2.12, 0.14), (0.68, -0.04, 2.00, 0.10)]:
        mk_cyl(f"mst_{mx}", mr * 0.26, mr * 0.22, mr * 1.4, m_root, loc=(mx, my, mz - mr * 0.6), seg=8)
        mk_sphere(f"mcap_{mx}", mr, m_rune, loc=(mx, my, mz), scale=(1.25, 1.25, 0.55), seg=12, ring=8)
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.048, m_rune, loc=(s * 0.10, 0.52, 2.06), seg=10, ring=8)
        mk_box(f"frune_{s}", 0.08, 0.10, 0.30, m_rune, loc=(s * 0.82, 0.48, 0.72), bevel=0.15)

    export_glb("moussu.glb", 2.74)


# ==================== 10. SENTINELLE D'OBSIDIENNE ====================
def build_sentinelle():
    clear_scene()
    m_obs = make_mat("obs", hex_rgb("#221f2e"), rough=0.16, metal=0.65)
    m_basalt = make_mat("basalt", hex_rgb("#14121e"), rough=0.62, metal=0.30)
    m_amethyst = make_mat("amethyst", hex_rgb("#c77dff"), rough=0.10, emit=hex_rgb("#b85cff"), emit_str=4.0)

    mk_crystal("core", 0.26, 0.52, m_amethyst, loc=(0, 0.08, 1.56), sides=8)
    mk_box("spine", 0.36, 0.30, 0.68, m_basalt, loc=(0, -0.10, 1.54), bevel=0.10, smooth=False)
    mk_box("waist", 0.38, 0.28, 0.28, m_amethyst, loc=(0, 0.0, 1.06), bevel=0.14, smooth=False)
    mk_box("pelvis", 0.50, 0.36, 0.24, m_obs, loc=(0, 0.0, 0.94), bevel=0.10, smooth=False)
    mk_crystal("helm", 0.27, 0.52, m_obs, loc=(0, 0.06, 2.12), sides=6)
    mk_box("visor", 0.30, 0.10, 0.065, m_amethyst, loc=(0, 0.28, 2.12), bevel=0.15)
    for s in (-1, 1):
        mk_crystal(f"horn_{s}", 0.068, 0.44, m_obs, loc=(s * 0.19, 0.0, 2.40), rot=(-0.2, s * 0.38, 0), sides=4)
        mk_box(f"ch_pl_{s}", 0.34, 0.18, 0.64, m_obs, loc=(s * 0.30, 0.18, 1.56), rot=(0, -s * 0.28, -s * 0.18), bevel=0.08, smooth=False)
        mk_crystal(f"pauld_{s}", 0.28, 0.58, m_obs, loc=(s * 0.68, 0.0, 1.88), rot=(0, s * 0.65, 0), sides=4)
        mk_cyl(f"uarm_{s}", 0.14, 0.12, 0.46, m_basalt, loc=(s * 0.70, 0.04, 1.44), rot=(0.12, s * 0.12, 0), seg=6, smooth=False)
        mk_sphere(f"elbow_{s}", 0.105, m_amethyst, loc=(s * 0.74, 0.08, 1.18), seg=10, ring=8)
        mk_box(f"fist_{s}", 0.28, 0.32, 0.48, m_obs, loc=(s * 0.74, 0.22, 0.84), bevel=0.10, smooth=False)
        mk_box(f"frune_{s}", 0.065, 0.08, 0.34, m_amethyst, loc=(s * 0.74, 0.38, 0.84), bevel=0.12)
        mk_cyl(f"thigh_{s}", 0.18, 0.15, 0.48, m_obs, loc=(s * 0.26, 0.0, 0.68), seg=6, smooth=False)
        mk_sphere(f"knee_{s}", 0.11, m_amethyst, loc=(s * 0.26, 0.08, 0.44), seg=10, ring=8)
        mk_cyl(f"shin_{s}", 0.16, 0.18, 0.42, m_obs, loc=(s * 0.26, 0.0, 0.22), seg=6, smooth=False)
        mk_box(f"foot_{s}", 0.24, 0.36, 0.14, m_basalt, loc=(s * 0.26, 0.08, 0.07), bevel=0.12, smooth=False)

    export_glb("sentinelle.glb", 2.68)


LOT_A = [build_yeti, build_ogre, build_chamane, build_berserker, build_sorciere]
LOT_B = [build_pretresse, build_assassin, build_givreux, build_moussu, build_sentinelle]

lot = "ALL"
if "--" in sys.argv:
    args = sys.argv[sys.argv.index("--") + 1:]
    if args:
        lot = args[0].upper()

for fn in (LOT_A if lot == "A" else (LOT_B if lot == "B" else LOT_A + LOT_B)):
    fn()
print(f"DONE UHQ V2 LOT {lot}!")
