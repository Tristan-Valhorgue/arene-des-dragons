# -*- coding: utf-8 -*-
"""
Kit de decor CIEUX pour l'Arene des Dragons (marbre blanc, or, iles flottantes).

Reconstruit tout depuis zero (Blender 5.3, sans interface) :
  & "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" --background --factory-startup --python graphisme\\blender\\kit_cieux.py

Etapes : geometrie (formes_cieux.py) -> UV dans UN atlas -> cuisson Cycles CPU (couleur 1024 + lueur 512)
-> materiau unique 'cieux_kit' -> export models/cieux.glb -> apercus (relance ce meme script avec --apercu,
sur le GLB RE-IMPORTE). Option : --sans-apercu.
Ecrit seulement : models/cieux.glb et essais/blender/cieux/.
"""
import bpy, math, os, subprocess, sys
from mathutils import Vector, Matrix

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
RACINE = os.path.abspath(os.path.join(ICI, "..", ".."))
GLB = os.path.join(RACINE, "models", "cieux.glb")
ESSAIS = os.path.join(RACINE, "essais", "blender", "cieux")

POIDS_UV = {"colonne": 1.2, "arche": 1.0, "ile": 1.0, "obelisque": 1.15, "brasero": 1.3, "roche": 1.4}


# ============================================================ fabrication
def fabriquer():
    import formes_cieux as FC
    import formes as F
    os.makedirs(os.path.dirname(GLB), exist_ok=True)
    os.makedirs(ESSAIS, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, 0))
    sol = bpy.context.active_object
    sol.name = "sol_cuisson"

    mats = FC.creer()
    objets = FC.construire_tout(mats)

    def poser_au_sol(o):
        me = o.data
        zs = [v.co.z for v in me.vertices]
        me.transform(Matrix.Translation((0, 0, -min(zs))))
        me.update()

    x = 0.0
    for o in objets:
        if not o.name.startswith("ile"):
            poser_au_sol(o)  # les iles gardent leur origine : centre du dessous de l'herbe
        # les iles sont levees pendant la cuisson (sinon le sol temporaire les occlut)
        o.location = (x, 0.0, 4.5 if o.name.startswith("ile") else 0.0)
        x += 4.5
    bpy.context.view_layer.update()

    deplier_uv(objets)
    img_coul = bpy.data.images.new("atlas_couleur", 1024, 1024, alpha=False)
    img_coul.generated_color = (0.5, 0.48, 0.45, 1.0)
    img_emis = bpy.data.images.new("atlas_emission", 512, 512, alpha=False)
    img_emis.generated_color = (0, 0, 0, 1)
    cuire(objets, img_coul, img_emis)
    for img, nom in ((img_coul, "atlas_couleur.png"), (img_emis, "atlas_emission.png")):
        img.filepath_raw = os.path.join(ESSAIS, nom)
        img.file_format = 'PNG'
        img.save()

    final = materiau_final(img_coul, img_emis)
    for o in objets:
        o.data.materials.clear()
        o.data.materials.append(final)
        o.location.z = 0.0  # translation seule, a hauteur 0
    bpy.data.objects.remove(sol, do_unlink=True)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objets:
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=GLB, export_format='GLB', use_selection=True,
        export_apply=True, export_yup=True, export_normals=True,
        export_tangents=False, export_materials='EXPORT',
        export_image_format='JPEG', export_jpeg_quality=85,
        export_draco_mesh_compression_enable=False,
        export_cameras=False, export_lights=False, export_animations=False)

    lignes, total = [], 0
    for o in objets:
        o.data.calc_loop_triangles()
        t = len(o.data.loop_triangles)
        total += t
        lignes.append(f"{o.name:12s} {t:6d} triangles")
    lignes.append(f"{'TOTAL':12s} {total:6d} triangles")
    lignes.append(f"GLB {os.path.getsize(GLB)/1024:.0f} Ko")
    print("\n".join(lignes))
    with open(os.path.join(ESSAIS, "stats_source.txt"), "w", encoding="utf-8") as f:
        f.write("\n".join(lignes) + "\n")
    if "--sans-apercu" not in sys.argv:
        subprocess.run([bpy.app.binary_path, "--background", "--factory-startup",
                        "--python", os.path.abspath(__file__), "--", "--apercu", GLB, ESSAIS], check=True)


