# -*- coding: utf-8 -*-
"""
Kit de decor PLAGE pour l'Arene des Dragons (palmiers, epaves, caisse, tonneau,
tronc, roches de mer).

Reconstruit tout (Blender 5.3, sans interface) :
  & "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" --background --factory-startup --python graphisme\\blender\\kit_plage.py

Meme chaine que le volcan : geometrie procedurale (formes_plage.py), materiaux
proceduraux, UV dans un atlas unique, cuisson Cycles CPU (couleur 1024 +
emission 512), export models/plage.glb, puis apercus faits sur le GLB RELU
(ce meme script relance avec --apercu).
Ecrit seulement : graphisme/blender, models/plage.glb, essais/blender/plage.
"""
import bpy, bmesh, math, os, subprocess, sys
from mathutils import Vector, Matrix

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
RACINE = os.path.abspath(os.path.join(ICI, "..", ".."))
GLB = os.path.join(RACINE, "models", "plage.glb")
ESSAIS = os.path.join(RACINE, "essais", "blender", "plage")

POIDS_UV = {"palmier": 1.15, "epave": 1.45, "caisse": 1.3, "tonneau": 1.3, "tronc": 1.2,
            "roche": 1.7}


# =============================================================== materiaux ==
def construire_materiaux():
    import matieres
    from matieres import _nouveau

    def sortie(a, col):
        a.sortie(col, None)
        a.n["Principled BSDF"].inputs["Emission Color"].default_value = (0, 0, 0, 1)

    def ao(a, col, dist=0.5, bas=0.4):
        return a._mul(col, a.plage(a.ao(dist), 0.0, 1.0, bas, 1.0))

    def voronoi_pts(a, vec, echelle):
        v = a.noeud("ShaderNodeTexVoronoi")
        a.lier(vec, v.inputs["Vector"])
        v.inputs["Scale"].default_value = echelle
        return v.outputs["Distance"]

    mats = {}

    # ---- tronc de palmier : fibres, anneaux fins, base sablee
    m, a = _nouveau("src_palme_tronc")
    vec = a.coord(echelle=(7, 7, 0.9), deform=2.0, force=0.08)
    n = a.bruit(vec, 3.0, 4.0, 0.6).outputs["Fac"]
    col = a.rampe(a.plage(n, 0.3, 0.72), [(0, (0.15, 0.10, 0.065)), (0.5, (0.30, 0.215, 0.13)),
                                          (1, (0.46, 0.35, 0.23))])
    s = a.math('SINE', a.math('MULTIPLY', a.hauteur(), math.tau / 0.2))
    ann = a.plage(s, 0.35, 0.95)
    col = a.melange(a.math('MULTIPLY', ann, 0.7), col, (0.085, 0.055, 0.035))
    bas = a.plage(a.hauteur(), 0.1, 0.8, 1.0, 0.0)
    col = a.melange(a.math('MULTIPLY', bas, 0.8), col, (0.55, 0.42, 0.27))
    col = ao(a, col, 0.4, 0.5)
    sortie(a, col)
    mats["palme_tronc"] = m

    # ---- palmes : vert tropical, taches, bout seche
    def feuillage(nom, noir, moyen, clair):
        m, a = _nouveau(nom)
        vec = a.coord(echelle=(1, 1, 1))
        n = a.bruit(vec, 2.4, 3.0, 0.55).outputs["Fac"]
        fin = a.bruit(a.coord(echelle=(9, 9, 9)), 5.0, 2.0, 0.5).outputs["Fac"]
        v = a.math('ADD', a.math('MULTIPLY', n, 0.75), a.math('MULTIPLY', fin, 0.3))
        col = a.rampe(a.plage(v, 0.25, 0.8), [(0, noir), (0.5, moyen), (1, clair)])
        col = ao(a, col, 0.6, 0.55)
        sortie(a, col)
        return m

    mats["palme_feuille"] = feuillage("src_palme_feuille", (0.035, 0.13, 0.03),
                                      (0.085, 0.26, 0.045), (0.22, 0.42, 0.07))
    mats["palme_seche"] = feuillage("src_palme_seche", (0.12, 0.08, 0.03),
                                    (0.26, 0.18, 0.07), (0.42, 0.32, 0.14))

    # ---- noix de coco
    m, a = _nouveau("src_noix")
    vec = a.coord(echelle=(6, 6, 6))
    n = a.bruit(vec, 8.0, 3.0, 0.6).outputs["Fac"]
    col = a.rampe(a.plage(n, 0.3, 0.7), [(0, (0.07, 0.04, 0.02)), (1, (0.22, 0.13, 0.065))])
    sortie(a, ao(a, col, 0.3, 0.5))
    mats["noix"] = m

    # ---- bois d'epave : gris brun, veines tirees dans le sens de la longueur,
    #      joints entre planches, bas mouille + algues, sel sur le dessus
    def bois(nom, k, tint):
        m, a = _nouveau(nom)
        vec = a.coord(echelle=(0.4, 6, 6), deform=2.0, force=0.12)
        gr = a.bruit(vec, 3.0, 5.0, 0.6).outputs["Fac"]
        col = a.rampe(a.plage(gr, 0.28, 0.8), [
            (0, (0.07 * k * tint[0], 0.052 * k * tint[1], 0.036 * k * tint[2])),
            (0.5, (0.21 * k * tint[0], 0.155 * k * tint[1], 0.11 * k * tint[2])),
            (1, (0.30 * k, 0.27 * k, 0.235 * k))])
        fis = a.fissures(a.coord(echelle=(0.35, 7, 7)), 3.2, 0.06)
        col = a.melange(a.math('MULTIPLY', fis, 0.8), col, (0.015, 0.011, 0.008))
        col = a.melange(a.math('MULTIPLY', a.haut(), 0.3), col, (0.46, 0.43, 0.37))
        bas = a.plage(a.hauteur(), 0.05, 0.45, 1.0, 0.0)
        col = a._mul(col, a.plage(a.hauteur(), 0.0, 1.1, 0.7, 1.0))
        alg = a.plage(a.bruit(a.coord(echelle=(1.5, 1.5, 1.5)), 2.5, 2.0, 0.5).outputs["Fac"], 0.5, 0.62)
        col = a.melange(a.math('MULTIPLY', a.math('MULTIPLY', bas, alg), 0.6), col, (0.06, 0.12, 0.04))
        sortie(a, ao(a, col, 0.5, 0.35))
        return m

    mats["bois_a"] = bois("src_bois_a", 1.0, (1.0, 1.0, 1.0))
    mats["bois_b"] = bois("src_bois_b", 0.8, (1.1, 0.95, 0.8))
    mats["bois_c"] = bois("src_bois_c", 1.35, (0.95, 1.0, 1.05))

    # ---- bois flotte blanchi
    m, a = _nouveau("src_bois_blanc")
    vec = a.coord(echelle=(0.35, 5, 5), deform=2.0, force=0.12)
    gr = a.bruit(vec, 3.0, 5.0, 0.6).outputs["Fac"]
    col = a.rampe(a.plage(gr, 0.3, 0.75), [(0, (0.22, 0.18, 0.13)), (0.5, (0.5, 0.43, 0.33)),
                                           (1, (0.72, 0.66, 0.55))])
    fis = a.fissures(a.coord(echelle=(0.3, 6, 6)), 3.5, 0.05)
    col = a.melange(a.math('MULTIPLY', fis, 0.7), col, (0.09, 0.07, 0.05))
    col = a.melange(a.math('MULTIPLY', a.haut(), 0.25), col, (0.8, 0.76, 0.68))
    sortie(a, ao(a, col, 0.4, 0.45))
    mats["bois_blanc"] = m

    # ---- sable
    m, a = _nouveau("src_sable")
    vec = a.coord(echelle=(1, 1, 1))
    n = a.bruit(vec, 2.5, 3.0, 0.5).outputs["Fac"]
    fin = a.bruit(a.coord(echelle=(14, 14, 14)), 6.0, 1.0, 0.5).outputs["Fac"]
    v = a.math('ADD', a.math('MULTIPLY', n, 0.8), a.math('MULTIPLY', fin, 0.2))
    col = a.rampe(a.plage(v, 0.3, 0.75), [(0, (0.74, 0.57, 0.35)), (0.5, (0.84, 0.67, 0.43)),
                                          (1, (0.93, 0.78, 0.55))])
    sortie(a, ao(a, col, 0.4, 0.75))
    mats["sable"] = m

    # ---- toile de voile
    m, a = _nouveau("src_voile")
    vec = a.coord(echelle=(2.5, 2.5, 0.5), deform=2.0, force=0.1)
    n = a.bruit(vec, 3.0, 4.0, 0.6).outputs["Fac"]
    col = a.rampe(a.plage(n, 0.3, 0.75), [(0, (0.34, 0.26, 0.17)), (0.5, (0.55, 0.46, 0.33)),
                                          (1, (0.72, 0.64, 0.5))])
    fis = a.fissures(a.coord(echelle=(5, 5, 5)), 2.5, 0.05)
    col = a.melange(a.math('MULTIPLY', fis, 0.35), col, (0.13, 0.1, 0.07))
    bas = a.plage(a.hauteur(), 0.2, 2.2, 1.0, 0.0)
    col = a.melange(a.math('MULTIPLY', bas, 0.4), col, (0.1, 0.085, 0.06))
    sortie(a, ao(a, col, 0.4, 0.55))
    mats["voile"] = m

    # ---- corde
    m, a = _nouveau("src_corde")
    vec = a.coord(echelle=(3, 3, 3))
    n = a.bruit(vec, 14.0, 2.0, 0.5).outputs["Fac"]
    col = a.rampe(a.plage(n, 0.3, 0.7), [(0, (0.16, 0.10, 0.05)), (1, (0.42, 0.31, 0.17))])
    sortie(a, ao(a, col, 0.3, 0.5))
    mats["corde"] = m

    # ---- cerclage rouille
    m, a = _nouveau("src_rouille")
    vec = a.coord(echelle=(2, 2, 2), deform=2.0, force=0.1)
    n = a.bruit(vec, 5.0, 4.0, 0.6).outputs["Fac"]
    col = a.rampe(a.plage(n, 0.3, 0.7), [(0, (0.06, 0.03, 0.02)), (0.5, (0.2, 0.085, 0.035)),
                                         (1, (0.32, 0.15, 0.06))])
    sortie(a, ao(a, col, 0.3, 0.5))
    mats["rouille"] = m

    # ---- roche de mer : calcaire gris verdatre, dessus blanchi par le sel,
    #      pied mouille sombre avec algues et petites balanes blanches
    def roche(nom, zb):
        m, a = _nouveau(nom)
        vec = a.coord(echelle=(1, 1, 1), deform=1.0, force=0.22)
        big = a.bruit(vec, 1.1, 4.0, 0.55).outputs["Fac"]
        fin = a.bruit(vec, 8.0, 3.0, 0.55).outputs["Fac"]
        v = a.plage(a.math('ADD', a.math('MULTIPLY', big, 0.75), a.math('MULTIPLY', fin, 0.3)), 0.35, 0.85)
        col = a.rampe(v, [(0, (0.06, 0.07, 0.065)), (0.5, (0.16, 0.165, 0.15)), (1, (0.32, 0.30, 0.26))])
        s = a.math('SINE', a.math('MULTIPLY', a.hauteur(), 11.0))
        col = a.melange(a.math('MULTIPLY', a.plage(s, 0.5, 1.0), 0.25), col, (0.06, 0.06, 0.055))
        col = a.melange(a.math('MULTIPLY', a.haut(), 0.55), col, (0.5, 0.45, 0.36))
        bas = a.plage(a.hauteur(), zb * 0.25, zb, 1.0, 0.0)
        col = a.melange(a.math('MULTIPLY', bas, 0.7), col, (0.035, 0.045, 0.04))
        alg = a.plage(a.bruit(vec, 2.2, 2.0, 0.5).outputs["Fac"], 0.48, 0.58)
        col = a.melange(a.math('MULTIPLY', a.math('MULTIPLY', bas, alg), 0.85), col, (0.05, 0.13, 0.04))
        d = voronoi_pts(a, a.coord(echelle=(1, 1, 1)), 10.0)
        pt = a.plage(d, 0.16, 0.3, 1.0, 0.0)
        patch = a.plage(a.bruit(vec, 2.8, 2.0, 0.5).outputs["Fac"], 0.45, 0.58)
        bal = a.math('MULTIPLY', a.math('MULTIPLY', pt, patch), a.plage(a.hauteur(), zb * 0.15, zb * 0.9, 1.0, 0.0))
        col = a.melange(a.math('MULTIPLY', bal, 0.95), col, (0.62, 0.6, 0.52))
        sortie(a, ao(a, col, 0.6, 0.4))
        return m

    mats["roche_a"] = roche("src_roche_a", 0.55)
    mats["roche_b"] = roche("src_roche_b", 0.9)
    return mats


