# -*- coding: utf-8 -*-
"""
Kit de decor NUIT pour l'Arene des Dragons (ruines gothiques, cristaux violets).

Reconstruit tout depuis zero (Blender 5.3, sans interface) :
  & "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" --background --factory-startup --python graphisme\\blender\\kit_nuit.py

Etapes : geometrie (formes_nuit.py) -> materiaux proceduraux (ci-dessous) -> UV
dans un atlas commun -> cuisson Cycles CPU (couleur 1024 + lueur 512) ->
materiau unique 'nuit_kit' -> models/nuit.glb -> apercus (le meme fichier est
relance avec --apercu et RE-IMPORTE le GLB dans une scene vide).
Ecrit seulement : models/nuit.glb et essais/blender/nuit/.
"""
import bpy, math, os, random, subprocess, sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)

RACINE = os.path.abspath(os.path.join(ICI, "..", ".."))
GLB = os.path.join(RACINE, "models", "nuit.glb")
ESSAIS = os.path.join(RACINE, "essais", "blender", "nuit")
TAU = math.tau


# ====================================================================== APERCU
def apercu():
    from mathutils import Vector
    from bpy_extras.object_utils import world_to_camera_view
    GLB_, SORTIE = sys.argv[sys.argv.index("--") + 1:][:2]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=GLB_)
    kit = {o.name: o for o in sc.objects if o.type == 'MESH'}
    lignes, total = [], 0
    for nom in sorted(kit):
        o = kit[nom]
        o.data.calc_loop_triangles()
        t = len(o.data.loop_triangles)
        total += t
        zs = [(o.matrix_world @ v.co).z for v in o.data.vertices]
        lignes.append(f"{nom:10s} {t:5d} tri  base z={min(zs):+.3f}  haut={max(zs)-min(zs):.2f} m"
                      f"  materiaux={[m.name for m in o.data.materials]}")
    lignes.append(f"TOTAL {total} triangles ; GLB {os.path.getsize(GLB_)/1024:.0f} Ko")
    for im in bpy.data.images:
        lignes.append(f"image {im.name} {im.size[0]}x{im.size[1]}")
    print("\n".join(lignes))
    with open(os.path.join(SORTIE, "stats_glb.txt"), "w", encoding="utf-8") as f:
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
    bg.inputs["Color"].default_value = (0.03, 0.04, 0.09, 1)
    bg.inputs["Strength"].default_value = 1.6

    bpy.ops.mesh.primitive_plane_add(size=600)
    sol = bpy.context.active_object
    ms = bpy.data.materials.new("sol")
    ms.use_nodes = True
    p = ms.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (0.02, 0.025, 0.04, 1)
    p.inputs["Roughness"].default_value = 0.95
    sol.data.materials.append(ms)

    def lumiere(nom, typ, coul, force, source, angle=0.08):
        d = bpy.data.lights.new(nom, typ)
        d.color = coul
        d.energy = force
        d.angle = angle
        o = bpy.data.objects.new(nom, d)
        sc.collection.objects.link(o)
        o.rotation_euler = (-Vector(source)).to_track_quat('-Z', 'Y').to_euler()

    lumiere("lune", 'SUN', (0.62, 0.72, 1.0), 3.6, (-0.7, -1.0, 1.0))
    lumiere("contre", 'SUN', (0.62, 0.35, 1.0), 2.0, (0.5, 1.0, 0.4))
    lumiere("fill", 'SUN', (0.5, 0.6, 0.9), 1.0, (1.0, -0.4, 0.5))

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

    place = {
        "ruine_a": (-6.4, 3.4, 0), "ruine_b": (-0.6, 3.8, 0), "pilier_a": (4.0, 3.4, 0),
        "arbre_a": (7.6, 3.8, 0), "arbre_b": (11.0, 4.2, 0),
        "cristal_a": (-4.2, -1.2, 0), "cristal_b": (-0.6, -1.2, 0), "stele_a": (2.6, -1.4, 0),
        "roche_a": (5.8, -1.0, 0),
    }
    for nom, xyz in place.items():
        kit[nom].location = xyz
        kit[nom].rotation_euler = (0, 0, 0)
    cadrer(list(kit.values()), (0.3, -1.0, 0.5), 45, 0.02)
    rendre("planche_nuit.png", 1600, 900)
    for nom in kit:
        for o in kit.values():
            o.hide_render = o.name != nom
        kit[nom].location = (0, 0, 0)
        cadrer([kit[nom]], (0.75, -1.0, 0.35), 50, 0.06, (800, 800))
        rendre(f"gros_plan_{nom}.png", 800, 800)
        kit[nom].location = place[nom]
    # vue de face de l'arche (silhouette)
    for o in kit.values():
        o.hide_render = o.name != "ruine_a"
    kit["ruine_a"].location = (0, 0, 0)
    cadrer([kit["ruine_a"]], (0.05, -1.0, 0.2), 50, 0.06, (800, 800))
    rendre("face_ruine_a.png", 800, 800)


