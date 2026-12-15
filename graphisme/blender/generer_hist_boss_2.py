# -*- coding: utf-8 -*-
"""Générateur Blender 5.3 V5 PBR 1024×1024 (Normal + Roughness + Cavity AO + UV tri-planaires) :
Lot 2 — 6 Nouveaux BOSS Épiques (Seigneurs de Guerre & du Voile), hauteur 2.55m–2.95m :
  1. boss_forgeur_cendres.glb   — Kragor, Maître-Forgeron (2.82m)
  2. boss_hydre_marais.glb      — Malhydra, Hydre à 3 Têtes (2.72m)
  3. boss_archonte_cieux.glb    — Séraphon, Archonte Brisé (2.90m)
  4. boss_chevalier_neant.glb   — Valkor, Chevalier du Néant (2.78m)
  5. boss_reine_araignee.glb    — Arachnia, Matriarche Cristal (2.60m)
  6. boss_colosse_obsidienne.glb — Tecton, Colosse de Magma (2.88m)

Pipeline V5 PBR strict (identique à generer_plage_et_10_nouveaux.py) :
  - tex_pbr_10/{fur,skin,wood,stone,ice,cloth,metal}_{nrm,rgh}.png
  - Un seul ShaderNodeMix(MULTIPLY) : BaseColor * VertexColor 'Col'
  - IMG_CACHE.clear() dans clear_scene()
  - Pas de export_colors, export_image_format="JPEG", export_image_quality=86
  - Face vers +Z en glTF / -Y dans Blender, pieds à Z=0, hauteur 2.55m–2.95m
"""
import bpy
import bmesh
import math
import os
import sys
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
    return tuple((int(h[i:i + 2], 16) / 255.0) ** 2.2 for i in (0, 2, 4))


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
        if any(k in nl for k in ("fur", "mane", "beard", "feather", "plume")):
            tex_kind = "fur"
        elif any(k in nl for k in ("skin", "scale", "croc", "flesh")):
            tex_kind = "skin"
        elif any(k in nl for k in ("wood", "bark", "haft")):
            tex_kind = "wood"
        elif any(k in nl for k in ("stone", "coral", "sand", "bone", "marble", "fang", "horn")):
            tex_kind = "stone"
        elif any(k in nl for k in ("ice", "crys", "glass", "jelly", "gem")):
            tex_kind = "ice"
        elif any(k in nl for k in ("steel", "metal", "gold", "brass", "copper", "obs", "armor", "blade", "iron")):
            tex_kind = "metal"
        elif any(k in nl for k in ("cloth", "coat", "robe", "leather", "cape", "hat", "sakura", "apron")):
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


def add_bm(name, bm, mat, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=True, seed=1.0, tint_fn=None, sub=1, ao_min=0.38, ao_max=1.16):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if sub > 0 and len(bm.faces) < 1600:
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


# ==================== PRIMITIVES SCULPTÉES V5 ====================
def mk_sphere(name, r, mat, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), seg=24, ring=16, sculpt=0.0, freq=7.0, seed=1.0, smooth=True, tint_fn=None, sub=0):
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
            v.co += v.co.normalized() * fbm(v.co.x * 4.5, v.co.y * 4.5, v.co.z * 4.5, 4.5, seed) * sculpt
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(sx, sy, sz) * bevel, segments=segs, affect="EDGES", clamp_overlap=True)
    return add_bm(name, bm, mat, loc, rot, smooth=smooth, seed=seed, tint_fn=tint_fn, sub=sub)


def mk_cyl(name, r1, r2, h, mat, loc=(0, 0, 0), rot=(0, 0, 0), seg=22, rings=6, bulge=0.0, sculpt=0.0, smooth=True, seed=1.0, tint_fn=None, sub=0):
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


def mk_limb(name, p1, p2, r1, r2, mat, seg=16, bulge=0.14, sculpt=0.0, tint_fn=None, sub=0):
    v1, v2 = Vector(p1), Vector(p2)
    dv = v2 - v1
    if dv.length < 1e-4:
        return None
    q = Vector((0, 0, 1)).rotation_difference(dv.normalized())
    return mk_cyl(name, r1, r2, dv.length, mat, loc=(v1 + v2) * 0.5, rot=q.to_euler(), seg=seg, rings=6, bulge=bulge, sculpt=sculpt, tint_fn=tint_fn, sub=sub)


def mk_crystal(name, r, h, mat, loc=(0, 0, 0), rot=(0, 0, 0), sides=6, smooth=False, tint_fn=None, sub=0):
    bm = bmesh.new()
    top = bm.verts.new((0, 0, h * 0.65))
    bot = bm.verts.new((0, 0, -h * 0.35))
    ring = [
        bm.verts.new((
            math.cos(2 * math.pi * i / sides) * r * (0.88 + 0.22 * (i % 2)),
            math.sin(2 * math.pi * i / sides) * r * (0.88 + 0.22 * (i % 2)),
            0.0,
        ))
        for i in range(sides)
    ]
    for i in range(sides):
        ni = (i + 1) % sides
        bm.faces.new((ring[i], ring[ni], top))
        bm.faces.new((ring[ni], ring[i], bot))
    return add_bm(name, bm, mat, loc, rot, smooth=smooth, tint_fn=tint_fn, sub=sub)


def mk_torus(name, center, major, minor, mat, rot=(0, 0, 0), seg=24, rseg=10, arc=2.0 * math.pi, start_ang=0.0, tint_fn=None, sub=0):
    bm = bmesh.new()
    xform = Matrix.Translation(Vector(center)) @ Euler(rot).to_matrix().to_4x4()
    full = abs(arc - 2.0 * math.pi) < 1e-3
    steps = seg if full else max(3, int(seg * abs(arc) / (2.0 * math.pi)))
    rings = []
    n_rings = steps if full else steps + 1
    for i in range(n_rings):
        th = start_ang + (arc * i / steps)
        ct, st = math.cos(th), math.sin(th)
        ring = []
        for j in range(rseg):
            ph = 2.0 * math.pi * j / rseg
            r = major + minor * math.cos(ph)
            ring.append(bm.verts.new(xform @ Vector((r * ct, r * st, minor * math.sin(ph)))))
        rings.append(ring)
    limit = steps if full else steps
    for i in range(limit):
        r0 = rings[i]
        r1 = rings[(i + 1) % steps] if full else rings[i + 1]
        for j in range(rseg):
            jn = (j + 1) % rseg
            bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
    if not full:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    return add_bm(name, bm, mat, smooth=True, tint_fn=tint_fn, sub=sub)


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

            out.append((
                iv(p0[0], p1[0], p2[0], p3[0]),
                max(0.003, iv(p0[1], p1[1], p2[1], p3[1])),
                max(0.2, iv(p0[2], p1[2], p2[2], p3[2])),
                max(0.2, iv(p0[3], p1[3], p2[3], p3[3])),
                iv(p0[4], p1[4], p2[4], p3[4]),
            ))
    return out


def mk_spline_tube(name, ctrl_pts, mat, seg=16, steps=4, ridge=0.0, ridge_freq=2.2,
                   init_side=Vector((1, 0, 0)), sculpt=0.0, seed=1.0, tint_fn=None,
                   sub=0, closed_caps=True, scale_rib=0.0):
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
    return add_bm(name, bm, mat, smooth=True, seed=seed, tint_fn=tint_fn, sub=sub)


def mk_robe(name, r_top, r_bot, h, z_mid, mat, seg=36, folds=8, tatter=0.10, seed=1.0, sub=0, tint_fn=None, thick=0.024, y_scale=0.88):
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
            bm.faces.new((rings[j][i], rings[j][ni], rings[j + 1][ni], rings[j + 1][i]))
    if thick > 0:
        bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick)
    return add_bm(name, bm, mat, seed=seed, sub=sub, tint_fn=tint_fn)


def mk_cape(name, w_top, w_bot, h, top_y, bot_y, z_top, mat, seg_x=18, seg_z=12, folds=5, tatter=0.14, seed=1.0, tint_fn=None, thick=0.022):
    bm = bmesh.new()
    grid = []
    for j in range(seg_z + 1):
        tz = j / float(seg_z)
        z = z_top - h * tz
        w = w_top * (1.0 - tz) + w_bot * tz
        y_base = top_y * (1.0 - tz) + bot_y * tz
        row = []
        for i in range(seg_x + 1):
            tx = (i / float(seg_x)) * 2.0 - 1.0
            x = tx * w
            curve_y = (1.0 - tx * tx) * (-0.16 * (1.0 - tz * 0.4))
            wave_y = math.sin(tx * folds * math.pi + seed) * 0.055 * (tz ** 0.75)
            dz = -abs(math.sin(tx * 7.5 + seed)) * tatter * (tz ** 2.2)
            row.append(bm.verts.new((x, y_base + curve_y + wave_y, z + dz)))
        grid.append(row)
    for j in range(seg_z):
        for i in range(seg_x):
            bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
    if thick > 0:
        bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick)
    return add_bm(name, bm, mat, smooth=True, seed=seed, tint_fn=tint_fn, sub=0)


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


