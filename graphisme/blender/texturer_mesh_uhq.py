# -*- coding: utf-8 -*-
"""Pipeline Blender 5.3 AAA : Nettoyage + Projection PBR complète (Albedo + Metallic/Roughness + Emissive + Normal + Cavity AO 3D)
d'un maillage Hunyuan3D blanc (white_mesh.glb) à partir de son image de référence studio (dj_*.jpg).
Usage:
  blender --background --python texturer_mesh_uhq.py -- <white_mesh.glb> <ref_image.jpg> <out_name.glb> <target_height>
"""
import bpy, bmesh, math, os, sys
import numpy as np
from mathutils import Vector, Matrix, Euler

argv = sys.argv
if "--" in argv:
    args = argv[argv.index("--") + 1:]
else:
    args = [
        r"C:\Users\T\.gemini\antigravity\brain\ce91399b-7d55-4216-94f5-1bc435787cde\scratch\valkor_white_mesh.glb",
        r"c:\Users\T\Documents\qg\img_dragon\donjon_boss_3d_ready\dj_valkor.jpg",
        r"c:\Users\T\Documents\qg\arene-des-dragons\models\ennemis_aaa\dj_valkor.glb",
        "2.85",
    ]

IN_GLB = args[0]
REF_IMG = args[1]
OUT_GLB = args[2]
TARGET_H = float(args[3]) if len(args) > 3 else 2.85
TARGET_POLYS = int(args[4]) if len(args) > 4 else 55000
CUT_PED_FRAC = float(args[5]) if len(args) > 5 else 0.0
AUTO_FLIP = (args[6] != "noflip") if len(args) > 6 else True
WORK_DIR = os.path.dirname(IN_GLB)