if "--apercu" in sys.argv:
    apercu()
    sys.exit(0)

# ======================================================================= KIT
import numpy as np  # noqa: E402
from mathutils import Vector, Matrix  # noqa: E402
import matieres  # noqa: E402  (assistant de noeuds du kit volcan, non modifie)
import formes_nuit as F  # noqa: E402

os.makedirs(os.path.dirname(GLB), exist_ok=True)
os.makedirs(ESSAIS, exist_ok=True)

POIDS_UV = {"ruine": 1.0, "pilier": 1.25, "stele": 1.3, "cristal": 1.0, "arbre": 1.2,
            "roche": 1.5}


# --------------------------------------------------------------- runes --------
def faire_glyphes():
    """Planche de 8 x 8 runes (traits blancs sur noir), faite en code."""
    N, S = 8, 64
    img = np.zeros((N * S, N * S), np.float32)
    rng = random.Random(77)
    yy, xx = np.mgrid[0:S, 0:S]
    xx = (xx + 0.5) / S
    yy = (yy + 0.5) / S
    for g in range(N * N):
        segs = [((0.5, 0.08), (0.5, 0.92))]
        for _ in range(rng.choice([2, 3, 3, 4])):
            y0 = rng.choice([0.2, 0.35, 0.5, 0.65, 0.8])
            s = rng.choice([-1, 1])
            y1 = min(0.95, max(0.05, y0 + rng.choice([-0.28, -0.15, 0.0, 0.15, 0.28])))
            segs.append(((0.5, y0), (0.5 + s * rng.uniform(0.22, 0.4), y1)))
        if rng.random() < 0.3:
            segs.append(((0.2, 0.5), (0.8, 0.5)))
        d = np.full((S, S), 9.0, np.float32)
        for (ax, ay), (bx, by) in segs:
            abx, aby = bx - ax, by - ay
            t = np.clip(((xx - ax) * abx + (yy - ay) * aby) / (abx * abx + aby * aby), 0, 1)
            d = np.minimum(d, np.hypot(xx - (ax + t * abx), yy - (ay + t * aby)))
        val = np.clip((0.085 - d) / 0.04, 0, 1)
        r, c = divmod(g, N)
        img[r * S:(r + 1) * S, c * S:(c + 1) * S] = val
    im = bpy.data.images.new("glyphes", N * S, N * S, alpha=False)
    im.colorspace_settings.name = 'Non-Color'
    rgba = np.repeat(img[:, :, None], 4, axis=2)
    rgba[:, :, 3] = 1.0
    im.pixels.foreach_set(rgba.ravel())
    im.update()
    im.pack()
    return im


def sauver_glyphes(im):
    # controle visuel (copie en sRGB lisible)
    c = bpy.data.images.new("glyphes_png", im.size[0], im.size[1], alpha=False)
    c.pixels.foreach_set(list(im.pixels))
    c.filepath_raw = os.path.join(ESSAIS, "glyphes.png")
    c.file_format = 'PNG'
    c.save()