def mk_feather(name, p_base, p_tip, width, thick=0.016, arch=0.04, normal_hint=None, mat=None, seed=1.0, tint_fn=None, smooth=False):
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
    steps = 6
    for k in range(steps + 1):
        t = k / float(steps)
        w_env = math.sin(math.pi * (0.14 + 0.84 * t)) ** 0.60
        w = max(0.008, width * w_env)
        th = max(0.004, thick * (1.0 - 0.65 * t))
        ctr = a.lerp(b, t) + n_ax * (arch * math.sin(math.pi * t))
        rings.append([
            bm.verts.new(ctr + w_ax * w),
            bm.verts.new(ctr + n_ax * th),
            bm.verts.new(ctr - w_ax * w),
            bm.verts.new(ctr - n_ax * th * 0.65),
        ])
    for k in range(steps):
        r0, r1 = rings[k], rings[k + 1]
        for i in range(4):
            ni = (i + 1) % 4
            bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return add_bm(name, bm, mat, smooth=smooth, seed=seed, tint_fn=tint_fn, sub=0)


def mb_capsule(elems, p1, p2, r1, r2, steps=7):
    v1, v2 = Vector(p1), Vector(p2)
    for i in range(steps + 1):
        t = i / max(1, steps)
        p = v1.lerp(v2, t)
        r = (r1 * (1.0 - t) + r2 * t) * 1.46
        elems.append({"co": (p.x, p.y, p.z), "r": max(0.020, r)})


def mk_metaball(name, elems, mat, resolution=0.040, displace=0.018, disp_freq=11.0, seed=1.0, tint_fn=None, rocky=False, ao_min=0.38, ao_max=1.16):
    mb = bpy.data.metaballs.new(name + "_mb")
    mb.resolution = resolution
    mb.render_resolution = resolution
    mb.threshold = 0.58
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
    bmesh.ops.smooth_vert(bm, verts=bm.verts[:], factor=0.40, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.normal_update()
    if displace > 0:
        for v in bm.verts:
            co = v.co
            if rocky:
                w1 = fbm(co.x, co.y, co.z, disp_freq, seed)
                w2 = fbm(co.x * 2.3, co.y * 2.3, co.z * 2.3, disp_freq * 1.9, seed + 3.0)
                d = ((abs(w1) - 0.35) * 1.45 + (abs(w2) - 0.30) * 0.55) * displace
            else:
                d = (
                    fbm(co.x, co.y, co.z, disp_freq, seed) * 0.76
                    + fbm(co.x * 2.7, co.y * 2.7, co.z * 2.7, disp_freq * 2.1, seed + 5.0) * 0.26
                ) * displace
            v.co += v.normal * d
    return add_bm(name, bm, mat, smooth=not rocky, seed=seed, tint_fn=tint_fn, sub=0, ao_min=ao_min, ao_max=ao_max)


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
            uv_data[li].uv = (
                (co.x * 0.85, co.y * 0.85)
                if (nz >= nx and nz >= ny)
                else ((co.y * 0.85, co.z * 0.85) if nx >= ny else (co.x * 0.85, co.z * 0.85))
            )
    ob.data.update()
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="JPEG",
        export_image_quality=86,
    )
    zs2 = [v.co.z for v in me.vertices]
    print(
        f"[OK] {filename}: {len(me.polygons)} polys, {len(me.vertices)} verts, "
        f"H={max(zs2)-min(zs2):.3f}m (z={min(zs2):.3f}..{max(zs2):.3f}), "
        f"{os.path.getsize(path)/1024.0:.1f} KB"
    )


