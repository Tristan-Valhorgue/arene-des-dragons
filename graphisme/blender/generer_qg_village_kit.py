# -*- coding: utf-8 -*-
"""Générateur Blender 5.3 UHQ du kit village médiéval-fantasy (5 modèles)
pour le QG 3D d'Arène des Dragons -> models/qg_uhq/*.glb :
- sanctuaire.glb : Monumental Sanctuaire des Dragons (podium double, 6 colonnes, arche triomphale ailée, blason solaire, 4 braseros)
- maison_a.glb   : Maison médiévale à colombages (toit ardoise bleu-nuit, lucarne, cheminée, porte cintrée, 3 fenêtres ambre)
- maison_b.glb   : Auberge / Cottage à tourelle (encorbellement colombages, toit tuiles terre-cuite, tourelle conique, enseigne dorée)
- fontaine.glb   : Fontaine du Dragon octogonale (bassin pierre/or, eau turquoise lumineuse, 2 vasques, statue dorée de dragon)
- tour_garde.glb : Tour de garde médiévale (base rocheuse, fût octogonal, mâchicoulis & créneaux, toit ardoise, girouette, bannière)
"""
import bpy, bmesh, math, os
from mathutils import Vector

OUT_DIR = r"c:\Users\T\Documents\qg\arene-des-dragons\models\qg_uhq"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def hex_rgb(h):
    h = h.lstrip("#")
    return tuple((int(h[i:i + 2], 16) / 255.0) ** 2.2 for i in (0, 2, 4))


def mat(name, col, rough=0.72, metal=0.0, emit=None, emit_str=0.0):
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
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = smooth
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = loc
    ob.rotation_euler = rot
    ob.scale = scale
    if m:
        ob.data.materials.append(m)
    return ob


def mk_box(name, sx, sy, sz, m, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.08, segs=1, wave=0.0, arch=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    if wave or arch:
        bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=3, use_grid_fill=True)
    for v in bm.verts:
        nx, ny, nz = v.co.x * 2.0, v.co.y * 2.0, v.co.z * 2.0
        v.co.x *= sx
        v.co.y *= sy
        v.co.z *= sz
        if wave:
            v.co.y += math.sin(nx * 2.2 + nz * 2.4) * wave * max(0.0, 0.5 - nz * 0.5)
        if arch:
            v.co.y += (1.0 - nx * nx) * arch
    if bevel > 0:
        bw = min(sx, sy, sz) * bevel
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bw, segments=segs, affect="EDGES", clamp_overlap=True)
    return add_bm(name, bm, m, loc, rot, smooth=(segs >= 2 or wave != 0 or arch != 0))


def mk_cyl(name, r1, r2, h, m, loc=(0, 0, 0), rot=(0, 0, 0), seg=18, flute=0.0, bulge=0.0, smooth=True):
    if smooth:
        seg = max(seg, 20)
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
            bm.faces.new((rvs[j][i], rvs[j][ni], rvs[j + 1][ni], rvs[j + 1][i]))
    bm.faces.new(list(reversed(rvs[0])))
    bm.faces.new(rvs[-1])
    return add_bm(name, bm, m, loc, rot, smooth=smooth)


def mk_cone(name, r, h, m, loc=(0, 0, 0), rot=(0, 0, 0), seg=16, flare=0.0, smooth=True):
    if smooth:
        seg = max(seg, 18)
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
            bm.faces.new((rvs[j][i], rvs[j][ni], rvs[j + 1][ni], rvs[j + 1][i]))
    bm.faces.new(list(reversed(rvs[0])))
    bm.faces.new(rvs[-1])
    return add_bm(name, bm, m, loc, rot, smooth=smooth)


def mk_rock(name, r, m, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), sculpt=0.26, freq=2.8, seed=1.0, seg=18, ring=12):
    seg = max(seg, 18)
    ring = max(ring, 10)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=ring, radius=r)
    for v in bm.verts:
        nx, ny, nz = v.co.x / r, v.co.y / r, v.co.z / r
        d = 1.0 + fbm(nx, ny, nz, freq, seed) * sculpt + fbm(nx, ny, nz, freq * 2.3, seed + 7.1) * (sculpt * 0.28)
        v.co *= d
        if v.co.z < -r * 0.70:
            v.co.z = -r * 0.70
    return add_bm(name, bm, m, loc, rot, scale, smooth=True)


def mk_arch(name, radius, tube_r, m, loc=(0, 0, 0), rot=(0, 0, 0), arc=math.pi, seg_a=22, seg_t=10, start_a=0.0):
    seg_a = max(seg_a, 22)
    seg_t = max(seg_t, 8)
    bm = bmesh.new()
    rings = []
    for j in range(seg_a + 1):
        a = start_a + (j / seg_a) * arc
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
            bm.faces.new((rings[j][i], rings[j][ni], rings[j + 1][ni], rings[j + 1][i]))
    if abs(arc - 2.0 * math.pi) > 1e-3:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    return add_bm(name, bm, m, loc, rot, smooth=True)