# ------------------------------------------------------------ materiaux -------
VIOLET = (0.50, 0.22, 1.0)
VIOLET_J = (0.34, 0.12, 0.80)


def _nouveau(nom):
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    return m, matieres.Arbre(m)


def runes(a, mode, N, taille, glyphes, zone=None):
    tc = a.noeud("ShaderNodeTexCoord")
    sp = a.noeud("ShaderNodeSeparateXYZ")
    a.lier(tc.outputs["Object"], sp.inputs[0])
    X, Y, Z = sp.outputs["X"], sp.outputs["Y"], sp.outputs["Z"]
    if mode == 'cyl':
        u = a.math('MULTIPLY', a.math('ARCTAN2', Y, X), N / TAU)
    else:
        u = a.math('ADD', a.math('MULTIPLY', X, 1.0 / taille), 40.0)
    v = a.math('MULTIPLY', Z, 1.0 / taille)
    cu, cv = a.math('FLOOR', u), a.math('FLOOR', v)
    fu, fv = a.math('SUBTRACT', u, cu), a.math('SUBTRACT', v, cv)

    def bruit_cellule(dx):
        cx = a.noeud("ShaderNodeCombineXYZ")
        a.lier(a.math('ADD', cu, dx), cx.inputs["X"])
        a.lier(cv, cx.inputs["Y"])
        wn = a.noeud("ShaderNodeTexWhiteNoise", noise_dimensions='3D')
        a.lier(cx.outputs["Vector"], wn.inputs["Vector"])
        return wn.outputs["Value"]

    r1 = bruit_cellule(0.0)
    r2 = bruit_cellule(11.3)
    idx = a.math('FLOOR', a.math('MULTIPLY', r1, 63.99))
    col = a.math('MODULO', idx, 8.0)
    row = a.math('FLOOR', a.math('DIVIDE', idx, 8.0))
    iu = a.math('DIVIDE', a.math('ADD', a.math('ADD', col, 0.12), a.math('MULTIPLY', fu, 0.76)), 8.0)
    iv = a.math('DIVIDE', a.math('ADD', a.math('ADD', row, 0.12), a.math('MULTIPLY', fv, 0.76)), 8.0)
    cx = a.noeud("ShaderNodeCombineXYZ")
    a.lier(iu, cx.inputs["X"])
    a.lier(iv, cx.inputs["Y"])
    tx = a.noeud("ShaderNodeTexImage", extension='CLIP', interpolation='Linear')
    tx.image = glyphes
    a.lier(cx.outputs["Vector"], tx.inputs["Vector"])
    sc_ = a.noeud("ShaderNodeSeparateColor")
    a.lier(tx.outputs["Color"], sc_.inputs["Color"])
    present = a.plage(r2, 0.3, 0.31)
    res = a.math('MULTIPLY', sc_.outputs["Red"], present)
    if zone:
        x0, x1, z0, z1 = zone
        for sock, lo, hi in ((X, x0, x1), (Z, z0, z1)):
            res = a.math('MULTIPLY', res, a.plage(sock, lo, lo + 0.04))
            res = a.math('MULTIPLY', res, a.plage(sock, hi - 0.04, hi, 1.0, 0.0))
    return res