# ==============================================================================
# 1. KRAGOR, MAÎTRE-FORGERON — boss_forgeur_cendres.glb (2.82m)
# ==============================================================================
def build_boss_forgeur_cendres():
    clear_scene()
    c_iron = hex_rgb("#2c2428")
    c_steel = hex_rgb("#484048")
    c_ember = hex_rgb("#ff5a14")
    c_core = hex_rgb("#ffd15c")

    m_iron = make_mat("iron_cast", (1.0, 1.0, 1.0), rough=0.38, metal=0.78, tex_kind="metal", nrm_str=1.55)
    m_steel = make_mat("steel_trim", hex_rgb("#5e5660"), rough=0.24, metal=0.82, tex_kind="metal", nrm_str=1.4)
    m_apron = make_mat("leather_apron", hex_rgb("#241816"), rough=0.82, tex_kind="cloth", nrm_str=1.4)
    m_skin = make_mat("skin_titan", hex_rgb("#42302a"), rough=0.68, tex_kind="skin", nrm_str=1.5)
    m_beard = make_mat("beard_ember", (1.0, 1.0, 1.0), rough=0.45, emit=c_ember, emit_str=1.15, tex_kind="fur", nrm_str=1.5)
    m_fire = make_mat("glow_forge", c_ember, rough=0.10, emit=c_ember, emit_str=3.4)
    m_core = make_mat("glow_core", c_core, rough=0.06, emit=c_core, emit_str=4.2)

    def iron_tint(co, n, tz):
        heat = smoothstep(0.45, 0.92, math.sin(co.x * 8.0 + co.z * 6.0) * 0.5 + 0.5) * 0.22
        if co.z < 1.25 and abs(co.x) > 0.15:
            return lerp_rgb(c_iron, hex_rgb("#3e2824"), heat)
        return lerp_rgb(c_iron, hex_rgb("#5a2816"), heat)

    # Corps massif du titan de fonte (tassé à l'intérieur de la cuirasse pour ne pas la recouvrir)
    elems = []
    mb_capsule(elems, (0, -0.02, 1.04), (0, 0.0, 1.88), 0.30, 0.38, 8)
    elems += [
        {"co": (0, -0.14, 1.80), "r": 0.34},
    ]
    for s in (-1, 1):
        mb_capsule(elems, (s * 0.50, 0.02, 1.76), (s * 0.64, 0.14, 1.32), 0.19, 0.15, 6)
        mb_capsule(elems, (s * 0.64, 0.14, 1.32), (s * 0.62, 0.42, 0.98), 0.16, 0.13, 6)
        mb_capsule(elems, (s * 0.27, 0.0, 1.00), (s * 0.30, 0.04, 0.50), 0.20, 0.16, 6)
        mb_capsule(elems, (s * 0.30, 0.04, 0.50), (s * 0.31, -0.02, 0.12), 0.17, 0.14, 6)
    mk_metaball("titan_body", elems, m_skin, resolution=0.042, displace=0.016, seed=11.0)

    # Cuirasse de fonte proéminente fendue de braises + grille-fournaise pectorale
    mk_box("chest_plate", 0.94, 0.72, 0.78, m_iron, loc=(0, 0.06, 1.54), bevel=0.18, arch_y=0.14, tint_fn=iron_tint, sub=1)
    for s in (-1, 1):
        mk_box(f"chest_rib_{s}", 0.38, 0.16, 0.34, m_steel, loc=(s * 0.24, 0.40, 1.68), rot=(0, s * 0.18, s * -0.15), bevel=0.22)
    mk_cyl("furnace_ring", 0.18, 0.18, 0.10, m_steel, loc=(0, 0.46, 1.56), rot=(math.pi / 2, 0, 0))
    mk_sphere("furnace_core", 0.12, m_fire, loc=(0, 0.45, 1.56), seg=18, ring=12)
    for k in range(-2, 3):
        mk_box(f"fgrate_{k}", 0.026, 0.07, 0.26, m_iron, loc=(k * 0.052, 0.51, 1.56), bevel=0.15, tint_fn=iron_tint)

    # Tablier de chaînes forgées + ceinture de maillons + chaînes pendantes
    mk_box("apron_front", 0.56, 0.10, 0.86, m_apron, loc=(0, 0.36, 0.78), rot=(0.08, 0, 0), bevel=0.22, arch_y=0.06)
    mk_box("apron_back", 0.58, 0.10, 0.76, m_apron, loc=(0, -0.32, 0.78), rot=(-0.08, 0, 0), bevel=0.22, arch_y=-0.05)
    # Ceinture d'anneaux entrelacés autour de la taille
    for i in range(16):
        ang = i * math.pi * 2 / 16.0
        px, py = math.cos(ang) * 0.44, math.sin(ang) * 0.37
        rot_t = (math.pi / 2, 0, ang) if i % 2 == 0 else (0, 0, ang)
        mk_torus(f"belt_link_{i}", (px, py, 1.12), 0.075, 0.024, m_steel, rot=rot_t, seg=14, rseg=8)
    mk_box("belt_buckle", 0.24, 0.12, 0.22, m_iron, loc=(0, 0.42, 1.12), bevel=0.18, tint_fn=iron_tint)
    mk_sphere("buckle_gem", 0.075, m_fire, loc=(0, 0.47, 1.12), seg=14, ring=10)
    # 3 chaînes lourdes pendant sur le tablier
    for cx, cy0 in [(-0.18, 0.42), (0.0, 0.45), (0.18, 0.42)]:
        for lk in range(6):
            z_lk = 1.00 - lk * 0.105
            rot_l = (0, math.pi / 2, 0) if lk % 2 == 0 else (math.pi / 2, 0, 0)
            mk_torus(f"chain_{cx:.2f}_{lk}", (cx, cy0 + lk * 0.008, z_lk), 0.062, 0.020, m_steel, rot=rot_l, seg=12, rseg=7)

    # Épaulières de fonderie + cheminées dorsales incandescentes
    for s in (-1, 1):
        mk_box(f"pauld_{s}", 0.44, 0.56, 0.40, m_iron, loc=(s * 0.64, 0.02, 1.90), rot=(0, s * 0.22, 0), bevel=0.20, arch_z=0.08, tint_fn=iron_tint)
        mk_cyl(f"stack_{s}", 0.12, 0.09, 0.48, m_iron, loc=(s * 0.36, -0.34, 2.08), rot=(0.24, s * 0.16, 0), tint_fn=iron_tint)
        mk_sphere(f"stack_glow_{s}", 0.085, m_fire, loc=(s * 0.40, -0.39, 2.30), seg=12, ring=8)
        # Avant-bras blindés + gantelets + grèves + sabatons à Z=0
        mk_cyl(f"gaunt_{s}", 0.18, 0.15, 0.42, m_iron, loc=(s * 0.64, 0.28, 1.15), rot=(0.68, s * 0.12, 0), tint_fn=iron_tint)
        mk_box(f"fist_{s}", 0.24, 0.26, 0.24, m_steel, loc=(s * 0.62, 0.44, 0.96), bevel=0.22)
        mk_cyl(f"greave_{s}", 0.21, 0.18, 0.54, m_iron, loc=(s * 0.30, 0.02, 0.36), tint_fn=iron_tint)
        mk_box(f"boot_{s}", 0.28, 0.46, 0.18, m_iron, loc=(s * 0.31, 0.11, 0.09), bevel=0.25, tint_fn=iron_tint)

    # Casque à grille ardente + barbe de braise
    mk_cyl("helm_base", 0.30, 0.27, 0.46, m_iron, loc=(0, 0.05, 2.18), tint_fn=iron_tint)
    mk_sphere("helm_dome", 0.28, m_steel, loc=(0, 0.05, 2.38), scale=(1.0, 1.08, 0.78))
    mk_box("helm_crest", 0.12, 0.44, 0.20, m_iron, loc=(0, 0.04, 2.58), bevel=0.20, tint_fn=iron_tint)
    mk_sphere("helm_furnace", 0.22, m_fire, loc=(0, 0.14, 2.16), scale=(0.88, 0.85, 0.82))
    for s in (-1, 1):
        mk_sphere(f"eye_{s}", 0.044, m_core, loc=(s * 0.085, 0.29, 2.22), seg=12, ring=8)
        mk_spline_tube(
            f"hhorn_{s}",
            [((s * 0.24, 0.06, 2.34), 0.085), ((s * 0.46, 0.08, 2.48), 0.060), ((s * 0.52, 0.18, 2.74), 0.022)],
            m_steel, seg=12, steps=3,
        )
    # Grille verticale de fonte devant le visage
    for gi in range(-3, 4):
        gx = gi * 0.048
        mk_cyl(f"grille_{gi}", 0.015, 0.015, 0.28, m_iron, loc=(gx, 0.33 - abs(gi) * 0.015, 2.15), tint_fn=iron_tint)
    mk_box("visor_rim", 0.34, 0.16, 0.07, m_steel, loc=(0, 0.26, 2.30), bevel=0.22, arch_y=0.06)

    # Barbe de braise (7 tresses de feu bien dégagées devant la cuirasse)
    def beard_tint(co, n, tz):
        t = smoothstep(2.04, 1.46, co.z)
        return lerp_rgb(hex_rgb("#3e1e12"), c_core, t)

    for bi in range(-3, 4):
        bx = bi * 0.068
        by = 0.46 - abs(bi) * 0.026
        b_len = 0.62 - abs(bi) * 0.07
        mk_spline_tube(
            f"beard_{bi}",
            [
                ((bx * 0.85, by - 0.10, 2.02), 0.058),
                ((bx * 1.15, by + 0.08, 2.02 - b_len * 0.45), 0.054),
                ((bx * 1.25, by + 0.04, 2.02 - b_len), 0.015),
            ],
            m_beard, seg=10, steps=3, ridge=0.15, ridge_freq=2.6, tint_fn=beard_tint,
        )

    # Énorme marteau-enclume incandescent dans la main droite
    mk_limb("hammer_haft", (0.64, 0.26, 0.16), (0.78, 0.58, 2.28), 0.048, 0.056, m_steel, seg=14)
    mk_sphere("pommel", 0.085, m_iron, loc=(0.64, 0.25, 0.14), tint_fn=iron_tint)
    # Tête marteau-enclume massive inclinée vers l'avant (+Y)
    hm_loc = Vector((0.80, 0.62, 2.12))
    mk_box("hammer_head", 0.54, 0.94, 0.46, m_iron, loc=hm_loc, rot=(0.18, 0.0, -0.10), bevel=0.14, tint_fn=iron_tint)
    mk_box("hammer_core", 0.56, 0.72, 0.14, m_fire, loc=hm_loc + Vector((0, 0, 0)), rot=(0.18, 0.0, -0.10), bevel=0.20)
    mk_box("anvil_face", 0.60, 0.14, 0.54, m_steel, loc=hm_loc + Vector((-0.04, 0.46, -0.08)), rot=(0.18, 0.0, -0.10), bevel=0.15)
    mk_crystal("anvil_horn", 0.22, 0.54, m_iron, loc=hm_loc + Vector((0.05, -0.58, -0.10)), rot=(1.38, 0, -0.10), sides=4, tint_fn=iron_tint)
    mk_box("forge_rune_top", 0.22, 0.42, 0.48, m_core, loc=hm_loc + Vector((0, 0, 0.02)), rot=(0.18, 0.0, -0.10), bevel=0.2)

    export_glb("boss_forgeur_cendres.glb", 2.82)


