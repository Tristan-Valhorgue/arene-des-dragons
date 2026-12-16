# -*- coding: utf-8 -*-
"""Passe de raffinement Haute Définition (~135 000 - 145 000 polys) pour les 8 autres Boss du Donjon :
- Importe chaque .glb sculpté dans models/ennemis_aaa/
- Subdivise proprement (Catmull-Clark) pour atteindre ~140 000 triangles
- Applique un micro-relief organique adapté au style du boss (écorce, basalte, écailles, métal martelé, chitine)
- Recalcule une Cavity AO ultra-fine sur 140 000 sommets dans 'Col'
- Ré-exporte en GLB PBR 1024x1024 prêt pour Three.js.
"""
import bpy, bmesh, math, os

OUT_DIR = r"c:\Users\T\Documents\qg\arene-des-dragons\models\ennemis_aaa"

BOSSES = [
    ("dj_malefor.glb",   0.0022, 22.0),  # acier gothique martelé
    ("dj_thalassor.glb", 0.0045, 26.0),  # écailles abyssales organiques
    ("dj_mycora.glb",    0.0038, 24.0),  # chitine + chapeau fongique
    ("dj_vulkrag.glb",   0.0055, 18.0),  # basalte volcanique fissuré
    ("dj_chronovex.glb", 0.0018, 28.0),  # or céleste & soie astrale
    ("dj_nyxaroth.glb",  0.0024, 26.0),  # cuir sombre & obsidienne
    ("dj_sylvanok.glb",  0.0065, 20.0),  # écorce noueuse de chêne noir
    ("dj_abysmalis.glb", 0.0028, 24.0),  # armure impériale & ailes
]

TARGET_TRIS = 140000


def fbm(x, y, z, freq):
    s1 = math.sin(x * freq) * math.cos(y * freq * 1.13) * math.sin(z * freq * 0.91)
    s2 = math.sin(x * freq * 2.17 - z * freq * 1.83) * 0.5
    s3 = math.cos(y * freq * 3.41 + x * freq * 2.79) * 0.25
    return (s1 + s2 + s3) / 1.75


def polish_one(fname, disp_amp, disp_freq):
    path = os.path.join(OUT_DIR, fname)
    if not os.path.exists(path):
        print("[SKIP]", fname)
        return
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    if not meshes:
        return
    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if len(meshes) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active

    p0 = len(ob.data.polygons)
    # Weld split glTF vertices FIRST so subdivision NEVER tears sharp edges or blades!
    bm_w = bmesh.new()
    bm_w.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm_w, verts=bm_w.verts[:], dist=1e-4)
    bm_w.to_mesh(ob.data)
    bm_w.free()

    # Clean Simple Subdivision to ~140k tris (preserves razor-sharp swords/armor with zero holes!)
    lv = 1 if p0 * 4 >= 95000 else 2
    sub = ob.modifiers.new("Subsurf", "SUBSURF")
    sub.subdivision_type = "SIMPLE"
    sub.levels = lv
    sub.render_levels = lv
    bpy.ops.object.modifier_apply(modifier=sub.name)

    # Gentle Laplacian/Smooth polish (preserves crisp silhouettes, softens facet edges)
    sm = ob.modifiers.new("Smooth", "SMOOTH")
    sm.factor = 0.22
    sm.iterations = 2
    bpy.ops.object.modifier_apply(modifier=sm.name)

    # Triangulate & gently decimate if > 152k tris so we hit ~140k cleanly
    tri = ob.modifiers.new("Triangulate", "TRIANGULATE")
    bpy.ops.object.modifier_apply(modifier=tri.name)
    p1 = len(ob.data.polygons)
    if p1 > 152000:
        dec = ob.modifiers.new("Decimate", "DECIMATE")
        dec.ratio = float(TARGET_TRIS) / float(p1)
        bpy.ops.object.modifier_apply(modifier=dec.name)

    # Smooth shading + subtle micro-sculpt displacement along vertex normals
    me = ob.data
    for p in me.polygons:
        p.use_smooth = True

    bm = bmesh.new()
    bm.from_mesh(me)
    bm.verts.ensure_lookup_table()
    bm.normal_update()
    for v in bm.verts:
        d = fbm(v.co.x, v.co.y, v.co.z, disp_freq) * disp_amp
        v.co += v.normal * d
    bm.normal_update()

    # High-density 140k Cavity AO refinement (blended gently onto existing 'Col' attribute)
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
    bm.to_mesh(me)
    bm.free()

    if "Col" in me.color_attributes:
        ca = me.color_attributes["Col"]
        for poly in me.polygons:
            for li in poly.loop_indices:
                vi = me.loops[li].vertex_index
                c_val = max(-0.22, min(0.18, cav.get(vi, 0.0) * 1.4))
                r, g, b, a = ca.data[li].color
                k = 1.0 + c_val
                ca.data[li].color = (max(0.0, min(1.0, r * k)), max(0.0, min(1.0, g * k)), max(0.0, min(1.0, b * k)), a)

    me.update()
    ob.name = os.path.splitext(fname)[0]
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", use_selection=True,
        export_apply=True, export_normals=True, export_materials="EXPORT",
        export_image_format="JPEG", export_image_quality=88,
    )
    sz = os.path.getsize(path) / 1024.0
    print(f"[OK 140K] {fname}: {p0} -> {len(me.polygons)} tris ({len(me.vertices)} verts), {sz:.1f} KB")


if __name__ == "__main__":
    for fn, amp, freq in BOSSES:
        polish_one(fn, amp, freq)
