# -*- coding: utf-8 -*-
"""
Kit de decor GLACIER pour l'Arene des Dragons (Blender 5.3, sans interface).

  & "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" --background --factory-startup --python graphisme\\blender\\kit_glacier.py

Objets : glace_a/b (spires de glace), sapin_a/b, roche_a/b/c, ruine_a, tronc_a.
Ecrit seulement : models/glacier.glb et essais/blender/glacier/.
Les apercus sont rendus par ce meme fichier relance avec --apercu, sur le GLB RELU.
"""
import bpy, math, os, subprocess, sys
from mathutils import Vector, Matrix

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
RACINE = os.path.abspath(os.path.join(ICI, "..", ".."))
GLB = os.path.join(RACINE, "models", "glacier.glb")
ESSAIS = os.path.join(RACINE, "essais", "blender", "glacier")
SOL_PEINT = os.path.abspath(os.path.join(RACINE, "..", "img_dragon", "decors", "glacier-sol.jpeg"))

POIDS_UV = {"glace": 1.2, "sapin": 0.9, "roche": 2.2, "ruine": 1.6, "tronc": 1.3}


# =========================================================================
#  PARTIE 1 : fabrication du kit
# =========================================================================
def fabriquer():
    import matieres
    import formes_glacier as FG
    A = matieres.Arbre
    nouveau = matieres._nouveau

    NOIR = (0.0, 0.0, 0.0)
    TURQ = (0.05, 0.72, 0.85)

    def sans_lueur(a):
        return a.melange(0.0, NOIR, NOIR)

    def ao(a, col, dist, mini):
        return a._mul(col, a.plage(a.ao(dist), 0.0, 1.0, mini, 1.0))

    def m_glace():
        m, a = nouveau("src_glace")
        vec = a.coord(deform=2.5, force=0.25)
        v = a.plage(a.bruit(vec, 1.3, 3.0, 0.5).outputs["Fac"], 0.3, 0.7)
        col = a.rampe(v, [(0.0, (0.16, 0.42, 0.66)), (0.5, (0.36, 0.68, 0.86)),
                          (1.0, (0.62, 0.84, 0.95))])
        pointe = a.plage(a.hauteur(), 2.0, 5.0, 0.0, 0.3)
        col = a.melange(pointe, col, (0.88, 0.96, 1.0))
        col = a.melange(a.math('MULTIPLY', a.haut(), 0.2), col, (0.92, 0.97, 1.0))
        fac = a.fissures(vec, 2.4, 0.055)
        col = a.melange(a.math('MULTIPLY', fac, 0.5), col, (0.82, 0.96, 1.0))
        fis = a.fissures(vec, 1.0, 0.075)
        zone = a.plage(a.bruit(vec, 0.8, 1.0, 0.5).outputs["Fac"], 0.44, 0.5)
        veine = a.math('MULTIPLY', fis, zone)
        col = a.melange(a.math('MULTIPLY', veine, 0.8), col, (0.06, 0.55, 0.68))
        bas = a.plage(a.hauteur(), 0.3, 2.4, 1.0, 0.0)
        lueur = a.math('ADD', a.math('MULTIPLY', veine, 0.9), a.math('MULTIPLY', bas, 0.14))
        emis = a.melange(lueur, NOIR, TURQ)
        col = ao(a, col, 0.5, 0.65)
        a.sortie(col, emis)
        return m

    def m_pierre(nom, seuil, fort, large):
        m, a = nouveau(nom)
        vec = a.coord(deform=1.3, force=0.18)
        grand = a.bruit(vec, 0.9, 4.0, 0.55).outputs["Fac"]
        fin = a.bruit(vec, 7.0, 3.0, 0.6).outputs["Fac"]
        v = a.plage(a.math('ADD', a.math('MULTIPLY', grand, 0.75), a.math('MULTIPLY', fin, 0.35)),
                    0.38, 0.82)
        col = a.rampe(v, [(0.0, (0.13, 0.15, 0.18)), (0.5, (0.23, 0.26, 0.29)),
                          (1.0, (0.34, 0.37, 0.40))])
        givre = a.plage(a.bruit(vec, 3.0, 2.0, 0.5).outputs["Fac"], 0.55, 0.66)
        col = a.melange(a.math('MULTIPLY', givre, 0.7), col, (0.62, 0.76, 0.85))
        fis = a.fissures(vec, 1.3 if large else 1.8, 0.045)
        zone = a.plage(a.bruit(vec, 0.55, 1.0, 0.5).outputs["Fac"], 0.47, 0.5)
        fis = a.math('MULTIPLY', fis, zone)
        col = a.melange(a.math('MULTIPLY', fis, 0.85), col, (0.03, 0.035, 0.045))
        choix = a.plage(a.bruit(vec, 0.8, 1.0, 0.5).outputs["Fac"], seuil, seuil + 0.02)
        veine = a.math('MULTIPLY', fis, choix)
        col = a.melange(a.math('MULTIPLY', veine, 0.8), col, (0.10, 0.5, 0.58))
        neige = a.plage(a.math('ADD', a.haut(), a.math('MULTIPLY',
                        a.bruit(vec, 2.5, 3.0, 0.5).outputs["Fac"], 0.45)), 0.55, 0.88)
        col = a.melange(a.math('MULTIPLY', neige, fort), col, (0.86, 0.93, 1.0))
        emis = a.melange(a.math('MULTIPLY', veine, a.math('SUBTRACT', 1.0, neige)), NOIR, TURQ)
        col = ao(a, col, 0.6, 0.4)
        a.sortie(col, emis)
        return m

    def haut_doux(a, lo, hi):
        g = a.noeud("ShaderNodeNewGeometry")
        sp = a.noeud("ShaderNodeSeparateXYZ")
        a.lier(g.outputs["Normal"], sp.inputs[0])
        return a.plage(sp.outputs["Z"], lo, hi)

    def m_aiguilles():
        m, a = nouveau("src_aiguilles")
        vec = a.coord(deform=1.5, force=0.1)
        v = a.plage(a.bruit(vec, 6.0, 3.0, 0.6).outputs["Fac"], 0.3, 0.75)
        col = a.rampe(v, [(0.0, (0.008, 0.035, 0.022)), (0.5, (0.022, 0.08, 0.05)),
                          (1.0, (0.05, 0.14, 0.085))])
        neige = a.plage(a.math('ADD', haut_doux(a, 0.4, 0.85), a.math('MULTIPLY',
                        a.bruit(vec, 3.0, 3.0, 0.55).outputs["Fac"], 0.45)), 0.5, 0.95)
        blanc = a.rampe(a.plage(a.bruit(vec, 4.0, 2.0, 0.5).outputs["Fac"], 0.3, 0.7),
                        [(0.0, (0.68, 0.80, 0.91)), (1.0, (0.96, 0.985, 1.0))])
        col = a.melange(neige, col, blanc)
        col = ao(a, col, 0.9, 0.35)
        a.sortie(col, sans_lueur(a))
        return m

    def m_bois():
        m, a = nouveau("src_bois")
        vec = a.coord(echelle=(4.0, 4.0, 1.0), deform=2.0, force=0.12)
        v = a.plage(a.bruit(vec, 1.5, 4.0, 0.6).outputs["Fac"], 0.35, 0.75)
        col = a.rampe(v, [(0.0, (0.028, 0.022, 0.02)), (0.5, (0.07, 0.055, 0.05)),
                          (1.0, (0.15, 0.125, 0.11))])
        ec = a.fissures(a.coord(echelle=(3.0, 3.0, 1.4)), 2.0, 0.1)
        col = a.melange(a.math('MULTIPLY', ec, 0.8), col, (0.012, 0.01, 0.01))
        neige = a.plage(a.math('ADD', a.haut(), a.math('MULTIPLY',
                        a.bruit(vec, 2.0, 3.0, 0.5).outputs["Fac"], 0.4)), 0.5, 0.85)
        col = a.melange(neige, col, (0.86, 0.93, 1.0))
        col = ao(a, col, 0.5, 0.45)
        a.sortie(col, sans_lueur(a))
        return m

    bpy.ops.wm.read_factory_settings(use_empty=True)
    mats = {"glace": m_glace(), "roche": m_pierre("src_roche", 0.62, 1.0, False),
            "ruine": m_pierre("src_ruine", 0.5, 0.8, True),
            "aiguilles": m_aiguilles(), "bois": m_bois()}

    bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, 0))
    sol = bpy.context.active_object
    sol.name = "sol_cuisson"

    objets = FG.construire_tout(mats)

    def poser(o):
        me = o.data
        xs = [v.co.x for v in me.vertices]; ys = [v.co.y for v in me.vertices]
        zs = [v.co.z for v in me.vertices]
        if o.name.startswith(("sapin", "glace")):
            cx = cy = 0.0
        else:
            cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
        me.transform(Matrix.Translation((-cx, -cy, -min(zs))))
        me.update()

    x = 0.0
    for o in objets:
        poser(o)
        o.location = (x, 0.0, 0.0)
        x += 4.5

    deplier(objets)
    img_c = bpy.data.images.new("atlas_couleur", 1024, 1024, alpha=False)
    img_c.generated_color = (0.2, 0.25, 0.3, 1.0)
    img_e = bpy.data.images.new("atlas_emission", 512, 512, alpha=False)
    img_e.generated_color = (0, 0, 0, 1)
    cuire(objets, img_c, img_e)
    os.makedirs(ESSAIS, exist_ok=True)
    for img, nom in ((img_c, "atlas_couleur.png"), (img_e, "atlas_emission.png")):
        img.filepath_raw = os.path.join(ESSAIS, nom)
        img.file_format = 'PNG'
        img.save()

    final = bpy.data.materials.new("glacier_kit")
    final.use_nodes = True
    final.use_backface_culling = True
    nt = final.node_tree
    p = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexImage"); tc.image = img_c
    te = nt.nodes.new("ShaderNodeTexImage"); te.image = img_e
    nt.links.new(tc.outputs["Color"], p.inputs["Base Color"])
    nt.links.new(te.outputs["Color"], p.inputs["Emission Color"])
    p.inputs["Emission Strength"].default_value = 1.0
    p.inputs["Roughness"].default_value = 0.85
    p.inputs["Metallic"].default_value = 0.0
    for o in objets:
        o.data.materials.clear()
        o.data.materials.append(final)

    bpy.data.objects.remove(sol, do_unlink=True)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objets:
        o.select_set(True)
    os.makedirs(os.path.dirname(GLB), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=GLB, export_format='GLB', use_selection=True, export_apply=True,
        export_yup=True, export_normals=True, export_tangents=False,
        export_materials='EXPORT', export_image_format='JPEG', export_jpeg_quality=85,
        export_draco_mesh_compression_enable=False, export_cameras=False,
        export_lights=False, export_animations=False)
    tot = 0
    for o in objets:
        o.data.calc_loop_triangles()
        t = len(o.data.loop_triangles)
        tot += t
        print(f"{o.name:10s} {t:5d} triangles")
    print("TOTAL", tot, "GLB", os.path.getsize(GLB) // 1024, "Ko")

    if "--sans-apercu" not in sys.argv:
        subprocess.run([bpy.app.binary_path, "--background", "--factory-startup",
                        "--python", os.path.abspath(__file__), "--", "--apercu", GLB, ESSAIS],
                       check=True)


def deplier(objets):
    for o in objets:
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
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


def cuire(objets, img_c, img_e):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = 24
    sc.render.bake.margin = 6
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
    activer(img_c)
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'}, margin=6, use_clear=True)
    activer(img_e)
    bpy.ops.object.bake(type='EMIT', margin=4, use_clear=True)


# =========================================================================
#  PARTIE 2 : apercus sur le GLB relu
# =========================================================================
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
        ys = [(o.matrix_world @ v.co).y for v in o.data.vertices]
        lignes.append(f"{nom:10s} {t:5d} tri  base z={min(zs):+.3f}  haut={max(zs)-min(zs):.2f} m  "
                      f"large={max(xs)-min(xs):.2f} x {max(ys)-min(ys):.2f} m  materiaux={[m.name for m in o.data.materials]}")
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
    bg.inputs["Color"].default_value = (0.55, 0.70, 0.88, 1)
    bg.inputs["Strength"].default_value = 1.1

    bpy.ops.mesh.primitive_plane_add(size=300)
    sol = bpy.context.active_object
    ms = bpy.data.materials.new("sol")
    ms.use_nodes = True
    nt = ms.node_tree
    p = nt.nodes["Principled BSDF"]
    p.inputs["Roughness"].default_value = 0.9
    if os.path.exists(SOL_PEINT):
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(SOL_PEINT)
        mp = nt.nodes.new("ShaderNodeMapping")
        tc = nt.nodes.new("ShaderNodeTexCoord")
        nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
        mp.inputs["Scale"].default_value = (0.05, 0.05, 0.05)
        nt.links.new(mp.outputs["Vector"], t.inputs["Vector"])
        nt.links.new(t.outputs["Color"], p.inputs["Base Color"])
    else:
        p.inputs["Base Color"].default_value = (0.5, 0.6, 0.7, 1)
    sol.data.materials.append(ms)

    def lumiere(nom, typ, coul, force, source, angle=0.1):
        d = bpy.data.lights.new(nom, typ)
        d.color = coul; d.energy = force
        d.angle = angle
        o = bpy.data.objects.new(nom, d)
        sc.collection.objects.link(o)
        o.rotation_euler = (-Vector(source)).to_track_quat('-Z', 'Y').to_euler()
    lumiere("cle", 'SUN', (1.0, 0.95, 0.88), 3.2, (-0.7, -1.0, 1.0))
    lumiere("fill", 'SUN', (0.6, 0.75, 1.0), 1.0, (1.0, -0.3, 0.6))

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
        "sapin_a": (-9.0, 4.0, 0), "glace_a": (-4.6, 3.8, 0), "ruine_a": (-0.4, 3.6, 0),
        "glace_b": (3.4, 3.8, 0), "sapin_b": (7.4, 4.0, 0),
        "roche_a": (-5.2, -0.8, 0), "roche_b": (-2.2, -0.6, 0), "roche_c": (0.8, -0.7, 0),
        "tronc_a": (4.6, -0.8, 0),
    }
    for nom, xyz in place.items():
        kit[nom].location = xyz
    cadrer(list(kit.values()), (0.5, -1.0, 0.42), 40, 0.03)
    rendre("planche_glacier.png", 1600, 900)

    for nom, fichier, dr in (("glace_a", "gros_plan_glace_a.png", (0.75, -1.0, 0.3)),
                             ("glace_b", "gros_plan_glace_b.png", (0.75, -1.0, 0.3)),
                             ("sapin_a", "gros_plan_sapin_a.png", (0.75, -1.0, 0.3)),
                             ("sapin_b", "gros_plan_sapin_b.png", (0.75, -1.0, 0.3)),
                             ("ruine_a", "gros_plan_ruine_a.png", (0.75, -1.0, 0.35)),
                             ("roche_a", "gros_plan_roche_a.png", (0.75, -1.0, 0.4)),
                             ("roche_c", "gros_plan_roche_c.png", (0.75, -1.0, 0.5)),
                             ("tronc_a", "gros_plan_tronc_a.png", (0.4, -1.0, 0.5))):
        for o in kit.values():
            o.hide_render = o.name != nom
        kit[nom].location = (0, 0, 0)
        cadrer([kit[nom]], dr, 50, 0.06, (800, 800))
        rendre(fichier, 800, 800)
        kit[nom].location = place[nom]


if "--apercu" in sys.argv:
    a = sys.argv[sys.argv.index("--apercu") + 1:]
    apercu(a[0], a[1])
else:
    fabriquer()