# ==============================================================================
# 2. MALHYDRA, HYDRE À 3 TÊTES — boss_hydre_marais.glb (2.72m)
# ==============================================================================
def build_boss_hydre_marais():
    clear_scene()
    c_scale = hex_rgb("#2a4a2a")
    c_dark = hex_rgb("#182c18")
    c_belly = hex_rgb("#688a42")
    c_acid = hex_rgb("#9cff57")

    m_body = make_mat("skin_hydra", (1.0, 1.0, 1.0), rough=0.56, tex_kind="skin", nrm_str=1.65)
    m_crest = make_mat("skin_crest", hex_rgb("#489c2e"), rough=0.42, emit=c_acid, emit_str=0.85, tex_kind="skin", nrm_str=1.4)
    m_venom = make_mat("glow_venom", c_acid, rough=0.08, emit=c_acid, emit_str=4.4)
    m_fang = make_mat("fang_ivory", hex_rgb("#ecead0"), rough=0.26, tex_kind="stone")
    m_claw = make_mat("claw_dark", hex_rgb("#1c2418"), rough=0.32, metal=0.25, tex_kind="stone")

    def hydra_tint(co, n, tz):
        belly = smoothstep(0.0, -0.55, n.z) * smoothstep(0.65, 0.0, abs(co.x))
        sc_w = abs(fbm(co.x * 2.4, co.y * 2.4, co.z * 2.4, 4.0, 17.0))
        vein = smoothstep(0.08, 0.01, sc_w)
        spot = smoothstep(0.45, 0.85, fbm(co.x * 3.0, co.y * 3.0, co.z * 3.0, 6.0, 5.0))
        col = lerp_rgb(c_scale, c_dark, smoothstep(0.2, 0.9, n.z) * 0.45 + spot * 0.30)
        col = lerp_rgb(col, c_belly, belly * 0.78)
        col = lerp_rgb(col, c_acid, vein * 0.42)
        return col

    # Corps reptilien massif quadrupède semi-redressé
    elems = []
    mb_capsule(elems, (0, -0.78, 0.72), (0, -0.10, 0.86), 0.38, 0.52, 7)
    mb_capsule(elems, (0, -0.10, 0.86), (0, 0.52, 1.12), 0.52, 0.44, 7)
    elems += [
        {"co": (-0.28, 0.44, 1.06), "r": 0.34},
        {"co": (0.28, 0.44, 1.06), "r": 0.34},
    ]
    for s in (-1, 1):
        # Pattes avant puissantes
        mb_capsule(elems, (s * 0.36, 0.38, 0.98), (s * 0.60, 0.48, 0.56), 0.22, 0.16, 5)
        mb_capsule(elems, (s * 0.60, 0.48, 0.56), (s * 0.58, 0.62, 0.12), 0.16, 0.13, 5)
        elems.append({"co": (s * 0.58, 0.68, 0.10), "r": 0.18})
        # Pattes arrière massives
        mb_capsule(elems, (s * 0.34, -0.58, 0.78), (s * 0.62, -0.48, 0.48), 0.25, 0.17, 5)
        mb_capsule(elems, (s * 0.62, -0.48, 0.48), (s * 0.60, -0.54, 0.12), 0.17, 0.13, 5)
        elems.append({"co": (s * 0.60, -0.46, 0.10), "r": 0.18})
    mk_metaball("hydra_body", elems, m_body, resolution=0.044, displace=0.022, seed=21.0, tint_fn=hydra_tint)

    # Griffes aux 4 pattes (touchant Z=0)
    for s in (-1, 1):
        for lx, ly in [(s * 0.58, 0.68), (s * 0.60, -0.46)]:
            for ci in (-1, 0, 1):
                mk_crystal(f"claw_{s}_{ly:.1f}_{ci}", 0.045, 0.22, m_claw,
                           loc=(lx + ci * 0.09, ly + 0.18, 0.06), rot=(-1.35, 0, ci * -0.22), sides=4)

    # Queue fouet sinueuse avec écailles & crêtes venimeuses
    tail_pts = [
        ((0, -0.78, 0.72), 0.30, 1.0, 1.0, 0.0),
        ((0.18, -1.28, 0.56), 0.21, 1.0, 0.95, 0.0),
        ((0.52, -1.72, 0.44), 0.14, 1.0, 0.9, 0.0),
        ((0.88, -1.50, 0.62), 0.09, 1.0, 0.9, 0.0),
        ((0.72, -1.16, 0.96), 0.042, 1.0, 0.9, 0.0),
        ((0.56, -0.96, 1.18), 0.014, 1.0, 1.0, 0.0),
    ]
    mk_spline_tube("hydra_tail", tail_pts, m_body, seg=14, steps=4, scale_rib=0.07, tint_fn=hydra_tint)
    mk_crystal("tail_stinger", 0.055, 0.28, m_venom, loc=(0.54, -0.92, 1.24), rot=(0.65, -0.4, 0), sides=4)
    for k in range(5):
        t = (k + 1) / 6.0
        p = Vector(tail_pts[k][0]).lerp(Vector(tail_pts[k + 1][0]), 0.5)
        mk_crystal(f"tspine_{k}", 0.045, 0.24 - k * 0.025, m_crest, loc=(p.x, p.y, p.z + 0.12), rot=(0.35, 0, 0), sides=4)

    # Crêtes dorsales venimeuses sur le corps
    for i in range(6):
        mk_crystal(f"bspine_{i}", 0.068, 0.34 - abs(i - 2.5) * 0.04, m_crest, loc=(0, 0.40 - i * 0.22, 1.38 - i * 0.08), rot=(0.38, 0, 0), sides=4)

    # Helper pour sculpter chacune des 3 têtes + cou sinueux
    def build_hydra_head(tag, neck_pts, yaw, pitch, hscale=1.0):
        mk_spline_tube(f"neck_{tag}", neck_pts, m_body, seg=16, steps=4, scale_rib=0.06, tint_fn=hydra_tint)
        # Crêtes venimeuses le long du cou
        for ni in range(len(neck_pts) - 1):
            pA = Vector(neck_pts[ni][0])
            pB = Vector(neck_pts[ni + 1][0])
            pm = pA.lerp(pB, 0.55)
            mk_crystal(f"ncr_{tag}_{ni}", 0.046 * hscale, 0.28 * hscale, m_crest,
                       loc=(pm.x, pm.y - 0.11 * hscale, pm.z + 0.08 * hscale),
                       rot=(0.65, 0, yaw * 0.6), sides=4)
        # Poche à venin bioluminescente discrète sous la gorge
        tip = Vector(neck_pts[-1][0])
        mk_sphere(f"sac_{tag}", 0.095 * hscale, m_crest, loc=tip + Vector((0, 0.02, -0.10)) * hscale, scale=(0.82, 1.30, 0.58), seg=14, ring=10)

        # Tête sculptée dans un repère local orienté (yaw, pitch)
        R = Euler((pitch, 0.0, yaw)).to_matrix()

        def place(v):
            return tip + R @ (Vector(v) * hscale)

        # Crâne principal + museau sculpté + mâchoire inférieure ouverte + arcades sourcilières
        mk_box(f"skull_{tag}", 0.30 * hscale, 0.42 * hscale, 0.22 * hscale, m_body,
               loc=place((0, 0.16, 0.05)), rot=(pitch, 0, yaw), bevel=0.30, arch_y=0.04, tint_fn=hydra_tint, sub=1)
        mk_box(f"snout_{tag}", 0.21 * hscale, 0.38 * hscale, 0.13 * hscale, m_body,
               loc=place((0, 0.44, 0.02)), rot=(pitch - 0.05, 0, yaw), bevel=0.32, tint_fn=hydra_tint, sub=1)
        mk_box(f"jaw_{tag}", 0.19 * hscale, 0.44 * hscale, 0.10 * hscale, m_body,
               loc=place((0, 0.32, -0.17)), rot=(pitch - 0.42, 0, yaw), bevel=0.30, tint_fn=hydra_tint, sub=1)
        # Langue venimeuse fendue
        mk_blade(f"tongue_{tag}", place((0, 0.24, -0.07)), place((0, 0.60, -0.18)), 0.04 * hscale, 0.015 * hscale, m_venom)

        # Collerette / crêtes venimeuses de tête + yeux acides encastrés + crocs
        for s in (-1, 1):
            mk_box(f"brow_{tag}_{s}", 0.09 * hscale, 0.16 * hscale, 0.06 * hscale, m_body,
                   loc=place((s * 0.12, 0.24, 0.14)), rot=(pitch - 0.12, s * -0.25, yaw), bevel=0.32, tint_fn=hydra_tint)
            mk_crystal(f"frill_{tag}_{s}", 0.055 * hscale, 0.36 * hscale, m_crest,
                       loc=place((s * 0.20, -0.02, 0.14)), rot=(pitch + 0.55, s * 0.55, yaw), sides=4)
            mk_crystal(f"horn_{tag}_{s}", 0.045 * hscale, 0.30 * hscale, m_claw,
                       loc=place((s * 0.12, 0.02, 0.18)), rot=(pitch + 0.78, s * 0.35, yaw), sides=5)
            mk_sphere(f"eye_{tag}_{s}", 0.036 * hscale, m_venom, loc=place((s * 0.125, 0.26, 0.085)), seg=12, ring=8)
            for fi in range(3):
                fy = 0.34 + fi * 0.11
                l_z = -0.08 - (fy - 0.16) * 0.42
                mk_crystal(f"ufang_{tag}_{s}_{fi}", 0.020 * hscale, 0.12 * hscale, m_fang,
                           loc=place((s * 0.085, fy, -0.05)), rot=(pitch + math.pi, 0, yaw), sides=4)
                mk_crystal(f"lfang_{tag}_{s}_{fi}", 0.018 * hscale, 0.09 * hscale, m_fang,
                           loc=place((s * 0.075, fy - 0.04, l_z)), rot=(pitch - 0.42, 0, yaw), sides=4)

    # Cou Central (le plus haut, dressé à ~2.60m)
    build_hydra_head(
        "C",
        [
            ((0.0, 0.42, 1.15), 0.26, 1.0, 1.05, 0.0),
            ((-0.06, 0.62, 1.56), 0.21, 1.0, 1.05, 0.0),
            ((0.04, 0.44, 2.02), 0.18, 1.0, 1.05, 0.0),
            ((0.0, 0.68, 2.46), 0.16, 1.0, 1.0, 0.0),
        ],
        yaw=0.0, pitch=-0.12, hscale=1.08,
    )
    # Cou Gauche
    build_hydra_head(
        "L",
        [
            ((-0.24, 0.44, 1.08), 0.22, 1.0, 1.0, 0.0),
            ((-0.58, 0.68, 1.44), 0.18, 1.0, 1.0, 0.0),
            ((-0.72, 0.56, 1.84), 0.15, 1.0, 1.0, 0.0),
            ((-0.56, 0.86, 2.12), 0.14, 1.0, 1.0, 0.0),
        ],
        yaw=0.45, pitch=-0.04, hscale=0.96,
    )
    # Cou Droit
    build_hydra_head(
        "R",
        [
            ((0.24, 0.44, 1.08), 0.22, 1.0, 1.0, 0.0),
            ((0.60, 0.62, 1.52), 0.18, 1.0, 1.0, 0.0),
            ((0.76, 0.50, 1.94), 0.15, 1.0, 1.0, 0.0),
            ((0.58, 0.84, 2.24), 0.14, 1.0, 1.0, 0.0),
        ],
        yaw=-0.42, pitch=-0.06, hscale=0.98,
    )

    export_glb("boss_hydre_marais.glb", 2.72)


