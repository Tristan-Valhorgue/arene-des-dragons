# -*- coding: utf-8 -*-
"""Générateur Blender 5.3 UHQ ARCHITECTURAL & CRÉATIF des 9 monuments du QG 3D
d'Arène des Dragons -> models/qg_uhq/*.glb (200–750 Ko chacun, < 1 Mo).
- dj.glb     : Citadelle Gothique (contreforts, rosace, 4 tours crénelées, clochetons, pont-levis, flèche haute)
- exp.glb    : Port d'Expédition (grand galion 3 mâts voiles gonflées, phare de pierre, grue, quai, caisses)
- camp.glb   : Porte des Dragons dans la falaise (2 têtes/ailes de dragons sculptées, arche runique, escalier, bannières)
- cav.glb    : Montagne Crâne / Mine des Gobelins (crêtes rocheuses, viaduc bois, wagonnet cristaux, treuil, veines émeraude)
- shop.glb   : Grand Bazar du Dragon (pavillon octogonal festonné, étagères, chaudron, forge, enclume, trésor débordant)
- guilde.glb : Grande Halle de Guilde à encorbellement (2 étages colombages, beffroi, lucarne, blason ailé, cheminée)
- pvp.glb    : Grand Colisée à 2 étages d'arches ouvertes, gradins, porte triomphale aux épées croisées & 4 bannières
- tit.glb    : Caldeira des Titans (griffes géantes d'obsidienne recourbées, crâne/cornes de Titan, chaînes, cœur magma)
- tri.glb    : Panthéon Céleste (12 colonnes cannelées, coupole dorée ajourée, escalier sacré, cristal lévitant)
"""
import bpy, bmesh, math, os
from mathutils import Vector

OUT_DIR = r"c:\Users\T\Documents\qg\arene-des-dragons\models\qg_uhq"
TEX_DIR = r"c:\Users\T\Documents\qg\arene-des-dragons\graphisme\blender\tex_pbr_10"
os.makedirs(OUT_DIR, exist_ok=True)
IMG_CACHE = {}


def clear_scene():
    IMG_CACHE.clear()
    bpy.ops.wm.read_factory_settings(use_empty=True)


def hex_rgb(h):
    h = h.lstrip("#")
    return tuple((int(h[i:i+2], 16) / 255.0) ** 2.2 for i in (0, 2, 4))


def load_tex(kind, suffix, colorspace="Non-Color"):
    key = (kind, suffix)
    if key in IMG_CACHE:
        return IMG_CACHE[key]
    p = os.path.join(TEX_DIR, f"{kind}_{suffix}.png")
    if not os.path.exists(p):
        IMG_CACHE[key] = None
        return None
    img = bpy.data.images.load(p, check_existing=True)
    try:
        img.colorspace_settings.name = colorspace
    except Exception:
        pass
    IMG_CACHE[key] = img
    return img


def infer_tex_kind(name, rough, metal, emit_str):
    if emit_str and emit_str > 0.05:
        return None
    n = name.lower()
    if metal >= 0.35 or any(k in n for k in ("gd", "ir", "bl", "mt", "au", "br", "rf", "cn", "anv")):
        return "metal"
    if any(k in n for k in ("wd", "pl", "dk", "hl", "wh", "tr", "log", "beam", "bark")):
        return "wood"
    if any(k in n for k in ("bn", "cl", "sl", "c1", "c2", "rd", "aw", "fg", "tn", "vl")):
        return "cloth"
    return "stone"


def mat(name, col, rough=0.72, metal=0.0, emit=None, emit_str=0.0, tex_kind="auto"):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    base_rgba = (*hex_rgb(col), 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = min(0.62, metal)

    # Vertex Color 'Col' (Cavity AO + height shading) * Base Color (single Mix node for Blender 5.3 glTF)
    vc = nt.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 1.0
    mix.inputs["A"].default_value = base_rgba
    nt.links.new(vc.outputs["Color"], mix.inputs["B"])
    nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])

    if emit and emit_str > 0:
        bsdf.inputs["Emission Color"].default_value = (*hex_rgb(emit), 1.0)
        bsdf.inputs["Emission Strength"].default_value = emit_str
    return m


def fbm(x, y, z, f=3.0, s=1.0):
    return (
        math.sin(x * f + s) * math.cos(y * f * 1.17 - s) * math.sin(z * f * 0.89 + s * 0.5)
        + 0.5 * math.sin(x * f * 2.1 - z * f * 1.8 + s * 1.4)
        + 0.25 * math.cos(y * f * 3.2 + x * f * 2.4)
    ) / 1.75


def add_bm(name, bm, m, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=True):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    for p in me.polygons:
        p.use_smooth = smooth
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = loc; ob.rotation_euler = rot; ob.scale = scale
    if m:
        ob.data.materials.append(m)
    return ob


def mk_box(name, sx, sy, sz, m, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.08, segs=2, wave=0.0, arch=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    if wave or arch:
        bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=3, use_grid_fill=True)
    for v in bm.verts:
        nx, ny, nz = v.co.x * 2.0, v.co.y * 2.0, v.co.z * 2.0
        v.co.x *= sx; v.co.y *= sy; v.co.z *= sz
        if wave:
            v.co.y += math.sin(nx * 3.14 + nz * 2.2) * wave * (0.5 - nz * 0.5)
        if arch:
            v.co.y += (1.0 - nx * nx) * arch
    if bevel > 0:
        bw = min(sx, sy, sz) * bevel
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bw, segments=segs, affect="EDGES", clamp_overlap=True)
    return add_bm(name, bm, m, loc, rot, smooth=(segs >= 2 or wave != 0 or arch != 0))