# ================================================================ bake etc ===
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
    m = bpy.data.materials.new("plage_kit")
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
    import formes_plage as F
    mats = construire_materiaux()
    g = lambda *noms: [mats[n] for n in noms]
    objets = [
        F.palmier("palmier_a", g("palme_tronc", "palme_feuille", "palme_seche", "noix"), 3,
                  ht=6.9, lx=1.0, lz=0.55, nfr=9, lfr=(3.4, 4.2), larg=0.36, secs=2, noix=3),
        F.palmier("palmier_b", g("palme_tronc", "palme_feuille", "palme_seche", "noix"), 8,
                  ht=6.0, lx=-1.7, lz=0.9, nfr=8, lfr=(3.1, 3.9), larg=0.34, secs=1, noix=3,
                  r0=0.25),
        F.epave_a("epave_a", g("bois_a", "bois_b", "bois_c", "sable"), 5),
        F.epave_b("epave_b", g("bois_a", "bois_b", "sable", "voile", "corde"), 9),
        F.caisse_a("caisse_a", g("bois_a", "bois_b", "sable"), 4),
        F.tonneau_a("tonneau_a", g("bois_a", "bois_b", "rouille", "sable"), 6),
        F.tronc_a("tronc_a", g("bois_blanc", "sable"), 2),
        F.roche_lisse("roche_a", g("roche_a"), 31, 1.3, 0.95, 0.8, bruit=0.36, strates=0.09, petit=(1.25, 0.6, 0.4)),
        F.roche_lisse("roche_b", g("roche_b"), 47, 0.95, 0.85, 2.0, bruit=0.36, strates=0.1),
    ]
    return objets