# ==============================================================================
# 3. SÉRAPHON, ARCHONTE BRISÉ — boss_archonte_cieux.glb (2.90m)
# ==============================================================================
def build_boss_archonte_cieux():
    clear_scene()
    c_marble = hex_rgb("#f4ecd8")
    c_vein = hex_rgb("#c6baa2")
    c_gold = hex_rgb("#ffd166")
    c_solar = hex_rgb("#fff5c8")

    m_marble = make_mat("stone_marble", (1.0, 1.0, 1.0), rough=0.36, tex_kind="stone", nrm_str=1.35)
    m_gold = make_mat("metal_gold", c_gold, rough=0.20, metal=0.82, tex_kind="metal", nrm_str=1.3)
    m_cloth = make_mat("cloth_archon", (1.0, 1.0, 1.0), rough=0.72, tex_kind="cloth", nrm_str=1.2)
    m_crys = make_mat("ice_crys_gold", c_gold, rough=0.14, metal=0.24, emit=hex_rgb("#ffb828"), emit_str=1.35, tex_kind="ice")
    m_solar = make_mat("glow_solar", c_solar, rough=0.06, emit=c_gold, emit_str=4.6)

    def marble_tint(co, n, tz):
        v = smoothstep(0.80, 0.96, abs(math.sin(co.x * 7.0 + co.z * 9.0 + fbm(co.x, co.y, co.z, 5.0, 3.0) * 3.0)))
        return lerp_rgb(c_marble, c_vein, v * 0.45)

    def cloth_tint(co, n, tz):
        return lerp_rgb(c_gold, c_marble, smoothstep(0.06, 0.24, tz))

    # Cuirasse de marbre héroïque en V + plastron sculpté + robe de guerre marbre/or
    mk_cyl("waist", 0.24, 0.30, 0.36, m_marble, loc=(0, 0, 1.24), bulge=0.08, tint_fn=marble_tint, sub=1)
    mk_cyl("cuirass", 0.27, 0.38, 0.66, m_marble, loc=(0, 0.02, 1.62), bulge=0.14, tint_fn=marble_tint, sub=1)
    for s in (-1, 1):
        mk_box(f"pect_{s}", 0.26, 0.20, 0.28, m_marble, loc=(s * 0.16, 0.20, 1.72), rot=(-0.12, s * 0.18, s * -0.18), bevel=0.25, tint_fn=marble_tint, sub=1)
    mk_box("chest_filigree", 0.26, 0.14, 0.38, m_gold, loc=(0, 0.26, 1.68), bevel=0.28, arch_y=0.06, sub=1)
    mk_crystal("chest_core", 0.095, 0.26, m_solar, loc=(0, 0.35, 1.70), rot=(-0.10, 0, 0), sides=4)
    mk_robe("war_skirt", 0.28, 0.56, 1.04, 0.68, m_cloth, seg=36, folds=10, tatter=0.06, tint_fn=cloth_tint, thick=0.024)
    mk_cyl("belt_gold", 0.30, 0.30, 0.12, m_gold, loc=(0, 0, 1.18), sub=1)

    # Heaume d'archonte ailé en marbre + masque d'or acéré + yeux solaires
    mk_sphere("helm", 0.22, m_marble, loc=(0, 0.04, 2.13), scale=(0.88, 1.06, 1.16), tint_fn=marble_tint, sub=1)
    mk_box("face_mask", 0.20, 0.18, 0.22, m_gold, loc=(0, 0.18, 2.09), bevel=0.28, arch_y=0.04, sub=1)
    mk_box("helm_crest", 0.07, 0.38, 0.26, m_gold, loc=(0, 0.00, 2.36), bevel=0.20, sub=1)
    for s in (-1, 1):
        mk_box(f"hbrow_{s}", 0.13, 0.12, 0.055, m_gold, loc=(s * 0.075, 0.22, 2.18), rot=(0.12, s * -0.24, s * 0.2), bevel=0.22)
        mk_sphere(f"eye_{s}", 0.028, m_solar, loc=(s * 0.065, 0.245, 2.13), seg=12, ring=8)
        mk_feather(f"hwing_{s}", (s * 0.18, 0.04, 2.18), (s * 0.36, -0.18, 2.48), width=0.075, thick=0.016, normal_hint=(0, 1, 0), mat=m_crys)

    # Auréole solaire brisée en lévitation derrière la tête (3 arcs séparés + pointes)
    halo_c = (0.0, -0.18, 2.30)
    halo_arcs = [(0.15, 1.65), (2.05, 1.55), (4.05, 1.55)]
    for idx, (st_a, arc_a) in enumerate(halo_arcs):
        mk_torus(f"halo_arc_{idx}", halo_c, 0.46, 0.036, m_gold, rot=(math.pi / 2, 0, 0), seg=24, rseg=10, arc=arc_a, start_ang=st_a)
        mid_a = st_a + arc_a * 0.5
        sp_loc = Vector((math.cos(mid_a) * 0.56, -0.18, 2.30 + math.sin(mid_a) * 0.56))
        mk_crystal(f"halo_sp_{idx}", 0.048, 0.28, m_solar, loc=sp_loc, rot=(0, math.pi / 2 - mid_a, 0), sides=4)
    for k in range(8):
        ang = k * math.pi * 2 / 8.0
        if abs((ang % 2.1) - 1.0) > 0.25:
            p_sp = Vector((math.cos(ang) * 0.52, -0.18, 2.30 + math.sin(ang) * 0.52))
            mk_crystal(f"hray_{k}", 0.032, 0.20, m_crys, loc=p_sp, rot=(0, math.pi / 2 - ang, 0), sides=4)

    # 4 GRANDES AILES DE CRISTAL DORÉ DÉPLOYÉES (2 supérieures + 2 inférieures)
    for s in (-1, 1):
        # Aile supérieure
        mk_spline_tube(
            f"uwing_arm_{s}",
            [((s * 0.26, -0.16, 1.82), 0.055), ((s * 0.68, -0.30, 2.26), 0.045), ((s * 1.18, -0.44, 2.58), 0.022)],
            m_gold, seg=10, steps=3,
        )
        for f in range(8):
            t = f / 7.0
            base = Vector((s * (0.34 + t * 0.84), -0.18 - t * 0.26, 1.88 + math.sin(t * 1.9) * 0.64))
            tip = Vector((s * (0.72 + t * 0.94), -0.34 - t * 0.36, 2.74 - t * 0.95))
            mat_w = m_crys if f % 2 == 0 else m_gold
            mk_feather(f"uwf_{s}_{f}", base, tip, width=0.145 - t * 0.04, thick=0.022, arch=0.05, normal_hint=(0, 1, 0.25), mat=mat_w)

        # Aile inférieure (déployée vers le bas et l'extérieur)
        mk_spline_tube(
            f"lwing_arm_{s}",
            [((s * 0.24, -0.18, 1.56), 0.048), ((s * 0.64, -0.30, 1.48), 0.036), ((s * 1.04, -0.42, 1.24), 0.018)],
            m_gold, seg=10, steps=3,
        )
        for f in range(6):
            t = f / 5.0
            base = Vector((s * (0.30 + t * 0.68), -0.20 - t * 0.20, 1.54 - t * 0.28))
            tip = Vector((s * (0.62 + t * 0.72), -0.36 - t * 0.24, 1.72 - t * 0.92))
            mat_w = m_gold if f % 2 == 0 else m_crys
            mk_feather(f"lwf_{s}_{f}", base, tip, width=0.125 - t * 0.03, thick=0.018, arch=0.04, normal_hint=(0, 1, 0.15), mat=mat_w)

        # Épaulières, bras, jambes, sabatons à Z=0
        mk_box(f"pauld_{s}", 0.34, 0.42, 0.26, m_gold, loc=(s * 0.44, 0.02, 1.88), rot=(0, s * 0.24, 0), bevel=0.22, arch_z=0.06)
        mk_limb(f"uarm_{s}", (s * 0.44, 0.02, 1.80), (s * 0.56, 0.14, 1.42), 0.11, 0.09, m_marble, tint_fn=marble_tint)
        mk_limb(f"farm_{s}", (s * 0.56, 0.14, 1.42), (s * 0.52, 0.34, 1.18), 0.10, 0.085, m_gold)
        mk_limb(f"leg_{s}", (s * 0.19, 0.0, 0.96), (s * 0.21, 0.02, 0.12), 0.14, 0.11, m_marble, tint_fn=marble_tint)
        mk_box(f"sabaton_{s}", 0.19, 0.34, 0.14, m_gold, loc=(s * 0.21, 0.08, 0.07), bevel=0.26)

    # Éclat cristallin flottant de l'aile brisée (asymétrie caractéristique de l'Archonte Brisé)
    mk_crystal("broken_shard_1", 0.07, 0.36, m_crys, loc=(-1.38, -0.48, 2.48), rot=(0.3, -0.9, 0.2), sides=4)
    mk_crystal("broken_shard_2", 0.05, 0.26, m_solar, loc=(-1.22, -0.44, 2.66), rot=(-0.2, -0.7, 0.1), sides=4)

    # Longue lance radiante (main droite) + garde ailée + bouclier céleste brisé (main gauche)
    sp_p0 = Vector((0.52, 0.06, 0.08))
    sp_p1 = Vector((0.56, 0.62, 2.48))
    sp_u = (sp_p1 - sp_p0).normalized()
    mk_limb("spear_haft", sp_p0, sp_p1, 0.034, 0.032, m_gold, seg=14, sub=1)
    for gs in (-1, 1):
        mk_crystal(f"spear_gwing_{gs}", 0.042, 0.24, m_gold, loc=sp_p1 - sp_u * 0.10 + Vector((gs * 0.09, 0, 0)), rot=(-0.23, gs * 0.92, 0), sides=4)
    mk_crystal("spear_blade", 0.095, 0.62, m_solar, loc=sp_p1 + sp_u * 0.18, rot=(-0.23, 0, 0), sides=4)
    mk_box("shield", 0.08, 0.48, 0.88, m_marble, loc=(-0.56, 0.36, 1.24), rot=(0, 0, 0.28), bevel=0.18, arch_y=0.06, tint_fn=marble_tint, sub=1)
    mk_box("shield_trim", 0.10, 0.32, 0.64, m_gold, loc=(-0.57, 0.36, 1.24), rot=(0, 0, 0.28), bevel=0.22, sub=1)
    mk_sphere("shield_gem", 0.095, m_solar, loc=(-0.62, 0.38, 1.28), seg=14, ring=10)

    export_glb("boss_archonte_cieux.glb", 2.90)