def pierre(nom, mode=None, lueur=0.0, N=7, taille=0.5, glyphes=None, lichen=True, zone_runes=None):
    """Pierre ardoise bleu nuit : ton par bloc (calque 'bloc'), poussiere de
    lune sur le dessus, fissures sombres, lichen au pied, runes et joints
    violets lumineux."""
    m, a = _nouveau(nom)
    att = a.noeud("ShaderNodeAttribute", attribute_name="bloc", attribute_type='GEOMETRY')
    sep = a.noeud("ShaderNodeSeparateColor")
    a.lier(att.outputs["Color"], sep.inputs["Color"])
    tone, runef, joint = sep.outputs["Red"], sep.outputs["Green"], sep.outputs["Blue"]
    vec = a.coord(deform=1.3, force=0.18)
    grand = a.bruit(vec, 1.1, 4.0, 0.55).outputs["Fac"]
    fin = a.bruit(vec, 8.0, 3.0, 0.6).outputs["Fac"]
    v = a.plage(a.math('ADD', a.math('MULTIPLY', grand, 0.6), a.math('MULTIPLY', fin, 0.4)), 0.3, 0.75)
    t = a.plage(a.math('ADD', a.math('MULTIPLY', tone, 0.7), a.math('MULTIPLY', v, 0.45)), 0.12, 0.88)
    col = a.rampe(t, [
        (0.0, (0.050, 0.064, 0.100)),
        (0.5, (0.098, 0.120, 0.178)),
        (1.0, (0.185, 0.215, 0.292)),
    ])
    col = a.melange(a.math('MULTIPLY', a.haut(), 0.4), col, (0.22, 0.25, 0.35))
    if lichen:
        bas = a.plage(a.hauteur(), 0.4, 1.5, 1.0, 0.0)
        patch = a.plage(a.bruit(vec, 2.6, 2.0, 0.5).outputs["Fac"], 0.55, 0.66)
        col = a.melange(a.math('MULTIPLY', a.math('MULTIPLY', bas, patch), 0.65), col,
                        (0.045, 0.080, 0.075))
    fis = a.fissures(vec, 3.2, 0.04)
    zone = a.plage(a.bruit(vec, 0.9, 1.0, 0.5).outputs["Fac"], 0.52, 0.56)
    fis = a.math('MULTIPLY', fis, zone)
    col = a.melange(a.math('MULTIPLY', fis, 0.7), col, (0.02, 0.025, 0.045))
    # --- lueurs
    emis = (0.0, 0.0, 0.0)
    if lueur > 0:
        choix = a.plage(a.bruit(vec, 0.9, 1.0, 0.5).outputs["Fac"], 1.0 - lueur, 1.02 - lueur)
        g = a.math('MULTIPLY', fis, choix)
        col = a.melange(g, col, (0.12, 0.06, 0.26))
        emis = a.melange(g, (0, 0, 0), (0.42, 0.16, 0.95))
    jm = a.math('MULTIPLY', joint, a.math('ADD', 0.55, a.math('MULTIPLY',
                a.bruit(vec, 5.0, 2.0, 0.5).outputs["Fac"], 0.5)))
    emis = a.melange(jm, emis, VIOLET_J)
    col = a.melange(a.math('MULTIPLY', jm, 0.5), col, (0.14, 0.07, 0.3))
    if mode:
        mask = a.math('MULTIPLY', runes(a, mode, N, taille, glyphes, zone_runes), runef)
        emis = a.melange(a.math('MULTIPLY', mask, 0.62), emis, VIOLET)
        col = a.melange(a.math('MULTIPLY', mask, 0.45), col, (0.16, 0.08, 0.36))
    col = a._mul(col, a.plage(a.ao(0.5), 0.0, 1.0, 0.4, 1.0))
    a.sortie(col, emis)
    return m


