# -*- coding: utf-8 -*-
"""Générateur Blender 5.3 V5 PBR 1024×1024 (Normal + Roughness + Cavity AO + UV tri-planaires) :
- 4 ennemis de la Plage améliorés : forban, harpon, sarn, crocodile
- 10 nouveaux ennemis de styles variés : corsaire_corail, meduse_abyssale, automate_horloge,
  chevalier_peste, samourai_braise, sphinx_sable, arachne_cristal, esprit_cerisier,
  minotaure_forge, valkyrie_glace.
Export : models/ennemis_aaa/<id>.glb (face vers +Z en glTF, pieds à Z=0).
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
        elif any(k in nl for k in ("skin", "scale", "croc", "flesh")):
            tex_kind = "skin"
        elif any(k in nl for k in ("wood", "bark", "haft")):
            tex_kind = "wood"
        elif any(k in nl for k in ("stone", "coral", "sand", "bone")):
            tex_kind = "stone"
        elif any(k in nl for k in ("ice", "crys", "glass", "jelly")):
            tex_kind = "ice"
        elif any(k in nl for k in ("steel", "metal", "gold", "brass", "copper", "obs", "armor", "blade")):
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


def mk_sphere(name, r, mat, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), seg=24, ring=16, sculpt=0.0, freq=7.0, seed=1.0, smooth=True, tint_fn=None, sub=1):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=ring, radius=r)
    if sculpt > 0:
        for v in bm.verts:
            v.co *= 1.0 + fbm(v.co.x / max(r, 0.05), v.co.y / max(r, 0.05), v.co.z / max(r, 0.05), freq, seed) * sculpt
    return add_bm(name, bm, mat, loc, rot, scale, smooth=smooth, seed=seed, tint_fn=tint_fn, sub=sub)


def mk_box(name, sx, sy, sz, mat, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.14, segs=2, arch_y=0.0, smooth=True, seed=1.0, sub=1):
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
    return add_bm(name, bm, mat, loc, rot, smooth=smooth, seed=seed, sub=sub)


def mk_cyl(name, r1, r2, h, mat, loc=(0, 0, 0), rot=(0, 0, 0), seg=22, rings=6, bulge=0.0, sculpt=0.0, smooth=True, seed=1.0, sub=1):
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
    return add_bm(name, bm, mat, loc, rot, smooth=smooth, seed=seed, sub=sub)


def mk_limb(name, p1, p2, r1, r2, mat, seg=18, bulge=0.14, sculpt=0.0, sub=1):
    v1, v2 = Vector(p1), Vector(p2)
    dv = v2 - v1
    if dv.length < 1e-4:
        return None
    q = Vector((0, 0, 1)).rotation_difference(dv.normalized())
    return mk_cyl(name, r1, r2, dv.length, mat, loc=(v1 + v2) * 0.5, rot=q.to_euler(), seg=seg, rings=6, bulge=bulge, sculpt=sculpt, sub=sub)


def mk_crystal(name, r, h, mat, loc=(0, 0, 0), rot=(0, 0, 0), sides=6):
    bm = bmesh.new()
    top = bm.verts.new((0, 0, h * 0.65))
    bot = bm.verts.new((0, 0, -h * 0.35))
    ring = [bm.verts.new((math.cos(2 * math.pi * i / sides) * r * (0.88 + 0.22 * (i % 2)),
                          math.sin(2 * math.pi * i / sides) * r * (0.88 + 0.22 * (i % 2)), 0)) for i in range(sides)]
    for i in range(sides):
        ni = (i + 1) % sides
        bm.faces.new((ring[i], ring[ni], top))
        bm.faces.new((ring[ni], ring[i], bot))
    return add_bm(name, bm, mat, loc, rot, smooth=False, sub=1)


def mk_tube(name, pts_r, mat, seg=14, ridge=0.0, sub=1):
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
    return add_bm(name, bm, mat, sub=sub)


def mk_robe(name, r_top, r_bot, h, z_mid, mat, seg=36, folds=8, tatter=0.10, seed=1.0, sub=1):
    bm = bmesh.new()
    rings = []
    for j in range(11):
        t = j / 10.0
        z = z_mid + h * (0.5 - t)
        r = r_top * (1.0 - t) + r_bot * t
        rv = []
        for i in range(seg):
            a = 2.0 * math.pi * i / seg
            fold = 1.0 + math.sin(a * folds + seed) * 0.11 * (t ** 0.85)
            dz = -abs(math.sin(a * 5.0 + seed * 2.0)) * tatter * (t ** 2)
            rv.append(bm.verts.new((math.cos(a) * r * fold, math.sin(a) * r * fold * 0.88, z + dz)))
        rings.append(rv)
    for j in range(10):
        for i in range(seg):
            ni = (i + 1) % seg
            bm.faces.new((rings[j][i], rings[j][ni], rings[j+1][ni], rings[j+1][i]))
    return add_bm(name, bm, mat, seed=seed, sub=sub)


def mk_gear(name, r, thick, teeth, mat, loc=(0, 0, 0), rot=(0, 0, 0)):
    mk_cyl(name + "_hub", r * 0.78, r * 0.78, thick, mat, loc=loc, rot=rot, seg=24, rings=2, sub=0)
    for i in range(teeth):
        a = i * math.pi * 2 / teeth
        off = Vector((math.cos(a) * r * 0.88, 0, math.sin(a) * r * 0.88))
        mk_box(f"{name}_t{i}", r * 0.22, thick * 0.9, r * 0.24, mat, loc=Vector(loc) + off, rot=(0, -a, 0), bevel=0.15, sub=0)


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
        v.co.x = (v.co.x - cx) * sc; v.co.y = (v.co.y - cy) * sc; v.co.z = (v.co.z - zmin) * sc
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
    print(f"[OK] {filename}: {len(ob.data.polygons)} polys, {os.path.getsize(path)/1024.0:.1f} KB")


# ==================== A. 4 ENNEMIS DE LA PLAGE AMÉLIORÉS ====================
def build_forban():
    clear_scene()
    m_skin = make_mat("skin", hex_rgb("#cfa27e"), rough=0.66)
    m_coat = make_mat("coat", hex_rgb("#7e2820"), rough=0.82)
    m_pant = make_mat("cloth_p", hex_rgb("#263848"), rough=0.84)
    m_gold = make_mat("gold", hex_rgb("#e0b246"), rough=0.26, metal=0.72)
    m_steel = make_mat("steel", hex_rgb("#8896a4"), rough=0.25, metal=0.78)
    m_hat = make_mat("leather", hex_rgb("#221c18"), rough=0.78)

    mk_cyl("torso", 0.25, 0.32, 0.62, m_coat, loc=(0, 0, 1.38), bulge=0.12)
    mk_robe("coat_tail", 0.30, 0.44, 0.56, 0.86, m_coat, folds=7, tatter=0.10)
    mk_cyl("belt", 0.32, 0.32, 0.11, m_hat, loc=(0, 0, 1.06))
    mk_box("buckle", 0.14, 0.08, 0.12, m_gold, loc=(0, 0.32, 1.06), bevel=0.22)
    mk_sphere("head", 0.21, m_skin, loc=(0, 0.04, 1.90), scale=(0.94, 0.98, 1.08))
    mk_cyl("bandana", 0.22, 0.22, 0.08, m_coat, loc=(0, 0.04, 2.00))
    # Tricorne pirate + plume d'or
    mk_cyl("hat_cr", 0.23, 0.20, 0.18, m_hat, loc=(0, 0.02, 2.12))
    mk_cyl("hat_br", 0.40, 0.38, 0.04, m_hat, loc=(0, 0.02, 2.05), seg=6)
    mk_crystal("plume", 0.05, 0.36, m_gold, loc=(0.24, 0.0, 2.26), rot=(-0.3, 0.4, 0), sides=5)
    for s in (-1, 1):
        mk_limb(f"uarm_{s}", (s * 0.36, 0, 1.60), (s * 0.46, 0.08, 1.20), 0.11, 0.09, m_coat)
        mk_limb(f"farm_{s}", (s * 0.46, 0.08, 1.20), (s * 0.44, 0.32, 1.02), 0.09, 0.075, m_skin)
        mk_limb(f"thigh_{s}", (s * 0.17, 0, 0.92), (s * 0.19, 0.02, 0.46), 0.14, 0.11, m_pant)
        mk_limb(f"boot_{s}", (s * 0.19, 0.02, 0.46), (s * 0.19, 0, 0.08), 0.12, 0.11, m_hat)
        mk_box(f"foot_{s}", 0.15, 0.28, 0.10, m_hat, loc=(s * 0.19, 0.08, 0.05), bevel=0.25)
    # Sabre d'abordage recourbé + garde dorée
    mk_sphere("guard", 0.09, m_gold, loc=(0.44, 0.38, 1.04))
    mk_tube("sabre", [((0.44, 0.40, 1.04), 0.032), ((0.46, 0.78, 1.18), 0.040), ((0.44, 1.16, 1.42), 0.012)], m_steel, seg=8)
    export_glb("forban.glb", 2.18)


def build_harpon():
    clear_scene()
    m_skin = make_mat("skin", hex_rgb("#c89b78"), rough=0.68)
    m_oil = make_mat("cloth_oil", hex_rgb("#1e4458"), rough=0.45)
    m_red = make_mat("cloth_red", hex_rgb("#c43b24"), rough=0.80)
    m_steel = make_mat("steel", hex_rgb("#96a6b6"), rough=0.24, metal=0.78)
    m_wood = make_mat("wood", hex_rgb("#543a24"), rough=0.86)

    mk_cyl("torso", 0.24, 0.30, 0.60, m_oil, loc=(0, 0, 1.38), bulge=0.10)
    mk_robe("coat", 0.28, 0.42, 0.58, 0.84, m_oil, folds=7, tatter=0.06)
    mk_sphere("head", 0.20, m_skin, loc=(0, 0.04, 1.88))
    mk_cyl("bandana", 0.22, 0.21, 0.12, m_red, loc=(0, 0.03, 1.98))
    mk_cyl("rope_coil", 0.26, 0.26, 0.10, m_wood, loc=(0.0, -0.24, 1.45), rot=(math.pi / 2, 0, 0))
    for s in (-1, 1):
        mk_sphere(f"pauld_{s}", 0.15, m_oil, loc=(s * 0.34, 0, 1.62), scale=(1.1, 0.9, 0.7))
        mk_limb(f"uarm_{s}", (s * 0.34, 0, 1.58), (s * 0.44, 0.10, 1.22), 0.10, 0.085, m_oil)
        mk_limb(f"farm_{s}", (s * 0.44, 0.10, 1.22), (s * 0.42, 0.34, 1.12), 0.085, 0.07, m_skin)
        mk_limb(f"leg_{s}", (s * 0.17, 0, 0.92), (s * 0.19, 0, 0.10), 0.13, 0.11, m_oil)
        mk_box(f"foot_{s}", 0.15, 0.28, 0.10, m_wood, loc=(s * 0.19, 0.08, 0.05), bevel=0.25)
    # Grand harpon barbelé
    mk_limb("haft", (0.44, -0.20, 0.76), (0.46, 1.38, 1.64), 0.032, 0.032, m_wood, seg=14)
    mk_crystal("tip", 0.085, 0.42, m_steel, loc=(0.46, 1.52, 1.72), rot=(1.05, 0, 0), sides=4)
    for s in (-1, 1):
        mk_crystal(f"barb_{s}", 0.035, 0.22, m_steel, loc=(0.46 + s * 0.09, 1.32, 1.60), rot=(2.1, s * 0.5, 0), sides=4)
    export_glb("harpon.glb", 2.22)


def build_sarn():
    clear_scene()
    m_skin = make_mat("skin", hex_rgb("#c69878"), rough=0.66)
    m_coat = make_mat("coat_dark", hex_rgb("#181620"), rough=0.72)
    m_crim = make_mat("cloth_crim", hex_rgb("#821822"), rough=0.78)
    m_gold = make_mat("gold", hex_rgb("#eab844"), rough=0.22, metal=0.78)
    m_blade = make_mat("obs_blade", hex_rgb("#221c2c"), rough=0.18, metal=0.80)
    m_eye = make_mat("eye", hex_rgb("#ff7a2a"), rough=0.10, emit=hex_rgb("#ff5a14"), emit_str=3.5)

    mk_cyl("torso", 0.28, 0.36, 0.68, m_coat, loc=(0, 0, 1.46), bulge=0.14)
    mk_box("lapel", 0.24, 0.08, 0.52, m_crim, loc=(0, 0.34, 1.48), bevel=0.2)
    mk_robe("greatcoat", 0.32, 0.58, 1.18, 0.68, m_coat, folds=9, tatter=0.05)
    mk_robe("cape", 0.36, 0.62, 1.15, 1.12, m_crim, folds=8, tatter=0.08)
    mk_sphere("head", 0.22, m_skin, loc=(0, 0.05, 2.00))
    mk_cyl("tric_cr", 0.25, 0.22, 0.22, m_coat, loc=(0, 0.04, 2.22))
    mk_cyl("tric_br", 0.48, 0.45, 0.05, m_coat, loc=(0, 0.04, 2.14), seg=6)
    mk_crystal("feather", 0.065, 0.46, m_crim, loc=(0.28, -0.02, 2.38), rot=(-0.25, 0.45, 0), sides=5)
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.028, m_eye, loc=(s * 0.07, 0.25, 2.02), sub=0)
        mk_sphere(f"ep_{s}", 0.19, m_gold, loc=(s * 0.42, 0, 1.74), scale=(1.2, 0.9, 0.6))
        mk_crystal(f"esp_{s}", 0.045, 0.22, m_gold, loc=(s * 0.48, 0, 1.88), rot=(0, s * 0.5, 0), sides=4)
        mk_limb(f"uarm_{s}", (s * 0.42, 0, 1.68), (s * 0.54, 0.10, 1.26), 0.12, 0.10, m_coat)
        mk_limb(f"farm_{s}", (s * 0.54, 0.10, 1.26), (s * 0.52, 0.38, 1.06), 0.10, 0.085, m_gold)
    # Sabre noir d'amiral
    mk_sphere("sguard", 0.11, m_gold, loc=(0.52, 0.44, 1.08))
    mk_tube("dark_sabre", [((0.52, 0.46, 1.08), 0.038), ((0.54, 0.96, 1.24), 0.045), ((0.52, 1.46, 1.54), 0.014)], m_blade, seg=8)
    export_glb("sarn.glb", 2.52)


def build_crocodile():
    clear_scene()
    m_croc = make_mat("croc_scale", hex_rgb("#324a24"), rough=0.68)
    m_belly = make_mat("skin_belly", hex_rgb("#b8aa72"), rough=0.72)
    m_crest = make_mat("stone_crest", hex_rgb("#223218"), rough=0.76)
    m_tooth = make_mat("bone_tooth", hex_rgb("#f0ead6"), rough=0.25)
    m_eye = make_mat("eye", hex_rgb("#ffe14d"), rough=0.10, emit=hex_rgb("#ffc800"), emit_str=3.4)

    # Corps massif allongé + ventre ocre + longue queue blindée
    mk_sphere("body", 0.52, m_croc, loc=(0, 0.0, 0.54), scale=(1.05, 1.95, 0.72), sculpt=0.10)
    mk_sphere("belly", 0.44, m_belly, loc=(0, 0.0, 0.34), scale=(0.95, 1.75, 0.48))
    mk_tube("tail", [((0, -0.82, 0.50), 0.34), ((0.06, -1.42, 0.42), 0.24), ((-0.04, -2.02, 0.34), 0.14), ((0, -2.54, 0.28), 0.05)], m_croc, seg=14, ridge=0.08)
    # Tête & longues mâchoires garnies de crocs
    mk_box("skull", 0.46, 0.52, 0.28, m_croc, loc=(0, 1.08, 0.62), bevel=0.25)
    mk_box("snout_u", 0.34, 0.78, 0.16, m_croc, loc=(0, 1.62, 0.64), rot=(-0.08, 0, 0), bevel=0.25)
    mk_box("snout_d", 0.32, 0.72, 0.12, m_belly, loc=(0, 1.58, 0.44), rot=(0.14, 0, 0), bevel=0.25)
    # Crêtes dorsales écailleuses
    for i in range(9):
        y = 0.72 - i * 0.32
        z = 0.88 - i * 0.05
        mk_crystal(f"cr_{i}", 0.075, 0.20, m_crest, loc=(0, y, z), rot=(-0.25, 0, 0), sides=4)
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.052, m_eye, loc=(s * 0.19, 1.18, 0.76), sub=0)
        for t in range(4):
            mk_crystal(f"tooth_{s}_{t}", 0.022, 0.10, m_tooth, loc=(s * 0.14, 1.36 + t * 0.16, 0.55), rot=(math.pi, 0, 0), sides=4)
        # 4 pattes trapues griffues
        for ly in (0.56, -0.52):
            mk_limb(f"leg_{s}_{ly}", (s * 0.46, ly, 0.48), (s * 0.62, ly + 0.12, 0.12), 0.16, 0.13, m_croc)
            mk_sphere(f"paw_{s}_{ly}", 0.15, m_croc, loc=(s * 0.62, ly + 0.18, 0.08), scale=(1.1, 1.3, 0.5))
    export_glb("crocodile.glb", 1.18)


# ==================== B. 10 NOUVEAUX ENNEMIS DE STYLES VARIÉS ====================
def build_corsaire_corail():
    clear_scene()
    m_skin = make_mat("skin_sea", hex_rgb("#487e88"), rough=0.62)
    m_coral = make_mat("coral", hex_rgb("#e84855"), rough=0.78)
    m_anem = make_mat("anem", hex_rgb("#2ceaa3"), rough=0.14, emit=hex_rgb("#18e090"), emit_str=3.0)
    m_coat = make_mat("coat", hex_rgb("#1c3244"), rough=0.82)
    m_nacre = make_mat("ice_nacre", hex_rgb("#d8f4ff"), rough=0.18, metal=0.35)

    mk_cyl("torso", 0.26, 0.34, 0.64, m_skin, loc=(0, 0, 1.40), bulge=0.14, sculpt=0.08)
    mk_robe("coat", 0.30, 0.48, 0.70, 0.80, m_coat, folds=8, tatter=0.16)
    mk_sphere("head", 0.22, m_skin, loc=(0, 0.04, 1.94), sculpt=0.08)
    # Épaulière récif de corail rouge + anémone bioluminescente
    for i in range(6):
        a = i * 0.55 - 1.2
        mk_crystal(f"cor_{i}", 0.08, 0.42, m_coral, loc=(0.42 + math.cos(a) * 0.14, math.sin(a) * 0.12, 1.84 + i * 0.03), rot=(0.2, 0.6 + a * 0.3, 0), sides=5)
    mk_sphere("anem_sh", 0.18, m_anem, loc=(-0.38, 0.02, 1.72), sculpt=0.18)
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.034, m_anem, loc=(s * 0.08, 0.24, 1.96), sub=0)
        mk_limb(f"arm_{s}", (s * 0.38, 0, 1.62), (s * 0.50, 0.22, 1.04), 0.12, 0.09, m_skin)
        mk_limb(f"leg_{s}", (s * 0.18, 0, 0.92), (s * 0.20, 0, 0.08), 0.14, 0.12, m_coat)
    # Sabre-coquillage nacré
    mk_tube("nacre_blade", [((0.50, 0.26, 1.04), 0.04), ((0.54, 0.74, 1.18), 0.055), ((0.50, 1.24, 1.46), 0.014)], m_nacre, seg=8)
    export_glb("corsaire_corail.glb", 2.28)


def build_meduse_abyssale():
    clear_scene()
    m_bell = make_mat("jelly_bell", hex_rgb("#4cc9f0"), rough=0.14, metal=0.12, emit=hex_rgb("#3a86ff"), emit_str=0.8)
    m_core = make_mat("jelly_core", hex_rgb("#b5179e"), rough=0.10, emit=hex_rgb("#f72585"), emit_str=3.4)
    m_tent = make_mat("jelly_tent", hex_rgb("#7209b7"), rough=0.22, emit=hex_rgb("#4cc9f0"), emit_str=1.6)

    # Grande ombrelle bioluminescente flottante + noyau lumineux
    mk_sphere("bell", 0.78, m_bell, loc=(0, 0, 1.92), scale=(1.05, 1.05, 0.72), seg=32, ring=20, sculpt=0.08)
    mk_cyl("bell_rim", 0.80, 0.72, 0.18, m_core, loc=(0, 0, 1.56), seg=28, sculpt=0.12)
    mk_sphere("core", 0.36, m_core, loc=(0, 0, 1.62), seg=20, ring=14)
    # 8 tentacules électriques ondulants descendant jusqu'au sol
    for i in range(8):
        a = i * math.pi * 2 / 8.0
        r0 = 0.56 if i % 2 == 0 else 0.32
        pts = [(Vector((math.cos(a + t * 1.4) * (r0 + math.sin(t * 6) * 0.16),
                        math.sin(a + t * 1.4) * (r0 + math.cos(t * 6) * 0.16),
                        1.54 - t * 1.48)), 0.055 * (1.0 - t * 0.7)) for t in [k / 8.0 for k in range(9)]]
        mk_tube(f"tent_{i}", pts, m_tent if i % 2 == 0 else m_bell, seg=10)
    export_glb("meduse_abyssale.glb", 2.48)


def build_automate_horloge():
    clear_scene()
    m_brass = make_mat("brass", hex_rgb("#d4a038"), rough=0.24, metal=0.80)
    m_copp = make_mat("copper", hex_rgb("#a85832"), rough=0.32, metal=0.74)
    m_steel = make_mat("steel", hex_rgb("#48505c"), rough=0.30, metal=0.76)
    m_core = make_mat("glow", hex_rgb("#5be0ff"), rough=0.08, emit=hex_rgb("#38d0ff"), emit_str=4.0)

    mk_box("torso", 0.62, 0.44, 0.74, m_brass, loc=(0, 0, 1.46), bevel=0.16)
    mk_cyl("core_ring", 0.20, 0.20, 0.10, m_copp, loc=(0, 0.22, 1.50), rot=(math.pi / 2, 0, 0))
    mk_sphere("core", 0.14, m_core, loc=(0, 0.25, 1.50), sub=0)
    mk_cyl("head", 0.20, 0.18, 0.34, m_brass, loc=(0, 0.02, 2.04))
    mk_box("visor", 0.26, 0.08, 0.07, m_core, loc=(0, 0.19, 2.06), bevel=0.2, sub=0)
    # 2 grands engrenages steampunk dans le dos
    mk_gear("gear1", 0.44, 0.08, 10, m_brass, loc=(-0.22, -0.28, 1.72))
    mk_gear("gear2", 0.32, 0.08, 8, m_copp, loc=(0.28, -0.28, 1.48))
    for s in (-1, 1):
        mk_sphere(f"pauld_{s}", 0.22, m_copp, loc=(s * 0.44, 0, 1.74))
        mk_limb(f"uarm_{s}", (s * 0.44, 0, 1.66), (s * 0.54, 0.08, 1.24), 0.11, 0.10, m_steel)
        mk_limb(f"farm_{s}", (s * 0.54, 0.08, 1.24), (s * 0.52, 0.34, 1.04), 0.12, 0.10, m_brass)
        mk_limb(f"thigh_{s}", (s * 0.22, 0, 1.04), (s * 0.24, 0, 0.52), 0.15, 0.13, m_steel)
        mk_limb(f"shin_{s}", (s * 0.24, 0, 0.52), (s * 0.24, 0, 0.10), 0.14, 0.15, m_brass)
        mk_box(f"foot_{s}", 0.20, 0.34, 0.12, m_copp, loc=(s * 0.24, 0.08, 0.06), bevel=0.18)
    # Lance-piston mécanique
    mk_limb("lance", (0.52, -0.10, 0.72), (0.54, 1.48, 1.54), 0.055, 0.022, m_steel)
    mk_cyl("piston", 0.10, 0.10, 0.38, m_brass, loc=(0.53, 0.44, 1.00), rot=(1.08, 0, 0))
    export_glb("automate_horloge.glb", 2.42)


def build_chevalier_peste():
    clear_scene()
    m_coat = make_mat("leather_blk", hex_rgb("#1a1820"), rough=0.72)
    m_mask = make_mat("bone_mask", hex_rgb("#ded6c4"), rough=0.45)
    m_metal = make_mat("steel", hex_rgb("#525864"), rough=0.28, metal=0.74)
    m_tox = make_mat("glow_tox", hex_rgb("#88ff33"), rough=0.10, emit=hex_rgb("#66ee22"), emit_str=3.8)

    mk_robe("coat", 0.24, 0.56, 1.32, 0.66, m_coat, folds=9, tatter=0.10)
    mk_cyl("torso", 0.22, 0.28, 0.56, m_coat, loc=(0, 0, 1.48))
    mk_robe("shawl", 0.26, 0.50, 0.52, 1.58, m_coat, folds=7, tatter=0.08)
    # Chapeau large + masque à long bec de médecin de la peste
    mk_sphere("head", 0.20, m_mask, loc=(0, 0.05, 1.94))
    mk_crystal("beak", 0.075, 0.36, m_mask, loc=(0, 0.34, 1.88), rot=(1.75, 0, 0), sides=6)
    mk_cyl("hat_br", 0.44, 0.44, 0.04, m_coat, loc=(0, 0.02, 2.08))
    mk_cyl("hat_cr", 0.22, 0.18, 0.20, m_coat, loc=(0, 0.02, 2.18))
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.036, m_tox, loc=(s * 0.075, 0.22, 1.96), sub=0)
        mk_limb(f"uarm_{s}", (s * 0.32, 0, 1.66), (s * 0.44, 0.12, 1.24), 0.095, 0.08, m_coat)
        mk_limb(f"farm_{s}", (s * 0.44, 0.12, 1.24), (s * 0.44, 0.36, 1.12), 0.08, 0.065, m_coat)
    # Grande faux courbée + encensoir toxique vert
    mk_limb("scythe_h", (0.46, 0.34, 0.06), (0.48, 0.42, 2.18), 0.032, 0.034, m_metal)
    mk_tube("scythe_b", [((0.48, 0.42, 2.14), 0.05), ((0.18, 0.72, 2.04), 0.06), ((-0.16, 0.94, 1.78), 0.012)], m_metal, seg=8)
    mk_crystal("censer", 0.10, 0.26, m_tox, loc=(-0.44, 0.38, 0.88), sides=6)
    export_glb("chevalier_peste.glb", 2.36)


def build_samourai_braise():
    clear_scene()
    m_lacq = make_mat("armor_red", hex_rgb("#8c1818"), rough=0.26, metal=0.55)
    m_obs = make_mat("armor_obs", hex_rgb("#1c1a20"), rough=0.30, metal=0.68)
    m_gold = make_mat("gold", hex_rgb("#f0bc42"), rough=0.22, metal=0.80)
    m_fire = make_mat("glow_fire", hex_rgb("#ff6a1a"), rough=0.08, emit=hex_rgb("#ff4a00"), emit_str=4.2)

    mk_box("do_chest", 0.56, 0.38, 0.64, m_lacq, loc=(0, 0, 1.46), bevel=0.14)
    mk_robe("kusazuri", 0.34, 0.50, 0.54, 0.86, m_obs, folds=6, tatter=0.02)
    mk_sphere("kabuto", 0.24, m_obs, loc=(0, 0.02, 1.98))
    mk_box("oni_mask", 0.22, 0.16, 0.16, m_fire, loc=(0, 0.22, 1.92), bevel=0.25)
    # Croissant d'or du kabuto (kuwagata)
    for s in (-1, 1):
        mk_tube(f"kuwa_{s}", [((0, 0.22, 2.12), 0.032), ((s * 0.24, 0.24, 2.36), 0.028), ((s * 0.18, 0.22, 2.58), 0.010)], m_gold, seg=8)
        mk_box(f"sode_{s}", 0.14, 0.32, 0.36, m_lacq, loc=(s * 0.42, 0, 1.66), rot=(0, s * 0.28, 0), bevel=0.14)
        mk_limb(f"arm_{s}", (s * 0.40, 0, 1.60), (s * 0.46, 0.30, 1.06), 0.10, 0.085, m_obs)
        mk_limb(f"leg_{s}", (s * 0.20, 0, 0.92), (s * 0.22, 0, 0.10), 0.14, 0.12, m_obs)
        mk_box(f"foot_{s}", 0.16, 0.28, 0.10, m_lacq, loc=(s * 0.22, 0.08, 0.05), bevel=0.22)
    # Katana ardent
    mk_cyl("tsuba", 0.09, 0.09, 0.03, m_gold, loc=(0.46, 0.38, 1.08), rot=(1.1, 0, 0))
    mk_tube("katana", [((0.46, 0.40, 1.08), 0.028), ((0.46, 0.92, 1.32), 0.026), ((0.46, 1.48, 1.66), 0.008)], m_fire, seg=8)
    export_glb("samourai_braise.glb", 2.46)


def build_sphinx_sable():
    clear_scene()
    m_sand = make_mat("sand_lion", hex_rgb("#c99e56"), rough=0.72)
    m_gold = make_mat("gold", hex_rgb("#f0c044"), rough=0.22, metal=0.80)
    m_lapis = make_mat("armor_lapis", hex_rgb("#1c4498"), rough=0.28, metal=0.45)
    m_eye = make_mat("eye", hex_rgb("#5be0ff"), rough=0.08, emit=hex_rgb("#38d0ff"), emit_str=3.8)

    # Corps léonin majestueux + collier égyptien + coiffe némès + grandes ailes d'or
    mk_sphere("chest", 0.48, m_sand, loc=(0, 0.36, 0.96), scale=(0.95, 1.15, 0.96), sculpt=0.06)
    mk_sphere("rump", 0.42, m_sand, loc=(0, -0.46, 0.90), scale=(0.90, 1.10, 0.92))
    mk_cyl("collar", 0.44, 0.30, 0.24, m_lapis, loc=(0, 0.68, 1.24), rot=(0.45, 0, 0))
    mk_sphere("head", 0.26, m_sand, loc=(0, 0.86, 1.56))
    # Coiffe Némès dorée et lapis
    mk_box("nemes_top", 0.56, 0.44, 0.32, m_gold, loc=(0, 0.80, 1.68), bevel=0.26)
    for s in (-1, 1):
        mk_box(f"nemes_l_{s}", 0.16, 0.22, 0.56, m_lapis, loc=(s * 0.28, 0.84, 1.36), rot=(0, s * 0.12, 0), bevel=0.2)
        mk_sphere(f"eye_{s}", 0.036, m_eye, loc=(s * 0.09, 1.10, 1.58), sub=0)
        # Grandes ailes dorées déployées
        for f in range(5):
            mk_crystal(f"wing_{s}_{f}", 0.10, 1.05 - f * 0.12, m_gold if f % 2 == 0 else m_lapis,
                       loc=(s * (0.56 + f * 0.22), 0.16 - f * 0.12, 1.48 + (4 - f) * 0.12), rot=(-0.25, s * (0.85 + f * 0.14), 0), sides=4)
        # 4 pattes de lion
        for ly in (0.58, -0.52):
            mk_limb(f"leg_{s}_{ly}", (s * 0.30, ly, 0.86), (s * 0.32, ly + 0.08, 0.12), 0.14, 0.11, m_sand)
            mk_sphere(f"paw_{s}_{ly}", 0.14, m_gold, loc=(s * 0.32, ly + 0.14, 0.08), scale=(0.95, 1.3, 0.55))
    mk_tube("tail", [((0, -0.82, 0.92), 0.06), ((0, -1.24, 0.72), 0.045), ((0, -1.52, 0.96), 0.07)], m_gold, seg=10)
    export_glb("sphinx_sable.glb", 2.25)


def build_arachne_cristal():
    clear_scene()
    m_obs = make_mat("obs", hex_rgb("#1c1826"), rough=0.22, metal=0.68)
    m_crys = make_mat("crys_am", hex_rgb("#a844ff"), rough=0.12, metal=0.20, emit=hex_rgb("#8822ee"), emit_str=1.2)
    m_eye = make_mat("eye", hex_rgb("#ff2a55"), rough=0.08, emit=hex_rgb("#ff1a44"), emit_str=4.2)

    # Céphalothorax en obsidienne + abdomen en cristal améthyste géant
    mk_sphere("ceph", 0.38, m_obs, loc=(0, 0.42, 0.86), scale=(1.05, 1.25, 0.82))
    mk_crystal("abdomen", 0.62, 1.35, m_crys, loc=(0, -0.58, 1.08), rot=(-1.28, 0, 0), sides=8)
    for i in range(4):
        mk_crystal(f"asp_{i}", 0.14, 0.44, m_crys, loc=((i - 1.5) * 0.22, -0.52 - (i % 2) * 0.2, 1.54), rot=(-0.4, (i - 1.5) * 0.35, 0), sides=5)
    # 6 yeux cramoisis + chélicères
    for s in (-1, 1):
        for ex, ez in [(0.08, 0.96), (0.17, 0.92), (0.12, 0.86)]:
            mk_sphere(f"eye_{s}_{ex}", 0.038, m_eye, loc=(s * ex, 0.86, ez), sub=0)
        mk_crystal(f"fang_{s}", 0.055, 0.28, m_obs, loc=(s * 0.14, 0.88, 0.72), rot=(2.4, s * 0.2, 0), sides=5)
        # 8 pattes articulées d'araignée géante
        for li in range(4):
            y0 = 0.56 - li * 0.24
            knee = Vector((s * (0.92 + (1 if li in (1, 2) else -0.1) * 0.2), y0 + (0.3 - li * 0.2), 1.48))
            foot = Vector((s * (1.28 + (1 if li in (1, 2) else -0.1) * 0.22), y0 + (0.45 - li * 0.3), 0.04))
            mk_limb(f"l1_{s}_{li}", (s * 0.32, y0, 0.84), knee, 0.075, 0.058, m_obs)
            mk_limb(f"l2_{s}_{li}", knee, foot, 0.058, 0.024, m_obs)
            mk_sphere(f"kn_{s}_{li}", 0.075, m_crys, loc=knee, sub=0)
    export_glb("arachne_cristal.glb", 1.72)


def build_esprit_cerisier():
    clear_scene()
    m_bark = make_mat("wood_w", hex_rgb("#e8dfd4"), rough=0.72)
    m_pink = make_mat("sakura_p", hex_rgb("#ff8fab"), rough=0.58, emit=hex_rgb("#ff5d8f"), emit_str=0.55)
    m_glow = make_mat("glow_sak", hex_rgb("#ffc8dd"), rough=0.10, emit=hex_rgb("#ff70a6"), emit_str=3.4)

    # Dryade flottante en bois blanc sculpté + couronne de rameaux fleuris
    mk_robe("dress", 0.20, 0.54, 1.34, 0.74, m_bark, folds=10, tatter=0.14, seed=3.0)
    mk_cyl("torso", 0.17, 0.22, 0.52, m_bark, loc=(0, 0, 1.54), bulge=0.10)
    mk_sphere("head", 0.19, m_bark, loc=(0, 0.02, 1.98))
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.028, m_glow, loc=(s * 0.06, 0.19, 2.00), sub=0)
        # Rameaux fleuris en couronne
        bpts = [((s * 0.12, 0, 2.12), 0.036), ((s * 0.42, -0.06, 2.42), 0.026), ((s * 0.72, -0.10, 2.52), 0.014)]
        mk_tube(f"br_{s}", bpts, m_bark, seg=10)
        for k, (fx, fy, fz, fr) in enumerate([(0.34, 0.0, 2.38, 0.16), (0.56, -0.06, 2.50, 0.18), (0.74, -0.08, 2.48, 0.14), (0.20, 0.06, 2.26, 0.13)]):
            mk_sphere(f"blos_{s}_{k}", fr, m_pink, loc=(s * fx, fy, fz), sculpt=0.18)
        mk_limb(f"arm_{s}", (s * 0.24, 0, 1.66), (s * 0.52, 0.24, 1.38), 0.065, 0.048, m_bark)
        # Éventail de pétales lumineux
        mk_box(f"fan_{s}", 0.34, 0.04, 0.28, m_glow, loc=(s * 0.62, 0.32, 1.34), rot=(0, s * 0.3, 0), bevel=0.25)
    export_glb("esprit_cerisier.glb", 2.44)


def build_minotaure_forge():
    clear_scene()
    m_hide = make_mat("fur_bull", hex_rgb("#4a2c20"), rough=0.84)
    m_iron = make_mat("steel_dk", hex_rgb("#2c2a30"), rough=0.30, metal=0.76)
    m_gold = make_mat("gold", hex_rgb("#f0b838"), rough=0.22, metal=0.80)
    m_lava = make_mat("glow_lava", hex_rgb("#ff5a14"), rough=0.10, emit=hex_rgb("#ff3b00"), emit_str=4.0)
    m_horn = make_mat("bone_horn", hex_rgb("#e6dcc6"), rough=0.34)

    mk_sphere("chest", 0.58, m_hide, loc=(0, 0.04, 1.62), scale=(1.18, 0.90, 1.05), sculpt=0.08)
    mk_cyl("waist", 0.38, 0.44, 0.44, m_iron, loc=(0, 0, 1.08))
    mk_robe("kilt", 0.42, 0.52, 0.50, 0.78, m_iron, folds=6, tatter=0.04)
    # Tête de taureau massive + longues cornes + anneau nasal d'or
    mk_sphere("head", 0.28, m_hide, loc=(0, 0.32, 2.08), scale=(0.95, 1.25, 0.96))
    mk_box("muzzle", 0.26, 0.26, 0.20, m_hide, loc=(0, 0.58, 1.98), bevel=0.35)
    mk_cyl("nose_ring", 0.075, 0.075, 0.025, m_gold, loc=(0, 0.72, 1.92), rot=(math.pi / 2, 0, 0), sub=0)
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.036, m_lava, loc=(s * 0.12, 0.54, 2.12), sub=0)
        mk_tube(f"horn_{s}", [((s * 0.22, 0.32, 2.22), 0.085), ((s * 0.56, 0.38, 2.34), 0.060), ((s * 0.68, 0.58, 2.66), 0.015)], m_horn, seg=12)
        mk_sphere(f"pauld_{s}", 0.28, m_iron, loc=(s * 0.62, 0, 1.80))
        mk_limb(f"arm_{s}", (s * 0.62, 0, 1.72), (s * 0.72, 0.28, 0.84), 0.19, 0.15, m_hide)
        mk_limb(f"leg_{s}", (s * 0.28, 0, 0.92), (s * 0.32, 0, 0.12), 0.20, 0.16, m_hide)
        mk_cyl(f"hoof_{s}", 0.16, 0.14, 0.14, m_iron, loc=(s * 0.32, 0.06, 0.07))
    # Grande hache double de magma
    mk_limb("axe_h", (0.72, 0.28, 0.24), (0.76, 0.56, 2.12), 0.045, 0.048, m_iron)
    for s in (-1, 1):
        mk_box(f"blade_{s}", 0.06, 0.42, 0.54, m_lava, loc=(0.76, 0.56 + s * 0.24, 1.86), bevel=0.22, arch_y=0.06)
    export_glb("minotaure_forge.glb", 2.82)


def build_valkyrie_glace():
    clear_scene()
    m_silver = make_mat("steel_silv", hex_rgb("#c8d6e5"), rough=0.20, metal=0.82)
    m_blue = make_mat("cloth_blue", hex_rgb("#1e4e79"), rough=0.72)
    m_ice = make_mat("ice_wing", hex_rgb("#88e0ff"), rough=0.14, metal=0.16, emit=hex_rgb("#38c4ff"), emit_str=0.8)
    m_glow = make_mat("glow_valk", hex_rgb("#d0f8ff"), rough=0.06, emit=hex_rgb("#66e0ff"), emit_str=3.8)

    mk_cyl("cuirass", 0.21, 0.28, 0.58, m_silver, loc=(0, 0, 1.48), bulge=0.12)
    mk_robe("skirt", 0.26, 0.50, 0.92, 0.72, m_blue, folds=10, tatter=0.03)
    mk_sphere("helm", 0.21, m_silver, loc=(0, 0.02, 1.96))
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.028, m_glow, loc=(s * 0.065, 0.21, 1.96), sub=0)
        # Ailes de casque
        mk_crystal(f"hw_{s}", 0.055, 0.34, m_ice, loc=(s * 0.24, -0.02, 2.12), rot=(-0.2, s * 0.65, 0), sides=4)
        # Grandes ailes de plumes de glace déployées
        for f in range(6):
            mk_crystal(f"wing_{s}_{f}", 0.095, 1.18 - f * 0.12, m_ice if f % 2 == 0 else m_silver,
                       loc=(s * (0.48 + f * 0.22), -0.22 - f * 0.08, 1.72 + (5 - f) * 0.11), rot=(-0.22, s * (0.82 + f * 0.14), 0), sides=4)
        mk_limb(f"arm_{s}", (s * 0.32, 0, 1.64), (s * 0.44, 0.28, 1.14), 0.085, 0.068, m_silver)
        mk_limb(f"leg_{s}", (s * 0.15, 0, 0.88), (s * 0.16, 0, 0.08), 0.11, 0.09, m_silver)
    # Lance boréale + bouclier runique
    mk_limb("spear", (0.46, -0.10, 0.32), (0.48, 0.72, 2.38), 0.030, 0.028, m_silver)
    mk_crystal("spear_tip", 0.075, 0.42, m_glow, loc=(0.48, 0.80, 2.56), rot=(0.35, 0, 0), sides=6)
    mk_cyl("shield", 0.38, 0.38, 0.07, m_silver, loc=(-0.48, 0.34, 1.18), rot=(math.pi / 2, 0, 0.3))
    mk_sphere("sh_gem", 0.11, m_glow, loc=(-0.50, 0.38, 1.18), sub=0)
    export_glb("valkyrie_glace.glb", 2.48)


LOT_A = [build_forban, build_harpon, build_sarn, build_crocodile, build_corsaire_corail, build_meduse_abyssale, build_automate_horloge]
LOT_B = [build_chevalier_peste, build_samourai_braise, build_sphinx_sable, build_arachne_cristal, build_esprit_cerisier, build_minotaure_forge, build_valkyrie_glace]

lot = "ALL"
if "--" in sys.argv:
    args = sys.argv[sys.argv.index("--") + 1:]
    if args:
        lot = args[0].upper()

for fn in (LOT_A if lot == "A" else (LOT_B if lot == "B" else LOT_A + LOT_B)):
    fn()
print(f"DONE PLAGE+10 LOT {lot}!")