# ==============================================================================
# 4. VALKOR, CHEVALIER DU NÉANT — boss_chevalier_neant.glb (2.78m)
# ==============================================================================
def build_boss_chevalier_neant():
    clear_scene()
    c_obs = hex_rgb("#181224")
    c_obs_hi = hex_rgb("#2c1e42")
    c_plasma = hex_rgb("#ff2a7a")
    c_violet = hex_rgb("#7b2cbf")

    m_armor = make_mat("obs_armor", (1.0, 1.0, 1.0), rough=0.26, metal=0.76, tex_kind="metal", nrm_str=1.55)
    m_cape = make_mat("cloth_stellar", (1.0, 1.0, 1.0), rough=0.74, tex_kind="cloth", nrm_str=1.25)
    m_plasma = make_mat("glow_plasma", c_plasma, rough=0.08, emit=c_plasma, emit_str=4.6)
    m_crys = make_mat("crys_void", hex_rgb("#5e1454"), rough=0.14, metal=0.35, emit=c_plasma, emit_str=1.45, tex_kind="ice")

    def void_armor_tint(co, n, tz):
        crack = abs(fbm(co.x * 2.8, co.y * 2.8, co.z * 2.8, 4.2, 7.0))
        fiss = smoothstep(0.065, 0.008, crack)
        base = lerp_rgb(c_obs, c_obs_hi, smoothstep(0.2, 0.9, n.z) * 0.45)
        return lerp_rgb(base, c_plasma, fiss * 0.88)

    def stellar_cape_tint(co, n, tz):
        star = smoothstep(0.84, 0.95, fbm(co.x * 6.5, co.y * 6.5, co.z * 6.5, 9.5, 42.0))
        neb = smoothstep(0.35, 0.85, math.sin(co.x * 5.0 + co.z * 4.0) * 0.5 + 0.5)
        base = lerp_rgb(hex_rgb("#100a1c"), hex_rgb("#2c1248"), neb * 0.55)
        base = lerp_rgb(base, c_plasma, smoothstep(0.18, 0.0, tz) * 0.50)
        return lerp_rgb(base, hex_rgb("#ff99dd"), star * 0.95)

    # Cuirasse gothique en V d'obsidienne fissurée + faille du néant sur le torse
    mk_cyl("waist", 0.26, 0.33, 0.40, m_armor, loc=(0, 0, 1.24), tint_fn=void_armor_tint, sub=1)
    mk_cyl("cuirass", 0.29, 0.42, 0.72, m_armor, loc=(0, 0.02, 1.66), bulge=0.14, tint_fn=void_armor_tint, sub=1)
    for s in (-1, 1):
        mk_box(f"chest_pl_{s}", 0.28, 0.22, 0.32, m_armor, loc=(s * 0.18, 0.22, 1.74), rot=(-0.12, s * 0.22, s * -0.18), bevel=0.18, tint_fn=void_armor_tint, sub=1)
    mk_crystal("void_rift", 0.09, 0.42, m_plasma, loc=(0, 0.35, 1.70), rot=(-0.12, 0, 0), sides=4)
    mk_robe("void_skirt", 0.32, 0.54, 0.88, 0.76, m_cape, seg=32, folds=8, tatter=0.12, tint_fn=stellar_cape_tint, thick=0.020)

    # Heaume d'obsidienne à visière acérée + grandes cornes de chevalier du néant
    mk_box("helm", 0.32, 0.38, 0.44, m_armor, loc=(0, 0.04, 2.22), bevel=0.22, arch_y=0.06, tint_fn=void_armor_tint, sub=1)
    mk_box("helm_crest", 0.07, 0.42, 0.24, m_armor, loc=(0, 0.02, 2.46), bevel=0.16, tint_fn=void_armor_tint, sub=1)
    for s in (-1, 1):
        mk_box(f"eye_slit_{s}", 0.11, 0.08, 0.036, m_plasma, loc=(s * 0.075, 0.25, 2.24), rot=(0, s * -0.22, 0), bevel=0.2)
        mk_spline_tube(
            f"dhorn_{s}",
            [((s * 0.16, 0.04, 2.36), 0.072), ((s * 0.34, -0.04, 2.56), 0.048), ((s * 0.28, 0.08, 2.82), 0.012)],
            m_armor, seg=12, steps=3, tint_fn=void_armor_tint,
        )

    # Épaulières massives à pointes multiples
    for s in (-1, 1):
        mk_box(f"pauld_{s}", 0.42, 0.52, 0.36, m_armor, loc=(s * 0.56, 0.02, 1.92), rot=(0, s * 0.30, 0), bevel=0.18, arch_z=0.08, tint_fn=void_armor_tint, sub=1)
        for k, (px, py, pz, ph, rot_y) in enumerate([
            (0.68, 0.02, 2.18, 0.46, 0.42),
            (0.84, 0.04, 2.02, 0.38, 0.78),
            (0.64, -0.14, 2.12, 0.32, 0.36),
        ]):
            mk_crystal(f"pspike_{s}_{k}", 0.055, ph, m_crys if k == 0 else m_armor,
                       loc=(s * px, py, pz), rot=(0.18, s * rot_y, 0), sides=4, tint_fn=None if k == 0 else void_armor_tint)
        # Bras, gantelets, grèves, genouillères à pointes, sabatons à Z=0
        mk_limb(f"uarm_{s}", (s * 0.54, 0.0, 1.84), (s * 0.62, 0.12, 1.40), 0.13, 0.10, m_armor, tint_fn=void_armor_tint, sub=1)
        mk_limb(f"farm_{s}", (s * 0.62, 0.12, 1.40), (s * 0.58, 0.34, 1.12), 0.12, 0.095, m_armor, tint_fn=void_armor_tint, sub=1)
        mk_box(f"tasset_{s}", 0.24, 0.32, 0.42, m_armor, loc=(s * 0.34, 0.08, 1.02), rot=(0, s * 0.18, 0), bevel=0.16, tint_fn=void_armor_tint, sub=1)
        mk_limb(f"thigh_{s}", (s * 0.23, 0.0, 1.00), (s * 0.25, 0.02, 0.56), 0.17, 0.14, m_armor, tint_fn=void_armor_tint, sub=1)
        mk_crystal(f"knee_{s}", 0.07, 0.24, m_crys, loc=(s * 0.25, 0.19, 0.58), rot=(-0.48, s * 0.15, 0), sides=4)
        mk_limb(f"shin_{s}", (s * 0.25, 0.02, 0.56), (s * 0.25, 0.0, 0.10), 0.15, 0.13, m_armor, tint_fn=void_armor_tint, sub=1)
        mk_box(f"sabaton_{s}", 0.22, 0.40, 0.15, m_armor, loc=(s * 0.25, 0.09, 0.075), bevel=0.22, tint_fn=void_armor_tint, sub=1)

    # Grande cape stellaire déployée dans le dos
    mk_cape("stellar_cape", w_top=0.44, w_bot=0.92, h=1.84, top_y=-0.24, bot_y=-0.70, z_top=1.94,
            mat=m_cape, seg_x=20, seg_z=14, folds=5, tatter=0.16, seed=9.0, tint_fn=stellar_cape_tint)

    # Grande hallebarde du néant (lame croissant acérée + tranchant plasma magenta)
    hb_p0 = Vector((0.58, 0.04, 0.06))
    hb_p1 = Vector((0.62, 0.62, 2.52))
    hb_u = (hb_p1 - hb_p0).normalized()
    mk_limb("halb_shaft", hb_p0, hb_p1, 0.036, 0.036, m_armor, seg=12, tint_fn=void_armor_tint, sub=1)
    mk_crystal("halb_top_spike", 0.085, 0.64, m_plasma, loc=hb_p1 + hb_u * 0.18, rot=(-0.23, 0, 0), sides=4)
    mk_feather("halb_axe", hb_p1 - hb_u * 0.26, hb_p1 + Vector((0.0, 0.44, -0.10)), width=0.34, thick=0.024, arch=0.0, normal_hint=(1, 0, 0), mat=m_armor, tint_fn=void_armor_tint)
    mk_feather("halb_edge", hb_p1 - hb_u * 0.26 + Vector((0, 0.06, 0)), hb_p1 + Vector((0.0, 0.49, -0.10)), width=0.36, thick=0.012, arch=0.0, normal_hint=(1, 0, 0), mat=m_plasma)
    mk_crystal("halb_beak", 0.055, 0.34, m_crys, loc=hb_p1 - hb_u * 0.22 + Vector((0, -0.18, 0.04)), rot=(1.35, 0, 0), sides=4)

    export_glb("boss_chevalier_neant.glb", 2.78)