def cristal(nom, hmax, noyau=False):
    """Cristal violet : degrade du pied sombre a la pointe claire, luminosite
    propre a chaque cristal (calque 'bloc'), veines fines ; entierement lumineux."""
    m, a = _nouveau(nom)
    att = a.noeud("ShaderNodeAttribute", attribute_name="bloc", attribute_type='GEOMETRY')
    sep = a.noeud("ShaderNodeSeparateColor")
    a.lier(att.outputs["Color"], sep.inputs["Color"])
    tone = sep.outputs["Red"]
    vec = a.coord(echelle=(5.0, 5.0, 1.4), deform=2.0, force=0.1)
    veine = a.plage(a.bruit(vec, 2.2, 4.0, 0.6).outputs["Fac"], 0.35, 0.7)
    if noyau:
        g = a.math('ADD', 0.75, a.math('MULTIPLY', veine, 0.25))
    else:
        g = a.plage(a.hauteur(), 0.0, hmax * 0.9)
        g = a.math('ADD', a.math('MULTIPLY', g, 0.7), a.math('MULTIPLY', veine, 0.2))
        g = a.math('ADD', g, a.math('MULTIPLY', tone, 0.22))
        g = a.plage(g, 0.05, 1.0)
    col = a.rampe(g, [(0.0, (0.06, 0.02, 0.20)), (0.55, (0.20, 0.08, 0.55)),
                      (1.0, (0.42, 0.26, 0.90))])
    emis = a.rampe(g, [(0.0, (0.07, 0.02, 0.24)), (0.55, (0.22, 0.08, 0.60)),
                       (1.0, (0.46, 0.26, 0.95))])
    a.sortie(col, emis)
    return m


def bois():
    """Bois mort bleu-gris, ecorce en ecailles, patine argentee au dessus."""
    m, a = _nouveau("src_bois")
    vec = a.coord(echelle=(5.0, 5.0, 1.3), deform=2.0, force=0.12)
    v = a.plage(a.bruit(vec, 1.4, 5.0, 0.6).outputs["Fac"], 0.35, 0.75)
    col = a.rampe(v, [
        (0.0, (0.030, 0.026, 0.040)),
        (0.5, (0.075, 0.066, 0.098)),
        (1.0, (0.150, 0.140, 0.190)),
    ])
    ecailles = a.fissures(a.coord(echelle=(3.2, 3.2, 1.6)), 2.2, 0.11)
    col = a.melange(a.math('MULTIPLY', ecailles, 0.9), col, (0.012, 0.010, 0.020))
    col = a.melange(a.math('MULTIPLY', a.haut(), 0.45), col, (0.21, 0.21, 0.28))
    # lueur violette tres faible dans quelques fentes du pied
    bas = a.plage(a.hauteur(), 0.05, 0.5, 1.0, 0.0)
    choix = a.plage(a.bruit(vec, 0.7, 1.0, 0.5).outputs["Fac"], 0.6, 0.62)
    g = a.math('MULTIPLY', a.math('MULTIPLY', ecailles, bas), choix)
    col = a.melange(a.math('MULTIPLY', g, 0.5), col, (0.12, 0.06, 0.26))
    emis = a.melange(a.math('MULTIPLY', g, 0.6), (0, 0, 0), (0.38, 0.14, 0.9))
    col = a._mul(col, a.plage(a.ao(0.5), 0.0, 1.0, 0.45, 1.0))
    a.sortie(col, emis)
    return m


def creer_materiaux():
    g = faire_glyphes()
    sauver_glyphes(g)
    pierre("src_pierre_ruine")
    pierre("src_pierre_pilier", mode='cyl', N=8, taille=0.45, glyphes=g)
    pierre("src_pierre_stele", mode='plan', taille=0.4, glyphes=g, lueur=0.35,
           zone_runes=(-0.4, 0.38, 0.5, 1.95))
    pierre("src_pierre_cristal", lueur=0.45)
    pierre("src_pierre_roche", lueur=0.4)
    cristal("src_cristal", 3.4)
    cristal("src_cristal_noyau", 1.0, noyau=True)
    bois()
    return g


# ------------------------------------------------------------ utilitaires -----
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


def ajouter_calque_defaut(o):
    """Objets venus du kit volcan (roche, arbre) : ton aleatoire par face."""
    me = o.data
    if "bloc" in me.color_attributes:
        return
    ca = me.color_attributes.new("bloc", 'FLOAT_COLOR', 'CORNER')
    rng = random.Random(5)
    vals = []
    ton = {}
    for pl in me.polygons:
        t = ton.setdefault(pl.index, 0.35 + rng.uniform(-0.12, 0.14))
        for _ in pl.loop_indices:
            vals.extend((t, 0.0, 0.0, 1.0))
    ca.data.foreach_set("color", vals)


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
                            margin=0.003, shape_method='CONCAVE', rotate_method='ANY')
    bpy.ops.object.mode_set(mode='OBJECT')


