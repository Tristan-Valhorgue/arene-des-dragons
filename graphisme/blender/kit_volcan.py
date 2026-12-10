# -*- coding: utf-8 -*-
"""
Kit de decor VOLCAN pour l'Arene des Dragons.

Reconstruit tout depuis zero (Blender 5.3, sans interface) :
  & "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" --background --factory-startup --python graphisme\\blender\\kit_volcan.py

Etapes :
  1. geometrie procedurale (basalte_a/b, pilier_a/b, arbre_a/b, roche_a/b/c)
  2. materiaux proceduraux (pierre, bois calcine, lave)
  3. UV de tous les objets dans UN atlas commun
  4. cuisson Cycles CPU : couleur de base 1024 + emission 512
  5. materiau unique 'volcan_kit' + export models/volcan.glb (sans Draco)
  6. apercus : relance Blender sur apercu_volcan.py qui RE-IMPORTE le GLB

Ce script n'ecrit que dans graphisme/blender, models et essais/blender.
"""
import bpy, bmesh, math, os, random, subprocess, sys
from mathutils import Vector, Matrix

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import formes  # noqa: E402  (geometrie, dans le meme dossier)
import matieres  # noqa: E402  (shaders proceduraux de cuisson)

RACINE = os.path.abspath(os.path.join(ICI, "..", ".."))
GLB = os.path.join(RACINE, "models", "volcan.glb")
ESSAIS = os.path.join(RACINE, "essais", "blender")
os.makedirs(os.path.dirname(GLB), exist_ok=True)
os.makedirs(ESSAIS, exist_ok=True)

# poids de densite de texels par famille (les basaltes, tres grands et
# uniformes, recoivent moins de place dans l'atlas que les arbres et piliers)
POIDS_UV = {"basalte": 0.75, "pilier": 1.15, "arbre": 1.25, "roche": 1.5}


def vider_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def poser_au_sol(obj, centre_xy=None):
    """Origine = centre de la base, base sur Z=0."""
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
    # 1) chaque objet seul : coutures marquees (prismes) -> depliage ;
    #    formes libres (arbres, roches) -> projection intelligente
    for o in objets:
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        if o.name.startswith(("basalte", "pilier")):
            bpy.ops.uv.unwrap(method='CONFORMAL', margin=0.0)
        else:
            bpy.ops.uv.smart_project(angle_limit=math.radians(70), island_margin=0.0,
                                     area_weight=0.0, scale_to_bounds=False)
        bpy.ops.object.mode_set(mode='OBJECT')
    # 2) tous ensemble : meme densite, ponderation, rangement dans l'atlas
    bpy.ops.object.select_all(action='DESELECT')
    for o in objets:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objets[0]
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode='OBJECT')
    # ponderation de densite par famille
    for o in objets:
        k = POIDS_UV[o.name.split("_")[0]]
        for d in o.data.uv_layers.active.data:
            d.uv = d.uv * k
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION',
                            margin=0.005, shape_method='CONCAVE', rotate_method='ANY')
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
    m = bpy.data.materials.new("volcan_kit")
    m.use_nodes = True
    m.use_backface_culling = True  # -> doubleSided false dans le glTF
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


def main():
    vider_scene()
    # sol temporaire : seulement pour l'occlusion ambiante pendant la cuisson
    bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, 0))
    sol = bpy.context.active_object
    sol.name = "sol_cuisson"

    mats = matieres.creer()  # dict : pierre, pierre_taillee, bois, lave, roche
    objets = formes.construire_tout(mats)  # ordre fixe, objets deja nommes

    # origines + rangee (4 m d'ecart, lisible dans n'importe quelle visionneuse)
    x = 0.0
    for o in objets:
        poser_au_sol(o, (0.0, 0.0) if o.name.startswith("arbre") else None)
        o.location = (x, 0.0, 0.0)
        x += 4.5

    deplier_uv(objets)

    img_coul = bpy.data.images.new("atlas_couleur", 1024, 1024, alpha=False)
    img_coul.generated_color = (0.05, 0.045, 0.04, 1.0)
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
        export_cameras=False, export_lights=False, export_animations=False,
    )

    lignes = []
    total = 0
    for o in objets:
        t = nb_triangles(o)
        total += t
        lignes.append(f"{o.name:12s} {t:6d} triangles")
    lignes.append(f"{'TOTAL':12s} {total:6d} triangles")
    lignes.append(f"GLB {os.path.getsize(GLB)/1024:.0f} Ko")
    rapport = "\n".join(lignes)
    print(rapport)
    with open(os.path.join(ESSAIS, "stats_source.txt"), "w", encoding="utf-8") as f:
        f.write(rapport + "\n")

    # apercus dans un Blender neuf, a partir du GLB exporte
    if "--sans-apercu" not in sys.argv:
        subprocess.run([bpy.app.binary_path, "--background", "--factory-startup",
                        "--python", os.path.join(ICI, "apercu_volcan.py"), "--",
                        GLB, ESSAIS], check=True)


main()
