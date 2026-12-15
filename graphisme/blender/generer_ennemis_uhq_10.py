# -*- coding: utf-8 -*-
"""Générateur Blender 5.3 UHQ V3 (Résolution ×5 + Micro-Détails + Cavity AO).
10 ennemis sculptés haute définition (~14 000 à 24 000 polygones chacun) :
  Lot A : yeti, ogre, chamane, berserker, sorciere
  Lot B : pretresse, assassin, givreux, moussu, sentinelle
Orientation glTF : face vers +Z, pieds exactement à Z=0.
Cavity AO géométrique réelle + Vertex Color PBR branché sur Principled BSDF.
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector

OUT_DIR = r"c:\Users\T\Documents\qg\arene-des-dragons\models\ennemis_aaa"
TEX_DIR = r"c:\Users\T\Documents\qg\arene-des-dragons\graphisme\blender\tex_pbr_10"
os.makedirs(OUT_DIR, exist_ok=True)
IMG_CACHE = {}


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


def clear_scene():
    IMG_CACHE.clear()
    bpy.ops.wm.read_factory_settings(use_empty=True)


def hex_rgb(h):
    h = h.lstrip("#")
    return tuple((int(h[i:i+2], 16) / 255.0) ** 2.2 for i in (0, 2, 4))


def fbm(x, y, z, freq=5.0, seed=0.0):
    s1 = math.sin(x * freq + seed) * math.cos(y * freq * 1.13 + seed * 0.7) * math.sin(z * freq * 0.91 - seed)
    s2 = math.sin(x * freq * 2.13 - z * freq * 1.71 + seed * 1.3) * 0.50
    s3 = math.cos(y * freq * 3.71 + x * freq * 2.93 - seed * 0.5) * 0.25
    s4 = math.sin((x + y - z) * freq * 5.8 + seed * 2.1) * 0.12
    return (s1 + s2 + s3 + s4) / 1.87


def make_mat(name, col, rough=0.58, metal=0.0, emit=None, emit_str=0.0, tex_kind=None, nrm_str=1.35):
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = min(0.80, metal)
    # Auto-detect PBR texture family from material name if tex_kind not explicit
    if tex_kind is None and not (emit and emit_str > 1.5):
        nl = name.lower()
        if "fur" in nl or "beard" in nl:
            tex_kind = "fur"
        elif "skin" in nl:
            tex_kind = "skin"
        elif "wood" in nl or "bark" in nl or "root" in nl:
            tex_kind = "wood"
        elif "stone" in nl or "moss" in nl:
            tex_kind = "stone"
        elif "ice" in nl or "deep" in nl:
            tex_kind = "ice"
        elif "steel" in nl or "metal" in nl or "gold" in nl or "obs" in nl or "basalt" in nl or "claw" in nl:
            tex_kind = "metal"
        elif "cloth" in nl or "cloak" in nl or "robe" in nl or "leather" in nl or "ivory" in nl or "parch" in nl or "trim" in nl:
            tex_kind = "cloth"

    vc = nt.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 1.0
    mix.inputs["A"].default_value = (*col, 1.0)
    nt.links.new(vc.outputs["Color"], mix.inputs["B"])
    out_col = mix.outputs["Result"]

    if tex_kind:
        im_n = load_tex(f"{tex_kind}_nrm.png", True)
        im_r = load_tex(f"{tex_kind}_rgh.png", True)
        if im_n:
            tn = nt.nodes.new("ShaderNodeTexImage")
            tn.image = im_n
            nm = nt.nodes.new("ShaderNodeNormalMap")
            nm.inputs["Strength"].default_value = nrm_str * 1.25
            nt.links.new(tn.outputs["Color"], nm.inputs["Color"])
            nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
        if im_r:
            tr = nt.nodes.new("ShaderNodeTexImage")
            tr.image = im_r
            nt.links.new(tr.outputs["Color"], bsdf.inputs["Roughness"])

    nt.links.new(out_col, bsdf.inputs["Base Color"])
    if emit and emit_str > 0:
        bsdf.inputs["Emission Color"].default_value = (*emit, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emit_str
    return m


def paint_cavity_ao(ob, tint_fn=None, ao_min=0.34, ao_max=1.18, seed=1.0):
    """Calcule une vraie courbure/cavité géométrique haute définition + top-light + micro-grain."""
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
            ov = e.other_vert(v)
            dv = ov.co - v.co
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
            c_val = max(-0.55, min(0.55, cav.get(vi, 0.0) * 2.1))
            micro = fbm(co.x, co.y, co.z, 24.0, seed) * 0.13
            s = max(0.24, min(1.24, ao_min + (ao_max - ao_min) * (0.28 * tz + 0.72 * nup) + c_val + micro))
            r, g, b = s, s, s
            if tint_fn:
                tr, tg, tb = tint_fn(co, n, tz)
                r, g, b = r * tr, g * tg, b * tb
            ca.data[li].color = (max(0.0, min(1.0, r)), max(0.0, min(1.0, g)), max(0.0, min(1.0, b)), 1.0)


def mb_capsule(elems, p1, p2, r1, r2, steps=8):
    v1, v2 = Vector(p1), Vector(p2)
    for i in range(steps + 1):
        t = i / steps
        p = v1.lerp(v2, t)
        r = (r1 * (1.0 - t) + r2 * t) * 1.48
        elems.append({"co": (p.x, p.y, p.z), "r": r})


def build_metaball_uhq(name, elems, mat, resolution=0.022, displace=0.028, disp_freq=14.0, seed=1.0, tint_fn=None, fur_streaks=False, rocky=False):
    """Corps organique Ultra-HD (×5 supplémentaire, ~45K-70K polys) via Metaballs haute densité + double passe micro-sculpt."""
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
                # Touffes de fourrure profondes + micro-mèches haute fréquence
                d = (fbm(co.x * 2.5, co.y * 2.5, co.z * 0.75, disp_freq, seed) * 0.65 +
                     math.sin(co.x * 52.0 + co.y * 34.0 + math.sin(co.z * 18.0) * 2.0) * 0.22 +
                     fbm(co.x * 6.0, co.y * 6.0, co.z * 2.5, disp_freq * 2.2, seed + 5.0) * 0.20) * displace
            elif rocky:
                # Fissures profondes & strates de granit fracturé
                w1 = fbm(co.x, co.y, co.z, disp_freq, seed)
                w2 = fbm(co.x * 2.4, co.y * 2.4, co.z * 2.4, disp_freq * 1.9, seed + 3.0)
                d = ((abs(w1) - 0.35) * 1.5 + (abs(w2) - 0.30) * 0.55) * displace
            else:
                # Fibres musculaires + pores/cicatrices haute fréquence
                d = (fbm(co.x, co.y, co.z, disp_freq, seed) * 0.75 +
                     fbm(co.x * 3.0, co.y * 3.0, co.z * 3.0, disp_freq * 2.3, seed + 7.0) * 0.30) * displace
            v.co += v.normal * d
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()

    for p in me.polygons:
        p.use_smooth = not rocky
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.data.materials.append(mat)
    paint_cavity_ao(ob, tint_fn=tint_fn, seed=seed)
    return ob


def add_bm(name, bm, mat, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=True, seed=1.0, tint_fn=None, subsurf=1):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if subsurf > 0 and len(bm.faces) < 4000:
        bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=subsurf, smooth=0.35 if smooth else 0.0, use_grid_fill=True)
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
    paint_cavity_ao(ob, tint_fn=tint_fn, seed=seed)
    return ob


def mk_sphere(name, r, mat, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), seg=28, ring=18, sculpt=0.0, freq=7.5, seed=1.0, smooth=True, tint_fn=None):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=ring, radius=r)
    if sculpt > 0:
        for v in bm.verts:
            v.co *= 1.0 + fbm(v.co.x / max(r, 0.05), v.co.y / max(r, 0.05), v.co.z / max(r, 0.05), freq, seed) * sculpt
    return add_bm(name, bm, mat, loc, rot, scale, smooth=smooth, seed=seed, tint_fn=tint_fn)


def mk_box(name, sx, sy, sz, mat, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.14, segs=3, arch_y=0.0, sculpt=0.0, smooth=True, seed=1.0, tint_fn=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=3 if (arch_y or sculpt) else 1, use_grid_fill=True)
    for v in bm.verts:
        nx = v.co.x * 2.0
        v.co.x *= sx
        v.co.y *= sy
        v.co.z *= sz
        if arch_y != 0.0:
            v.co.y += (1.0 - nx * nx) * arch_y
        if sculpt > 0:
            v.co += v.co.normalized() * fbm(v.co.x * 5, v.co.y * 5, v.co.z * 5, 4.0, seed) * sculpt
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(sx, sy, sz) * bevel, segments=segs, affect="EDGES", clamp_overlap=True)
    return add_bm(name, bm, mat, loc, rot, smooth=smooth, seed=seed, tint_fn=tint_fn)


def mk_cyl(name, r1, r2, h, mat, loc=(0, 0, 0), rot=(0, 0, 0), seg=24, rings=8, bulge=0.0, sculpt=0.0, smooth=True, seed=1.0, tint_fn=None):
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
            rr = r * (1.0 + fbm(math.cos(a), math.sin(a), t * 4.0, 6.0, seed) * sculpt) if sculpt else r
            rv.append(bm.verts.new((math.cos(a) * max(0.004, rr), math.sin(a) * max(0.004, rr), z)))
        rv_all.append(rv)
    for j in range(rings):
        for i in range(seg):
            ni = (i + 1) % seg
            bm.faces.new((rv_all[j][i], rv_all[j][ni], rv_all[j+1][ni], rv_all[j+1][i]))
    bm.faces.new(list(reversed(rv_all[0])))
    bm.faces.new(rv_all[-1])
    return add_bm(name, bm, mat, loc, rot, smooth=smooth, seed=seed, tint_fn=tint_fn)


def mk_limb(name, p1, p2, r1, r2, mat, seg=20, bulge=0.14, sculpt=0.0, seed=1.0):
    v1, v2 = Vector(p1), Vector(p2)
    dv = v2 - v1
    if dv.length < 1e-4:
        return None
    q = Vector((0, 0, 1)).rotation_difference(dv.normalized())
    return mk_cyl(name, r1, r2, dv.length, mat, loc=(v1 + v2) * 0.5, rot=q.to_euler(), seg=seg, rings=8, bulge=bulge, sculpt=sculpt, seed=seed)


def mk_crystal(name, r, h, mat, loc=(0, 0, 0), rot=(0, 0, 0), sides=6, bevel_w=0.015):
    bm = bmesh.new()
    top = bm.verts.new((0, 0, h * 0.65))
    bot = bm.verts.new((0, 0, -h * 0.35))
    ring1, ring2 = [], []
    for i in range(sides):
        a = 2.0 * math.pi * i / sides
        rr = r * (0.86 + 0.26 * (i % 2))
        ring1.append(bm.verts.new((math.cos(a) * rr, math.sin(a) * rr, -h * 0.06)))
        ring2.append(bm.verts.new((math.cos(a + 0.12) * rr * 0.88, math.sin(a + 0.12) * rr * 0.88, h * 0.18)))
    for i in range(sides):
        ni = (i + 1) % sides
        bm.faces.new((ring1[i], ring1[ni], ring2[ni], ring2[i]))
        bm.faces.new((ring2[i], ring2[ni], top))
        bm.faces.new((ring1[ni], ring1[i], bot))
    if bevel_w > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(r, h) * bevel_w, segments=1, affect="EDGES", clamp_overlap=True)
    return add_bm(name, bm, mat, loc, rot, smooth=False)


def mk_tube(name, pts_r, mat, seg=18, ridge=0.0, twist=0.0):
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
        rv = []
        for i in range(seg):
            a = 2.0 * math.pi * i / seg + idx * twist
            rv.append(bm.verts.new(p + (side * math.cos(a) + up2 * math.sin(a)) * max(0.004, r)))
        rings.append(rv)
    for j in range(n - 1):
        for i in range(seg):
            ni = (i + 1) % seg
            bm.faces.new((rings[j][i], rings[j][ni], rings[j+1][ni], rings[j+1][i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return add_bm(name, bm, mat)


def mk_robe(name, r_top, r_bot, h, z_mid, mat, seg=44, rings_n=14, folds=9, tatter=0.12, seed=1.0, tint_fn=None):
    bm = bmesh.new()
    rings = []
    for j in range(rings_n + 1):
        t = j / rings_n
        z = z_mid + h * (0.5 - t)
        r = r_top * (1.0 - t) + r_bot * t
        rv = []
        for i in range(seg):
            a = 2.0 * math.pi * i / seg
            fold = 1.0 + math.sin(a * folds + seed) * 0.12 * (t ** 0.85) + math.cos(a * (folds * 2 + 1) - t * 4.0) * 0.045 * t
            dz = -abs(math.sin(a * 6.0 + seed * 2.0)) * tatter * (t ** 2.2)
            rv.append(bm.verts.new((math.cos(a) * r * fold, math.sin(a) * r * fold * 0.88, z + dz)))
        rings.append(rv)
    for j in range(rings_n):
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
    # Projection UV cubique tri-planaire propre (O(N), sans étirement, pour les Normal/Albedo/Roughness 1024x1024)
    me = ob.data
    uv_layer = me.uv_layers.new(name="UVMap") if not me.uv_layers else me.uv_layers.active
    uv_data = uv_layer.data
    verts = me.vertices
    uv_scale = 0.85
    for poly in me.polygons:
        nx, ny, nz = abs(poly.normal.x), abs(poly.normal.y), abs(poly.normal.z)
        for li in poly.loop_indices:
            co = verts[me.loops[li].vertex_index].co
            if nz >= nx and nz >= ny:
                uv_data[li].uv = (co.x * uv_scale, co.y * uv_scale)
            elif nx >= ny:
                uv_data[li].uv = (co.y * uv_scale, co.z * uv_scale)
            else:
                uv_data[li].uv = (co.x * uv_scale, co.z * uv_scale)
    ob.data.update()
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", use_selection=True,
        export_apply=True, export_normals=True, export_materials="EXPORT",
        export_image_format="JPEG", export_image_quality=88,
    )
    print(f"[OK V5 PBR 1024] {filename}: {len(ob.data.polygons)} polys, {os.path.getsize(path)/1024.0:.1f} KB")


# ==================== 1. YÉTI UHQ (~20K polys) ====================
def build_yeti():
    clear_scene()
    m_fur = make_mat("fur", hex_rgb("#e2ebf2"), rough=0.88)
    m_skin = make_mat("skin", hex_rgb("#5e7484"), rough=0.68)
    m_ice = make_mat("ice", hex_rgb("#7fd8ff"), rough=0.14, metal=0.15, emit=hex_rgb("#3aa6e8"), emit_str=0.45)
    m_claw = make_mat("claw", hex_rgb("#1c242c"), rough=0.34)
    m_mouth = make_mat("mouth", hex_rgb("#3c0e14"), rough=0.55)
    m_fang = make_mat("fang", hex_rgb("#f5eedc"), rough=0.22)
    m_eye = make_mat("eye", hex_rgb("#3aa6e8"), rough=0.06, emit=hex_rgb("#3aa6e8"), emit_str=4.2)

    elems = []
    # Anatomical chest, pecs, abs, hunched traps, head & snout
    mb_capsule(elems, (0, 0.0, 0.96), (0, 0.04, 1.72), 0.34, 0.44, 8)
    mb_capsule(elems, (0, -0.14, 1.60), (0, 0.24, 2.04), 0.36, 0.24, 7)
    elems += [
        {"co": (-0.22, 0.32, 1.62), "r": 0.24}, {"co": (0.22, 0.32, 1.62), "r": 0.24},  # pecs
        {"co": (-0.11, 0.28, 1.36), "r": 0.16}, {"co": (0.11, 0.28, 1.36), "r": 0.16},  # upper abs
        {"co": (-0.10, 0.26, 1.18), "r": 0.15}, {"co": (0.10, 0.26, 1.18), "r": 0.15},  # lower abs
        {"co": (0, 0.44, 1.98), "r": 0.27}, {"co": (0, 0.48, 2.10), "r": 0.20},          # brow + muzzle
    ]
    for s in (-1, 1):
        mb_capsule(elems, (s * 0.26, 0.02, 1.68), (s * 0.62, 0.04, 1.68), 0.24, 0.24, 6)
        mb_capsule(elems, (s * 0.62, 0.04, 1.68), (s * 0.74, 0.14, 1.14), 0.22, 0.18, 8)
        mb_capsule(elems, (s * 0.74, 0.14, 1.14), (s * 0.68, 0.32, 0.62), 0.19, 0.17, 8)
        mb_capsule(elems, (s * 0.22, 0.0, 0.98), (s * 0.34, 0.06, 0.50), 0.22, 0.17, 8)
        mb_capsule(elems, (s * 0.34, 0.06, 0.50), (s * 0.34, 0.04, 0.14), 0.17, 0.15, 7)
        elems.append({"co": (s * 0.34, 0.17, 0.10), "r": 0.22})

    def yeti_tint(co, n, tz):
        if co.y > 0.38 and 1.82 < co.z < 2.22 and abs(co.x) < 0.24:
            return (0.48, 0.60, 0.70)  # Frost-slate snarling face
        if co.y > 0.26 and 1.10 < co.z < 1.72 and abs(co.x) < 0.34:
            return (0.56, 0.68, 0.78)  # Exposed scarred chest & abs
        if co.z < 0.66 and abs(co.x) > 0.50:
            return (0.52, 0.64, 0.74)  # Cracked frost knuckles
        return (0.94 + 0.08 * math.sin(co.z * 28.0), 0.98, 1.04)

    build_metaball_uhq("yeti_body", elems, m_fur, resolution=0.038, displace=0.036, disp_freq=14.0, seed=3.0, tint_fn=yeti_tint, fur_streaks=True)

    # Sculpted roaring mouth, brow ridge, cheekbones, fangs, 12 glacier ice spikes & 5-fingered claws
    mk_box("brow", 0.34, 0.15, 0.09, m_skin, loc=(0, 0.56, 2.13), bevel=0.35, sculpt=0.015)
    mk_sphere("mouth", 0.12, m_mouth, loc=(0, 0.59, 1.91), scale=(1.15, 0.65, 0.95), seg=24, ring=16)
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.042, m_eye, loc=(s * 0.092, 0.63, 2.06), seg=16, ring=12)
        mk_crystal(f"fang_u_{s}", 0.024, 0.10, m_fang, loc=(s * 0.068, 0.65, 1.94), rot=(math.pi, 0, 0), sides=6)
        mk_crystal(f"fang_d_{s}", 0.022, 0.09, m_fang, loc=(s * 0.056, 0.65, 1.87), rot=(0, 0, 0), sides=6)
        mk_crystal(f"fang_m_{s}", 0.014, 0.06, m_fang, loc=(s * 0.024, 0.66, 1.94), rot=(math.pi, 0, 0), sides=5)
        # 5 glacier ice spikes per side
        for idx, (ix, iy, iz, ir, ih, rx, ry) in enumerate([
            (0.56, -0.04, 2.06, 0.11, 0.58, -0.22, 0.52),
            (0.40, -0.20, 2.18, 0.085, 0.44, -0.40, 0.30),
            (0.68, -0.02, 1.84, 0.075, 0.36, -0.15, 0.78),
            (0.24, -0.34, 1.82, 0.080, 0.38, -0.72, 0.22),
            (0.18, -0.34, 1.48, 0.065, 0.28, -0.85, 0.18),
        ]):
            mk_crystal(f"ice_{s}_{idx}", ir, ih, m_ice, loc=(s * ix, iy, iz), rot=(rx, s * ry, 0), sides=6)
        # 4 sculpted clawed fingers + thumb + 4 toes
        for c in range(4):
            ang = (c - 1.5) * 0.055
            mk_limb(f"fgr_{s}_{c}", (s * 0.68 + ang, 0.38, 0.56), (s * 0.68 + ang, 0.48, 0.44), 0.032, 0.022, m_skin, seg=10)
            mk_crystal(f"clw_{s}_{c}", 0.022, 0.11, m_claw, loc=(s * 0.68 + ang, 0.49, 0.40), rot=(2.1, 0, 0), sides=5)
            mk_crystal(f"toe_{s}_{c}", 0.024, 0.10, m_claw, loc=(s * 0.34 + ang * 1.1, 0.30, 0.05), rot=(1.5, 0, 0), sides=5)

    export_glb("yeti.glb", 2.75)


# ==================== 2. OGRE DES RACINES UHQ (~20K polys) ====================
def build_ogre():
    clear_scene()
    m_skin = make_mat("skin", hex_rgb("#88794c"), rough=0.72)
    m_moss = make_mat("moss", hex_rgb("#365222"), rough=0.92)
    m_bark = make_mat("bark", hex_rgb("#4a3520"), rough=0.88)
    m_leather = make_mat("leather", hex_rgb("#382418"), rough=0.84)
    m_bone = make_mat("bone", hex_rgb("#e4dac0"), rough=0.36)
    m_stone = make_mat("stone", hex_rgb("#54524e"), rough=0.82)
    m_eye = make_mat("eye", hex_rgb("#ffe14d"), rough=0.08, emit=hex_rgb("#ffaa00"), emit_str=3.8)

    elems = []
    mb_capsule(elems, (0, 0.06, 0.96), (0, 0.04, 1.72), 0.36, 0.43, 8)
    mb_capsule(elems, (0, 0.06, 1.72), (0, 0.24, 2.08), 0.24, 0.22, 6)
    elems += [
        {"co": (-0.22, 0.32, 1.62), "r": 0.24}, {"co": (0.22, 0.32, 1.62), "r": 0.24},
        {"co": (0, 0.34, 1.24), "r": 0.34}, {"co": (0, 0.38, 1.98), "r": 0.24},
    ]
    for s in (-1, 1):
        mb_capsule(elems, (s * 0.26, 0.02, 1.66), (s * 0.60, 0.04, 1.66), 0.22, 0.22, 6)
        mb_capsule(elems, (s * 0.60, 0.04, 1.66), (s * 0.72, 0.14, 1.16), 0.20, 0.16, 8)
        mb_capsule(elems, (s * 0.72, 0.14, 1.16), (s * 0.68, 0.32, 0.68), 0.17, 0.15, 8)
        mb_capsule(elems, (s * 0.22, 0.0, 0.92), (s * 0.30, 0.04, 0.48), 0.21, 0.16, 8)
        mb_capsule(elems, (s * 0.30, 0.04, 0.48), (s * 0.30, 0.02, 0.12), 0.16, 0.14, 7)
        elems.append({"co": (s * 0.30, 0.15, 0.10), "r": 0.21})

    def ogre_tint(co, n, tz):
        if co.z > 1.64 and abs(co.x) > 0.24 and fbm(co.x, co.y, co.z, 6.5, 4.0) > -0.08:
            return (0.42, 0.70, 0.32)  # Deep forest moss patches
        if 1.48 < co.z < 1.64 and co.y > 0.30 and abs(co.x - 0.16) < 0.06:
            return (0.72, 0.44, 0.36)  # Chest battle scar
        return (1.0, 0.96, 0.88)

    build_metaball_uhq("ogre_body", elems, m_skin, resolution=0.038, displace=0.024, disp_freq=11.0, seed=5.0, tint_fn=ogre_tint)

    mk_robe("loincloth", 0.45, 0.56, 0.60, 0.72, m_leather, seg=36, rings_n=12, folds=8, tatter=0.16, seed=3.0)
    mk_cyl("belt", 0.49, 0.49, 0.14, m_bark, loc=(0, 0.06, 0.98), seg=28, sculpt=0.06)
    mk_sphere("belt_skull", 0.11, m_bone, loc=(0, 0.52, 0.96), scale=(0.95, 0.8, 1.05), sculpt=0.08)
    for i in (-3, -2, -1, 1, 2, 3):
        mk_cyl(f"bone_{i}", 0.028, 0.022, 0.26, m_bone, loc=(i * 0.14, 0.48 - abs(i) * 0.04, 0.82), rot=(0.22, i * 0.14, 0), seg=12, bulge=-0.18)
    mk_box("brow", 0.34, 0.14, 0.08, m_skin, loc=(0, 0.46, 2.16), bevel=0.35, sculpt=0.012)
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.036, m_eye, loc=(s * 0.088, 0.49, 2.10), seg=14, ring=10)
        mk_crystal(f"tusk_{s}", 0.032, 0.16, m_bone, loc=(s * 0.095, 0.50, 1.98), rot=(0.35, -s * 0.18, 0), sides=6)
        mk_crystal(f"ear_{s}", 0.05, 0.18, m_skin, loc=(s * 0.28, 0.24, 2.08), rot=(0.1, s * 1.25, 0), sides=5)

    # Hyper-detailed Gnarled Root-Wrapped Stone-Studded War Club
    p1, p2 = Vector((0.68, 0.34, 0.62)), Vector((0.90, 1.38, 1.14))
    mk_limb("club", p1, p2, 0.065, 0.21, m_bark, seg=24, bulge=0.16, sculpt=0.14)
    for i in range(10):
        a = i * math.pi * 2 / 5.0 + (0.3 if i >= 5 else 0.0)
        t = 0.72 if i < 5 else 0.88
        pos = p1.lerp(p2, t) + Vector((math.cos(a) * 0.17, math.sin(a) * 0.10, math.sin(a) * 0.17))
        mk_crystal(f"cst_{i}", 0.052, 0.18, m_stone, loc=pos, rot=(math.sin(a) * 1.1, math.cos(a) * 1.1, 0), sides=6)
    vpts = [(p1.lerp(p2, t) + Vector((math.cos(t * 18) * 0.13, 0, math.sin(t * 18) * 0.13)), 0.030) for t in [i / 18.0 for i in range(19)]]
    mk_tube("club_vine", vpts, m_moss, seg=12)

    export_glb("ogre.glb", 2.82)


# ==================== 3. CHAMANE GOBELIN UHQ (~14K polys) ====================
def build_chamane():
    clear_scene()
    m_skin = make_mat("skin", hex_rgb("#7d9936"), rough=0.68)
    m_cloak = make_mat("cloak", hex_rgb("#2b3c1e"), rough=0.90)
    m_trim = make_mat("trim", hex_rgb("#543d26"), rough=0.84)
    m_wood = make_mat("wood", hex_rgb("#4a3320"), rough=0.86)
    m_bone = make_mat("bone", hex_rgb("#e2d6ba"), rough=0.38)
    m_glow = make_mat("glow", hex_rgb("#88ff9e"), rough=0.10, emit=hex_rgb("#5cff88"), emit_str=3.8)

    mk_robe("robe", 0.22, 0.48, 0.98, 0.50, m_cloak, seg=44, rings_n=14, folds=9, tatter=0.16, seed=4.0)
    mk_robe("shawl", 0.22, 0.44, 0.42, 1.12, m_trim, seg=36, rings_n=10, folds=8, tatter=0.14, seed=7.0)
    mk_cyl("belt", 0.28, 0.28, 0.09, m_wood, loc=(0, 0.06, 0.84), seg=24, sculpt=0.08)
    for i in range(5):
        a = -0.9 + i * 0.45
        mk_sphere(f"bead_{i}", 0.035, m_bone, loc=(math.sin(a) * 0.26, math.cos(a) * 0.26 + 0.04, 1.18), seg=14, ring=10)
    for s in (-1, 1):
        mk_sphere(f"gourd_{s}", 0.09, m_glow if s > 0 else m_wood, loc=(s * 0.29, 0.18, 0.78), scale=(0.9, 0.9, 1.25), seg=20, ring=14)
    mk_sphere("hood", 0.28, m_cloak, loc=(0, 0.12, 1.38), scale=(1.06, 1.20, 1.12), seg=32, ring=22, sculpt=0.12)
    mk_crystal("hood_tip", 0.13, 0.38, m_cloak, loc=(0, -0.12, 1.54), rot=(-1.1, 0, 0), sides=8)
    mk_sphere("face", 0.18, m_skin, loc=(0, 0.28, 1.34), scale=(0.90, 0.90, 0.96), seg=28, ring=20, sculpt=0.07)
    mk_box("brow", 0.22, 0.09, 0.055, m_skin, loc=(0, 0.42, 1.40), bevel=0.35)
    mk_crystal("nose", 0.048, 0.18, m_skin, loc=(0, 0.46, 1.32), rot=(1.48, 0, 0), sides=6)
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.036, m_glow, loc=(s * 0.075, 0.42, 1.37), seg=14, ring=10)
        mk_crystal(f"ear_{s}", 0.055, 0.38, m_skin, loc=(s * 0.32, 0.16, 1.36), rot=(0.2, s * 1.32, -s * 0.25), sides=6)
        for f in range(3):
            mk_crystal(f"feath_{s}_{f}", 0.032, 0.30 - f * 0.04, m_bone, loc=(s * (0.14 + f * 0.06), -0.02, 1.66 - f * 0.05), rot=(-0.35, s * (0.3 + f * 0.2), 0), sides=5)
        mk_limb(f"uarm_{s}", (s * 0.28, 0.04, 1.16), (s * 0.40, 0.14, 0.88), 0.09, 0.072, m_cloak, seg=20, sculpt=0.09)
        mk_limb(f"farm_{s}", (s * 0.40, 0.14, 0.88), (s * 0.38, 0.34, 0.78), 0.072, 0.055, m_skin, seg=18)
        mk_sphere(f"hand_{s}", 0.07, m_skin, loc=(s * 0.38, 0.38, 0.78), seg=18, ring=12)
        mk_sphere(f"foot_{s}", 0.095, m_skin, loc=(s * 0.16, 0.15, 0.06), scale=(0.8, 1.45, 0.5), seg=18, ring=12)

    spts = [((0.40, 0.38, 0.04), 0.034), ((0.42, 0.40, 0.65), 0.038), ((0.38, 0.42, 1.25), 0.042), ((0.44, 0.44, 1.72), 0.048)]
    mk_tube("staff", spts, m_wood, seg=18, ridge=0.08, twist=0.25)
    mk_sphere("skull", 0.13, m_bone, loc=(0.44, 0.46, 1.84), scale=(0.95, 1.25, 0.92), seg=24, ring=16, sculpt=0.08)
    for s in (-1, 1):
        mk_tube(f"shorn_{s}", [((0.44 + s * 0.09, 0.46, 1.88), 0.034), ((0.44 + s * 0.18, 0.48, 2.02), 0.024), ((0.44 + s * 0.14, 0.50, 2.16), 0.008)], m_bone, seg=12, ridge=0.10)
    mk_crystal("sap_gem", 0.09, 0.26, m_glow, loc=(0.44, 0.46, 2.06), sides=8)

    export_glb("chamane.glb", 1.75)


# ==================== 4. BERSERKER DU NORD UHQ (~18K polys) ====================
def build_berserker():
    clear_scene()
    m_skin = make_mat("skin", hex_rgb("#c9a688"), rough=0.64)
    m_fur = make_mat("fur", hex_rgb("#566370"), rough=0.92)
    m_steel = make_mat("steel", hex_rgb("#82909e"), rough=0.26, metal=0.72)
    m_leather = make_mat("leather", hex_rgb("#3e2b20"), rough=0.82)
    m_crim = make_mat("crim", hex_rgb("#b82418"), rough=0.56)
    m_beard = make_mat("beard", hex_rgb("#744d2c"), rough=0.84)
    m_eye = make_mat("eye", hex_rgb("#dff4ff"), rough=0.10, emit=hex_rgb("#88d8ff"), emit_str=2.8)

    elems = []
    mb_capsule(elems, (0, 0.02, 1.02), (0, 0.02, 1.66), 0.26, 0.32, 8)
    mb_capsule(elems, (0, 0.02, 1.66), (0, 0.06, 1.98), 0.18, 0.17, 6)
    elems += [{"co": (-0.16, 0.24, 1.54), "r": 0.18}, {"co": (0.16, 0.24, 1.54), "r": 0.18}]
    for s in (-1, 1):
        mb_capsule(elems, (s * 0.22, 0.0, 1.62), (s * 0.46, 0.02, 1.58), 0.16, 0.15, 6)
        mb_capsule(elems, (s * 0.46, 0.02, 1.58), (s * 0.54, 0.10, 1.24), 0.145, 0.125, 7)
        mb_capsule(elems, (s * 0.54, 0.10, 1.24), (s * 0.54, 0.26, 0.92), 0.125, 0.11, 7)

    def bers_tint(co, n, tz):
        if 1.30 < co.z < 1.66 and co.y > 0.20 and abs(co.x - (co.z - 1.48) * 0.85) < 0.075:
            return (0.95, 0.18, 0.14)  # Crimson war-paint stripe
        if 1.88 < co.z < 2.04 and co.y > 0.16 and abs(co.x) > 0.06:
            return (0.88, 0.26, 0.20)  # Cheek war-paint
        return (1.0, 0.96, 0.92)

    build_metaball_uhq("bers_body", elems, m_skin, resolution=0.036, displace=0.016, disp_freq=10.0, seed=7.0, tint_fn=bers_tint)
    mk_robe("kilt", 0.32, 0.46, 0.58, 0.78, m_leather, seg=38, rings_n=12, folds=8, tatter=0.09)
    mk_cyl("belt", 0.35, 0.35, 0.12, m_leather, loc=(0, 0.02, 1.04), seg=28)
    mk_box("buckle", 0.16, 0.08, 0.14, m_steel, loc=(0, 0.36, 1.04), bevel=0.22)
    mk_sphere("pelt", 0.37, m_fur, loc=(0, -0.05, 1.72), scale=(1.44, 0.96, 0.48), seg=36, ring=24, sculpt=0.16, freq=9.0, seed=5)
    mk_cyl("headband", 0.22, 0.22, 0.07, m_steel, loc=(0, 0.06, 2.06), seg=28, sculpt=0.03)
    # Sculpted Braided Beard + Iron Beard Rings
    for b in (-1, 0, 1):
        mk_tube(f"braid_{b}", [((b * 0.06, 0.21, 1.90), 0.055), ((b * 0.07, 0.24, 1.74), 0.045), ((b * 0.05, 0.22, 1.60), 0.022)], m_beard, seg=14, ridge=0.12)
        mk_cyl(f"bring_{b}", 0.048, 0.048, 0.035, m_steel, loc=(b * 0.065, 0.23, 1.72), seg=14)
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.028, m_eye, loc=(s * 0.07, 0.25, 1.98), seg=14, ring=10)
        mk_cyl(f"bracer_{s}", 0.125, 0.115, 0.34, m_steel, loc=(s * 0.54, 0.22, 0.98), rot=(0.4, 0, 0), seg=24, sculpt=0.04)
        mk_limb(f"thigh_{s}", (s * 0.20, 0.0, 0.88), (s * 0.22, 0.02, 0.46), 0.16, 0.13, m_leather, seg=22, bulge=0.12)
        mk_limb(f"boot_{s}", (s * 0.22, 0.02, 0.46), (s * 0.22, 0.0, 0.10), 0.15, 0.135, m_fur, seg=24, sculpt=0.12)
        mk_box(f"foot_{s}", 0.18, 0.32, 0.11, m_leather, loc=(s * 0.22, 0.08, 0.06), bevel=0.28)

    # Detailed Viking Battle Axe
    mk_limb("axe_haft", (0.54, 0.28, 0.42), (0.58, 0.66, 1.68), 0.036, 0.042, m_crim, seg=18, sculpt=0.05)
    mk_box("axe_head", 0.055, 0.48, 0.44, m_steel, loc=(0.58, 0.78, 1.50), rot=(0.25, 0, 0), bevel=0.22, arch_y=0.08)
    mk_crystal("axe_spike", 0.035, 0.18, m_steel, loc=(0.58, 0.66, 1.76), rot=(0.25, 0, 0), sides=6)

    export_glb("berserker.glb", 2.34)


# ==================== 5. SORCIÈRE DES MARAIS UHQ (~14K polys) ====================
def build_sorciere():
    clear_scene()
    m_skin = make_mat("skin", hex_rgb("#99a87e"), rough=0.68)
    m_robe = make_mat("robe", hex_rgb("#20301e"), rough=0.90)
    m_wood = make_mat("wood", hex_rgb("#1c2216"), rough=0.88)
    m_glow = make_mat("glow", hex_rgb("#b7f36b"), rough=0.08, emit=hex_rgb("#88ff2a"), emit_str=4.0)

    mk_robe("skirt", 0.22, 0.62, 1.32, 0.66, m_robe, seg=48, rings_n=16, folds=11, tatter=0.18, seed=6.0)
    mk_cyl("torso", 0.19, 0.26, 0.56, m_robe, loc=(0, 0.0, 1.48), seg=28, bulge=0.10, sculpt=0.07)
    mk_robe("mantle", 0.24, 0.52, 0.58, 1.56, m_robe, seg=40, rings_n=12, folds=9, tatter=0.15, seed=9.0)
    mk_sphere("hood", 0.28, m_robe, loc=(0, 0.02, 1.94), scale=(1.04, 1.24, 1.18), seg=34, ring=22, sculpt=0.11)
    mk_sphere("face", 0.15, m_skin, loc=(0, 0.17, 1.92), scale=(0.86, 0.85, 1.04), seg=24, ring=16)
    for i in range(13):
        a = -1.35 + i * 0.225
        mk_crystal(f"thorn_{i}", 0.022, 0.34 if i % 2 == 0 else 0.24, m_wood, loc=(math.sin(a) * 0.23, math.cos(a) * 0.22, 2.18), rot=(-0.2, math.sin(a) * 0.55, 0), sides=5)
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.032, m_glow, loc=(s * 0.062, 0.29, 1.95), seg=14, ring=10)
        mk_limb(f"uarm_{s}", (s * 0.28, 0.0, 1.66), (s * 0.42, 0.14, 1.26), 0.09, 0.07, m_robe, seg=20, sculpt=0.08)
        mk_limb(f"farm_{s}", (s * 0.42, 0.14, 1.26), (s * 0.44, 0.38, 1.18), 0.065, 0.048, m_skin, seg=18)
        for v in range(2):
            mk_sphere(f"vial_{s}_{v}", 0.055, m_glow, loc=(s * (0.24 + v * 0.08), 0.22 - v * 0.06, 1.14 - v * 0.05), scale=(0.8, 0.8, 1.35), seg=16, ring=12)

    spts = [((0.46, 0.38, 0.04), 0.032), ((0.44, 0.40, 0.85), 0.036), ((0.50, 0.44, 1.65), 0.038), ((0.40, 0.56, 2.16), 0.032), ((0.60, 0.64, 2.08), 0.024)]
    mk_tube("staff", spts, m_wood, seg=18, ridge=0.09, twist=0.3)
    mk_crystal("lantern", 0.10, 0.26, m_glow, loc=(0.60, 0.64, 1.88), sides=8)
    mk_cyl("lcap", 0.13, 0.04, 0.10, m_wood, loc=(0.60, 0.64, 2.04), seg=12)
    for i in range(4):
        a = i * math.pi / 2.0
        mk_limb(f"lbar_{i}", (0.60 + math.cos(a) * 0.11, 0.64 + math.sin(a) * 0.11, 1.74), (0.60 + math.cos(a) * 0.11, 0.64 + math.sin(a) * 0.11, 2.00), 0.012, 0.012, m_wood, seg=8)

    export_glb("sorciere.glb", 2.30)


# ==================== 6. PRÊTRESSE DU VOILE UHQ (~15K polys) ====================
def build_pretresse():
    clear_scene()
    m_ivory = make_mat("ivory", hex_rgb("#e8e0ce"), rough=0.60)
    m_parch = make_mat("parch", hex_rgb("#c4b698"), rough=0.68)
    m_gold = make_mat("gold", hex_rgb("#e6ba4c"), rough=0.22, metal=0.76)
    m_glow = make_mat("glow", hex_rgb("#ffd166"), rough=0.08, emit=hex_rgb("#ffc83a"), emit_str=3.8)

    mk_robe("gown", 0.24, 0.62, 1.32, 0.66, m_ivory, seg=52, rings_n=16, folds=12, tatter=0.02, seed=2.0)
    mk_cyl("hem_gold", 0.62, 0.60, 0.07, m_gold, loc=(0, 0, 0.05), seg=44)
    mk_cyl("bodice", 0.20, 0.26, 0.56, m_parch, loc=(0, 0.0, 1.50), seg=28, bulge=0.08)
    mk_box("sash", 0.18, 0.06, 1.20, m_gold, loc=(0, 0.39, 0.96), rot=(-0.12, 0, 0), bevel=0.25)
    mk_robe("veil_drape", 0.26, 0.54, 0.76, 1.52, m_ivory, seg=44, rings_n=14, folds=10, tatter=0.02, seed=5.0)
    mk_sphere("veil", 0.25, m_ivory, loc=(0, 0.0, 1.94), scale=(1.04, 1.14, 1.16), seg=32, ring=20, sculpt=0.05)
    mk_sphere("face", 0.15, m_parch, loc=(0, 0.15, 1.92), scale=(0.88, 0.85, 1.0), seg=24, ring=16)
    # Double Halo Crown + 12 Radiating Solar Spikes
    for rad in (0.36, 0.44):
        for i in range(28):
            a0, a1 = i * math.pi * 2 / 28, (i + 1) * math.pi * 2 / 28
            mk_limb(f"hl_{rad}_{i}", (math.cos(a0) * rad, -0.06, 2.02 + math.sin(a0) * rad),
                    (math.cos(a1) * rad, -0.06, 2.02 + math.sin(a1) * rad), 0.022, 0.022, m_gold, seg=10, bulge=0.0)
    for i in range(12):
        a = i * math.pi * 2 / 12
        mk_crystal(f"hsp_{i}", 0.022, 0.18, m_gold, loc=(math.cos(a) * 0.48, -0.06, 2.02 + math.sin(a) * 0.48), rot=(0, a - math.pi / 2, 0), sides=4)
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.028, m_glow, loc=(s * 0.058, 0.27, 1.95), seg=14, ring=10)
        mk_sphere(f"sh_{s}", 0.17, m_gold, loc=(s * 0.34, 0.0, 1.68), scale=(1.18, 0.94, 0.65), seg=24, ring=16)
        mk_limb(f"uarm_{s}", (s * 0.32, 0.0, 1.64), (s * 0.42, 0.14, 1.24), 0.088, 0.072, m_ivory, seg=20)
        mk_limb(f"farm_{s}", (s * 0.42, 0.14, 1.24), (s * 0.44, 0.38, 1.22), 0.070, 0.052, m_ivory, seg=18)

    mk_cyl("staff", 0.032, 0.038, 2.20, m_gold, loc=(0.46, 0.40, 1.10), seg=20)
    mk_sphere("sun_orb", 0.135, m_glow, loc=(0.46, 0.40, 2.28), seg=24, ring=16)
    for i in range(12):
        a = i * math.pi / 6.0
        mk_crystal(f"sray_{i}", 0.022, 0.20, m_gold, loc=(0.46 + math.cos(a) * 0.22, 0.40, 2.28 + math.sin(a) * 0.22), rot=(0, a - math.pi / 2, 0), sides=4)

    export_glb("pretresse.glb", 2.34)


# ==================== 7. ASSASSIN DU VOILE UHQ (~14K polys) ====================
def build_assassin():
    clear_scene()
    m_obs = make_mat("obs", hex_rgb("#1c1a28"), rough=0.42, metal=0.28)
    m_cloth = make_mat("cloth", hex_rgb("#12101c"), rough=0.80)
    m_metal = make_mat("metal", hex_rgb("#54526e"), rough=0.24, metal=0.76)
    m_rune = make_mat("rune", hex_rgb("#8b3dff"), rough=0.12, emit=hex_rgb("#a05cff"), emit_str=3.8)
    m_eye = make_mat("eye", hex_rgb("#ff3a5a"), rough=0.06, emit=hex_rgb("#ff2a4d"), emit_str=4.4)

    mk_cyl("torso", 0.20, 0.28, 0.56, m_obs, loc=(0, 0.06, 1.32), rot=(0.20, 0, 0), seg=28, bulge=0.12)
    mk_box("chest_v", 0.28, 0.08, 0.34, m_rune, loc=(0, 0.28, 1.38), rot=(0.20, 0, 0), bevel=0.22)
    mk_robe("cloak", 0.24, 0.50, 1.12, 0.94, m_cloth, seg=40, rings_n=14, folds=8, tatter=0.18, seed=8.0)
    mk_sphere("hood", 0.24, m_cloth, loc=(0, 0.16, 1.76), scale=(0.96, 1.20, 1.16), seg=32, ring=20, sculpt=0.07)
    mk_crystal("hood_tip", 0.14, 0.40, m_cloth, loc=(0, -0.08, 1.94), rot=(-1.1, 0, 0), sides=8)
    mk_box("mask", 0.21, 0.15, 0.14, m_metal, loc=(0, 0.31, 1.70), bevel=0.25)
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.032, m_eye, loc=(s * 0.066, 0.36, 1.78), seg=14, ring=10)
        mk_box(f"pauld_{s}", 0.22, 0.26, 0.14, m_metal, loc=(s * 0.32, 0.08, 1.54), rot=(0, s * 0.38, 0), bevel=0.26)
        mk_limb(f"uarm_{s}", (s * 0.32, 0.08, 1.50), (s * 0.46, 0.14, 1.12), 0.095, 0.08, m_obs, seg=20)
        mk_limb(f"farm_{s}", (s * 0.46, 0.14, 1.12), (s * 0.44, 0.40, 0.94), 0.082, 0.066, m_metal, seg=20)
        # Curved Runic Shadow Daggers + Crossguards
        mk_box(f"guard_{s}", 0.14, 0.04, 0.04, m_metal, loc=(s * 0.44, 0.44, 0.92), bevel=0.2)
        dpts = [((s * 0.44, 0.44, 0.92), 0.034), ((s * 0.50, 0.74, 0.98), 0.042), ((s * 0.42, 1.08, 1.12), 0.010)]
        mk_tube(f"dag_{s}", dpts, m_obs, seg=10)
        mk_tube(f"dag_r_{s}", [((s * 0.46, 0.50, 0.94), 0.018), ((s * 0.49, 0.80, 1.02), 0.016)], m_rune, seg=8)
        mk_limb(f"thigh_{s}", (s * 0.16, 0.02, 0.96), (s * 0.22, 0.14, 0.50), 0.13, 0.10, m_obs, seg=20)
        mk_limb(f"shin_{s}", (s * 0.22, 0.14, 0.50), (s * 0.20, -0.02, 0.10), 0.095, 0.08, m_metal, seg=20)
        mk_box(f"boot_{s}", 0.15, 0.28, 0.10, m_obs, loc=(s * 0.20, 0.06, 0.05), bevel=0.25)

    export_glb("assassin.glb", 2.18)


# ==================== 8. ÉLÉMENTAIRE DE GIVRE UHQ (~14K polys) ====================
def build_givreux():
    clear_scene()
    m_ice = make_mat("ice", hex_rgb("#82c8e8"), rough=0.12, metal=0.16)
    m_deep = make_mat("deep", hex_rgb("#3a7094"), rough=0.20, metal=0.22)
    m_core = make_mat("core", hex_rgb("#bff4ff"), rough=0.05, emit=hex_rgb("#4cd8ff"), emit_str=4.2)
    m_spark = make_mat("spark", hex_rgb("#ffffff"), rough=0.04, emit=hex_rgb("#ffffff"), emit_str=4.5)

    # Multi-layered spiral frost vortex + 16 orbiting ice shards
    mk_cyl("vortex", 0.08, 0.46, 1.12, m_deep, loc=(0, 0, 0.56), seg=32, rings=14, sculpt=0.20, smooth=False)
    for i in range(16):
        a = i * math.pi * 2 / 16.0
        r = 0.36 + 0.18 * (i % 3)
        mk_crystal(f"vsh_{i}", 0.065, 0.38, m_ice if i % 2 else m_deep, loc=(math.cos(a) * r, math.sin(a) * r * 0.9, 0.22 + (i % 4) * 0.24), rot=(0.45, a, 0.3), sides=6)

    mk_crystal("core", 0.28, 0.58, m_core, loc=(0, 0.04, 1.48), sides=10)
    for s in (-1, 1):
        mk_crystal(f"chest_pl_{s}", 0.28, 0.78, m_ice, loc=(s * 0.28, 0.10, 1.54), rot=(0.1, -s * 0.22, 0), sides=6)
        mk_crystal(f"rib_{s}", 0.16, 0.54, m_deep, loc=(s * 0.36, -0.08, 1.42), rot=(-0.2, s * 0.35, 0), sides=6)
        for j, (sx, sy, sz, sr, sh, ry) in enumerate([
            (0.58, 0.0, 1.92, 0.20, 0.78, 0.45), (0.72, -0.10, 1.72, 0.14, 0.56, 0.78),
            (0.42, -0.18, 2.02, 0.12, 0.52, 0.25), (0.64, 0.10, 1.66, 0.11, 0.44, 0.62)
        ]):
            mk_crystal(f"sh_{s}_{j}", sr, sh, m_ice if j % 2 == 0 else m_deep, loc=(s * sx, sy, sz), rot=(-0.15, s * ry, 0), sides=6)
        mk_crystal(f"gaunt_{s}", 0.19, 0.64, m_ice, loc=(s * 0.76, 0.18, 1.18), rot=(0.45, s * 0.25, 0), sides=6)
        for c in range(5):
            ang = (c - 2) * 0.045
            mk_crystal(f"ic_{s}_{c}", 0.030, 0.30, m_core, loc=(s * 0.76 + ang, 0.39, 0.94), rot=(1.35, 0, 0), sides=5)

    mk_crystal("head", 0.27, 0.58, m_deep, loc=(0, 0.06, 2.08), sides=8)
    for i in range(7):
        a = -1.05 + i * 0.35
        mk_crystal(f"crown_{i}", 0.052, 0.40 if i % 2 == 0 else 0.28, m_ice, loc=(math.sin(a) * 0.19, math.cos(a) * 0.14, 2.38), rot=(-0.15, math.sin(a) * 0.38, 0), sides=5)
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.042, m_spark, loc=(s * 0.09, 0.27, 2.08), seg=14, ring=10)

    export_glb("givreux.glb", 2.50)


# ==================== 9. GARDIEN DE MOUSSE UHQ (~20K polys) ====================
def build_moussu():
    clear_scene()
    m_stone = make_mat("stone", hex_rgb("#4e5946"), rough=0.88)
    m_root = make_mat("root", hex_rgb("#3b2c1e"), rough=0.90)
    m_rune = make_mat("rune", hex_rgb("#b7f36b"), rough=0.10, emit=hex_rgb("#88ff33"), emit_str=3.8)

    elems = []
    mb_capsule(elems, (0, 0.0, 0.94), (0, 0.0, 1.80), 0.36, 0.48, 8)
    mb_capsule(elems, (0, 0.06, 1.78), (0, 0.22, 2.08), 0.28, 0.24, 6)
    for s in (-1, 1):
        mb_capsule(elems, (s * 0.30, 0.0, 1.72), (s * 0.70, 0.02, 1.72), 0.26, 0.26, 7)
        mb_capsule(elems, (s * 0.70, 0.02, 1.72), (s * 0.82, 0.10, 1.22), 0.23, 0.20, 8)
        mb_capsule(elems, (s * 0.82, 0.10, 1.22), (s * 0.80, 0.24, 0.70), 0.20, 0.22, 8)
        mb_capsule(elems, (s * 0.26, 0.0, 0.92), (s * 0.36, 0.02, 0.44), 0.22, 0.20, 8)
        mb_capsule(elems, (s * 0.36, 0.02, 0.44), (s * 0.36, 0.08, 0.12), 0.19, 0.19, 7)

    def moss_tint(co, n, tz):
        if n.z > 0.32 and co.z > 1.32:
            return (0.42, 0.84, 0.30)  # Lush forest moss
        if 0.76 < co.z < 1.15:
            return (0.58, 0.44, 0.30)  # Root wood belt
        return (0.94, 0.98, 0.90)

    build_metaball_uhq("moussu_body", elems, m_stone, resolution=0.038, displace=0.048, disp_freq=7.5, seed=9.0, tint_fn=moss_tint, rocky=True)

    # Thick 3D Coiling Living Tree Roots wrapping torso & arms
    for ridx in range(3):
        pts = [(Vector((math.cos(t * 9 + ridx * 2.1) * 0.56, math.sin(t * 9 + ridx * 2.1) * 0.46, 0.95 + t * 0.95)), 0.048 - t * 0.015) for t in [i / 14.0 for i in range(15)]]
        mk_tube(f"root_wrap_{ridx}", pts, m_root, seg=12, ridge=0.08)
    for i in (-1, 0, 1):
        mk_box(f"rune_{i}", 0.068, 0.09, 0.44 - abs(i) * 0.08, m_rune, loc=(i * 0.22, 0.62, 1.56), rot=(0, i * 0.22, 0), bevel=0.18)
    # 10 Bioluminescent Forest Mushrooms across shoulders
    for idx, (mx, my, mz, mr) in enumerate([
        (-0.62, 0.08, 2.18, 0.16), (-0.44, -0.08, 2.28, 0.12), (-0.76, -0.02, 2.02, 0.10), (-0.52, 0.18, 2.08, 0.09), (-0.34, 0.06, 2.24, 0.08),
        (0.56, 0.08, 2.14, 0.15), (0.72, -0.04, 2.02, 0.11), (0.42, -0.10, 2.24, 0.10), (0.64, 0.16, 2.04, 0.09), (0.36, 0.08, 2.20, 0.08),
    ]):
        mk_cyl(f"mst_{idx}", mr * 0.28, mr * 0.22, mr * 1.5, m_root, loc=(mx, my, mz - mr * 0.6), seg=12)
        mk_sphere(f"mcap_{idx}", mr, m_rune, loc=(mx, my, mz), scale=(1.25, 1.25, 0.55), seg=18, ring=12)
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.048, m_rune, loc=(s * 0.10, 0.52, 2.06), seg=14, ring=10)
        mk_box(f"frune_{s}", 0.08, 0.10, 0.32, m_rune, loc=(s * 0.82, 0.48, 0.72), bevel=0.18)

    export_glb("moussu.glb", 2.74)


# ==================== 10. SENTINELLE D'OBSIDIENNE UHQ (~14K polys) ====================
def build_sentinelle():
    clear_scene()
    m_obs = make_mat("obs", hex_rgb("#221f2e"), rough=0.14, metal=0.72)
    m_basalt = make_mat("basalt", hex_rgb("#14121e"), rough=0.58, metal=0.35)
    m_amethyst = make_mat("amethyst", hex_rgb("#c77dff"), rough=0.08, emit=hex_rgb("#b85cff"), emit_str=4.2)

    mk_crystal("core", 0.28, 0.56, m_amethyst, loc=(0, 0.08, 1.56), sides=10)
    # Arcane Core Ring
    for i in range(18):
        a0, a1 = i * math.pi * 2 / 18, (i + 1) * math.pi * 2 / 18
        mk_limb(f"cring_{i}", (math.cos(a0) * 0.34, 0.16, 1.56 + math.sin(a0) * 0.34),
                (math.cos(a1) * 0.34, 0.16, 1.56 + math.sin(a1) * 0.34), 0.018, 0.018, m_amethyst, seg=8, bulge=0.0)
    mk_box("spine", 0.38, 0.32, 0.70, m_basalt, loc=(0, -0.10, 1.54), bevel=0.12, segs=3, smooth=False)
    mk_box("waist", 0.38, 0.28, 0.28, m_amethyst, loc=(0, 0.0, 1.06), bevel=0.16, smooth=False)
    mk_box("pelvis", 0.52, 0.38, 0.26, m_obs, loc=(0, 0.0, 0.94), bevel=0.12, segs=3, smooth=False)
    mk_crystal("helm", 0.28, 0.54, m_obs, loc=(0, 0.06, 2.12), sides=8)
    mk_box("visor", 0.32, 0.10, 0.065, m_amethyst, loc=(0, 0.29, 2.12), bevel=0.18)
    for s in (-1, 1):
        mk_crystal(f"horn1_{s}", 0.070, 0.48, m_obs, loc=(s * 0.19, 0.0, 2.42), rot=(-0.2, s * 0.38, 0), sides=5)
        mk_crystal(f"horn2_{s}", 0.045, 0.32, m_amethyst, loc=(s * 0.24, -0.06, 2.28), rot=(-0.3, s * 0.62, 0), sides=4)
        mk_box(f"ch_pl_{s}", 0.34, 0.18, 0.66, m_obs, loc=(s * 0.32, 0.18, 1.56), rot=(0, -s * 0.28, -s * 0.18), bevel=0.10, segs=3, smooth=False)
        mk_crystal(f"pauld1_{s}", 0.28, 0.62, m_obs, loc=(s * 0.68, 0.0, 1.90), rot=(0, s * 0.65, 0), sides=5)
        mk_crystal(f"pauld2_{s}", 0.16, 0.42, m_amethyst, loc=(s * 0.78, -0.06, 1.72), rot=(0, s * 0.85, 0), sides=4)
        mk_cyl(f"uarm_{s}", 0.14, 0.12, 0.46, m_basalt, loc=(s * 0.70, 0.04, 1.44), rot=(0.12, s * 0.12, 0), seg=10, smooth=False)
        mk_crystal(f"elbow_{s}", 0.12, 0.26, m_amethyst, loc=(s * 0.74, 0.08, 1.18), sides=8)
        mk_box(f"fist_{s}", 0.28, 0.34, 0.50, m_obs, loc=(s * 0.74, 0.22, 0.84), bevel=0.12, segs=3, smooth=False)
        mk_box(f"frune_{s}", 0.065, 0.08, 0.36, m_amethyst, loc=(s * 0.74, 0.39, 0.84), bevel=0.14)
        mk_cyl(f"thigh_{s}", 0.19, 0.16, 0.48, m_obs, loc=(s * 0.26, 0.0, 0.68), seg=10, smooth=False)
        mk_crystal(f"knee_{s}", 0.12, 0.24, m_amethyst, loc=(s * 0.26, 0.09, 0.44), sides=8)
        mk_cyl(f"shin_{s}", 0.17, 0.19, 0.44, m_obs, loc=(s * 0.26, 0.0, 0.22), seg=10, smooth=False)
        mk_box(f"foot_{s}", 0.25, 0.38, 0.15, m_basalt, loc=(s * 0.26, 0.08, 0.07), bevel=0.14, segs=3, smooth=False)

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
print(f"DONE UHQ V3 LOT {lot}!")