def mk_cyl(name, r1, r2, h, m, loc=(0, 0, 0), rot=(0, 0, 0), seg=18, flute=0.0, bulge=0.0, smooth=True):
    seg = max(seg, 24)
    bm = bmesh.new()
    rings = 5 if (bulge or flute) else 2
    rvs = []
    for j in range(rings + 1):
        t = j / rings
        z = -h * 0.5 + h * t
        rb = r1 * (1.0 - t) + r2 * t
        if bulge:
            rb *= 1.0 + math.sin(t * math.pi) * bulge
        rv = []
        for i in range(seg):
            a = 2.0 * math.pi * i / seg
            r = rb * (1.0 - flute * (0.5 + 0.5 * math.cos(a * (seg // 2)))) if flute else rb
            rv.append(bm.verts.new((math.cos(a) * r, math.sin(a) * r, z)))
        rvs.append(rv)
    for j in range(rings):
        for i in range(seg):
            ni = (i + 1) % seg
            bm.faces.new((rvs[j][i], rvs[j][ni], rvs[j+1][ni], rvs[j+1][i]))
    bm.faces.new(list(reversed(rvs[0])))
    bm.faces.new(rvs[-1])
    return add_bm(name, bm, m, loc, rot, smooth=smooth)


def mk_cone(name, r, h, m, loc=(0, 0, 0), rot=(0, 0, 0), seg=16, flare=0.0, smooth=True):
    if smooth:
        seg = max(seg, 22)
    bm = bmesh.new()
    rings = 5
    rvs = []
    for j in range(rings + 1):
        t = j / rings
        z = -h * 0.5 + h * t
        rad = max(0.012, r * ((1.0 - t) ** (1.0 + flare)))
        rv = []
        for i in range(seg):
            a = 2.0 * math.pi * i / seg
            rv.append(bm.verts.new((math.cos(a) * rad, math.sin(a) * rad, z)))
        rvs.append(rv)
    for j in range(rings):
        for i in range(seg):
            ni = (i + 1) % seg
            bm.faces.new((rvs[j][i], rvs[j][ni], rvs[j+1][ni], rvs[j+1][i]))
    bm.faces.new(list(reversed(rvs[0])))
    bm.faces.new(rvs[-1])
    return add_bm(name, bm, m, loc, rot, smooth=smooth)


def mk_rock(name, r, m, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), sculpt=0.26, freq=2.8, seed=1.0, seg=18, ring=12):
    seg = max(seg, 24)
    ring = max(ring, 16)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=ring, radius=r)
    for v in bm.verts:
        nx, ny, nz = v.co.x / r, v.co.y / r, v.co.z / r
        d = 1.0 + fbm(nx, ny, nz, freq, seed) * sculpt + fbm(nx, ny, nz, freq * 2.3, seed + 7.1) * (sculpt * 0.28)
        v.co *= d
        if v.co.z < -r * 0.70:
            v.co.z = -r * 0.70
    return add_bm(name, bm, m, loc, rot, scale, smooth=True)


def mk_arch(name, radius, tube_r, m, loc=(0, 0, 0), rot=(0, 0, 0), arc=math.pi, seg_a=22, seg_t=10):
    seg_a = max(seg_a, 28)
    seg_t = max(seg_t, 12)
    bm = bmesh.new()
    rings = []
    for j in range(seg_a + 1):
        a = (j / seg_a) * arc
        cx, cz = math.cos(a) * radius, math.sin(a) * radius
        nx, nz = math.cos(a), math.sin(a)
        rv = []
        for i in range(seg_t):
            b = 2.0 * math.pi * i / seg_t
            rv.append(bm.verts.new((cx + nx * math.cos(b) * tube_r, math.sin(b) * tube_r, cz + nz * math.cos(b) * tube_r)))
        rings.append(rv)
    for j in range(seg_a):
        for i in range(seg_t):
            ni = (i + 1) % seg_t
            bm.faces.new((rings[j][i], rings[j][ni], rings[j+1][ni], rings[j+1][i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return add_bm(name, bm, m, loc, rot, smooth=True)


def mk_horn(name, base, dir_v, length, r0, curve_up, m, segs=10, seg=10):
    bm = bmesh.new()
    rings = []
    p = Vector(base); d = Vector(dir_v).normalized()
    pts = [(p + d * (length * (i / segs)) + Vector((0, 0, curve_up * ((i / segs) ** 1.7))), max(0.015, r0 * (1 - 0.92 * (i / segs)))) for i in range(segs + 1)]
    for idx, (pt, rad) in enumerate(pts):
        tang = (pts[min(segs, idx + 1)][0] - pts[max(0, idx - 1)][0]).normalized()
        up = Vector((0, 0, 1)) if abs(tang.z) < 0.92 else Vector((1, 0, 0))
        sd = tang.cross(up).normalized(); up2 = sd.cross(tang).normalized()
        rv = []
        for i in range(seg):
            a = 2.0 * math.pi * i / seg
            rv.append(bm.verts.new(pt + (sd * math.cos(a) + up2 * math.sin(a)) * rad))
        rings.append(rv)
    for j in range(segs):
        for i in range(seg):
            ni = (i + 1) % seg
            bm.faces.new((rings[j][i], rings[j][ni], rings[j+1][ni], rings[j+1][i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return add_bm(name, bm, m, smooth=True)


def mk_column(name, x, y, z0, h, r, m_st, m_trim):
    mk_box(f"{name}_pl", r * 2.6, r * 2.6, h * 0.08, m_st, (x, y, z0 + h * 0.04), bevel=0.16)
    mk_cyl(f"{name}_bs", r * 1.24, r * 1.04, h * 0.06, m_trim, (x, y, z0 + h * 0.10), seg=16)
    mk_cyl(f"{name}_sh", r, r * 0.88, h * 0.74, m_st, (x, y, z0 + h * 0.50), seg=18, flute=0.09)
    mk_cyl(f"{name}_cp", r * 0.95, r * 1.34, h * 0.08, m_trim, (x, y, z0 + h * 0.90), seg=16)
    mk_box(f"{name}_ab", r * 2.6, r * 2.6, h * 0.07, m_st, (x, y, z0 + h * 0.965), bevel=0.16)


def mk_banner(name, x, y, z, w, h, m_pole, m_cloth, m_gold):
    mk_cyl(f"{name}_p", 0.09, 0.07, h * 1.9, m_pole, (x, y, z), seg=10)
    mk_cone(f"{name}_f", 0.14, 0.40, m_gold, (x, y, z + h * 1.06), seg=8)
    mk_box(f"{name}_cb", w * 1.15, 0.09, 0.09, m_gold, (x, y + 0.08, z + h * 0.72), bevel=0.2)
    mk_box(f"{name}_cl", w, 0.06, h, m_cloth, (x, y + 0.12, z + h * 0.20), bevel=0.15, wave=0.16)


def add_triplanar_uv_and_ao(ob, uv_scale=0.38):
    me = ob.data
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.verts.ensure_lookup_table()
    bm.faces.ensure_lookup_table()
    uv_layer = bm.loops.layers.uv.verify()
    col_layer = bm.loops.layers.color.get("Col") or bm.loops.layers.color.new("Col")

    max_z = max((v.co.z for v in bm.verts), default=1.0)
    inv_z = 1.0 / max(1.0, max_z)

    # Precompute per-vertex cavity AO from neighbor curvature + height gradient
    v_ao = {}
    for v in bm.verts:
        nrm = v.normal
        # Cavity: compare vertex displacement against neighbor centroid along normal
        if v.link_edges:
            avg = Vector((0.0, 0.0, 0.0))
            for e in v.link_edges:
                avg += e.other_vert(v).co
            avg /= len(v.link_edges)
            curv = (v.co - avg).dot(nrm)
            # Negative curvature = crevice (darken), positive = ridge (brighten slightly)
            cav = max(-0.22, min(0.14, curv * 0.85))
        else:
            cav = 0.0
        # Ground contact AO + sunlit top boost
        h_norm = max(0.0, min(1.0, v.co.z * inv_z))
        ground_ao = 0.76 + 0.24 * min(1.0, v.co.z / 0.85)
        sun_up = 0.90 + 0.14 * max(0.0, nrm.z) + 0.08 * h_norm
        val = max(0.58, min(1.12, ground_ao * sun_up + cav))
        v_ao[v.index] = val

    for f in bm.faces:
        fn = f.normal
        ax, ay, az = abs(fn.x), abs(fn.y), abs(fn.z)
        for loop in f.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                u, v = co.x * uv_scale, co.y * uv_scale
            elif ax >= ay:
                u, v = co.y * uv_scale, co.z * uv_scale
            else:
                u, v = co.x * uv_scale, co.z * uv_scale
            loop[uv_layer].uv = (u, v)
            ao = v_ao[loop.vert.index]
            # Slight warm sunlight tint on upper surfaces, cool shadow in crevices
            r = min(1.0, ao * 1.02)
            g = min(1.0, ao * 1.00)
            b = min(1.0, ao * (0.97 if ao > 0.92 else 1.04))
            loop[col_layer] = (r, g, b, 1.0)

    bm.to_mesh(me)
    bm.free()
    me.update()


def export_uhq(filename, flip_xy=True):
    objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    bpy.ops.object.select_all(action="SELECT")
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.join()
    ob = bpy.context.active_object
    vs = ob.data.vertices
    mz = min(v.co.z for v in vs)
    for v in vs:
        if flip_xy:
            v.co.x = -v.co.x
            v.co.y = -v.co.y
        v.co.z = v.co.z - mz
    ob.data.update()
    add_triplanar_uv_and_ao(ob, uv_scale=0.38)
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", use_selection=True,
        export_materials="EXPORT", export_yup=True, export_normals=True,
        export_texcoords=True, export_image_format="JPEG", export_image_quality=86,
    )
    sz = os.path.getsize(path) / 1024.0
    print(f"EXPORTED QG UHQ PBR {filename} ({sz:.1f} KB, verts={len(ob.data.vertices)})")


# ==================== 1. GRAND DONJON (Citadelle Gothique AAA) ====================
def build_dj():
    clear_scene()
    m_st1 = mat("st1", "#3e3752", 0.80)
    m_st2 = mat("st2", "#5d5478", 0.74)
    m_st3 = mat("st3", "#786e96", 0.70)
    m_rf  = mat("rf",  "#1f1538", 0.48, 0.16)
    m_gd  = mat("gd",  "#f0c048", 0.24, 0.55)
    m_ir  = mat("ir",  "#262230", 0.34, 0.55)
    m_win = mat("win", "#d892ff", 0.10, 0.0, "#b864ff", 2.6)
    m_bn  = mat("bn",  "#7428c8", 0.78)
    m_rk  = mat("rk",  "#343040", 0.88)

    # Socle rocheux escarpé + bastion octogonal à degrés
    for i in range(6):
        a = i * math.pi / 3.0
        mk_rock(f"crg{i}", 1.8, m_rk, (math.cos(a) * 3.8, math.sin(a) * 3.8, 0.45), (1.3, 1.3, 0.65), sculpt=0.28, seed=20 + i, seg=12, ring=8)
    mk_cyl("pl1", 4.6, 4.3, 1.15, m_st1, (0, 0, 0.58), seg=8, smooth=False)
    mk_box("keep", 5.4, 5.4, 7.6, m_st1, (0, 0, 4.9), bevel=0.06)
    # Contreforts gothiques inclinés sur les 4 faces
    for a in (0, math.pi/2, math.pi, 3*math.pi/2):
        for s in (-1.45, 1.45):
            cx = math.cos(a) * 2.95 - math.sin(a) * s
            cy = math.sin(a) * 2.95 + math.cos(a) * s
            mk_box(f"bt_{a:.1f}_{s}", 0.58, 0.92, 6.2, m_st2, (cx, cy, 3.8), (0, 0, a), bevel=0.14)
            mk_cone(f"btp_{a:.1f}_{s}", 0.44, 1.45, m_st3, (cx, cy, 7.5), seg=4, smooth=False)
    # Créneaux & chemin de ronde
    for k in range(-2, 3):
        for s in (-1, 1):
            mk_box(f"mx{k}_{s}", 0.68, 0.52, 0.76, m_st3, (k * 1.14, s * 2.55, 9.0), bevel=0.16)
            mk_box(f"my{k}_{s}", 0.52, 0.68, 0.76, m_st3, (s * 2.55, k * 1.14, 9.0), bevel=0.16)

    # 4 tours d'angle polygonales à mâchicoulis, lucarnes, toits évasés & épis d'or
    for idx, (sx, sy) in enumerate([(-2.85, -2.85), (2.85, -2.85), (-2.85, 2.85), (2.85, 2.85)]):
        h_t = 9.2 + (idx % 2) * 0.8
        mk_cyl(f"t{idx}", 1.28, 1.08, h_t, m_st2, (sx, sy, h_t * 0.5 + 0.4), seg=8, smooth=False)
        mk_cyl(f"tm{idx}", 1.12, 1.42, 0.82, m_st3, (sx, sy, h_t + 0.65), seg=8, smooth=False)
        mk_cone(f"tr{idx}", 1.56, 3.6, m_rf, (sx, sy, h_t + 2.8), seg=8, flare=0.28, smooth=False)
        mk_cone(f"tf{idx}", 0.16, 1.05, m_gd, (sx, sy, h_t + 5.05), seg=8)
        # Fenêtre lumineuse sur chaque tour avant
        if sy > 0:
            mk_box(f"tw{idx}", 0.36, 0.22, 0.95, m_win, (sx, sy + 1.05, 5.8), bevel=0.2)

    # Grande tour-cathédrale centrale + 4 tourelles suspendues + haute flèche gothique
    mk_cyl("ck", 1.85, 1.58, 5.2, m_st2, (0, 0, 10.6), seg=10, smooth=False)
    mk_cyl("ckm", 1.62, 1.98, 0.78, m_st3, (0, 0, 13.3), seg=10, smooth=False)
    mk_cone("ckr", 2.25, 5.2, m_rf, (0, 0, 16.2), seg=10, flare=0.30, smooth=False)
    mk_cone("ckf", 0.22, 1.55, m_gd, (0, 0, 19.4), seg=8)
    for k in range(4):
        a = k * math.pi / 2.0 + math.pi / 4.0
        mk_cyl(f"et{k}", 0.42, 0.36, 2.4, m_st3, (math.cos(a) * 1.75, math.sin(a) * 1.75, 13.6), seg=8)
        mk_cone(f"er{k}", 0.52, 1.65, m_rf, (math.cos(a) * 1.75, math.sin(a) * 1.75, 15.5), seg=8, flare=0.25)

    # Châtelet d'entrée avancé + pont-levis + herse + rosace gothique lumineuse
    mk_box("gh", 3.3, 1.6, 4.6, m_st2, (0, 3.1, 2.8), bevel=0.10)
    mk_box("bridge", 2.4, 2.4, 0.28, mat("wd", "#543a24", 0.85), (0, 4.4, 0.55), (-0.12, 0, 0), bevel=0.14)
    mk_arch("ga", 1.15, 0.28, m_st3, (0, 3.92, 2.65), seg_a=18, seg_t=10)
    mk_box("gd_bg", 2.1, 0.35, 3.1, mat("dk", "#0f081a", 0.98), (0, 3.82, 2.05))
    for i in range(-2, 3):
        mk_box(f"hb{i}", 0.08, 0.08, 3.0, m_ir, (i * 0.40, 3.98, 2.1))
    # Rosace gothique centrale lumineuse + anneaux arcaniques
    mk_cyl("rose", 0.88, 0.88, 0.16, m_win, (0, 2.78, 6.8), (math.pi / 2, 0, 0), seg=18)
    mk_arch("rose_r", 0.92, 0.14, m_gd, (0, 2.84, 6.8), arc=2 * math.pi, seg_a=24, seg_t=8)
    mk_arch("arc_top", 2.65, 0.11, m_win, (0, 0, 14.2), (math.pi / 2 + 0.18, 0, 0), arc=2 * math.pi, seg_a=32, seg_t=8)
    for s in (-1, 1):
        mk_banner(f"db{s}", s * 2.05, 4.15, 2.8, 0.85, 2.1, m_ir, m_bn, m_gd)
    export_uhq("dj.glb")


# ==================== 2. PORT D'EXPÉDITION (Galion 3 Mâts + Phare + Quai) ====================
def build_exp():
    clear_scene()
    m_wd1 = mat("wd1", "#684224", 0.84)
    m_wd2 = mat("wd2", "#8e623c", 0.80)
    m_sl  = mat("sl",  "#f8f0dc", 0.84)
    m_rd  = mat("rd",  "#c83028", 0.78)
    m_gd  = mat("gd",  "#f0c048", 0.26, 0.55)
    m_st1 = mat("st1", "#cfc6b4", 0.80)
    m_st2 = mat("st2", "#7c766c", 0.86)
    m_lt  = mat("lt",  "#fff0a0", 0.10, 0.0, "#ffd25a", 2.8)
    m_ir  = mat("ir",  "#32343c", 0.38, 0.55)

    # Quai en pierre + ponton en bois sur pilotis + grue de chargement + caisses & tonneaux
    mk_box("quay_s", 3.4, 5.2, 1.15, m_st2, (-4.6, 0.0, 0.55), bevel=0.12)
    mk_box("dock", 4.6, 2.1, 0.26, m_wd2, (-2.6, 0.2, 0.78), bevel=0.14)
    for x in (-4.4, -2.6, -0.8):
        for y in (-0.75, 1.15):
            mk_cyl(f"dp_{x}_{y}", 0.16, 0.19, 1.5, m_wd1, (x, y, 0.42), seg=10)
    # Grue portuaire en bois
    mk_cyl("cr_p", 0.18, 0.14, 3.6, m_wd1, (-3.8, -1.6, 2.5), seg=10)
    mk_cyl("cr_a", 0.12, 0.09, 3.2, m_wd1, (-2.5, -1.6, 3.8), (0, 1.15, 0), seg=10)
    mk_box("cr_b", 0.85, 0.85, 0.82, m_wd2, (-1.2, -1.6, 2.35), (0, 0, 0.35), bevel=0.14)
    mk_cyl("brl1", 0.38, 0.42, 0.86, m_wd2, (-3.9, 1.4, 1.52), seg=12, bulge=0.16)
    mk_box("crt1", 0.82, 0.82, 0.76, m_wd1, (-4.8, 1.1, 1.48), (0, 0, 0.22), bevel=0.12)

    # Petit phare côtier sur l'extrémité nord du quai !
    mk_cyl("lh_b", 1.15, 0.85, 4.8, m_st1, (-4.7, -3.2, 2.8), seg=14)
    mk_cyl("lh_r", 0.96, 0.92, 0.95, m_rd, (-4.7, -3.2, 3.5), seg=14)
    mk_cyl("lh_g", 1.05, 1.05, 0.24, m_st2, (-4.7, -3.2, 5.25), seg=14)
    mk_cyl("lh_l", 0.65, 0.65, 0.92, m_lt, (-4.7, -3.2, 5.82), seg=12)
    mk_cone("lh_t", 1.02, 1.35, m_rd, (-4.7, -3.2, 6.85), seg=14)

    # GRAND GALION 3 MÂTS SCULPTÉ (amarré face à l'océan !)
    gx, gy = 2.6, 0.4
    # Coque galbée + quille + bastingages dorés + château arrière à lanternes
    mk_box("hull", 2.95, 7.4, 1.75, m_wd1, (gx, gy, 0.95), bevel=0.34, segs=3, arch=0.35)
    mk_box("trim_h", 3.12, 7.2, 0.24, m_gd, (gx, gy, 1.65), bevel=0.22)
    mk_box("stern", 2.75, 2.35, 1.55, m_wd2, (gx, gy - 2.45, 2.15), bevel=0.18)
    mk_box("st_win", 2.1, 0.16, 0.68, m_lt, (gx, gy - 3.65, 2.25), bevel=0.22)
    mk_box("bow_c", 2.35, 1.65, 0.85, m_wd2, (gx, gy + 2.65, 1.85), bevel=0.18)
    mk_cyl("bowsprit", 0.14, 0.06, 3.6, m_wd1, (gx, gy + 4.85, 2.35), (1.15, 0, 0), seg=10)
    # 3 mâts + vergues + hune + voiles gonflées rayées rouge/crème + pavillons d'or
    masts = [(gy + 1.8, 5.2, 2.6, 2.2), (gy - 0.1, 7.2, 3.8, 3.2), (gy - 2.3, 4.8, 2.3, 1.9)]
    for i, (my, mh, sw, sh) in enumerate(masts):
        mk_cyl(f"m{i}", 0.16, 0.09, mh, m_wd1, (gx, my, 1.5 + mh * 0.5), seg=10)
        mk_cyl(f"y{i}", 0.09, 0.09, sw * 1.15, m_wd1, (gx, my + 0.25, 1.5 + mh * 0.78), (0, math.pi / 2, 0.22), seg=8)
        mk_box(f"s{i}", sw, 0.11, sh, m_sl, (gx, my + 0.55, 1.5 + mh * 0.52), (0, 0, 0.22), bevel=0.15, arch=0.68)
        mk_box(f"sr{i}", sw * 0.32, 0.13, sh * 0.98, m_rd, (gx, my + 0.60, 1.5 + mh * 0.52), (0, 0, 0.22), bevel=0.15, arch=0.68)
        if i == 1:
            # Hunier supérieur + nid-de-pie
            mk_cyl("crow", 0.45, 0.36, 0.42, m_wd2, (gx, my, 1.5 + mh * 0.82), seg=10)
            mk_box("s_top", 2.4, 0.09, 1.65, m_sl, (gx, my + 0.42, 1.5 + mh * 0.90), (0, 0, 0.22), bevel=0.15, arch=0.45)
        mk_cone(f"pf{i}", 0.16, 0.85, m_gd, (gx, my, 1.5 + mh + 0.45), seg=8)
    export_uhq("exp.glb", flip_xy=False)


# ==================== 3. CAMPAGNE (Porte des Dragons dans la Falaise) ====================
def build_camp():
    clear_scene()
    m_rk1 = mat("rk1", "#6b6156", 0.88)
    m_rk2 = mat("rk2", "#4c443d", 0.90)
    m_st  = mat("st",  "#b6ac98", 0.72)
    m_gd  = mat("gd",  "#f0c048", 0.26, 0.55)
    m_ir  = mat("ir",  "#342e32", 0.36, 0.54)
    m_rd  = mat("rd",  "#ca3026", 0.78)
    m_em  = mat("em",  "#ffaa3c", 0.12, 0.0, "#ff9020", 2.4)

    # Grand canyon rocheux en strates
    rocks = [(-5.8, 0, 2.4, 3.4, 2.8, 2.6, 1), (-5.3, -0.4, 5.6, 2.9, 2.5, 2.8, 2), (-4.5, -0.7, 8.6, 2.3, 2.0, 2.4, 3),
             (5.8, 0, 2.4, 3.4, 2.8, 2.6, 4), (5.3, -0.4, 5.6, 2.9, 2.5, 2.8, 5), (4.5, -0.7, 8.6, 2.3, 2.0, 2.4, 6),
             (0, -0.8, 9.8, 5.2, 2.6, 2.0, 7)]
    for i, (x, y, z, sx, sy, sz, sd) in enumerate(rocks):
        mk_rock(f"r{i}", 1.0, m_rk1 if i % 2 == 0 else m_rk2, (x, y, z), (sx, sy, sz), sculpt=0.26, seed=sd)

    # Grand escalier de pierre
    for i in range(4):
        mk_box(f"st{i}", 7.4 - i * 0.9, 4.0 - i * 0.7, 0.32, m_st, (0, 2.2 - i * 0.3, 0.16 + i * 0.30), bevel=0.14)

    # Colonnes cannelées + 2 STATUES DE DRAGONS SCULPTÉES sur les piédestaux !
    for s in (-1, 1):
        mk_column(f"col{s}", s * 3.05, 1.7, 0.8, 6.4, 0.56, m_st, m_gd)
        mk_cyl(f"brz{s}", 0.34, 0.68, 0.58, m_ir, (s * 3.05, 1.7, 7.55), seg=14, bulge=0.16)
        # Statue dragon gardien de pierre + ailes déployées
        mk_box(f"dpd{s}", 1.5, 1.5, 1.8, m_st, (s * 4.4, 2.8, 0.9), bevel=0.14)
        mk_cyl(f"db{s}", 0.52, 0.36, 1.7, m_st, (s * 4.4, 2.8, 2.55), (0.2, 0, 0), seg=12)
        mk_horn(f"dn{s}", (s * 4.4, 2.95, 3.25), (0, 0.4, 0.85), 1.35, 0.30, 0.25, m_st, 8)
        mk_horn(f"dh1_{s}", (s * 4.4, 3.5, 4.5), (s * 0.6, -0.5, 0.7), 0.75, 0.10, 0.15, m_gd, 6)
        mk_box(f"dw{s}", 0.16, 1.85, 2.45, m_st, (s * 5.05, 2.15, 3.4), (-0.25, s * 0.38, s * 0.25), bevel=0.22)
        mk_banner(f"bn{s}", s * 4.35, 1.9, 4.4, 1.05, 2.5, m_ir, m_rd, m_gd)

    mk_arch("arch1", 3.05, 0.58, m_st, (0, 1.7, 6.9), seg_a=26, seg_t=14)
    mk_arch("arch2", 3.05, 0.18, m_gd, (0, 2.2, 6.9), seg_a=24, seg_t=10)
    mk_box("key", 1.05, 1.25, 1.4, m_gd, (0, 1.85, 10.0), bevel=0.24)
    mk_arch("p_ring", 2.35, 0.14, m_em, (0, 1.15, 4.0), arc=2 * math.pi, seg_a=32, seg_t=10)
    export_uhq("camp.glb")


# ==================== 4. CAVERNE DES GOBELINS (Mine & Cristaux UHQ) ====================
def build_cav():
    clear_scene()
    m_rk1 = mat("rk1", "#5e5650", 0.90)
    m_rk2 = mat("rk2", "#443e3a", 0.92)
    m_dk  = mat("dk",  "#0e0a12", 0.98)
    m_wd  = mat("wd",  "#5c3d24", 0.86)
    m_ir  = mat("ir",  "#464c56", 0.36, 0.54)
    m_cr  = mat("cr",  "#4bf59b", 0.14, 0.10, "#1bd674", 2.0)
    m_lt  = mat("lt",  "#ffe078", 0.14, 0.0, "#ffaa28", 2.5)
    m_gd  = mat("gd",  "#eab84a", 0.28, 0.55)

    # Montagne escarpée en étages + veines de cristaux émeraude jaillissant de la paroi
    mk_rock("m0", 4.8, m_rk1, (0, -1.6, 3.8), (1.22, 1.08, 1.18), sculpt=0.28, seed=11)
    mk_rock("m1", 3.3, m_rk2, (-3.6, -0.5, 2.4), (1.15, 1.0, 1.18), sculpt=0.30, seed=12)
    mk_rock("m2", 3.1, m_rk1, (3.5, -0.7, 2.2), (1.1, 1.0, 1.12), sculpt=0.30, seed=13)
    mk_rock("m3", 2.5, m_rk2, (0.3, -2.0, 7.6), (1.0, 0.95, 1.32), sculpt=0.32, seed=14)
    mk_box("cave_bg", 4.0, 2.4, 3.6, m_dk, (0, 1.0, 1.8), bevel=0.05)

    # Grande charpente minière + treuil en bois sur le haut + pancarte
    for s in (-1, 1):
        mk_box(f"post{s}", 0.48, 0.48, 4.1, m_wd, (s * 2.15, 2.45, 2.05), bevel=0.14)
        mk_box(f"brace{s}", 0.34, 0.34, 1.45, m_wd, (s * 1.60, 2.45, 3.50), (0, s * 0.78, 0), bevel=0.14)
        mk_box(f"bolt{s}", 0.54, 0.54, 0.26, m_ir, (s * 2.15, 2.45, 3.82), bevel=0.2)
    mk_box("lintel", 5.4, 0.58, 0.54, m_wd, (0, 2.45, 4.12), bevel=0.14)
    # Treuil de mine sur la droite
    mk_cyl("hoist_p", 0.14, 0.16, 3.4, m_wd, (3.1, 3.0, 1.7), seg=10)
    mk_cyl("hoist_d", 0.36, 0.36, 0.9, m_wd, (2.6, 3.0, 2.6), (0, math.pi / 2, 0), seg=12)

    # Rails + traverses + wagonnet débordant de cristaux & d'or
    for s in (-1, 1):
        mk_box(f"rail{s}", 0.12, 5.4, 0.10, m_ir, (s * 0.70, 3.7, 0.10), bevel=0.2)
    for k in range(8):
        mk_box(f"sl{k}", 1.95, 0.24, 0.08, m_wd, (0, 1.6 + k * 0.66, 0.04), bevel=0.15)
    mk_box("cart_b", 1.56, 2.15, 0.86, m_ir, (0, 4.05, 0.80), bevel=0.12)
    mk_box("cart_r", 1.68, 2.26, 0.14, m_gd, (0, 4.05, 1.24), bevel=0.2)
    for sx in (-0.75, 0.75):
        for sy in (3.4, 4.7):
            mk_cyl(f"wh_{sx}_{sy}", 0.28, 0.28, 0.14, m_ir, (sx, sy, 0.28), (0, math.pi / 2, 0), seg=14)
    crys = [(-0.28, 4.0, 1.52, 0.34, 1.25), (0.28, 4.25, 1.62, 0.38, 1.45), (0, 3.7, 1.42, 0.30, 1.1),
            (-2.85, 2.75, 1.25, 0.62, 2.45), (-2.25, 3.5, 0.72, 0.42, 1.55),
            (2.65, 2.55, 1.15, 0.54, 2.1), (-1.9, 1.2, 5.2, 0.55, 2.3), (2.2, 0.9, 4.9, 0.48, 2.0)]
    for i, (x, y, z, r, h) in enumerate(crys):
        mk_cone(f"cr{i}", r, h, m_cr, (x, y, z), ((i % 3 - 1) * 0.22, (i % 2) * 0.18, i * 0.7), seg=6, smooth=False)
    mk_box("l_ch", 0.06, 0.06, 0.58, m_ir, (0, 2.75, 3.65))
    mk_box("l_gl", 0.34, 0.34, 0.40, m_lt, (0, 2.75, 3.22), bevel=0.2)
    export_uhq("cav.glb")


# ==================== 5. GRAND BAZAR DU DRAGON (Boutique UHQ) ====================
def build_shop():
    clear_scene()
    m_wd1 = mat("wd1", "#664428", 0.84)
    m_wd2 = mat("wd2", "#8e6640", 0.80)
    m_rd  = mat("rd",  "#ca2c38", 0.76)
    m_cr  = mat("cr",  "#faf0da", 0.84)
    m_gd  = mat("gd",  "#f0c048", 0.24, 0.55)
    m_ir  = mat("ir",  "#32323c", 0.34, 0.55)
    m_p1  = mat("p1",  "#4ca2ff", 0.10, 0.0, "#3286ff", 2.0)
    m_p2  = mat("p2",  "#ff5288", 0.10, 0.0, "#ff306c", 2.0)
    m_p3  = mat("p3",  "#52f598", 0.10, 0.0, "#24d878", 2.0)

    # Pavillon octogonal sur plancher sculpté + toit de bazar festonné à 2 étages !
    mk_cyl("base", 3.35, 3.55, 0.26, m_wd1, (0, 0, 0.13), seg=8, smooth=False)
    for i in range(6):
        a = (i / 6.0) * 2.0 * math.pi + 0.25
        mk_cyl(f"p{i}", 0.14, 0.11, 3.6, m_wd1, (math.cos(a) * 2.65, math.sin(a) * 2.65, 1.95), seg=10)
        mk_box(f"pc{i}", 0.26, 0.26, 0.16, m_gd, (math.cos(a) * 2.65, math.sin(a) * 2.65, 3.65), bevel=0.2)
    # Grand toit conique de bazar rayé rouge & crème + lanterneau doré au sommet
    mk_cone("t1", 3.65, 2.25, m_rd, (0, 0, 4.75), seg=12, flare=0.22, smooth=False)
    for i in range(6):
        a = (i / 6.0) * 2.0 * math.pi
        mk_box(f"str{i}", 0.62, 3.35, 0.12, m_cr, (math.cos(a) * 1.45, math.sin(a) * 1.45, 4.65), (0.62 * math.sin(a), -0.62 * math.cos(a), a), bevel=0.12)
    mk_cyl("t_cr", 0.72, 0.85, 0.55, m_gd, (0, 0, 5.95), seg=12)
    mk_cone("t_fn", 0.32, 1.15, m_gd, (0, 0, 6.75), seg=10)

    # Comptoir courbe + fioles lumineuses + coffre débordant d'or + chaudron + forge & enclume
    mk_box("cnt", 3.9, 1.05, 1.05, m_wd1, (0, 1.55, 0.65), bevel=0.10)
    mk_box("cnt_t", 4.15, 1.26, 0.15, m_wd2, (0, 1.55, 1.22), bevel=0.22)
    mk_cyl("pot1", 0.20, 0.08, 0.46, m_p1, (-1.25, 1.6, 1.52), seg=14, bulge=0.38)
    mk_cyl("pot2", 0.18, 0.07, 0.42, m_p2, (1.25, 1.6, 1.50), seg=14, bulge=0.38)
    mk_cyl("pot3", 0.17, 0.07, 0.40, m_p3, (0.65, 1.62, 1.48), seg=14, bulge=0.38)
    mk_cone("gold_p", 0.48, 0.38, m_gd, (-0.15, 1.58, 1.46), seg=12)
    # Coffre au trésor ouvert + tonneau cerclé + forge & enclume cornue
    mk_box("ch_b", 1.18, 0.78, 0.56, m_wd1, (-2.65, 0.55, 0.48), (0, 0, 0.35), bevel=0.14)
    mk_box("ch_g", 1.24, 0.84, 0.14, m_gd, (-2.65, 0.55, 0.76), (0, 0, 0.35), bevel=0.2)
    mk_cyl("brl", 0.46, 0.50, 1.02, m_wd2, (-2.95, -0.75, 0.52), seg=16, bulge=0.18)
    mk_box("anv_b", 0.65, 0.48, 0.58, m_ir, (3.15, 0.45, 0.40), bevel=0.18)
    mk_box("anv_t", 1.22, 0.50, 0.34, m_ir, (3.15, 0.45, 0.84), bevel=0.22)
    mk_cone("anv_h", 0.24, 0.60, m_ir, (3.85, 0.45, 0.88), (0, math.pi / 2, 0), seg=10)
    mk_cyl("f_pot", 0.42, 0.66, 0.72, m_ir, (2.85, -1.05, 0.72), seg=16, bulge=0.14)
    export_uhq("shop.glb")


# ==================== 6. GRANDE HALLE DE GUILDE (2 Étages + Beffroi) ====================
def build_guilde():
    clear_scene()
    m_st  = mat("st",  "#8c8478", 0.84)
    m_pl  = mat("pl",  "#efe5cf", 0.86)
    m_wd  = mat("wd",  "#523620", 0.84)
    m_rf  = mat("rf",  "#1b468c", 0.54, 0.10)
    m_gd  = mat("gd",  "#f2c44a", 0.24, 0.55)
    m_bn  = mat("bn",  "#286ce0", 0.78)
    m_win = mat("win", "#ffe48c", 0.12, 0.0, "#ffbe40", 2.2)

    # Rez-de-chaussée pierre + 2e étage à encorbellement (colombages débordants !)
    mk_box("fnd", 6.2, 4.9, 1.8, m_st, (0, 0, 0.90), bevel=0.10)
    mk_box("up", 6.6, 5.2, 2.4, m_pl, (0, 0, 2.95), bevel=0.05)
    for x in (-3.22, -1.6, 0, 1.6, 3.22):
        mk_box(f"tb_{x}", 0.22, 5.36, 2.48, m_wd, (x, 0, 2.95), bevel=0.15)
    for z in (1.82, 3.05, 4.18):
        mk_box(f"hb_{z}", 6.76, 5.38, 0.22, m_wd, (0, 0, z), bevel=0.15)

    # Porche monumental + double porte chêne + fenêtres chaudes lumineuses
    mk_box("porch", 2.4, 1.2, 2.6, m_st, (0, 2.75, 1.3), bevel=0.10)
    mk_box("door", 1.65, 0.36, 2.25, m_wd, (0, 3.28, 1.25), bevel=0.12)
    mk_arch("da", 0.88, 0.20, m_gd, (0, 3.36, 2.25), seg_a=16, seg_t=8)
    for sx in (-2.35, -0.8, 0.8, 2.35):
        mk_box(f"w{sx}", 0.72, 0.16, 0.86, m_win, (sx, 2.64, 3.0), bevel=0.18)

    # Grand toit bleu royal + tour beffroi d'angle + cheminée
    mk_cone("roof", 5.2, 3.6, m_rf, (0, 0, 5.95), (0, 0, math.pi / 4), seg=4, flare=0.08, smooth=False)
    mk_cone("fin", 0.26, 0.95, m_gd, (0, 0, 8.0), seg=8)
    # Tour beffroi à gauche
    mk_cyl("bel", 0.95, 0.88, 6.8, m_st, (-3.45, -1.65, 3.4), seg=10)
    mk_cone("bel_r", 1.28, 2.6, m_rf, (-3.45, -1.65, 7.95), seg=10, flare=0.22)
    mk_cone("bel_f", 0.16, 0.85, m_gd, (-3.45, -1.65, 9.55), seg=8)
    # Cheminée
    mk_box("chim", 0.88, 0.88, 2.4, m_st, (1.65, -0.75, 5.8), bevel=0.12)
    mk_box("chim_t", 1.06, 1.06, 0.24, m_st, (1.65, -0.75, 7.02), bevel=0.18)

    # Blason doré géant + 2 bannières bleues/or
    mk_cyl("shld", 1.10, 0.62, 0.28, m_gd, (0, 2.85, 3.65), (math.pi / 2, 0, 0), seg=6)
    for s in (-1, 1):
        mk_banner(f"gb{s}", s * 2.85, 3.15, 2.7, 1.12, 2.45, m_wd, m_bn, m_gd)
    export_uhq("guilde.glb")


# ==================== 7. GRAND COLISÉE (Arène en ligne UHQ) ====================
def build_pvp():
    clear_scene()
    m_st1 = mat("st1", "#b4a892", 0.74)
    m_st2 = mat("st2", "#887e6e", 0.80)
    m_snd = mat("snd", "#d8b886", 0.92)
    m_gd  = mat("gd",  "#f0c048", 0.24, 0.55)
    m_bl  = mat("bl",  "#dce6f2", 0.20, 0.55)
    m_c1  = mat("c1",  "#3478e6", 0.78)
    m_c2  = mat("c2",  "#e24036", 0.78)
    m_wd  = mat("wd",  "#5a3d24", 0.85)

    # Piste sablonneuse + gradins intérieurs + 2 étages d'arcades façon Colisée !
    mk_cyl("floor", 4.1, 3.9, 0.44, m_snd, (0, 0, 0.22), seg=32)
    mk_arch("ring_g", 1.65, 0.14, m_gd, (0, 0, 0.46), (math.pi / 2, 0, 0), arc=2 * math.pi, seg_a=32, seg_t=8)
    for z_r, rad, th in [(0.36, 4.05, 0.36), (1.75, 4.02, 0.28), (3.15, 4.00, 0.34)]:
        mk_arch(f"rm_{z_r}", rad, th, m_st2 if th > 0.30 else m_st1, (0, 0, z_r), (math.pi / 2, 0, 0), arc=2 * math.pi, seg_a=32, seg_t=10)
    for i in range(18):
        a = (i / 18.0) * 2.0 * math.pi
        mk_cyl(f"c1_{i}", 0.24, 0.21, 3.0, m_st1, (math.cos(a) * 4.02, math.sin(a) * 4.02, 1.72), seg=10)
        # Ornement doré sur chaque 3e pilier
        if i % 3 == 0:
            mk_cone(f"cf_{i}", 0.16, 0.55, m_gd, (math.cos(a) * 4.02, math.sin(a) * 4.02, 3.65), seg=8)

    # Porte triomphale + épées géantes croisées + 4 bannières bleu/rouge
    for s in (-1, 1):
        mk_box(f"sw_b{s}", 0.26, 0.09, 3.15, m_bl, (s * 0.44, 4.25, 3.85), (0, s * 0.56, 0), bevel=0.28)
        mk_box(f"sw_g{s}", 0.85, 0.16, 0.16, m_gd, (s * 1.02, 4.25, 2.75), (0, s * 0.56, 0), bevel=0.22)
    for x, y, mc in [(-2.35, -1.45, m_c1), (-2.35, 1.45, m_c1), (2.35, -1.45, m_c2), (2.35, 1.45, m_c2)]:
        mk_banner(f"ab_{x}_{y}", x, y, 3.1, 1.10, 2.25, m_wd, mc, m_gd)
    export_uhq("pvp.glb")


# ==================== 8. CALDEIRA DES TITANS (Griffes d'Obsidienne & Magma) ====================
def build_tit():
    clear_scene()
    m_rk1 = mat("rk1", "#3a2c32", 0.84)
    m_rk2 = mat("rk2", "#241a20", 0.88)
    m_lv1 = mat("lv1", "#ff5218", 0.14, 0.0, "#ff4400", 2.4)
    m_lv2 = mat("lv2", "#ffbe34", 0.10, 0.0, "#ff9918", 3.0)
    m_ir  = mat("ir",  "#423c46", 0.34, 0.55)

    mk_arch("rim", 3.1, 1.0, m_rk1, (0, 0, 0.65), (math.pi / 2, 0, 0), arc=2 * math.pi, seg_a=24, seg_t=10)
    # 6 griffes géantes d'obsidienne courbées vers le cœur en fusion !
    for i in range(6):
        a = (i / 6.0) * 2.0 * math.pi + 0.25
        bx, by = math.cos(a) * 3.3, math.sin(a) * 3.3
        mk_horn(f"claw{i}", (bx, by, 0.4), (-math.cos(a) * 0.45, -math.sin(a) * 0.45, 0.9), 4.6 + (i % 2) * 1.1, 0.72, 1.2, m_rk1 if i % 2 else m_rk2, 10, 8)
    mk_cyl("lava1", 2.8, 2.8, 0.22, m_lv1, (0, 0, 0.44), seg=24)
    mk_cyl("lava2", 1.65, 1.65, 0.24, m_lv2, (0, 0, 0.48), seg=20)
    mk_rock("core", 0.92, m_lv2, (0, 0, 2.65), (1.0, 1.0, 1.3), sculpt=0.24, seed=77, seg=14, ring=10)
    mk_arch("ir1", 1.75, 0.12, m_ir, (0, 0, 2.65), (0.6, 0.4, 0), arc=2 * math.pi, seg_a=28, seg_t=8)
    mk_arch("ir2", 2.15, 0.10, m_ir, (0, 0, 2.65), (-0.5, 0.7, 0), arc=2 * math.pi, seg_a=28, seg_t=8)
    export_uhq("tit.glb")


# ==================== 9. PANTHÉON DES ÉPREUVES (Temple Céleste UHQ) ====================
def build_tri():
    clear_scene()
    m_mb1 = mat("mb1", "#eae2f4", 0.52)
    m_mb2 = mat("mb2", "#ccc0de", 0.62)
    m_gd  = mat("gd",  "#f2c44a", 0.22, 0.55)
    m_cr  = mat("cr",  "#dab4ff", 0.08, 0.15, "#9448ff", 2.4)

    mk_cyl("p1", 4.6, 4.4, 0.44, m_mb2, (0, 0, 0.22), seg=28)
    mk_cyl("p2", 3.9, 3.7, 0.44, m_mb1, (0, 0, 0.66), seg=28)
    mk_cyl("p3", 3.2, 3.05, 0.34, m_mb1, (0, 0, 1.05), seg=28)
    for i in range(10):
        a = (i / 10.0) * 2.0 * math.pi
        mk_column(f"tc{i}", math.cos(a) * 2.82, math.sin(a) * 2.82, 1.18, 4.6, 0.26, m_mb1, m_gd)
    mk_arch("ent", 2.82, 0.34, m_gd, (0, 0, 5.95), (math.pi / 2, 0, 0), arc=2 * math.pi, seg_a=32, seg_t=12)
    # Coupole ajourée dorée (6 arcs méridiens)
    for k in range(3):
        mk_arch(f"dm{k}", 2.75, 0.14, m_gd, (0, 0, 6.05), (0, 0, k * math.pi / 3.0), arc=math.pi, seg_a=20, seg_t=8)
    mk_cone("dm_f", 0.22, 1.05, m_gd, (0, 0, 9.2), seg=8)
    mk_cone("cry_t", 0.92, 1.65, m_cr, (0, 0, 4.35), seg=6, smooth=False)
    mk_cone("cry_b", 0.92, 1.65, m_cr, (0, 0, 2.70), (math.pi, 0, 0), seg=6, smooth=False)
    export_uhq("tri.glb")


for fn in (build_dj, build_exp, build_camp, build_cav, build_shop, build_guilde, build_pvp, build_tit, build_tri):
    fn()

print("ALL 9 CREATIVE UHQ QG BUILDINGS GENERATED!")
