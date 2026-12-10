# -*- coding: utf-8 -*-
"""
Kit de decor FORET pour l'Arene des Dragons (Blender 5.3, sans interface) :
  & "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" --background --factory-startup --python graphisme\\blender\\kit_foret.py

Etapes : geometrie (formes_foret.py) -> UV dans un atlas commun -> cuisson Cycles CPU
(couleur 1024 + lueur 512) -> materiau unique 'foret_kit' -> models/foret.glb -> apercus
(relance de ce meme script avec --apercu sur le GLB RE-IMPORTE).
Ecrit seulement : models/foret.glb et essais/blender/foret/.
"""
import bpy, bmesh, math, os, subprocess, sys
from mathutils import Vector, Matrix

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
RACINE = os.path.abspath(os.path.join(ICI, "..", ".."))
GLB = os.path.join(RACINE, "models", "foret.glb")
ESSAIS = os.path.join(RACINE, "essais", "blender", "foret")

POIDS_UV = {"pilier": 1.1, "arche": 1.0, "roche": 1.3, "souche": 1.3, "tronc": 1.2, "champignon": 1.9}
# objets depliables par coutures (empilements d'anneaux) ; les autres : projection intelligente
PAR_COUTURES = ("pilier", "souche", "tronc", "champignon")


# ============================================================== construction ==
def poser_au_sol(obj, centre_xy=None):
    me = obj.data
    xs = [v.co.x for v in me.vertices]
    ys = [v.co.y for v in me.vertices]
    zs = [v.co.z for v in me.vertices]
    if centre_xy is None:
        cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    else:
        cx, cy = centre_xy
    me.transform(Matrix.Translation((-cx, -cy, -min(zs))))
    me.update()


def nb_triangles(obj):
    obj.data.calc_loop_triangles()
    return len(obj.data.loop_triangles)


def deplier_uv(objets):
    for o in objets:
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        if o.name.startswith(PAR_COUTURES):
            bpy.ops.uv.unwrap(method='CONFORMAL', margin=0.0)
        else:
            bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.0,
                                     area_weight=0.0, scale_to_bounds=False)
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
    sc.cycles.samples = 20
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
    m = bpy.data.materials.new("foret_kit")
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


def construire():
    import formes_foret
    bpy.ops.wm.read_factory_settings(use_empty=True)
    os.makedirs(os.path.dirname(GLB), exist_ok=True)
    os.makedirs(ESSAIS, exist_ok=True)
    bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, 0))
    sol = bpy.context.active_object
    sol.name = "sol_cuisson"

    mats = formes_foret.creer()
    objets = formes_foret.construire_tout(mats)
    centres = ("pilier", "arche", "souche")
    x = 0.0
    for o in objets:
        poser_au_sol(o, (0.0, 0.0) if o.name.startswith(centres) else None)
        o.location = (x, 0.0, 0.0)
        x += 4.5
    for o in objets:
        for p in o.data.polygons:
            pass
    deplier_uv(objets)

    img_coul = bpy.data.images.new("atlas_couleur", 1024, 1024, alpha=False)
    img_coul.generated_color = (0.05, 0.06, 0.03, 1.0)
    img_emis = bpy.data.images.new("atlas_emission", 512, 512, alpha=False)
    img_emis.generated_color = (0, 0, 0, 1)
    cuire(objets, img_coul, img_emis)
    for img, nom in ((img_coul, "atlas_couleur.png"), (img_emis, "atlas_emission.png")):
        img.filepath_raw = os.path.join(ESSAIS, nom)
        img.file_format = 'PNG'
        img.save()

    final = materiau_final(img_coul, img_emis)
    for o in objets:
        for p in o.data.polygons:
            p.material_index = 0
        o.data.materials.clear()
        o.data.materials.append(final)

    bpy.data.objects.remove(sol, do_unlink=True)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objets:
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=GLB, export_format='GLB', use_selection=True,
        export_apply=True, export_yup=True, export_normals=True,
        export_tangents=False, export_materials='EXPORT',
        export_image_format='JPEG', export_jpeg_quality=78,
        export_draco_mesh_compression_enable=False,
        export_cameras=False, export_lights=False, export_animations=False,
    )
    lignes, total = [], 0
    for o in objets:
        t = nb_triangles(o)
        total += t
        lignes.append(f"{o.name:14s} {t:6d} triangles")
    lignes.append(f"{'TOTAL':14s} {total:6d} triangles")
    lignes.append(f"GLB {os.path.getsize(GLB)/1024:.0f} Ko")
    print("\n".join(lignes))
    with open(os.path.join(ESSAIS, "stats_source.txt"), "w", encoding="utf-8") as f:
        f.write("\n".join(lignes) + "\n")
    if "--sans-apercu" not in sys.argv:
        subprocess.run([bpy.app.binary_path, "--background", "--factory-startup",
                        "--python", os.path.abspath(__file__), "--", "--apercu", GLB, ESSAIS],
                       check=True)