# ==============================================================================
# 5. ARACHNIA, MATRIARCHE CRISTAL — boss_reine_araignee.glb (2.60m)
# ==============================================================================
def build_boss_reine_araignee():
    clear_scene()
    c_chitin = hex_rgb("#241834")
    c_chitin_hi = hex_rgb("#48286e")
    c_am = hex_rgb("#c77dff")
    c_eye = hex_rgb("#ff1e42")

    m_chitin = make_mat("obs_chitin", (1.0, 1.0, 1.0), rough=0.28, metal=0.62, tex_kind="metal", nrm_str=1.5)
    m_crys = make_mat("ice_amethyst", c_am, rough=0.12, metal=0.22, emit=hex_rgb("#9d4edd"), emit_str=1.45, tex_kind="ice")
    m_glow = make_mat("glow_amethyst", hex_rgb("#e4b8ff"), rough=0.08, emit=c_am, emit_str=3.8)
    m_eye = make_mat("eye_crimson", c_eye, rough=0.06, emit=c_eye, emit_str=4.8)

    def chitin_tint(co, n, tz):
        seam = smoothstep(0.75, 0.96, math.sin(co.y * 12.0 + co.z * 8.0))
        return lerp_rgb(c_chitin, c_chitin_hi, smoothstep(0.1, 0.9, n.z) * 0.55 + seam * 0.25)

    # Céphalothorax massif dressé + plaques dorsales
    mk_sphere("ceph_core", 0.44, m_chitin, loc=(0, 0.48, 1.18), scale=(1.05, 1.25, 0.88), sculpt=0.06, tint_fn=chitin_tint)
    mk_box("ceph_carapace", 0.68, 0.78, 0.34, m_chitin, loc=(0, 0.48, 1.40), rot=(-0.22, 0, 0), bevel=0.26, arch_z=0.08, tint_fn=chitin_tint)
    mk_box("head_brow", 0.44, 0.32, 0.24, m_chitin, loc=(0, 0.92, 1.28), rot=(0.18, 0, 0), bevel=0.28, tint_fn=chitin_tint)

    # Couronne de mandibules et cornes royales en cristal améthyste
    for ci in range(-3, 4):
        ang = ci * 0.28
        mk_crystal(
            f"crown_horn_{ci}",
            0.058 - abs(ci) * 0.005,
            0.54 - abs(ci) * 0.06,
            m_crys if ci % 2 == 0 else m_chitin,
            loc=(math.sin(ang) * 0.26, 0.76 - abs(ci) * 0.04, 1.56 + (3 - abs(ci)) * 0.05),
            rot=(0.28, ang * 1.1, 0),
            sides=5,
            tint_fn=None if ci % 2 == 0 else chitin_tint,
        )

    # 8 yeux multiples rouges + mandibules géantes + chélicères venimeux
    for s in (-1, 1):
        for ex, ey, ez, er in [
            (0.08, 1.07, 1.32, 0.052),
            (0.18, 1.02, 1.35, 0.038),
            (0.14, 1.06, 1.23, 0.032),
            (0.24, 0.95, 1.28, 0.028),
        ]:
            mk_sphere(f"eye_{s}_{ex:.2f}_{ez:.2f}", er, m_eye, loc=(s * ex, ey, ez), seg=12, ring=8)
        # Mandibules externes articulées + crocs améthyste solidement ancrés
        mk_spline_tube(
            f"mand_{s}",
            [((s * 0.22, 0.92, 1.16), 0.082), ((s * 0.34, 1.18, 1.04), 0.064), ((s * 0.20, 1.32, 0.94), 0.028)],
            m_chitin, seg=12, steps=3, tint_fn=chitin_tint,
        )
        mk_crystal(f"fang_{s}", 0.046, 0.28, m_glow, loc=(s * 0.17, 1.28, 0.90), rot=(2.05, -s * 0.45, 0), sides=5)
        mk_crystal(f"ifang_{s}", 0.036, 0.22, m_crys, loc=(s * 0.085, 1.06, 1.00), rot=(2.85, s * 0.12, 0), sides=5)

    # Abdomen gemme améthyste lumineux facetté + crête de flèches cristallines (jusqu'à Z=2.60)
    mk_crystal("abdomen_gem", 0.68, 1.48, m_crys, loc=(0, -0.62, 1.50), rot=(1.05, 0, 0), sides=10)
    mk_sphere("abdomen_core", 0.44, m_glow, loc=(0, -0.58, 1.48), rot=(-0.48, 0, 0), scale=(0.82, 1.08, 0.88), seg=18, ring=12)
    # Berceau de chitine sombre enserrant l'abdomen gemme
    for ri in range(4):
        yr = -0.18 - ri * 0.26
        zr = 1.18 + ri * 0.16
        rr = 0.58 - abs(ri - 1.5) * 0.08
        mk_torus(f"abd_rib_{ri}", (0, yr, zr), rr, 0.062, m_chitin, rot=(math.pi / 2 - 0.48, 0, 0), seg=20, rseg=8, arc=math.pi * 1.24, start_ang=math.pi * 0.88, tint_fn=chitin_tint)

    # Flèches de cristal améthyste couronnant l'abdomen jusqu'au sommet
    spires = [
        (0.0, -0.56, 2.26, 0.20, 0.88, 0.22, 0.0),
        (-0.28, -0.44, 2.06, 0.14, 0.66, 0.18, -0.35),
        (0.28, -0.44, 2.06, 0.14, 0.66, 0.18, 0.35),
        (-0.24, -0.82, 2.08, 0.13, 0.62, 0.45, -0.30),
        (0.24, -0.82, 2.08, 0.13, 0.62, 0.45, 0.30),
        (0.0, -1.04, 1.92, 0.15, 0.58, 0.68, 0.0),
    ]
    for idx, (sx, sy, sz, sr, sh, rx, ry) in enumerate(spires):
        mk_crystal(f"asp_{idx}", sr, sh, m_crys if idx % 2 == 0 else m_glow, loc=(sx, sy, sz), rot=(rx, ry, 0), sides=6)

    # 8 longues pattes cristallines hautement arquées (pieds à Z=0)
    leg_configs = [
        # (y_root, knee_xyz, foot_xyz)
        (0.68, (0.98, 1.06, 2.08), (1.38, 1.24, 0.0)),
        (0.46, (1.18, 0.56, 2.22), (1.62, 0.66, 0.0)),
        (0.24, (1.18, 0.02, 2.12), (1.60, -0.06, 0.0)),
        (0.02, (1.02, -0.56, 1.92), (1.42, -0.78, 0.0)),
    ]
    for s in (-1, 1):
        for li, (yr, kn, ft) in enumerate(leg_configs):
            root = Vector((s * 0.34, yr, 1.12))
            knee = Vector((s * kn[0], kn[1], kn[2]))
            foot = Vector((s * ft[0], ft[1], ft[2]))
            mid_low = knee.lerp(foot, 0.55) + Vector((s * 0.12, 0, 0.12))
            mk_limb(f"l1_{s}_{li}", root, knee, 0.115, 0.078, m_chitin, seg=12, tint_fn=chitin_tint, sub=1)
            mk_sphere(f"kn_{s}_{li}", 0.095, m_glow, loc=knee, seg=12, ring=8)
            mk_crystal(f"kn_sp_{s}_{li}", 0.050, 0.32, m_crys, loc=knee + Vector((0, 0, 0.16)), rot=(0, s * 0.35, 0), sides=4)
            mk_limb(f"l2_{s}_{li}", knee, mid_low, 0.076, 0.052, m_chitin, seg=10, tint_fn=chitin_tint, sub=1)
            mk_limb(f"l3_{s}_{li}", mid_low, foot, 0.052, 0.018, m_crys, seg=8)

    export_glb("boss_reine_araignee.glb", 2.60)