def build_pbr_maps(ref_path, out_prefix):
    """Crop exact character silhouette from studio ref image, dilate edges to eliminate grey halos,
    and synthesize matched Albedo, Metallic-Roughness, Emissive, and Normal maps."""
    img = bpy.data.images.load(ref_path)
    w, h = img.size[0], img.size[1]
    px = np.array(img.pixels[:], dtype=np.float32).reshape((h, w, 4))
    rgb = px[:, :, :3]  # bottom-up (row 0 = bottom, row h-1 = top)

    # Estimate studio background color from corners
    corners = np.concatenate([
        rgb[:12, :12].reshape(-1, 3),
        rgb[:12, -12:].reshape(-1, 3),
        rgb[-12:, :12].reshape(-1, 3),
        rgb[-12:, -12:].reshape(-1, 3),
    ], axis=0)
    bg = np.median(corners, axis=0)

    dist = np.linalg.norm(rgb - bg[None, None, :], axis=2)
    mask = dist > 0.085
    # Remove isolated noise pixels by requiring at least a few foreground pixels per row/col
    ys = np.where(mask.sum(axis=1) > 4)[0]
    xs = np.where(mask.sum(axis=0) > 4)[0]
    y0, y1 = int(ys[0]), int(ys[-1]) + 1
    x0, x1 = int(xs[0]), int(xs[-1]) + 1
    print(f"[REF] {w}x{h} bg={bg.round(3)} crop X=[{x0},{x1}] Y=[{y0},{y1}]")

    crop_rgb = rgb[y0:y1, x0:x1].copy()
    crop_m = mask[y0:y1, x0:x1].copy()

    # Erode mask by 3px so pale-grey studio anti-alias border pixels NEVER bleed into side faces!
    for _ in range(3):
        er = crop_m.copy()
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            er &= np.roll(crop_m, (dy, dx), axis=(0, 1))
        if er.sum() > crop_m.sum() * 0.5:
            crop_m = er

    # Fast iterative morphological dilation (95 passes) so side/back polygons ALWAYS sample real rich character colors
    cur_rgb = crop_rgb.copy()
    cur_m = crop_m.copy()
    for _ in range(95):
        if cur_m.all():
            break
        acc = np.zeros_like(cur_rgb)
        cnt = np.zeros(cur_m.shape, dtype=np.float32)
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            sr = np.roll(cur_rgb, (dy, dx), axis=(0, 1))
            sm = np.roll(cur_m, (dy, dx), axis=(0, 1))
            # zero out wrap-around border
            if dy == 1: sm[0, :] = False
            elif dy == -1: sm[-1, :] = False
            if dx == 1: sm[:, 0] = False
            elif dx == -1: sm[:, -1] = False
            acc += sr * sm[:, :, None]
            cnt += sm.astype(np.float32)
        fill = (~cur_m) & (cnt > 0)
        cur_rgb[fill] = acc[fill] / cnt[fill, None]
        cur_m[fill] = True

    ch, cw = cur_rgb.shape[:2]

    # Slightly enrich albedo saturation & contrast for WebGL ACES tone-mapping
    lum = 0.299 * cur_rgb[:, :, 0] + 0.587 * cur_rgb[:, :, 1] + 0.114 * cur_rgb[:, :, 2]
    albedo = np.clip(lum[:, :, None] + (cur_rgb - lum[:, :, None]) * 1.18, 0.0, 1.0)
    albedo = np.clip((albedo - 0.5) * 1.08 + 0.5, 0.02, 0.98)

    # Synthesize Metallic & Roughness from color cues:
    # - Gold/warm metallic (R > G > B, medium-high lum, sat > 0.22): high metal, low rough
    # - Dark obsidian/steel armor (low lum < 0.22): medium-high metal, low-mid rough
    # - Pale ivory bone (high lum > 0.52, low sat): low metal, mid rough
    # - Cloth/robes: low metal, high rough
    cmax = cur_rgb.max(axis=2)
    cmin = cur_rgb.min(axis=2)
    sat = (cmax - cmin) / np.maximum(cmax, 1e-4)

    is_gold = (cur_rgb[:, :, 0] > cur_rgb[:, :, 1] * 1.05) & (cur_rgb[:, :, 1] > cur_rgb[:, :, 2] * 1.15) & (sat > 0.22) & (lum > 0.25)
    is_dark_metal = (lum < 0.22) & (sat < 0.35)
    is_bone = (lum > 0.48) & (sat < 0.25)

    metallic = np.full((ch, cw), 0.12, dtype=np.float32)
    roughness = np.full((ch, cw), 0.62, dtype=np.float32)

    metallic[is_gold] = 0.85
    roughness[is_gold] = 0.22

    metallic[is_dark_metal] = 0.55
    roughness[is_dark_metal] = 0.36

    metallic[is_bone] = 0.06
    roughness[is_bone] = 0.46

    # Synthesize Emissive map: glowing purple/magenta/cyan/blazing gold accents
    is_vio_glow = (cur_rgb[:, :, 0] > 0.32) & (cur_rgb[:, :, 2] > 0.38) & (cur_rgb[:, :, 2] > cur_rgb[:, :, 1] * 1.25) & (sat > 0.30)
    is_cyan_glow = (cur_rgb[:, :, 1] > 0.45) & (cur_rgb[:, :, 2] > 0.55) & (sat > 0.35)
    is_fire_glow = (cur_rgb[:, :, 0] > 0.72) & (cur_rgb[:, :, 1] > 0.30) & (cur_rgb[:, :, 2] < 0.22) & (sat > 0.55)
    is_glow = is_vio_glow | is_cyan_glow | is_fire_glow

    emissive = np.zeros_like(cur_rgb)
    emissive[is_glow] = np.clip(cur_rgb[is_glow] * 1.35, 0.0, 1.0)

    # Synthesize tangent-space Normal map from luminance gradients (Sobel-like)
    gx = (np.roll(lum, -1, axis=1) - np.roll(lum, 1, axis=1)) * 2.2
    gy = (np.roll(lum, -1, axis=0) - np.roll(lum, 1, axis=0)) * 2.2
    nz = np.ones_like(lum)
    nlen = np.sqrt(gx * gx + gy * gy + nz * nz)
    nrm = np.stack([(-gx / nlen) * 0.5 + 0.5, (-gy / nlen) * 0.5 + 0.5, (nz / nlen) * 0.5 + 0.5], axis=2)

    def save_img(name, arr_rgb, srgb=True):
        out_p = out_prefix + "_" + name + ".png"
        im = bpy.data.images.new(name, width=cw, height=ch, alpha=False)
        rgba = np.ones((ch, cw, 4), dtype=np.float32)
        rgba[:, :, :3] = np.clip(arr_rgb, 0.0, 1.0)
        im.pixels.foreach_set(rgba.ravel())
        im.filepath_raw = out_p
        im.file_format = "PNG"
        im.save()
        bpy.data.images.remove(im)
        loaded = bpy.data.images.load(out_p)
        if not srgb:
            loaded.colorspace_settings.name = "Non-Color"
        return loaded

    im_alb = save_img("albedo", albedo, srgb=True)
    im_rgh = save_img("rough", np.stack([roughness, roughness, roughness], axis=2), srgb=False)
    im_met = save_img("metal", np.stack([metallic, metallic, metallic], axis=2), srgb=False)
    im_emi = save_img("emissive", emissive, srgb=True)
    im_nrm = save_img("normal", nrm, srgb=False)
    bpy.data.images.remove(img)
    return im_alb, im_rgh, im_met, im_emi, im_nrm


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=IN_GLB)
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if len(meshes) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active

    # 1. Optional pedestal slice (when Hunyuan3D generated a round base disc)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.verts.ensure_lookup_table()
    if CUT_PED_FRAC > 0.0:
        zs_all = [v.co.z for v in bm.verts]
        z_cut = min(zs_all) + (max(zs_all) - min(zs_all)) * CUT_PED_FRAC
        ped_verts = [v for v in bm.verts if v.co.z < z_cut]
        if ped_verts:
            print(f"[PEDESTAL] Slicing {len(ped_verts)} pedestal verts below z={z_cut:.3f}")
            bmesh.ops.delete(bm, geom=ped_verts, context="VERTS")
            bm.verts.ensure_lookup_table()

    # Remove tiny disconnected floating debris islands (< 4% of largest island)
    visited = set()
    comps = []
    for v in bm.verts:
        if v.index in visited:
            continue
        stack = [v]
        comp = []
        visited.add(v.index)
        while stack:
            cur = stack.pop()
            comp.append(cur)
            for e in cur.link_edges:
                ov = e.other_vert(cur)
                if ov.index not in visited:
                    visited.add(ov.index)
                    stack.append(ov)
        comps.append(comp)
    comps.sort(key=len, reverse=True)
    max_n = len(comps[0])
    to_del = []
    for c in comps[1:]:
        if len(c) < max_n * 0.04:
            to_del.extend(c)
    if to_del:
        print(f"[CLEAN] Removing {len(to_del)} floating artifact verts")
        bmesh.ops.delete(bm, geom=to_del, context="VERTS")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()

    # 2. Gentle Decimate to TARGET_POLYS
    n_polys = len(ob.data.polygons)
    if n_polys > TARGET_POLYS * 1.08:
        dec = ob.modifiers.new("Decimate", "DECIMATE")
        dec.ratio = float(TARGET_POLYS) / float(n_polys)
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.modifier_apply(modifier=dec.name)
        print(f"[DECIMATE] {n_polys} -> {len(ob.data.polygons)} polys")

    # Smooth shading
    for p in ob.data.polygons:
        p.use_smooth = True

    # 3. Check orientation: Hunyuan3D faces +Y or -Y; verify which side has more front-facing nose/chest protrusion
    # In Hunyuan3D-2 Gradio export, standard orientation faces +Y in Blender (which becomes -Z in glTF unless rotated).
    # Let's check X-span of left vs right (for Valkor, halberd is on viewer's LEFT -> X < 0 when facing -Y in Blender!).
    # Wait: in Blender, looking at front (-Y face) from -Y toward +Y: viewer's LEFT is -X, viewer's RIGHT is +X!
    # Wait: let's check where the extreme X-coord (halberd tip) is!
    xs0 = [v.co.x for v in ob.data.vertices]
    print(f"[ORIENT] Before rot: minX={min(xs0):.3f} maxX={max(xs0):.3f}")
    # If halberd extends further on -X, then mesh is ALREADY facing -Y!
    # In glTF export (Blender Y-up conversion): Blender +Y becomes glTF -Z, Blender -Y becomes glTF +Z!
    # Wait: in generer_hist_boss_1.py they modeled facing +Y and rotated by pi so it faced -Y before export -> +Z in glTF!
    # Let's verify: in our inspect output, X was [-0.571, 0.542] -> halberd is on -X (viewer's left when facing -Y, i.e., +Z in glTF!).
    # Wait: let's check both front and back in Three.js after export to be 100% sure!

    # Normalize center X/Y, feet Z=0, height = TARGET_H
    xs = [v.co.x for v in ob.data.vertices]
    ys = [v.co.y for v in ob.data.vertices]
    zs = [v.co.z for v in ob.data.vertices]
    sc = TARGET_H / max(1e-4, max(zs) - min(zs))
    cx, cy, zmin = (min(xs) + max(xs)) * 0.5, (min(ys) + max(ys)) * 0.5, min(zs)
    for v in ob.data.vertices:
        v.co.x = (v.co.x - cx) * sc
        v.co.y = (v.co.y - cy) * sc
        v.co.z = (v.co.z - zmin) * sc
    ob.data.update()

    # 4. Build PBR texture maps from ref image
    out_prefix = os.path.join(WORK_DIR, "pbr_" + os.path.splitext(os.path.basename(OUT_GLB))[0])
    im_alb, im_rgh, im_met, im_emi, im_nrm = build_pbr_maps(REF_IMG, out_prefix)

    # 5. Project exact silhouette-aligned Planar UVs from (x, z) -> (u, v)
    me = ob.data
    xs = [v.co.x for v in me.vertices]
    zs = [v.co.z for v in me.vertices]
    xmin, xmax = min(xs), max(xs)
    zmin, zmax = min(zs), max(zs)
    dx = max(1e-4, xmax - xmin)
    dz = max(1e-4, zmax - zmin)

    if not me.uv_layers:
        me.uv_layers.new(name="UVMap")
    uv_layer = me.uv_layers.active
    uv_data = uv_layer.data
    verts = me.vertices

    # Note: looking at front from -Y toward +Y (glTF +Z): X goes from xmin (left, u=0) to xmax (right, u=1)
    # Wait: if mesh faces +Y in Blender, then looking from +Y toward -Y, viewer's left is +X (u=0 at xmax)!
    # Let's check which face of Valkor has the face/skull (higher Y or lower Y at Z in [0.76..0.88]*H):
    head_ys = [v.co.y for v in verts if 0.76 * TARGET_H <= v.co.z <= 0.87 * TARGET_H and abs(v.co.x) < 0.25]
    # Check nose/jaw protrusion vs back of skull
    print(f"[HEAD_Y] min={min(head_ys):.3f} max={max(head_ys):.3f} mean={sum(head_ys)/len(head_ys):.3f}")
    # Also check halberd side (highest Z at |x| > 0.35)
    left_z = max((v.co.z for v in verts if v.co.x < -0.35), default=0.0)
    right_z = max((v.co.z for v in verts if v.co.x > 0.35), default=0.0)
    print(f"[HALBERD_SIDE] left_maxZ={left_z:.3f} right_maxZ={right_z:.3f}")

    # In dj_valkor.jpg, the tall halberd is on the LEFT side of the image (u ~ 0.08)!
    # When facing +Z in glTF (= -Y in Blender), viewer's LEFT is -X!
    # So if right_z > left_z, the mesh is currently facing +Y in Blender and MUST be rotated by pi around Z!
    if AUTO_FLIP and right_z > left_z:
        print("[ORIENT] Rotating mesh by 180 deg around Z so it faces -Y (glTF +Z) and matches ref image!")
        ob.rotation_euler = (0.0, 0.0, math.pi)
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
        xs = [v.co.x for v in me.vertices]
        xmin, xmax = min(xs), max(xs)
        dx = max(1e-4, xmax - xmin)

    for poly in me.polygons:
        for li in poly.loop_indices:
            co = verts[me.loops[li].vertex_index].co
            u = max(0.005, min(0.995, (co.x - xmin) / dx))
            v = max(0.005, min(0.995, (co.z - zmin) / dz * 0.98 + 0.01))
            uv_data[li].uv = (u, v)

    # 6. Compute real 3D Cavity AO into vertex color 'Col' (gives deep sculpted depth in ribs, skull, cloth!)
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
    for poly in me.polygons:
        for li in poly.loop_indices:
            vi = me.loops[li].vertex_index
            v = verts[vi]
            nup = max(-1.0, min(1.0, v.normal.z)) * 0.5 + 0.5
            c_val = max(-0.42, min(0.35, cav.get(vi, 0.0) * 2.2))
            # Slightly darken back-facing sides for natural 3D depth
            back_dim = 0.86 if v.normal.y > 0.25 else 1.0
            s = max(0.42, min(1.15, (0.76 + 0.26 * nup + c_val) * back_dim))
            ca.data[li].color = (s, s, s, 1.0)

    # 7. Build full PBR Principled BSDF material
    mat = bpy.data.materials.new("mat_uhq_pbr")
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")

    t_alb = nt.nodes.new("ShaderNodeTexImage"); t_alb.image = im_alb
    vc = nt.nodes.new("ShaderNodeVertexColor"); vc.layer_name = "Col"
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"; mix.blend_type = "MULTIPLY"; mix.inputs["Factor"].default_value = 1.0
    nt.links.new(t_alb.outputs["Color"], mix.inputs["A"])
    nt.links.new(vc.outputs["Color"], mix.inputs["B"])
    nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])

    t_rgh = nt.nodes.new("ShaderNodeTexImage"); t_rgh.image = im_rgh
    nt.links.new(t_rgh.outputs["Color"], bsdf.inputs["Roughness"])

    t_met = nt.nodes.new("ShaderNodeTexImage"); t_met.image = im_met
    nt.links.new(t_met.outputs["Color"], bsdf.inputs["Metallic"])

    t_emi = nt.nodes.new("ShaderNodeTexImage"); t_emi.image = im_emi
    nt.links.new(t_emi.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = 2.4

    t_nrm = nt.nodes.new("ShaderNodeTexImage"); t_nrm.image = im_nrm
    nrm_node = nt.nodes.new("ShaderNodeNormalMap")
    nrm_node.inputs["Strength"].default_value = 0.85
    nt.links.new(t_nrm.outputs["Color"], nrm_node.inputs["Color"])
    nt.links.new(nrm_node.outputs["Normal"], bsdf.inputs["Normal"])

    ob.data.materials.clear()
    ob.data.materials.append(mat)
    ob.name = os.path.splitext(os.path.basename(OUT_GLB))[0]
    ob.data.update()

    # 8. Export GLB
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB, export_format="GLB", use_selection=True,
        export_apply=True, export_normals=True, export_materials="EXPORT",
        export_image_format="JPEG", export_image_quality=90,
    )
    sz = os.path.getsize(OUT_GLB) / 1024.0
    print(f"[OK AAA PBR] {OUT_GLB}: {len(me.polygons)} polys ({len(me.vertices)} verts), {sz:.1f} KB, H={TARGET_H}m")


if __name__ == "__main__":
    main()