def deplier_uv(objets):
    for o in objets:
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        if o.name.startswith("roche"):
            bpy.ops.uv.smart_project(angle_limit=math.radians(70), island_margin=0.0,
                                     area_weight=0.0, scale_to_bounds=False)
        else:
            bpy.ops.uv.unwrap(method='CONFORMAL', margin=0.0)
        bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT')
    for o in objets:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objets[0]
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode='OBJECT')
    for o in objets:
        k = POIDS_UV[o.name.split("_")[0]]
        for d in o.data.uv_layers.active.data:
            d.uv = d.uv * k
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION',
                            margin=0.004, shape_method='CONCAVE', rotate_method='ANY')
    bpy.ops.object.mode_set(mode='OBJECT')


def cuire(objets, img_coul, img_emis):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = 24
    sc.render.bake.margin = 6
    sc.render.bake.use_clear = True
    bpy.ops.object.select_all(action='DESELECT')
    for o in objets:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objets[0]
    mats = {m for o in objets for m in o.data.materials}

    def activer(img):
        for m in mats:
            n = m.node_tree.nodes["CIBLE"]
            n.image = img
            for x in m.node_tree.nodes:
                x.select = False
            n.select = True
            m.node_tree.nodes.active = n

    activer(img_coul)
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'}, margin=6, use_clear=True)
    activer(img_emis)
    bpy.ops.object.bake(type='EMIT', margin=4, use_clear=True)


def materiau_final(img_coul, img_emis):
    m = bpy.data.materials.new("cieux_kit")
    m.use_nodes = True
    m.use_backface_culling = True
    nt = m.node_tree
    p = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexImage"); tc.image = img_coul
    te = nt.nodes.new("ShaderNodeTexImage"); te.image = img_emis
    nt.links.new(tc.outputs["Color"], p.inputs["Base Color"])
    nt.links.new(te.outputs["Color"], p.inputs["Emission Color"])
    p.inputs["Emission Strength"].default_value = 1.0
    p.inputs["Roughness"].default_value = 0.85
    p.inputs["Metallic"].default_value = 0.0
    return m