def mk_horn(name, base, dir_v, length, r0, curve_up, m, segs=8, seg=8, tip_ratio=0.08):
    bm = bmesh.new()
    rings = []
    p = Vector(base)
    d = Vector(dir_v).normalized()
    pts = [
        (p + d * (length * (i / segs)) + Vector((0, 0, curve_up * ((i / segs) ** 1.7))),
         max(0.012, r0 * (1.0 - (1.0 - tip_ratio) * (i / segs))))
        for i in range(segs + 1)
    ]
    for idx, (pt, rad) in enumerate(pts):
        tang = (pts[min(segs, idx + 1)][0] - pts[max(0, idx - 1)][0]).normalized()
        up = Vector((0, 0, 1)) if abs(tang.z) < 0.92 else Vector((1, 0, 0))
        sd = tang.cross(up).normalized()
        up2 = sd.cross(tang).normalized()
        rv = []
        for i in range(seg):
            a = 2.0 * math.pi * i / seg
            rv.append(bm.verts.new(pt + (sd * math.cos(a) + up2 * math.sin(a)) * rad))
        rings.append(rv)
    for j in range(segs):
        for i in range(seg):
            ni = (i + 1) % seg
            bm.faces.new((rings[j][i], rings[j][ni], rings[j + 1][ni], rings[j + 1][i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return add_bm(name, bm, m, smooth=True)


def mk_column(name, x, y, z0, h, r, m_st, m_trim):
    mk_box(f"{name}_pl", r * 2.25, r * 2.25, h * 0.08, m_st, (x, y, z0 + h * 0.04), bevel=0.14, segs=1)
    mk_cyl(f"{name}_bs", r * 1.20, r * 1.02, h * 0.06, m_trim, (x, y, z0 + h * 0.10), seg=18)
    mk_cyl(f"{name}_sh", r, r * 0.88, h * 0.74, m_st, (x, y, z0 + h * 0.50), seg=18, flute=0.09)
    mk_cyl(f"{name}_nk", r * 0.94, r * 0.94, h * 0.03, m_trim, (x, y, z0 + h * 0.86), seg=18)
    mk_cyl(f"{name}_cp", r * 0.95, r * 1.32, h * 0.08, m_trim, (x, y, z0 + h * 0.91), seg=18)
    mk_box(f"{name}_ab", r * 2.30, r * 2.30, h * 0.06, m_st, (x, y, z0 + h * 0.97), bevel=0.14, segs=1)


def mk_banner(name, x, y, z, w, h, m_pole, m_cloth, m_gold, rot_z=0.0):
    """Wall-mounted waving heraldic banner with pointed tail (no vertical pole under it)."""
    dx, dy = math.cos(rot_z), math.sin(rot_z)
    # Crossbar & finials
    mk_box(f"{name}_cb", w * 1.18, 0.06, 0.06, m_gold, (x - dy * 0.06, y + dx * 0.06, z + h * 0.50), (0, 0, rot_z), bevel=0.22, segs=2)
    for s in (-1, 1):
        mk_cone(f"{name}_ft{s}", 0.055, 0.14, m_gold, (x - dy * 0.06 + dx * s * (w * 0.62), y + dx * 0.06 + dy * s * (w * 0.62), z + h * 0.50), (0, s * math.pi / 2, rot_z), seg=8)
    # Sculpted waving cloth mesh with tapered swallowtail tip
    bm = bmesh.new()
    nx, nz = 8, 12
    th = 0.025
    fg, bg = [], []
    for iz in range(nz + 1):
        v = iz / nz  # 0=top, 1=bottom
        row_f, row_b = [], []
        for ix in range(nx + 1):
            u = (ix / nx) * 2.0 - 1.0  # -1..+1
            # Taper slightly at bottom + pointed swallowtail cut
            w_scale = 1.0 - 0.10 * v
            zz = h * 0.50 - v * h * (1.0 - 0.18 * (1.0 - abs(u)) if v > 0.78 else 1.0)
            if v > 0.78:
                t_tail = (v - 0.78) / 0.22
                zz = h * 0.50 - h * (0.78 + t_tail * (0.22 - 0.16 * (1.0 - abs(u))))
            xx = u * w * 0.5 * w_scale
            wave = math.sin(v * 3.6 + u * 1.1) * 0.08 * v
            row_f.append(bm.verts.new((xx, wave + th, zz)))
            row_b.append(bm.verts.new((xx, wave - th, zz)))
        fg.append(row_f)
        bg.append(row_b)
    for iz in range(nz):
        for ix in range(nx):
            bm.faces.new((fg[iz][ix], fg[iz][ix + 1], fg[iz + 1][ix + 1], fg[iz + 1][ix]))
            bm.faces.new((bg[iz][ix], bg[iz + 1][ix], bg[iz + 1][ix + 1], bg[iz][ix + 1]))
    for ix in range(nx):
        bm.faces.new((fg[0][ix], bg[0][ix], bg[0][ix + 1], fg[0][ix + 1]))
        bm.faces.new((fg[nz][ix], fg[nz][ix + 1], bg[nz][ix + 1], bg[nz][ix]))
    for iz in range(nz):
        bm.faces.new((fg[iz][0], fg[iz + 1][0], bg[iz + 1][0], bg[iz][0]))
        bm.faces.new((fg[iz][nx], bg[iz][nx], bg[iz + 1][nx], fg[iz + 1][nx]))
    add_bm(f"{name}_cl", bm, m_cloth, (x - dy * 0.08, y + dx * 0.08, z), (0, 0, rot_z), smooth=True)


def mk_ring_band(name, r_in, r_out, h, m, loc=(0, 0, 0), rot=(0, 0, 0), seg=32, arc=2.0 * math.pi, start_a=0.0, smooth=True):
    """Manifold hollow cylinder / arc ring."""
    bm = bmesh.new()
    prof = [(r_in, -h * 0.5), (r_out, -h * 0.5), (r_out, h * 0.5), (r_in, h * 0.5)]
    closed = abs(arc - 2.0 * math.pi) < 1e-3
    n_steps = seg if closed else seg + 1
    rings = []
    for i in range(n_steps):
        a = start_a + (i / seg) * arc
        ca, sa = math.cos(a), math.sin(a)
        rings.append([bm.verts.new((ca * r, sa * r, z)) for r, z in prof])
    for i in range(seg):
        ni = (i + 1) % seg if closed else i + 1
        for k in range(4):
            nk = (k + 1) % 4
            bm.faces.new((rings[i][k], rings[ni][k], rings[ni][nk], rings[i][nk]))
    if not closed:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    return add_bm(name, bm, m, loc, rot, smooth=smooth)


def mk_bowl(name, r_bot, r_rim, r_in, h, depth, m, loc=(0, 0, 0), rot=(0, 0, 0), seg=20, smooth=True):
    """Watertight revolved stone/gold bowl or vasque with concave interior."""
    if smooth:
        seg = max(seg, 20)
    bm = bmesh.new()
    r_mid = r_bot * 0.45 + r_rim * 0.55
    prof = [
        (r_bot, 0.0),
        (r_mid, h * 0.48),
        (r_rim, h * 0.92),
        (r_rim * 0.985, h),
        (r_in, h),
        (r_in * 0.82, h - depth * 0.72),
        (r_in * 0.42, h - depth),
    ]
    rings = []
    for i in range(seg):
        a = 2.0 * math.pi * i / seg
        ca, sa = math.cos(a), math.sin(a)
        rings.append([bm.verts.new((ca * r, sa * r, z)) for r, z in prof])
    for i in range(seg):
        ni = (i + 1) % seg
        for k in range(len(prof) - 1):
            bm.faces.new((rings[i][k], rings[ni][k], rings[ni][k + 1], rings[i][k + 1]))
    v_bot = bm.verts.new((0.0, 0.0, 0.0))
    v_top = bm.verts.new((0.0, 0.0, h - depth))
    for i in range(seg):
        ni = (i + 1) % seg
        bm.faces.new((v_bot, rings[ni][0], rings[i][0]))
        bm.faces.new((v_top, rings[i][-1], rings[ni][-1]))
    return add_bm(name, bm, m, loc, rot, smooth=smooth)


def mk_gable_prism(name, len_x, span_y, h_peak, m, loc=(0, 0, 0), rot=(0, 0, 0)):
    """Triangular prism with ridge running along X, triangular gable walls on +/-X."""
    bm = bmesh.new()
    hx, hy = len_x * 0.5, span_y * 0.5
    v = [
        bm.verts.new((-hx, -hy, 0.0)),
        bm.verts.new((-hx,  hy, 0.0)),
        bm.verts.new((-hx,  0.0, h_peak)),
        bm.verts.new(( hx, -hy, 0.0)),
        bm.verts.new(( hx,  hy, 0.0)),
        bm.verts.new(( hx,  0.0, h_peak)),
    ]
    bm.faces.new((v[0], v[2], v[1]))
    bm.faces.new((v[3], v[4], v[5]))
    bm.faces.new((v[0], v[1], v[4], v[3]))
    bm.faces.new((v[1], v[2], v[5], v[4]))
    bm.faces.new((v[2], v[0], v[3], v[5]))
    return add_bm(name, bm, m, loc, rot, smooth=False)


def mk_pitched_roof(name, len_x, span_y, h_peak, z_eave, thick, ovh_x, ovh_y, m_roof, m_trim=None, rot_z=0.0, cx=0.0, cy=0.0, tile_ribs=0):
    """Pitched gable roof (2 crisp beveled slabs + ridge beam + protruding tile/slate ribs)."""
    hy = span_y * 0.5 + ovh_y
    rise = h_peak * (hy / (span_y * 0.5))
    slope_len = math.hypot(hy, rise)
    ang = math.atan2(rise, hy)
    lx = len_x + 2.0 * ovh_x
    z_mid = z_eave + h_peak - rise * 0.5
    cz_r, sz_r = math.cos(rot_z), math.sin(rot_z)
    for s in (-1, 1):
        ly_local = s * (hy * 0.5)
        px = cx - ly_local * sz_r
        py = cy + ly_local * cz_r
        mk_box(f"{name}_s{s}", lx, slope_len, thick, m_roof, (px, py, z_mid), (s * -ang, 0, rot_z), bevel=0.14, segs=1)
        if tile_ribs > 0:
            # Offset outward along the slope normal so ribs stand cleanly proud of the roof surface
            n_out = thick * 0.55
            ly_rib = ly_local + s * math.sin(ang) * n_out
            z_rib = z_mid + math.cos(ang) * n_out
            for k in range(tile_ribs):
                tx_l = -lx * 0.45 + (lx * 0.90) * (k / max(1, tile_ribs - 1))
                rx = cx + tx_l * cz_r - ly_rib * sz_r
                ry = cy + tx_l * sz_r + ly_rib * cz_r
                mk_box(f"{name}_rib{s}_{k}", 0.055, slope_len * 0.96, 0.045, m_roof, (rx, ry, z_rib), (s * -ang, 0, rot_z), bevel=0.20, segs=1)
    mk_box(f"{name}_ridge", lx + 0.06, 0.16, 0.14, m_trim or m_roof, (cx, cy, z_eave + h_peak + 0.05), (0, 0, rot_z), bevel=0.20, segs=1)


def mk_window(name, x, y, z, w, h, rot_z, m_win, m_wood, m_stone=None, shutters=True, m_shutter=None):
    """Recessed glowing amber window with mullions, frame, stone sill & optional open shutters."""
    cz, sz = math.cos(rot_z), math.sin(rot_z)
    def off(lx, ly, lz):
        return (x + lx * cz - ly * sz, y + lx * sz + ly * cz, z + lz)

    mk_box(f"{name}_gl", w * 0.84, 0.08, h * 0.86, m_win, off(0, 0.01, 0), (0, 0, rot_z), bevel=0.10, segs=1)
    mk_box(f"{name}_ft", w * 1.06, 0.12, 0.075, m_wood, off(0, 0.03, h * 0.47), (0, 0, rot_z), bevel=0.18, segs=1)
    mk_box(f"{name}_fb", w * 1.06, 0.12, 0.075, m_wood, off(0, 0.03, -h * 0.47), (0, 0, rot_z), bevel=0.18, segs=1)
    for s in (-1, 1):
        mk_box(f"{name}_fs{s}", 0.075, 0.12, h, m_wood, off(s * w * 0.48, 0.03, 0), (0, 0, rot_z), bevel=0.18, segs=1)
    mk_box(f"{name}_mv", 0.048, 0.10, h * 0.86, m_wood, off(0, 0.04, 0), (0, 0, rot_z), bevel=0.18, segs=1)
    mk_box(f"{name}_mh", w * 0.86, 0.10, 0.048, m_wood, off(0, 0.04, 0.04), (0, 0, rot_z), bevel=0.18, segs=1)
    if m_stone:
        mk_box(f"{name}_sl", w * 1.14, 0.17, 0.085, m_stone, off(0, 0.06, -h * 0.53), (0, 0, rot_z), bevel=0.18, segs=1)
    if shutters:
        ms = m_shutter or m_wood
        sw = w * 0.30
        for s in (-1, 1):
            mk_box(f"{name}_sh{s}", sw, 0.05, h * 0.86, ms, off(s * (w * 0.54 + sw * 0.44), 0.05, 0), (0, 0, rot_z - s * 0.16), bevel=0.16, segs=1)


def mk_half_timber_grid(name, sx, sy, z0, z1, m_wood, x_posts, y_posts):
    """Place perimeter half-timber beams along X/Y wall faces without occluding plaster walls."""
    hx, hy = sx * 0.5, sy * 0.5
    h = z1 - z0
    zc = (z0 + z1) * 0.5
    beam_w = 0.10
    # Horizontal sill, mid, and top plates along front/back and left/right edges
    for zb in (z0 + 0.04, zc, z1 - 0.04):
        for s in (-1, 1):
            mk_box(f"{name}_hx_{zb:.2f}_{s}", sx + 0.06, beam_w, beam_w, m_wood, (0, s * hy, zb), bevel=0.16, segs=1)
            mk_box(f"{name}_hy_{zb:.2f}_{s}", beam_w, sy + 0.06, beam_w, m_wood, (s * hx, 0, zb), bevel=0.16, segs=1)
    # Corner posts
    for sxp in (-hx, hx):
        for syp in (-hy, hy):
            mk_box(f"{name}_cp_{sxp:.2f}_{syp:.2f}", beam_w * 1.15, beam_w * 1.15, h + 0.04, m_wood, (sxp, syp, zc), bevel=0.16, segs=1)
    # Front/back vertical studs
    for xp in x_posts:
        for s in (-1, 1):
            mk_box(f"{name}_vx_{xp:.2f}_{s}", beam_w * 0.9, beam_w * 0.9, h, m_wood, (xp, s * hy, zc), bevel=0.16, segs=1)
    # Left/right side vertical studs
    for yp in y_posts:
        for s in (-1, 1):
            mk_box(f"{name}_vy_{yp:.2f}_{s}", beam_w * 0.9, beam_w * 0.9, h, m_wood, (s * hx, yp, zc), bevel=0.16, segs=1)


def mk_dragon_wing(name, base, side, scale, m_gold, yaw=0.0, pitch=0.0):
    """Watertight sculpted solid webbed dragon wing with arched leading spar & scalloped trailing tips."""
    bx, by, bz = base
    cy, sy = math.cos(yaw), math.sin(yaw)

    def xf(lx, ly, lz):
        px = lx * side * scale
        py = (ly * math.cos(pitch) - lz * math.sin(pitch)) * scale
        pz = (ly * math.sin(pitch) + lz * math.cos(pitch)) * scale
        return Vector((bx + px * cy - py * sy, by + px * sy + py * cy, bz + pz))

    def eval_poly(pts, u):
        t = u * (len(pts) - 1)
        idx = min(len(pts) - 2, int(t))
        f = t - idx
        return pts[idx].lerp(pts[idx + 1], f)

    # Leading edge spine (shoulder -> elbow -> wrist -> outer wingtip)
    lead_pts = [
        Vector((0.00, 0.00, 0.05)),
        Vector((0.62, 0.04, 0.62)),
        Vector((1.30, 0.06, 1.12)),
        Vector((2.08, 0.02, 1.44)),
    ]
    # Trailing scalloped edge (root -> 3 wing finger points -> outer tip)
    trail_pts = [
        Vector((0.02, -0.06, -0.62)),
        Vector((0.62, -0.05, -0.34)),
        Vector((1.22, -0.04,  0.05)),
        Vector((1.72, -0.03,  0.62)),
        Vector((2.08,  0.02,  1.44)),
    ]

    nu, nv = 16, 4
    bm = bmesh.new()
    front_grid, back_grid = [], []
    for iu in range(nu + 1):
        u = iu / nu
        p_top = eval_poly(lead_pts, u)
        p_bot = eval_poly(trail_pts, u)
        # Carve bat/dragon-wing scallops upward between finger tips
        if u < 0.96:
            scallop = abs(math.sin(u * 4.0 * math.pi)) * 0.18 * (1.0 - u * 0.4)
            p_bot = p_bot + Vector((0.0, 0.0, scallop))
        row_f, row_b = [], []
        for iv in range(nv + 1):
            v = iv / nv
            pos = p_top.lerp(p_bot, v)
            # Subtle curvature in Y and tapering thickness for solid manifold membrane
            camber = math.sin(v * math.pi) * 0.06 * (1.0 - 0.4 * u)
            rib_ridge = 0.018 * max(0.0, math.cos((u * 4.0 - round(u * 4.0)) * math.pi * 2.5)) * (1.0 - v * 0.5)
            half_t = (0.042 * (1.0 - 0.72 * v) * (1.0 - 0.55 * u) + rib_ridge)
            if iu == nu:
                half_t = 0.006
            p_f = xf(pos.x, pos.y + camber + half_t, pos.z)
            p_b = xf(pos.x, pos.y + camber - half_t, pos.z)
            row_f.append(bm.verts.new(p_f))
            row_b.append(bm.verts.new(p_b))
        front_grid.append(row_f)
        back_grid.append(row_b)

    for iu in range(nu):
        for iv in range(nv):
            bm.faces.new((front_grid[iu][iv], front_grid[iu + 1][iv], front_grid[iu + 1][iv + 1], front_grid[iu][iv + 1]))
            bm.faces.new((back_grid[iu][iv], back_grid[iu][iv + 1], back_grid[iu + 1][iv + 1], back_grid[iu + 1][iv]))
    # Stitch edges (top leading edge, bottom trailing edge, root, tip)
    for iu in range(nu):
        bm.faces.new((front_grid[iu][0], back_grid[iu][0], back_grid[iu + 1][0], front_grid[iu + 1][0]))
        bm.faces.new((front_grid[iu][nv], front_grid[iu + 1][nv], back_grid[iu + 1][nv], back_grid[iu][nv]))
    for iv in range(nv):
        bm.faces.new((front_grid[0][iv], front_grid[0][iv + 1], back_grid[0][iv + 1], back_grid[0][iv]))
        bm.faces.new((front_grid[nu][iv], back_grid[nu][iv], back_grid[nu][iv + 1], front_grid[nu][iv + 1]))
    add_bm(f"{name}_web", bm, m_gold, smooth=True)

    # Sculpted leading bone spars + elbow horn + finger ribs
    w0, w1, w2, w3 = [xf(p.x, p.y, p.z) for p in lead_pts]
    for idx, (pa, pb, r0, tr) in enumerate([
        (w0, w1, 0.11 * scale, 0.80),
        (w1, w2, 0.095 * scale, 0.78),
        (w2, w3, 0.075 * scale, 0.22),
    ]):
        dv = pb - pa
        mk_horn(f"{name}_sp{idx}", pa, dv, dv.length, r0, 0.06 * scale, m_gold, segs=6, seg=8, tip_ratio=tr)
    # Elbow claw spur
    claw_tip = xf(1.18, 0.08, 1.56)
    mk_horn(f"{name}_claw", w2, claw_tip - w2, (claw_tip - w2).length, 0.055 * scale, 0.06 * scale, m_gold, segs=5, seg=8, tip_ratio=0.14)
    # Finger ribs radiating from wrist w2/w1 down to trailing scallop points
    for idx, (orig, target) in enumerate([(w1, trail_pts[1]), (w2, trail_pts[2]), (w2, trail_pts[3])]):
        pt = xf(target.x, target.y, target.z)
        dv = pt - orig
        mk_horn(f"{name}_rib{idx}", orig, dv, dv.length, 0.042 * scale, 0.02 * scale, m_gold, segs=5, seg=6, tip_ratio=0.25)


def mk_brazier_flame(name, x, y, z, s, m_fire):
    """3-tongue sculpted flame cluster inside a brazier."""
    mk_cone(f"{name}_f0", 0.20 * s, 0.56 * s, m_fire, (x, y, z + 0.24 * s), (0, 0, 0), seg=10, flare=0.35)
    mk_cone(f"{name}_f1", 0.14 * s, 0.42 * s, m_fire, (x - 0.10 * s, y + 0.06 * s, z + 0.18 * s), (0.18, -0.22, 0.4), seg=8, flare=0.30)
    mk_cone(f"{name}_f2", 0.13 * s, 0.38 * s, m_fire, (x + 0.10 * s, y - 0.05 * s, z + 0.17 * s), (-0.16, 0.24, -0.3), seg=8, flare=0.30)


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

    v_ao = {}
    for v in bm.verts:
        nrm = v.normal
        if v.link_edges:
            avg = Vector((0.0, 0.0, 0.0))
            for e in v.link_edges:
                avg += e.other_vert(v).co
            avg /= len(v.link_edges)
            curv = (v.co - avg).dot(nrm)
            cav = max(-0.22, min(0.14, curv * 0.85))
        else:
            cav = 0.0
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


# ==================== 1. SANCTUAIRE DES DRAGONS ====================
def build_sanctuaire():
    clear_scene()
    m_st1 = mat("st1", "#9b9282", 0.78)
    m_mb1 = mat("mb1", "#ece4d8", 0.56)
    m_mb2 = mat("mb2", "#cabfa9", 0.66)
    m_gd  = mat("gd",  "#f0c048", 0.24, 0.56)
    m_win = mat("win", "#ffdf88", 0.10, 0.0, "#ffbe48", 2.4)
    m_cr  = mat("cr",  "#ffb040", 0.12, 0.0, "#ff8018", 2.3)

    # 1. Double podium circulaire à marches sculptées (r=6.4m puis r=5.4m, hauteur totale 0.85m)
    # Plateforme centrale r < 4.8m laissée parfaitement plate à Z = 0.85m pour les 3 dragons !
    mk_cyl("pod1", 6.40, 6.18, 0.44, m_st1, (0, 0, 0.22), seg=32)
    mk_ring_band("pod1_rim", 5.88, 6.32, 0.08, m_mb2, (0, 0, 0.44), seg=32)
    mk_cyl("pod2", 5.56, 5.44, 0.41, m_mb1, (0, 0, 0.645), seg=32)

    # Marches sculptées d'accès à l'avant (+Y en Blender -> +Z devant les dragons en Three.js)
    for idx, (rw, depth, z0, zh) in enumerate([
        (4.10, 0.86, 0.00, 0.22),
        (3.85, 0.70, 0.22, 0.22),
        (3.60, 0.54, 0.44, 0.21),
        (3.35, 0.40, 0.65, 0.20),
    ]):
        mk_box(f"step_{idx}", rw, depth, zh, m_mb2 if idx % 2 else m_mb1, (0, 6.24 - idx * 0.34, z0 + zh * 0.5), bevel=0.14, segs=1)
    for s in (-1, 1):
        mk_box(f"chk_{s}", 0.44, 1.55, 0.72, m_mb2, (s * 2.15, 5.85, 0.36), bevel=0.14, segs=1)
        mk_cyl(f"chko_{s}", 0.21, 0.17, 0.24, m_gd, (s * 2.15, 6.36, 0.82), seg=14, bulge=0.25)

    # Anneau runique doré incrusté au sol (affleurant à Z = 0.855m, 100% libre pour les dragons)
    mk_ring_band("rune_out", 4.50, 4.74, 0.022, m_gd, (0, 0, 0.854), seg=36)
    mk_ring_band("rune_in",  1.52, 1.66, 0.020, m_gd, (0, 0, 0.853), seg=32)
    for k in range(16):
        a = (k / 16.0) * 2.0 * math.pi
        mk_box(f"r_dash_{k}", 0.14, 0.32, 0.018, m_gd, (math.cos(a) * 4.30, math.sin(a) * 4.30, 0.853), (0, 0, a - math.pi / 2), bevel=0.12, segs=1)

    # 2. En demi-cercle DERRIÈRE les dragons (Y < -1.5 en Blender -> Z < -1.5 en Three.js)
    # 6 grandes colonnes cannelées marbre/or à r = 5.20m (totalement hors de r < 4.80m !)
    col_angles_deg = [-66.0, -43.0, -20.0, 20.0, 43.0, 66.0]
    r_col = 5.20
    for idx, deg in enumerate(col_angles_deg):
        th = math.radians(deg)
        cx = r_col * math.sin(th)
        cy = -r_col * math.cos(th)
        mk_column(f"scol_{idx}", cx, cy, 0.85, 4.32, 0.28, m_mb1, m_gd)

    # Entablement courbe reliant les 3 colonnes de gauche et les 3 colonnes de droite
    for s in (-1, 1):
        start_deg = -90.0 - 69.0 if s < 0 else -90.0 + 18.0
        span_deg = 51.0
        mk_ring_band(f"ent_a_{s}", r_col - 0.30, r_col + 0.30, 0.34, m_mb2, (0, 0, 5.34), seg=16, arc=math.radians(span_deg), start_a=math.radians(start_deg), smooth=False)
        mk_ring_band(f"ent_g_{s}", r_col - 0.34, r_col + 0.34, 0.11, m_gd,  (0, 0, 5.55), seg=16, arc=math.radians(span_deg), start_a=math.radians(start_deg), smooth=False)
        for deg in (s * 43.0, s * 66.0):
            th = math.radians(deg)
            fx, fy = r_col * math.sin(th), -r_col * math.cos(th)
            mk_cyl(f"finb_{deg:.0f}", 0.21, 0.16, 0.22, m_mb2, (fx, fy, 5.72), seg=14)
            mk_cone(f"fint_{deg:.0f}", 0.16, 0.50, m_gd, (fx, fy, 6.08), seg=12)

    # 3. Grande arche triomphale centrale (entre les 2 colonnes intérieures, Y ≈ -4.89)
    ax_span = r_col * math.sin(math.radians(20.0))  # ~1.778m
    ay_pos = -r_col * math.cos(math.radians(20.0))  # ~-4.886m
    for s in (-1, 1):
        mk_box(f"apier_{s}", 0.62, 0.62, 4.40, m_mb2, (s * ax_span, ay_pos, 3.05), bevel=0.10, segs=1)
        mk_box(f"acorn_{s}", 0.84, 0.84, 0.22, m_gd, (s * ax_span, ay_pos, 5.24), bevel=0.16, segs=1)
        mk_cone(f"pin_{s}", 0.18, 0.68, m_gd, (s * ax_span, ay_pos, 5.68), seg=10)
    # Grande arche en marbre + moulures dorées (sommet ~7.20m)
    mk_arch("tri_arch_m", ax_span, 0.32, m_mb1, (0, ay_pos, 4.92), seg_a=24, seg_t=10)
    mk_arch("tri_arch_g1", ax_span + 0.30, 0.10, m_gd, (0, ay_pos + 0.12, 4.92), seg_a=24, seg_t=8)
    mk_arch("tri_arch_g2", ax_span - 0.28, 0.09, m_gd, (0, ay_pos + 0.12, 4.92), seg_a=24, seg_t=8)
    mk_box("keystone", 0.68, 0.78, 0.72, m_mb2, (0, ay_pos, 6.56), bevel=0.16, segs=1)
    mk_cone("crest_spire", 0.24, 0.56, m_gd, (0, ay_pos, 6.94), seg=10)

    # 2 ailes de dragon dorées sculptées (pleines, nervurées) ornant l'arche triomphale
    for s in (-1, 1):
        mk_dragon_wing(f"dwing_{s}", (s * 1.48, ay_pos + 0.18, 5.26), s, 0.96, m_gd, yaw=-s * 0.20, pitch=-0.05)

    # Blason solaire lumineux (win) serti d'or au sommet/centre de l'arche
    sun_z = 6.08
    sun_y = ay_pos + 0.40
    mk_cyl("sun_rim", 0.64, 0.64, 0.16, m_gd, (0, sun_y, sun_z), (math.pi / 2, 0, 0), seg=20)
    mk_cyl("sun_core", 0.46, 0.42, 0.20, m_win, (0, sun_y + 0.04, sun_z), (math.pi / 2, 0, 0), seg=20)
    for k in range(12):
        ra = (k / 12.0) * 2.0 * math.pi
        rl = 0.38 if k % 2 == 0 else 0.25
        mk_cone(f"sray_{k}", 0.10, rl, m_gd, (math.cos(ra) * 0.72, sun_y, sun_z + math.sin(ra) * 0.72), (0, math.pi / 2 - ra, 0), seg=6, smooth=False)

    # 4. 4 braseros de pierre/or sur les côtés (tous strictement en dehors de r < 4.8m)
    braziers = [
        (-5.42, -1.10, 0.85, 1.42),
        ( 5.42, -1.10, 0.85, 1.42),
        (-4.68,  3.02, 0.85, 1.30),
        ( 4.68,  3.02, 0.85, 1.30),
    ]
    for i, (bx, by, z0, h_ped) in enumerate(braziers):
        mk_cyl(f"br_b_{i}", 0.40, 0.32, 0.22, m_mb2, (bx, by, z0 + 0.11), seg=8, smooth=False)
        mk_cyl(f"br_s_{i}", 0.24, 0.28, h_ped - 0.34, m_st1, (bx, by, z0 + 0.22 + (h_ped - 0.34) * 0.5), seg=8, smooth=False)
        mk_cyl(f"br_c_{i}", 0.36, 0.40, 0.13, m_gd, (bx, by, z0 + h_ped - 0.07), seg=14)
        mk_bowl(f"br_v_{i}", 0.26, 0.50, 0.40, 0.36, 0.22, m_gd, (bx, by, z0 + h_ped), seg=16, smooth=True)
        mk_brazier_flame(f"br_f_{i}", bx, by, z0 + h_ped + 0.18, 1.0, m_cr)

    export_uhq("sanctuaire.glb", flip_xy=True)


# ==================== 2. MAISON A (Colombages, Toit Ardoise Bleu-Nuit) ====================
def build_maison_a():
    clear_scene()
    m_st1 = mat("st1", "#7e766b", 0.84)
    m_st2 = mat("st2", "#efe4cc", 0.86)
    m_wd1 = mat("wd1", "#4e321e", 0.84)
    m_wd2 = mat("wd2", "#785032", 0.80)
    m_rf  = mat("rf",  "#223052", 0.48, 0.14)
    m_ir  = mat("ir",  "#2c2f38", 0.36, 0.54)
    m_win = mat("win", "#ffd26a", 0.10, 0.0, "#ffbe55", 2.2)

    # Soubassement en pierre (emprise ~3.4x3.0m)
    mk_box("plinth", 3.04, 2.58, 0.68, m_st1, (0, 0, 0.34), bevel=0.07, segs=1)
    for sx in (-1.46, 1.46):
        for sy in (-1.23, 1.23):
            mk_box(f"quoin_{sx}_{sy}", 0.24, 0.24, 0.70, m_st1, (sx, sy, 0.35), bevel=0.14, segs=1)

    # Corps à colombages murs crème (z = 0.68 -> 2.44) + pignons triangulaires (z = 2.44 -> 3.92)
    mk_box("walls", 2.98, 2.50, 1.76, m_st2, (0, 0, 1.56), bevel=0.03, segs=1)
    mk_gable_prism("gable_w", 2.98, 2.50, 1.48, m_st2, (0, 0, 2.44))

    # Poutres apparentes en bois sombre (grille périphérique laissant apparaître le crépi crème !)
    mk_half_timber_grid("ht_a", 2.98, 2.50, 0.68, 2.44, m_wd1, x_posts=(-0.74, 0.0, 0.74), y_posts=(-0.62, 0.62))
    # Contrefiches obliques sur pignons, façade avant et façade arrière
    for sx in (-1.49, 1.49):
        for sy in (-1, 1):
            mk_box(f"dg_{sx}_{sy}", 0.09, 0.09, 1.30, m_wd1, (sx, sy * 0.54, 2.96), (sy * 0.68, 0, 0), bevel=0.16, segs=1)
        mk_box(f"kg_{sx}", 0.10, 0.10, 1.38, m_wd1, (sx, 0, 3.14), bevel=0.16, segs=1)
    for sy_f in (-1.25, 1.25):
        for s in (-1, 1):
            mk_box(f"df_{sy_f}_{s}", 0.09, 0.09, 0.84, m_wd1, (s * 1.12, sy_f, 2.00), (0, s * 0.65, 0), bevel=0.16, segs=1)

    # Toit pentu en ardoise bleu-nuit (z_eave=2.40, ridge=3.98) + bordures bois
    mk_pitched_roof("main_rf", 3.04, 2.54, 1.58, 2.40, 0.13, 0.18, 0.18, m_rf, m_rf, tile_ribs=9)
    for sx in (-1.62, 1.62):
        for sy in (-1, 1):
            mk_box(f"barge_{sx}_{sy}", 0.075, 2.05, 0.13, m_wd1, (sx, sy * 0.74, 3.16), (sy * -0.82, 0, 0), bevel=0.15, segs=1)

    # Lucarne en façade avant (+Y) avec colombages, mini toit ardoise et 1re fenêtre lumineuse
    mk_box("luc_b", 0.78, 0.82, 0.72, m_st2, (-0.50, 1.06, 3.04), bevel=0.04, segs=1)
    for sx in (-0.38, 0.38):
        mk_box(f"luc_p_{sx}", 0.07, 0.07, 0.74, m_wd1, (-0.50 + sx, 1.46, 3.04), bevel=0.16, segs=1)
    mk_gable_prism("luc_g", 0.82, 0.78, 0.42, m_st2, (-0.50, 1.06, 3.40), (0, 0, math.pi / 2))
    mk_pitched_roof("luc_rf", 0.86, 0.80, 0.44, 3.38, 0.08, 0.10, 0.10, m_rf, m_rf, rot_z=math.pi / 2, cx=-0.50, cy=1.08, tile_ribs=0)
    mk_window("win_luc", -0.50, 1.46, 3.06, 0.48, 0.50, 0.0, m_win, m_wd1, None, shutters=False)

    # Porte cintrée en bois sur la façade avant (+Y) + marches + auvent relevé
    mk_box("step1", 1.06, 0.44, 0.17, m_st1, (-0.50, 1.42, 0.085), bevel=0.14, segs=1)
    mk_box("step2", 0.88, 0.30, 0.17, m_st1, (-0.50, 1.36, 0.255), bevel=0.14, segs=1)
    mk_box("door_f", 0.82, 0.14, 1.18, m_wd1, (-0.50, 1.28, 0.94), bevel=0.12, segs=1)
    mk_box("door_p", 0.62, 0.11, 1.08, m_wd2, (-0.50, 1.30, 0.90), bevel=0.10, segs=1)
    mk_arch("door_arc", 0.33, 0.08, m_wd1, (-0.50, 1.31, 1.48), seg_a=16, seg_t=8)
    mk_cyl("door_fan", 0.29, 0.29, 0.09, m_wd2, (-0.50, 1.29, 1.48), (math.pi / 2, 0, 0), seg=16)
    for hz in (0.68, 1.20):
        mk_box(f"hinge_{hz}", 0.38, 0.035, 0.055, m_ir, (-0.56, 1.37, hz), bevel=0.2, segs=1)
    mk_box("porch_r", 1.06, 0.50, 0.08, m_rf, (-0.50, 1.48, 2.02), (-0.42, 0, 0), bevel=0.15, segs=1)
    for s in (-1, 1):
        mk_box(f"pbr_{s}", 0.075, 0.38, 0.075, m_wd1, (-0.50 + s * 0.42, 1.40, 1.82), (0.65, 0, 0), bevel=0.16, segs=1)

    # 2 autres fenêtres chaudes lumineuses ambre (total = 3 fenêtres lumineuses)
    mk_window("win_front", 0.60, 1.26, 1.50, 0.58, 0.64, 0.0, m_win, m_wd1, m_st1, shutters=True, m_shutter=m_wd2)
    mk_window("win_side", 1.50, 0.0, 1.52, 0.58, 0.62, -math.pi / 2, m_win, m_wd1, m_st1, shutters=True, m_shutter=m_wd2)

    # Cheminée en pierre (culmine à ~4.40m)
    mk_box("chim_b", 0.52, 0.52, 1.55, m_st1, (0.88, -0.74, 3.40), bevel=0.10, segs=1)
    mk_box("chim_c", 0.64, 0.64, 0.13, m_st1, (0.88, -0.74, 4.18), bevel=0.16, segs=1)
    mk_cyl("chim_p", 0.13, 0.11, 0.20, m_ir, (0.88, -0.74, 4.32), seg=12)

    export_uhq("maison_a.glb", flip_xy=True)


# ==================== 3. MAISON B (Auberge / Cottage à Tourelle, Terre-Cuite) ====================
def build_maison_b():
    clear_scene()
    m_st1 = mat("st1", "#7a7165", 0.84)
    m_st2 = mat("st2", "#f2e5cd", 0.86)
    m_wd1 = mat("wd1", "#4b301c", 0.84)
    m_wd2 = mat("wd2", "#7c5432", 0.80)
    m_bn  = mat("bn",  "#a8422c", 0.78)
    m_gd  = mat("gd",  "#f0c048", 0.24, 0.56)
    m_ir  = mat("ir",  "#2c2e36", 0.36, 0.54)
    m_win = mat("win", "#ffd26a", 0.10, 0.0, "#ffbe55", 2.2)

    # Rez-de-chaussée pierre (z = 0 -> 1.48)
    mk_box("ground", 3.04, 2.46, 1.48, m_st1, (0, 0, 0.74), bevel=0.07, segs=1)
    for sx in (-1.46, 1.46):
        for sy in (-1.17, 1.17):
            mk_box(f"gq_{sx}_{sy}", 0.24, 0.24, 1.50, m_st1, (sx, sy, 0.75), bevel=0.14, segs=1)

    # Étage en encorbellement (colombages débordants, z = 1.48 -> 2.78) + pignons
    mk_box("upper", 3.36, 2.76, 1.30, m_st2, (0, 0, 2.13), bevel=0.03, segs=1)
    mk_gable_prism("up_gable", 3.36, 2.76, 1.48, m_st2, (0, 0, 2.78))

    # Corbeaux en bois soutenant l'encorbellement
    for x in (-1.28, -0.42, 0.42, 1.28):
        for sy in (-1, 1):
            mk_box(f"corb_y_{x}_{sy}", 0.12, 0.22, 0.26, m_wd1, (x, sy * 1.28, 1.40), (sy * 0.45, 0, 0), bevel=0.16, segs=1)
    for y in (-0.86, 0.0, 0.86):
        for sx in (-1, 1):
            mk_box(f"corb_x_{y}_{sx}", 0.22, 0.12, 0.26, m_wd1, (sx * 1.56, y, 1.40), (0, -sx * 0.45, 0), bevel=0.16, segs=1)

    # Poutres colombages périphériques (laissant le crépi crème bien visible !)
    mk_half_timber_grid("ht_b", 3.36, 2.76, 1.48, 2.78, m_wd1, x_posts=(-0.84, 0.0, 0.84), y_posts=(-0.68, 0.68))
    for sx in (-1.68, 1.68):
        for sy in (-1, 1):
            mk_box(f"udg_{sx}_{sy}", 0.09, 0.09, 1.32, m_wd1, (sx, sy * 0.58, 3.28), (sy * 0.72, 0, 0), bevel=0.16, segs=1)
        mk_box(f"ukg_{sx}", 0.10, 0.10, 1.38, m_wd1, (sx, 0, 3.46), bevel=0.16, segs=1)
    for sy_f in (-1.38, 1.38):
        for s in (-1, 1):
            mk_box(f"udf_{sy_f}_{s}", 0.085, 0.085, 0.72, m_wd1, (s * 1.26, sy_f, 2.44), (0, s * 0.62, 0), bevel=0.16, segs=1)

    # Toit tuiles terre-cuite chaleureux (bn #a8422c)
    mk_pitched_roof("inn_rf", 3.38, 2.78, 1.52, 2.74, 0.13, 0.08, 0.14, m_bn, m_bn, tile_ribs=10)

    # Petite tourelle d'angle conique (coin avant-droit en Three.js -> x=-1.48, y=+1.16 en Blender, nette sans collision toit)
    tx, ty = -1.48, 1.16
    mk_cyl("tur_base", 0.38, 0.60, 0.62, m_st1, (tx, ty, 1.54), seg=10, smooth=False)
    mk_cyl("tur_wall", 0.58, 0.56, 1.56, m_st2, (tx, ty, 2.60), seg=10, smooth=False)
    for tz in (1.88, 2.60, 3.34):
        mk_cyl(f"tur_wd_{tz}", 0.62, 0.62, 0.085, m_wd1, (tx, ty, tz), seg=10, smooth=False)
    mk_cone("tur_rf", 0.74, 1.24, m_bn, (tx, ty, 3.98), seg=10, flare=0.22, smooth=False)
    mk_cone("tur_fn", 0.10, 0.36, m_gd, (tx, ty, 4.68), seg=10)
    mk_window("win_tur", tx - 0.16, ty + 0.51, 2.60, 0.32, 0.52, 0.30, m_win, m_wd1, None, shutters=False)

    # Porte d'auberge cintrée + tonneaux + perron
    mk_box("inn_step", 1.08, 0.40, 0.17, m_st1, (0.34, 1.32, 0.085), bevel=0.14, segs=1)
    mk_box("inn_df", 0.90, 0.15, 1.16, m_wd1, (0.34, 1.22, 0.74), bevel=0.12, segs=1)
    mk_box("inn_dp", 0.72, 0.11, 1.06, m_wd2, (0.34, 1.24, 0.70), bevel=0.10, segs=1)
    mk_arch("inn_da", 0.37, 0.085, m_st1, (0.34, 1.26, 1.18), seg_a=16, seg_t=8)
    mk_cyl("brl_1", 0.20, 0.22, 0.44, m_wd2, (1.20, 1.38, 0.23), seg=14, bulge=0.16)
    mk_cyl("brl_2", 0.20, 0.22, 0.44, m_wd2, (1.20, 1.38, 0.67), (0.04, 0.05, 0.3), seg=14, bulge=0.16)

    # Enseigne dorée suspendue (potence fer + blason doré sculpté)
    sx, sy, sz = 0.42, 1.40, 2.22
    mk_box("sign_arm", 0.075, 0.60, 0.075, m_ir, (sx, sy + 0.24, sz), bevel=0.2, segs=1)
    mk_box("sign_br", 0.055, 0.40, 0.055, m_ir, (sx, sy + 0.14, sz - 0.16), (0.78, 0, 0), bevel=0.2, segs=1)
    for cy_o in (0.14, 0.42):
        mk_box(f"sign_ch_{cy_o}", 0.03, 0.03, 0.20, m_ir, (sx, sy + cy_o, sz - 0.11), segs=1)
    mk_box("sign_pl", 0.07, 0.52, 0.40, m_gd, (sx, sy + 0.28, sz - 0.34), bevel=0.22, segs=2)
    mk_cyl("sign_em", 0.14, 0.10, 0.11, m_gd, (sx, sy + 0.28, sz - 0.34), (0, math.pi / 2, 0), seg=6, smooth=False)

    # Fenêtres chaudes lumineuses ambre (RDC, étage, pignon côté)
    mk_window("win_gf", -0.54, 1.24, 0.86, 0.50, 0.54, 0.0, m_win, m_wd1, m_st1, shutters=True, m_shutter=m_wd2)
    mk_window("win_uf",  0.60, 1.38, 2.12, 0.66, 0.58, 0.0, m_win, m_wd1, m_st1, shutters=True, m_shutter=m_wd2)
    mk_window("win_sd",  1.68, 0.0, 2.12, 0.54, 0.56, -math.pi / 2, m_win, m_wd1, m_st1, shutters=True, m_shutter=m_wd2)

    # Cheminée en pierre à l'opposé de la tourelle
    mk_box("chim_b", 0.50, 0.50, 1.48, m_st1, (1.06, -0.74, 3.55), bevel=0.10, segs=1)
    mk_box("chim_c", 0.62, 0.62, 0.13, m_st1, (1.06, -0.74, 4.30), bevel=0.16, segs=1)
    mk_cyl("chim_p", 0.12, 0.10, 0.18, m_ir, (1.06, -0.74, 4.42), seg=12)

    export_uhq("maison_b.glb", flip_xy=True)


# ==================== 4. FONTAINE DU DRAGON (Bassin Octogonal, Eau Turquoise, Dragon Or) ====================
def build_fontaine():
    clear_scene()
    m_st1 = mat("st1", "#8d8578", 0.78)
    m_st2 = mat("st2", "#c8bfb0", 0.66)
    m_gd  = mat("gd",  "#f0c048", 0.22, 0.58)
    m_wat = mat("wat", "#3ac8e8", 0.08, 0.08, "#2aa8d8", 0.6)

    rot8 = (0, 0, math.pi / 8.0)

    # Marche octogonale extérieure (rayon ~2.10m)
    mk_cyl("f_step", 2.20, 2.10, 0.18, m_st1, (0, 0, 0.09), rot8, seg=8, smooth=False)
    mk_cyl("f_floor", 1.82, 1.82, 0.12, m_st1, (0, 0, 0.22), rot8, seg=8, smooth=False)
    # Paroi octogonale creuse du grand bassin + margelle sculptée + bande dorée
    mk_ring_band("b_wall", 1.54, 1.86, 0.56, m_st1, (0, 0, 0.50), rot8, seg=8, smooth=False)
    mk_ring_band("b_rim",  1.50, 1.98, 0.12, m_st2, (0, 0, 0.76), rot8, seg=8, smooth=False)
    mk_ring_band("b_gold", 1.87, 1.96, 0.07, m_gd,  (0, 0, 0.64), rot8, seg=8, smooth=False)
    # 8 pilastres d'angle + 4 gargouilles dorées déversant un jet d'eau dans le grand bassin
    for i in range(8):
        a = (i + 0.5) * (math.pi / 4.0)
        mk_box(f"bp_{i}", 0.28, 0.28, 0.64, m_st2, (math.cos(a) * 1.82, math.sin(a) * 1.82, 0.48), (0, 0, a), bevel=0.16, segs=1)
        if i % 2 == 0:
            fa = i * (math.pi / 4.0)
            dx, dy = math.cos(fa), math.sin(fa)
            mk_box(f"sp_b_{i}", 0.16, 0.26, 0.14, m_gd, (dx * 1.60, dy * 1.60, 0.84), (0, 0, fa + math.pi / 2), bevel=0.22, segs=2)
            mk_horn(f"sp_j_{i}", (dx * 1.48, dy * 1.48, 0.82), (-dx * 0.6, -dy * 0.6, -0.8), 0.34, 0.028, 0.08, m_wat, segs=6, seg=6, tip_ratio=0.7)

    # Surface d'eau turquoise lumineuse avec ondes concentriques (z = 0.64m)
    bm = bmesh.new()
    rings = 6
    seg_w = 8
    rvs = []
    v_ctr = bm.verts.new((0.0, 0.0, 0.652))
    for j in range(1, rings + 1):
        rad = 1.56 * (j / rings)
        z_rip = 0.64 + math.sin(j * 1.9) * 0.014
        rv = []
        for i in range(seg_w):
            a = (i + 0.5) * (2.0 * math.pi / seg_w)
            rv.append(bm.verts.new((math.cos(a) * rad, math.sin(a) * rad, z_rip)))
        rvs.append(rv)
    for i in range(seg_w):
        ni = (i + 1) % seg_w
        bm.faces.new((v_ctr, rvs[0][i], rvs[0][ni]))
    for j in range(rings - 1):
        for i in range(seg_w):
            ni = (i + 1) % seg_w
            bm.faces.new((rvs[j][i], rvs[j + 1][i], rvs[j + 1][ni], rvs[j][ni]))
    add_bm("water_main", bm, m_wat, smooth=True)

    # Colonne centrale sculptée + 2 vasques étagées + filets d'eau
    mk_cyl("ped_b", 0.56, 0.46, 0.36, m_st2, (0, 0, 0.44), rot8, seg=8, smooth=False)
    mk_cyl("ped_s1", 0.38, 0.30, 0.82, m_st2, (0, 0, 0.96), seg=20, flute=0.07)
    mk_cyl("ped_g1", 0.34, 0.34, 0.08, m_gd, (0, 0, 1.32), seg=20)

    mk_bowl("vasque1", 0.32, 0.94, 0.78, 0.32, 0.18, m_st2, (0, 0, 1.32), seg=24, smooth=True)
    mk_ring_band("v1_gold", 0.88, 0.96, 0.06, m_gd, (0, 0, 1.62), seg=24)
    mk_cyl("wat_v1", 0.79, 0.79, 0.03, m_wat, (0, 0, 1.56), seg=20)

    mk_cyl("ped_s2", 0.24, 0.19, 0.54, m_st2, (0, 0, 1.83), seg=20, flute=0.07)
    mk_bowl("vasque2", 0.20, 0.56, 0.44, 0.24, 0.13, m_st2, (0, 0, 2.06), seg=24, smooth=True)
    mk_ring_band("v2_gold", 0.51, 0.58, 0.05, m_gd, (0, 0, 2.28), seg=24)
    mk_cyl("wat_v2", 0.45, 0.45, 0.03, m_wat, (0, 0, 2.23), seg=20)

    for k in range(4):
        a = k * math.pi * 0.5
        dx, dy = math.cos(a), math.sin(a)
        mk_horn(f"jet1_{k}", (dx * 0.52, dy * 0.52, 2.24), (dx * 0.45, dy * 0.45, -1.0), 0.78, 0.036, 0.22, m_wat, segs=7, seg=8, tip_ratio=0.7)
        mk_horn(f"jet2_{k}", (dx * 0.90, dy * 0.90, 1.55), (dx * 0.50, dy * 0.50, -1.0), 1.02, 0.044, 0.26, m_wat, segs=7, seg=8, tip_ratio=0.7)

    # Statue dorée de dragon royal & flamme sculptée au sommet (z = 2.24 -> 3.40m, face à +Y -> +Z Three.js)
    mk_cyl("st_socle", 0.26, 0.20, 0.22, m_gd, (0, 0, 2.34), seg=16)
    mk_cyl("dr_body", 0.16, 0.12, 0.38, m_gd, (0, -0.04, 2.60), (-0.22, 0, 0), seg=14, bulge=0.22)
    mk_horn("dr_neck", (0, 0.00, 2.74), (0, 0.42, 0.88), 0.42, 0.095, 0.10, m_gd, segs=8, seg=10, tip_ratio=0.68)
    mk_box("dr_head", 0.15, 0.30, 0.14, m_gd, (0, 0.20, 3.12), (-0.15, 0, 0), bevel=0.25, segs=2)
    for s in (-1, 1):
        mk_horn(f"dr_h_{s}", (s * 0.055, 0.12, 3.17), (s * 0.30, -0.78, 0.58), 0.28, 0.034, 0.06, m_gd, segs=6, seg=8, tip_ratio=0.14)
        mk_dragon_wing(f"dr_w_{s}", (s * 0.07, -0.06, 2.70), s, 0.36, m_gd, yaw=-s * 0.48, pitch=-0.12)
    mk_horn("dr_tail", (0, -0.10, 2.46), (0.32, -0.72, -0.18), 0.50, 0.065, 0.18, m_gd, segs=8, seg=8, tip_ratio=0.14)
    # Panache de flamme dorée jaillissant du museau vers le ciel (culmine à ~3.40m)
    mk_horn("dr_fl0", (0, 0.34, 3.12), (0, 0.42, 0.92), 0.34, 0.055, 0.08, m_gd, segs=7, seg=8, tip_ratio=0.10)
    mk_horn("dr_fl1", (0, 0.34, 3.12), (-0.18, 0.38, 0.82), 0.24, 0.038, 0.06, m_gd, segs=6, seg=6, tip_ratio=0.10)
    mk_horn("dr_fl2", (0, 0.34, 3.12), ( 0.18, 0.38, 0.82), 0.24, 0.038, 0.06, m_gd, segs=6, seg=6, tip_ratio=0.10)

    export_uhq("fontaine.glb", flip_xy=True)


# ==================== 5. TOUR DE GARDE MÉDIÉVALE ====================
def build_tour_garde():
    clear_scene()
    m_st1 = mat("st1", "#70685e", 0.86)
    m_st2 = mat("st2", "#9e9586", 0.76)
    m_wd1 = mat("wd1", "#4e321e", 0.84)
    m_rf  = mat("rf",  "#223052", 0.48, 0.14)
    m_gd  = mat("gd",  "#f0c048", 0.24, 0.56)
    m_ir  = mat("ir",  "#2c2e36", 0.36, 0.54)
    m_bn  = mat("bn",  "#c83838", 0.78)
    m_win = mat("win", "#ffd26a", 0.10, 0.0, "#ffbe55", 2.2)

    rot8 = (0, 0, math.pi / 8.0)

    # Base rocheuse & soubassement taluté en pierre (r ≈ 1.7m)
    for i in range(7):
        a = (i / 7.0) * 2.0 * math.pi + 0.3
        if abs(a - math.pi / 2) < 0.45:
            continue
        mk_rock(f"t_rk_{i}", 0.52, m_st1, (math.cos(a) * 1.15, math.sin(a) * 1.15, 0.24), (1.12, 1.02, 0.65), sculpt=0.28, seed=30 + i, seg=14, ring=10)
    mk_cyl("t_plinth", 1.50, 1.24, 1.10, m_st1, (0, 0, 0.55), rot8, seg=8, smooth=False)

    # Porte de garde en bois & pierre sur la face avant (+Y)
    mk_box("t_step", 1.06, 0.52, 0.20, m_st1, (0, 1.42, 0.10), bevel=0.14, segs=1)
    mk_box("t_df", 0.84, 0.22, 1.14, m_st1, (0, 1.20, 0.72), bevel=0.12, segs=1)
    mk_box("t_dp", 0.64, 0.12, 1.00, m_wd1, (0, 1.28, 0.68), bevel=0.10, segs=1)
    mk_arch("t_da", 0.33, 0.085, m_st1, (0, 1.28, 1.14), seg_a=16, seg_t=8)
    for hz in (0.46, 0.90):
        mk_box(f"t_hb_{hz}", 0.52, 0.035, 0.05, m_ir, (0, 1.36, hz), bevel=0.2, segs=1)

    # Fût octogonal en pierre (z = 1.10 -> 3.76m) + bandeaux horizontaux
    mk_cyl("t_shaft", 1.15, 1.06, 2.70, m_st2, (0, 0, 2.45), rot8, seg=8, smooth=False)
    for zb, rb in ((1.14, 1.22), (2.42, 1.14), (3.58, 1.12)):
        mk_cyl(f"t_band_{zb}", rb, rb * 0.97, 0.14, m_st1, (0, 0, zb), rot8, seg=8, smooth=False)

    # Meurtrières lumineuses (win) encadrées de pierre (décalées pour dégager la bannière frontale)
    slits = [
        (0.0, 1.06, 1.72, 0.0),
        (1.04, 0.0, 2.86, -math.pi / 2),
        (-1.04, 0.0, 2.86, math.pi / 2),
        (0.0, -1.04, 2.55, math.pi),
    ]
    for i, (sx, sy, sz, rz) in enumerate(slits):
        cz, sz_r = math.cos(rz), math.sin(rz)
        mk_box(f"slit_f_{i}", 0.28, 0.14, 0.68, m_st1, (sx, sy, sz), (0, 0, rz), bevel=0.16, segs=1)
        mk_box(f"slit_g_{i}", 0.12, 0.12, 0.50, m_win, (sx - sz_r * 0.04, sy + cz * 0.04, sz), (0, 0, rz), bevel=0.18, segs=1)

    # Chemin de ronde en encorbellement avec mâchicoulis & créneaux (z = 3.64 -> 4.62m)
    for i in range(16):
        a = (i / 16.0) * 2.0 * math.pi + math.pi / 16.0
        mk_box(f"mach_{i}", 0.15, 0.34, 0.40, m_st1, (math.cos(a) * 1.16, math.sin(a) * 1.16, 3.82), (-0.42, 0, a - math.pi / 2), bevel=0.16, segs=1)
    mk_ring_band("parapet", 1.02, 1.35, 0.38, m_st2, (0, 0, 4.14), rot8, seg=8, smooth=False)
    mk_cyl("walk_floor", 1.12, 1.12, 0.14, m_st1, (0, 0, 4.00), rot8, seg=8, smooth=False)
    for i in range(8):
        a = (i + 0.5) * (math.pi / 4.0)
        mx, my = math.cos(a) * 1.21, math.sin(a) * 1.21
        mk_box(f"merlon_{i}", 0.52, 0.27, 0.34, m_st2, (mx, my, 4.46), (0, 0, a - math.pi / 2), bevel=0.12, segs=1)
        mk_box(f"mcap_{i}",   0.58, 0.32, 0.08, m_st1, (mx, my, 4.65), (0, 0, a - math.pi / 2), bevel=0.18, segs=1)

    # Toit conique ardoise bleu-nuit (rf) + lucarne de guet
    mk_cone("t_roof", 1.30, 1.44, m_rf, (0, 0, 4.98), rot8, seg=8, flare=0.22, smooth=False)
    mk_box("t_dorm_b", 0.34, 0.44, 0.36, m_st2, (0, 0.84, 4.80), bevel=0.06, segs=1)
    mk_pitched_roof("t_dorm_r", 0.46, 0.40, 0.22, 4.98, 0.055, 0.06, 0.06, m_rf, m_rf, rot_z=math.pi / 2, cx=0.0, cy=0.86)
    mk_box("t_dorm_w", 0.17, 0.08, 0.20, m_win, (0, 1.06, 4.78), bevel=0.18, segs=1)

    # Girouette dorée (gd, culmine à ~6.18m)
    mk_cyl("gv_b", 0.15, 0.11, 0.17, m_gd, (0, 0, 5.66), seg=12)
    mk_cyl("gv_m", 0.032, 0.024, 0.44, m_gd, (0, 0, 5.92), seg=10)
    mk_box("gv_arm", 0.46, 0.03, 0.03, m_gd, (0, 0, 5.94), bevel=0.2, segs=1)
    mk_box("gv_van", 0.32, 0.03, 0.15, m_gd, (0.14, 0, 6.04), bevel=0.22, segs=1)
    mk_cone("gv_tip", 0.05, 0.14, m_gd, (0, 0, 6.14), seg=8)

    # Bannière flottante rouge (bn #c83838) suspendue sur potence murale à l'avant (+Y)
    mk_box("tb_arm", 0.075, 0.32, 0.075, m_ir, (0, 1.14, 3.46), bevel=0.18, segs=1)
    mk_banner("t_ban", 0.0, 1.24, 2.84, 0.66, 1.26, m_ir, m_bn, m_gd)

    export_uhq("tour_garde.glb", flip_xy=True)


for fn in (build_sanctuaire, build_maison_a, build_maison_b, build_fontaine, build_tour_garde):
    fn()

print("ALL 5 VILLAGE KIT UHQ MODELS GENERATED!")