def densites(objets):
    """Texels par metre (couleur 1024) apres rangement : controle de la qualite."""
    out = []
    for o in objets:
        me = o.data
        uv = me.uv_layers.active.data
        a_uv = a_3d = 0.0
        for pl in me.polygons:
            idx = list(pl.loop_indices)
            p = [uv[i].uv for i in idx]
            for i in range(1, len(p) - 1):
                a_uv += abs((p[i][0] - p[0][0]) * (p[i + 1][1] - p[0][1])
                            - (p[i + 1][0] - p[0][0]) * (p[i][1] - p[0][1])) / 2
            a_3d += pl.area
        out.append(f"{o.name:10s} {1024 * math.sqrt(a_uv / max(a_3d, 1e-9)):5.0f} texels/m")
    return out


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
    m = bpy.data.materials.new("nuit_kit")
    m.use_nodes = True
    m.use_backface_culling = True
    nt = m.node_tree
    p = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexImage")
    tc.image = img_coul
    te = nt.nodes.new("ShaderNodeTexImage")
    te.image = img_emis
    nt.links.new(tc.outputs["Color"], p.inputs["Base Color"])
    nt.links.new(te.outputs["Color"], p.inputs["Emission Color"])
    p.inputs["Emission Strength"].default_value = 1.0
    p.inputs["Roughness"].default_value = 0.85
    p.inputs["Metallic"].default_value = 0.0
    return m


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, 0))
    sol = bpy.context.active_object
    sol.name = "sol_cuisson"
    creer_materiaux()
    M = bpy.data.materials
    objets = [
        F.arche(5),
        F.cristal_a(),
        F.cristal_b(),
        F.pilier(7),
        F.stele(4),
        F.mur_fenetre(12),
        F.roche_a(M["src_pierre_roche"], M["src_cristal_noyau"]),
        F.arbre("arbre_a", 3, F.ARBRE_A, M["src_bois"]),
        F.arbre("arbre_b", 8, F.ARBRE_B, M["src_bois"]),
    ]
    centre0 = {"ruine_a", "pilier_a", "stele_a", "cristal_a", "cristal_b", "arbre_a", "arbre_b"}
    x = 0.0
    for o in objets:
        ajouter_calque_defaut(o)
        poser_au_sol(o, (0.0, 0.0) if o.name in centre0 else None)
        o.location = (x, 0.0, 0.0)
        x += 4.5
    deplier_uv(objets)
    print("\n".join(densites(objets)))

    img_coul = bpy.data.images.new("atlas_couleur", 1024, 1024, alpha=False)
    img_coul.generated_color = (0.05, 0.06, 0.09, 1.0)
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
        if "bloc" in o.data.color_attributes:
            o.data.color_attributes.remove(o.data.color_attributes["bloc"])
    bpy.data.objects.remove(sol, do_unlink=True)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objets:
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=GLB, export_format='GLB', use_selection=True,
        export_apply=True, export_yup=True, export_normals=True,
        export_tangents=False, export_materials='EXPORT',
        export_image_format='JPEG', export_jpeg_quality=88,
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
    rapport = "\n".join(lignes + densites(objets))
    print(rapport)
    with open(os.path.join(ESSAIS, "stats_source.txt"), "w", encoding="utf-8") as f:
        f.write(rapport + "\n")
    if "--sans-apercu" not in sys.argv:
        subprocess.run([bpy.app.binary_path, "--background", "--factory-startup",
                        "--python", os.path.abspath(__file__), "--", GLB, ESSAIS, "--apercu"],
                       check=True)


main()