def main():
    os.makedirs(os.path.dirname(GLB), exist_ok=True)
    os.makedirs(ESSAIS, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, 0))
    sol = bpy.context.active_object
    sol.name = "sol_cuisson"

    objets = construire()
    x = 0.0
    for o in objets:
        centre = (0.0, 0.0) if o.name.startswith(("palmier", "epave_b")) else None
        poser_au_sol(o, centre)
        o.location = (x, 0.0, 0.0)
        x += 4.5

    deplier_uv(objets)

    img_coul = bpy.data.images.new("atlas_couleur", 1024, 1024, alpha=False)
    img_coul.generated_color = (0.3, 0.25, 0.18, 1.0)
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
    lignes, total = [], 0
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
    if "--sans-apercu" not in sys.argv:
        subprocess.run([bpy.app.binary_path, "--background", "--factory-startup",
                        "--python", os.path.abspath(__file__), "--", GLB, ESSAIS, "--apercu"],
                       check=True)


# ================================================================= apercus ===
def apercu():
    from bpy_extras.object_utils import world_to_camera_view
    args = sys.argv[sys.argv.index("--") + 1:]
    glb, sortie = args[0], args[1]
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
        xs = [(o.matrix_world @ v.co).x - o.location.x for v in o.data.vertices]
        ys = [(o.matrix_world @ v.co).y for v in o.data.vertices]
        lignes.append(f"{nom:10s} {t:5d} tri  base z={min(zs):+.3f}  haut={max(zs)-min(zs):.2f} m"
                      f"  largeur x={max(xs)-min(xs):.2f} y={max(ys)-min(ys):.2f}"
                      f"  materiaux={[m.name for m in o.data.materials]}")
    lignes.append(f"TOTAL {total} triangles ; GLB {os.path.getsize(glb)/1024:.0f} Ko")
    for im in bpy.data.images:
        lignes.append(f"image {im.name} {im.size[0]}x{im.size[1]}")
    print("\n".join(lignes))
    with open(os.path.join(sortie, "stats_glb.txt"), "w", encoding="utf-8") as f:
        f.write("\n".join(lignes) + "\n")

    sc.render.engine = 'BLENDER_EEVEE'
    sc.eevee.taa_render_samples = 48
    try:
        sc.view_settings.view_transform = 'Standard'
    except Exception:
        pass
    monde = bpy.data.worlds.new("monde")
    sc.world = monde
    monde.use_nodes = True
    bg = monde.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.42, 0.62, 0.95, 1)
    bg.inputs["Strength"].default_value = 0.7
    bpy.ops.mesh.primitive_plane_add(size=600)
    sol = bpy.context.active_object
    ms = bpy.data.materials.new("sol")
    ms.use_nodes = True
    p = ms.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (0.8, 0.63, 0.4, 1)
    p.inputs["Roughness"].default_value = 0.95
    sol.data.materials.append(ms)

    def lumiere(nom, typ, coul, force, source, angle=0.1):
        d = bpy.data.lights.new(nom, typ)
        d.color = coul
        d.energy = force
        d.angle = angle
        o = bpy.data.objects.new(nom, d)
        sc.collection.objects.link(o)
        o.rotation_euler = (-Vector(source)).to_track_quat('-Z', 'Y').to_euler()

    lumiere("cle", 'SUN', (1.0, 0.92, 0.8), 1.7, (-0.7, -1.0, 1.1))
    lumiere("fill", 'SUN', (0.6, 0.75, 1.0), 1.0, (1.0, 0.5, 0.6))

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
        "palmier_a": (-6.0, 3.0, 0), "palmier_b": (-1.0, 3.4, 0), "epave_b": (3.2, 3.0, 0),
        "epave_a": (8.6, 3.0, 0),
        "caisse_a": (-5.5, -0.8, 0), "tonneau_a": (-3.0, -0.8, 0), "tronc_a": (0.2, -0.8, 0),
        "roche_a": (3.6, -0.8, 0), "roche_b": (6.2, -0.8, 0),
    }
    for nom, xyz in place.items():
        if nom in kit:
            kit[nom].location = xyz
            kit[nom].rotation_euler = (0, 0, 0)
    cadrer(list(kit.values()), (0.45, -1.0, 0.36), 45, 0.03)
    rendre("planche_plage.png", 1600, 900)

    gros = (("palmier_a", "gros_plan_palmier_a.png", (0.6, -1.0, 0.25)),
            ("palmier_b", "gros_plan_palmier_b.png", (0.6, -1.0, 0.25)),
            ("epave_a", "gros_plan_epave_a.png", (0.5, -1.0, 0.4)),
            ("epave_b", "gros_plan_epave_b.png", (0.6, -1.0, 0.3)),
            ("caisse_a", "gros_plan_caisse_a.png", (0.7, -1.0, 0.4)),
            ("tonneau_a", "gros_plan_tonneau_a.png", (0.7, -1.0, 0.4)),
            ("tronc_a", "gros_plan_tronc_a.png", (0.5, -1.0, 0.4)),
            ("roche_a", "gros_plan_roche_a.png", (0.7, -1.0, 0.35)),
            ("roche_b", "gros_plan_roche_b.png", (0.7, -1.0, 0.3)),
            ("epave_a", "gros_plan_epave_a2.png", (-0.7, -0.5, 0.75)),
            ("epave_a", "gros_plan_epave_a3.png", (0.9, 0.5, 0.45)),
            ("epave_b", "gros_plan_epave_b2.png", (-0.3, -1.0, 0.25)))
    for nom, fichier, dr in gros:
        if nom not in kit:
            continue
        for o in kit.values():
            o.hide_render = o.name != nom
        kit[nom].location = (0, 0, 0)
        cadrer([kit[nom]], dr, 50, 0.06, (800, 800))
        rendre(fichier, 800, 800)
        kit[nom].location = place[nom]


if "--apercu" in sys.argv:
    apercu()
else:
    main()