# ================================================================== apercus ==
def apercu(glb, sortie):
    from bpy_extras.object_utils import world_to_camera_view
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=glb)
    kit = {o.name: o for o in sc.objects if o.type == 'MESH'}

    lignes, total = [], 0
    for nom in sorted(kit):
        o = kit[nom]
        o.data.calc_loop_triangles()
        t = len(o.data.loop_triangles)
        total += t
        zs = [(o.matrix_world @ v.co).z for v in o.data.vertices]
        xs = [(o.matrix_world @ v.co).x for v in o.data.vertices]
        lignes.append(f"{nom:13s} {t:5d} tri  base z={min(zs):+.3f}  haut={max(zs)-min(zs):.2f} m"
                      f"  largeur={max(xs)-min(xs):.2f}  materiaux={[m.name for m in o.data.materials]}")
    lignes.append(f"TOTAL {total} triangles ; GLB {os.path.getsize(glb)/1024:.0f} Ko")
    for im in bpy.data.images:
        lignes.append(f"image {im.name} {im.size[0]}x{im.size[1]}")
    print("\n".join(lignes))
    with open(os.path.join(sortie, "stats_glb.txt"), "w", encoding="utf-8") as f:
        f.write("\n".join(lignes) + "\n")

    sc.render.engine = 'BLENDER_EEVEE'
    sc.eevee.taa_render_samples = 48
    try:
        sc.view_settings.view_transform = 'AgX'
        sc.view_settings.look = 'AgX - Punchy'
    except Exception:
        pass
    monde = bpy.data.worlds.new("monde")
    sc.world = monde
    monde.use_nodes = True
    bg = monde.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.62, 0.66, 0.5, 1)
    bg.inputs["Strength"].default_value = 1.1
    bpy.ops.mesh.primitive_plane_add(size=600)
    sol = bpy.context.active_object
    ms = bpy.data.materials.new("sol")
    ms.use_nodes = True
    p = ms.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (0.11, 0.11, 0.075, 1)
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

    lumiere("cle", 'SUN', (1.0, 0.86, 0.62), 4.0, (-0.8, -1.0, 1.0))
    lumiere("contre", 'SUN', (1.0, 0.8, 0.5), 2.0, (0.6, 1.0, 0.5))
    lumiere("fill", 'SUN', (0.6, 0.75, 0.9), 1.0, (1.0, -0.4, 0.6))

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
        bas, haut = 0.5, 200.0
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
        sc.render.filepath = os.path.join(sortie, nom)
        sc.render.image_settings.file_format = 'PNG'
        bpy.ops.render.render(write_still=True)

    place = {
        "pilier_a": (-9.0, 3.2, 0), "arche_a": (-3.6, 3.4, 0), "pilier_b": (1.6, 3.2, 0),
        "souche_a": (5.4, 3.4, 0), "roche_a": (-6.4, -0.6, 0), "roche_b": (-3.3, -0.4, 0),
        "roche_c": (-0.8, -0.6, 0), "tronc_a": (3.2, -0.8, 0), "champignon_a": (7.0, -0.6, 0),
    }
    for nom, xyz in place.items():
        kit[nom].location = xyz
        kit[nom].rotation_euler = (0, 0, 0)
    cadrer(list(kit.values()), (0.45, -1.0, 0.42), 40, 0.03)
    rendre("planche_foret.png", 1600, 900)

    seul = sys.argv[sys.argv.index("--apercu") + 3:] if False else []
    for nom in place:
        for o in kit.values():
            o.hide_render = o.name != nom
        kit[nom].location = (0, 0, 0)
        cadrer([kit[nom]], (0.75, -1.0, 0.35), 50, 0.06, (800, 800))
        rendre(f"gros_plan_{nom}.png", 800, 800)
        kit[nom].location = place[nom]


if "--apercu" in sys.argv:
    i = sys.argv.index("--apercu")
    apercu(sys.argv[i + 1], sys.argv[i + 2])
else:
    construire()