# ==============================================================================
# 6. TECTON, COLOSSE DE MAGMA — boss_colosse_obsidienne.glb (2.88m)
# ==============================================================================
def build_boss_colosse_obsidienne():
    clear_scene()
    c_obs = hex_rgb("#1c181e")
    c_obs_edge = hex_rgb("#342a36")
    c_lava = hex_rgb("#ff4800")
    c_core = hex_rgb("#ffe066")

    m_obs = make_mat("stone_obs", (1.0, 1.0, 1.0), rough=0.38, metal=0.30, tex_kind="stone", nrm_str=1.7)
    m_lava = make_mat("glow_lava", c_lava, rough=0.14, emit=c_lava, emit_str=2.3)
    m_core = make_mat("glow_magma_core", c_core, rough=0.06, emit=hex_rgb("#ff9810"), emit_str=3.8)

    def obs_tint(co, n, tz):
        seam = smoothstep(0.14, 0.015, abs(fbm(co.x * 2.4, co.y * 2.4, co.z * 2.4, 4.5, 19.0)))
        col = lerp_rgb(c_obs, c_obs_edge, smoothstep(0.2, 0.9, n.z) * 0.45)
        return lerp_rgb(col, hex_rgb("#ff6a1a"), seam * 0.65)

    # Noyau interne de lave compact (reste au coeur pour former les rivières entre les plaques)
    elems = []
    mb_capsule(elems, (0, 0, 1.06), (0, 0.02, 1.94), 0.24, 0.36, 7)
    for s in (-1, 1):
        mb_capsule(elems, (s * 0.44, 0.0, 1.84), (s * 0.72, 0.14, 1.32), 0.14, 0.11, 5)
        mb_capsule(elems, (s * 0.72, 0.14, 1.32), (s * 0.84, 0.36, 0.72), 0.12, 0.12, 5)
        mb_capsule(elems, (s * 0.30, 0.0, 1.02), (s * 0.34, 0.0, 0.16), 0.15, 0.13, 6)
    mk_metaball("lava_core", elems, m_lava, resolution=0.044, displace=0.015, seed=31.0)

    # Rivières de lave sinueuses incrustées entre les plaques d'obsidienne
    mk_spline_tube(
        "lava_river_chest",
        [((0, 0.30, 1.18), 0.048), ((-0.10, 0.36, 1.52), 0.056), ((0.08, 0.38, 1.82), 0.050), ((0, 0.28, 2.08), 0.036)],
        m_core, seg=10, steps=3,
    )

    # Plaques d'obsidienne massives imbriquées autour du noyau (80% roche volcanique / 20% failles de lave)
    slab_specs = [
        ("chest_L", (-0.28, 0.18, 1.76), (0.48, 0.56, 0.56), (0.08, -0.18, -0.14)),
        ("chest_R", (0.28, 0.18, 1.74), (0.48, 0.56, 0.58), (0.06, 0.18, 0.14)),
        ("abs_L", (-0.21, 0.18, 1.28), (0.38, 0.46, 0.44), (-0.06, -0.10, -0.1)),
        ("abs_R", (0.21, 0.18, 1.28), (0.38, 0.46, 0.44), (-0.06, 0.10, 0.1)),
        ("back_L", (-0.28, -0.24, 1.76), (0.48, 0.44, 0.66), (-0.12, -0.16, 0.1)),
        ("back_R", (0.28, -0.24, 1.78), (0.48, 0.44, 0.66), (-0.12, 0.16, -0.1)),
        ("pelvis", (0.0, 0.02, 0.96), (0.70, 0.58, 0.34), (0, 0, 0)),
    ]
    for idx, (nm, lc, sz, rt) in enumerate(slab_specs):
        mk_box(nm, sz[0], sz[1], sz[2], m_obs, loc=lc, rot=rt, bevel=0.14, segs=1, sculpt=0.048, smooth=False, seed=40 + idx, tint_fn=obs_tint)

    # Épaules volcaniques + avant-bras d'obsidienne + Énormes poings-météores
    for s in (-1, 1):
        mk_box(f"sh_boulder_{s}", 0.56, 0.60, 0.56, m_obs, loc=(s * 0.68, 0.0, 2.08), rot=(0.08, s * 0.26, s * 0.15),
               bevel=0.12, segs=1, sculpt=0.06, smooth=False, seed=51 + s, tint_fn=obs_tint)
        mk_crystal(f"sh_spire_{s}", 0.14, 0.46, m_obs, loc=(s * 0.74, -0.06, 2.42), rot=(-0.15, s * 0.32, 0), sides=5, tint_fn=obs_tint)
        mk_box(f"uarm_slab_{s}", 0.38, 0.40, 0.48, m_obs, loc=(s * 0.72, 0.10, 1.56), rot=(0.24, s * 0.16, 0),
               bevel=0.14, segs=1, sculpt=0.04, smooth=False, seed=61 + s, tint_fn=obs_tint)
        mk_box(f"farm_slab_{s}", 0.36, 0.38, 0.46, m_obs, loc=(s * 0.78, 0.26, 1.10), rot=(0.38, s * 0.12, 0),
               bevel=0.14, segs=1, sculpt=0.045, smooth=False, seed=65 + s, tint_fn=obs_tint)
        # Énorme poing-météore en obsidienne fissurée + rivière de lave en surface
        f_ctr = Vector((s * 0.86, 0.42, 0.64))
        mk_sphere(f"meteor_core_{s}", 0.24, m_lava, loc=f_ctr, seg=14, ring=10)
        mk_box(f"meteor_fist_{s}", 0.60, 0.64, 0.60, m_obs, loc=f_ctr, rot=(0.25, s * 0.22, s * 0.18),
               bevel=0.16, segs=1, sculpt=0.085, smooth=False, seed=71 + s, tint_fn=obs_tint)
        mk_torus(f"fist_lava_{s}", f_ctr + Vector((0, 0.04, 0)), 0.31, 0.032, m_core, rot=(0.9, s * 0.4, 0), seg=18, rseg=8)
        # Jambes de basalte + pieds d'obsidienne massifs à Z=0
        mk_box(f"thigh_slab_{s}", 0.40, 0.44, 0.48, m_obs, loc=(s * 0.32, 0.02, 0.72), bevel=0.14, segs=1, sculpt=0.04, smooth=False, seed=81 + s, tint_fn=obs_tint)
        mk_box(f"shin_slab_{s}", 0.38, 0.42, 0.46, m_obs, loc=(s * 0.34, 0.02, 0.30), bevel=0.14, segs=1, sculpt=0.04, smooth=False, seed=91 + s, tint_fn=obs_tint)
        mk_box(f"foot_slab_{s}", 0.40, 0.58, 0.18, m_obs, loc=(s * 0.34, 0.10, 0.09), bevel=0.16, segs=1, sculpt=0.03, smooth=False, seed=95 + s, tint_fn=obs_tint)

    # Tête volcanique + Couronne volcanique de pics d'obsidienne & cratère de lave
    mk_sphere("head_lava", 0.22, m_lava, loc=(0, 0.12, 2.24), seg=16, ring=12)
    mk_box("head_obs", 0.46, 0.46, 0.44, m_obs, loc=(0, 0.14, 2.28), bevel=0.16, segs=1, sculpt=0.045, smooth=False, seed=99, tint_fn=obs_tint)
    mk_sphere("caldera_pool", 0.18, m_lava, loc=(0, 0.10, 2.49), scale=(1.0, 1.0, 0.45), seg=14, ring=8)
    for s in (-1, 1):
        mk_box(f"eye_{s}", 0.095, 0.08, 0.055, m_core, loc=(s * 0.10, 0.37, 2.30), rot=(0, s * -0.22, 0), bevel=0.2)
    # Couronne de 7 pics volcaniques autour de la tête
    for k in range(7):
        ang = k * math.pi * 2 / 7.0
        px, py = math.cos(ang) * 0.22, 0.10 + math.sin(ang) * 0.22
        mk_crystal(f"vcrown_{k}", 0.088, 0.46 + (k % 2) * 0.14, m_obs, loc=(px, py, 2.58), rot=(-math.sin(ang) * 0.22, math.cos(ang) * 0.22, 0), sides=5, tint_fn=obs_tint)

    export_glb("boss_colosse_obsidienne.glb", 2.88)


# ==============================================================================
# EXÉCUTION
# ==============================================================================
BUILDERS = [
    ("boss_forgeur_cendres", build_boss_forgeur_cendres),
    ("boss_hydre_marais", build_boss_hydre_marais),
    ("boss_archonte_cieux", build_boss_archonte_cieux),
    ("boss_chevalier_neant", build_boss_chevalier_neant),
    ("boss_reine_araignee", build_boss_reine_araignee),
    ("boss_colosse_obsidienne", build_boss_colosse_obsidienne),
]

target = "all"
if "--" in sys.argv:
    args = sys.argv[sys.argv.index("--") + 1:]
    if args:
        target = args[0].lower()

for bid, fn in BUILDERS:
    if target == "all" or target == bid:
        fn()

print(f"DONE HIST BOSS LOT 2 ({target})!")