# ================================================================ apercus
def apercus(GLBF, SORTIE):
    from bpy_extras.object_utils import world_to_camera_view
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=GLBF)
    kit = {o.name: o for o in sc.objects if o.type == 'MESH'}
    lignes, total = [], 0
    for nom in sorted(kit):
        o = kit[nom]
        o.data.calc_loop_triangles()
        t = len(o.data.loop_triangles)
        total += t
        zs = [(o.matrix_world @ v.co).z for v in o.data.vertices]
        xs = [(o.matrix_world @ v.co).x - o.location.x for v in o.data.vertices]
        lignes.append(f"{nom:12s} {t:5d} tri  z de {min(zs):+.2f} a {max(zs):+.2f} (haut {max(zs)-min(zs):.2f} m)"
                      f"  largeur x {max(xs)-min(xs):.2f} m")
    lignes.append(f"TOTAL {total} triangles ; GLB {os.path.getsize(GLBF)/1024:.0f} Ko")
    for im in bpy.data.images:
        lignes.append(f"image {im.name} {im.size[0]}x{im.size[1]}")
    print("\n".join(lignes))
    with open(os.path.join(SORTIE, "stats_glb.txt"), "w", encoding="utf-8") as f:
        f.write("\n".join(lignes) + "\n")

    sc.render.engine = 'BLENDER_EEVEE'
    sc.eevee.taa_render_samples = 48
    try:
        sc.view_settings.view_transform = 'AgX'
        sc.view_settings.look = 'AgX - Medium High Contrast'
    except Exception:
        pass
    monde = bpy.data.worlds.new("monde")
    sc.world = monde
    monde.use_nodes = True
    bg = monde.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.62, 0.55, 0.75, 1)
    bg.inputs["Strength"].default_value = 1.1

    bpy.ops.mesh.primitive_plane_add(size=600)
    sol = bpy.context.active_object
    ms = bpy.data.materials.new("sol")
    ms.use_nodes = True
    p = ms.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (0.62, 0.59, 0.57, 1)
    p.inputs["Roughness"].default_value = 0.95
    sol.data.materials.append(ms)

    def lumiere(nom, typ, coul, force, source, angle=0.06):
        d = bpy.data.lights.new(nom, typ)
        d.color = coul
        d.energy = force
        d.angle = angle
        o = bpy.data.objects.new(nom, d)
        sc.collection.objects.link(o)
        o.rotation_euler = (-Vector(source)).to_track_quat('-Z', 'Y').to_euler()

    lumiere("soleil", 'SUN', (1.0, 0.72, 0.48), 5.5, (-0.8, -0.9, 0.55))
    lumiere("ciel", 'SUN', (0.65, 0.6, 0.9), 1.2, (0.9, 0.5, 0.8), 0.4)
    lumiere("contre", 'SUN', (1.0, 0.6, 0.45), 1.5, (0.4, 1.0, 0.3))

    cam_d = bpy.data.cameras.new("cam")
    cam = bpy.data.objects.new("cam", cam_d)
    sc.collection.objects.link(cam)
    sc.camera = cam

    def cadrer(objets, direction, lens, marge=0.05, res=(1600, 900)):
        cam_d.lens = lens
        sc.render.resolution_x, sc.render.resolution_y = res
        bpy.context.view_layer.update()
        pts = [o.matrix_world @ Vector(c) for o in objets for c in o.bound_box]
        centre = sum(pts, Vector()) / len(pts)
        d = Vector(direction).normalized()
        bas, haut = 0.5, 250.0
        for _ in range(40):
            mi = (bas + haut) / 2
            cam.location = centre + d * mi
            cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
            bpy.context.view_layer.update()
            ok = all(marge < c.x < 1 - marge and marge < c.y < 1 - marge and c.z > 0
                     for c in (world_to_camera_view(sc, cam, q) for q in pts))
            if ok:
                haut = mi
            else:
                bas = mi
        cam.location = centre + d * haut
        bpy.context.view_layer.update()

    def rendre(nom, w, h):
        sc.render.resolution_x, sc.render.resolution_y = w, h
        sc.render.resolution_percentage = 100
        sc.render.filepath = os.path.join(SORTIE, nom)
        sc.render.image_settings.file_format = 'PNG'
        bpy.ops.render.render(write_still=True)

    # l'origine des iles est le centre du dessous de l'herbe : on les souleve pour l'apercu
    place = {
        "colonne_a": (-9.0, 3.0, 0), "obelisque_a": (-5.0, 3.6, 0), "arche_a": (2.2, 4.4, 0),
        "brasero_a": (9.0, 3.2, 0),
        "colonne_b": (-7.5, -1.6, 0), "roche_a": (-3.4, -1.0, 0), "roche_b": (0.2, -1.0, 0),
        "ile_a": (5.0, -2.0, 3.3), "ile_b": (9.5, -2.2, 2.8),
    }
    for nom, xyz in place.items():
        kit[nom].location = xyz
        kit[nom].rotation_euler = (0, 0, 0)
    cadrer(list(kit.values()), (0.35, -1.0, 0.36), 38, 0.03)
    rendre("planche_cieux.png", 1600, 900)

    for nom in kit:
        for o in kit.values():
            o.hide_render = o.name != nom
        kit[nom].location = (0, 0, 3.0 if nom.startswith("ile") else 0.0)
        cadrer([kit[nom]], (0.75, -1.0, 0.3), 50, 0.07, (800, 800))
        rendre(f"gros_plan_{nom}.png", 800, 800)
        kit[nom].location = place[nom]
    # dessous des iles (vu d'en bas) et fonds de colonnes
    sol.hide_render = True
    for nom in ("ile_a", "ile_b"):
        for o in kit.values():
            o.hide_render = o.name != nom
        kit[nom].location = (0, 0, 3.0)
        cadrer([kit[nom]], (0.6, -0.9, -0.15), 50, 0.07, (800, 800))
        rendre(f"dessous_{nom}.png", 800, 800)
        kit[nom].location = place[nom]


if "--apercu" in sys.argv:
    a = sys.argv[sys.argv.index("--apercu") + 1:]
    apercus(a[0], a[1])
else:
    fabriquer()
