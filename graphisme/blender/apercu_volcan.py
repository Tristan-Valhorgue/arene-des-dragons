# -*- coding: utf-8 -*-
"""Apercus du kit volcan, a partir du GLB RE-IMPORTE dans une scene vide.

blender --background --factory-startup --python apercu_volcan.py -- <volcan.glb> <dossier_sortie>
(lance automatiquement a la fin de kit_volcan.py)
"""
import bpy, math, os, sys
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

GLB, SORTIE = sys.argv[sys.argv.index("--") + 1:][:2]

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=GLB)
kit = {o.name: o for o in sc.objects if o.type == 'MESH'}

# ---- controle du fichier --------------------------------------------------
lignes = []
total = 0
for nom in sorted(kit):
    o = kit[nom]
    o.data.calc_loop_triangles()
    t = len(o.data.loop_triangles)
    total += t
    zs = [(o.matrix_world @ v.co).z for v in o.data.vertices]
    lignes.append(f"{nom:10s} {t:5d} tri  base z={min(zs):+.3f}  haut={max(zs)-min(zs):.2f} m"
                  f"  materiaux={[m.name for m in o.data.materials]}")
lignes.append(f"TOTAL {total} triangles ; GLB {os.path.getsize(GLB)/1024:.0f} Ko")
for im in bpy.data.images:
    lignes.append(f"image {im.name} {im.size[0]}x{im.size[1]}")
print("\n".join(lignes))
with open(os.path.join(SORTIE, "stats_glb.txt"), "w", encoding="utf-8") as f:
    f.write("\n".join(lignes) + "\n")

# ---- decor de rendu --------------------------------------------------------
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
bg.inputs["Color"].default_value = (0.035, 0.02, 0.022, 1)
bg.inputs["Strength"].default_value = 2.2

bpy.ops.mesh.primitive_plane_add(size=600)
sol = bpy.context.active_object
ms = bpy.data.materials.new("sol")
ms.use_nodes = True
p = ms.node_tree.nodes["Principled BSDF"]
p.inputs["Base Color"].default_value = (0.012, 0.009, 0.008, 1)
p.inputs["Roughness"].default_value = 0.95
sol.data.materials.append(ms)


def lumiere(nom, typ, coul, force, source, angle=0.08):
    d = bpy.data.lights.new(nom, typ)
    d.color = coul
    d.energy = force
    if typ == 'SUN':
        d.angle = angle
    o = bpy.data.objects.new(nom, d)
    sc.collection.objects.link(o)
    # la lampe vient de 'source' (direction depuis la scene) et eclaire vers -source
    o.rotation_euler = (-Vector(source)).to_track_quat('-Z', 'Y').to_euler()
    return o


# cle chaude de face/gauche, contre-jour orange (lave) de derriere, fill froid faible
lumiere("cle", 'SUN', (1.0, 0.8, 0.62), 4.2, (-0.7, -1.0, 1.1))
lumiere("contre", 'SUN', (1.0, 0.36, 0.08), 3.5, (0.5, 1.0, 0.45))
lumiere("fill", 'SUN', (0.55, 0.58, 0.8), 1.8, (1.0, -0.4, 0.5))

cam_d = bpy.data.cameras.new("cam")
cam = bpy.data.objects.new("cam", cam_d)
sc.collection.objects.link(cam)
sc.camera = cam


def cadrer(objets, direction, lens, marge=0.05, res=(1600, 900)):
    """Place la camera dans 'direction' (depuis la cible) et recule jusqu'a
    ce que toutes les boites englobantes tiennent dans l'image."""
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
    sc.render.filepath = os.path.join(SORTIE, nom)
    sc.render.image_settings.file_format = 'PNG'
    bpy.ops.render.render(write_still=True)


# ---- planche : 2 rangees ----------------------------------------------------
place = {
    "basalte_a": (-8.0, 3.0, 0), "arbre_a": (-4.6, 3.6, 0), "pilier_a": (-1.6, 3.2, 0),
    "pilier_b": (1.2, 3.0, 0), "arbre_b": (4.4, 3.6, 0), "basalte_b": (7.8, 3.0, 0),
    "roche_a": (-4.2, -0.6, 0), "roche_b": (0.0, -0.4, 0), "roche_c": (3.6, -0.6, 0),
}
for nom, xyz in place.items():
    kit[nom].location = xyz
    kit[nom].rotation_euler = (0, 0, 0)
cadrer(list(kit.values()), (0.55, -1.0, 0.42), 40, 0.03)
rendre("planche_volcan.png", 1600, 900)

# ---- gros plans --------------------------------------------------------------
for nom, fichier in (("pilier_a", "gros_plan_pilier.png"), ("arbre_a", "gros_plan_arbre.png"),
                     ("pilier_b", "gros_plan_pilier_b.png"), ("arbre_b", "gros_plan_arbre_b.png"),
                     ("roche_a", "gros_plan_roche_a.png"), ("basalte_a", "gros_plan_basalte_a.png")):
    for o in kit.values():
        o.hide_render = o.name != nom
    kit[nom].location = (0, 0, 0)
    cadrer([kit[nom]], (0.75, -1.0, 0.35), 50, 0.06, (800, 800))
    rendre(fichier, 800, 800)
    kit[nom].location = place[nom]
