# -*- coding: utf-8 -*-
"""
Kit de decor DONJON pour l'Arene des Dragons (pierre sombre, fer rouille, braises,
torches, runes froides). 14 objets : pilier_a, pilier_b, arche, porte, torche,
brasero, chaine, statue, dalle_a, dalle_b, coffre, grille, escalier, ossements.

Reconstruit tout depuis zero (Blender 5.3, sans interface) :
  & "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" --background --factory-startup --python graphisme\\blender\\kit_donjon.py

Etapes : geometrie (formes_donjon.py) -> materiaux proceduraux (ci-dessous) -> UV
dans un atlas commun -> cuisson Cycles CPU (couleur 1024 + lueur 512) -> materiau
unique 'donjon_kit' -> models/donjon.glb -> apercus (le meme fichier est relance
avec --apercu et RE-IMPORTE le GLB dans une scene vide).
Ecrit seulement : models/donjon.glb et essais/blender/donjon/.
Options : --sans-apercu, --seulement=nom1,nom2 (test rapide de quelques objets).
"""
import bpy, math, os, random, subprocess, sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)

RACINE = os.path.abspath(os.path.join(ICI, "..", ".."))
GLB = os.path.join(RACINE, "models", "donjon.glb")
ESSAIS = os.path.join(RACINE, "essais", "blender", "donjon")
TAU = math.tau
ORDRE = ["pilier_a", "pilier_b", "arche", "porte", "torche", "brasero", "chaine", "statue",
         "dalle_a", "dalle_b", "coffre", "grille", "escalier", "ossements"]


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
    for nom in ORDRE:
        if nom not in kit:
            continue
        o = kit[nom]
        o.data.calc_loop_triangles()
        t = len(o.data.loop_triangles)
        total += t
        co = [o.matrix_world @ v.co for v in o.data.vertices]
        xs, ys, zs = [c.x for c in co], [c.y for c in co], [c.z for c in co]
        lignes.append(f"{nom:10s} {t:5d} tri  base z={min(zs):+.3f}  haut={max(zs)-min(zs):.2f} m"
                      f"  larg={max(xs)-min(xs):.2f} m  prof={max(ys)-min(ys):.2f} m"
                      f"  materiaux={len(o.data.materials)}")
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
    bg.inputs["Color"].default_value = (0.05, 0.05, 0.07, 1)
    bg.inputs["Strength"].default_value = 1.2

    bpy.ops.mesh.primitive_plane_add(size=600)
    sol = bpy.context.active_object
    ms = bpy.data.materials.new("sol")
    ms.use_nodes = True
    p = ms.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (0.022, 0.022, 0.026, 1)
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

    lumiere("torche", 'SUN', (1.0, 0.86, 0.7), 3.0, (-0.6, -1.0, 0.8))
    lumiere("froid", 'SUN', (0.5, 0.62, 1.0), 1.6, (0.8, 0.9, 0.5))
    lumiere("fill", 'SUN', (0.85, 0.85, 0.9), 1.1, (1.0, -0.6, 0.4))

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
        bas, haut = 0.5, 400.0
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
        "arche": (-13.0, 7, 0), "porte": (-4.5, 7, 0), "statue": (2.0, 7, 0),
        "pilier_a": (6.5, 7, 0), "pilier_b": (10.5, 7, 0), "escalier": (15.0, 7, 0),
        "torche": (-13.0, 0, 0), "brasero": (-11.0, 0, 0), "chaine": (-8.8, 0, 0),
        "coffre": (-6.5, 0, 0), "grille": (-2.5, 0, 0), "ossements": (1.8, 0, 0),
        "dalle_a": (5.5, 0, 0), "dalle_b": (9.0, 0, 0),
    }
    place = {k_: v for k_, v in place.items() if k_ in kit}
    for nom, xyz in place.items():
        kit[nom].location = xyz
        kit[nom].rotation_euler = (0, 0, 0)
    cadrer(list(kit.values()), (0.0, -1.0, 0.42), 45, 0.02)
    rendre("planche_donjon.png", 1600, 900)
    for titre, noms in (("grands", ["arche", "porte", "statue", "pilier_a", "pilier_b", "escalier", "grille"]),
                        ("petits", ["torche", "brasero", "chaine", "coffre", "ossements", "dalle_a", "dalle_b"])):
        sel = [kit[n] for n in noms if n in kit]
        for o in kit.values():
            o.hide_render = o not in sel
        if titre == "petits":
            xs = [0.0, 1.6, 3.6, 5.6, 7.6, 9.9, 12.5]
            for o, x_ in zip(sel, xs):
                o.location = (x_, 0, 0)
        cadrer(sel, (0.25, -1.0, 0.38), 40, 0.03)
        rendre(f"planche_{titre}.png", 1600, 900)
        for n in noms:
            if n in kit:
                kit[n].location = place[n]
    for o in kit.values():
        o.hide_render = False
    # gros plans, chaque objet seul
    for nom in kit:
        for o in kit.values():
            o.hide_render = o.name != nom
        kit[nom].location = (0, 0, 0)
        cadrer([kit[nom]], (0.55, -1.0, 0.4), 50, 0.06, (800, 800))
        rendre(f"gros_plan_{nom}.png", 800, 800)
        cadrer([kit[nom]], (0.0, -1.0, 0.12), 50, 0.06, (800, 800))
        rendre(f"face_{nom}.png", 800, 800)
        cadrer([kit[nom]], (-0.6, 1.0, 0.4), 50, 0.06, (800, 800))
        rendre(f"arriere_{nom}.png", 800, 800)
        kit[nom].location = place[nom]


if "--apercu" in sys.argv:
    apercu()
    sys.exit(0)

# ======================================================================= KIT
import numpy as np  # noqa: E402
from mathutils import Vector, Matrix  # noqa: E402
import matieres  # noqa: E402  (assistant de noeuds du kit volcan, non modifie)
import formes_donjon as F  # noqa: E402

os.makedirs(os.path.dirname(GLB), exist_ok=True)
os.makedirs(ESSAIS, exist_ok=True)

POIDS_UV = {"pilier_a": 1.15, "pilier_b": 1.05, "arche": 1.25, "porte": 1.35, "torche": 1.0,
            "brasero": 1.0, "chaine": 0.9, "statue": 1.5, "dalle_a": 0.9, "dalle_b": 0.9,
            "coffre": 1.0, "grille": 0.9, "escalier": 1.0, "ossements": 1.0}
MODE_RUNES = {"pilier_a": 'cyl', "pilier_b": 'cyl', "dalle_a": 'top', "dalle_b": 'top',
              "arche": 'plan', "porte": 'plan', "statue": 'plan', "escalier": 'plan',
              "torche": 'plan', "brasero": 'plan', "chaine": 'plan', "coffre": 'plan',
              "grille": 'plan', "ossements": 'plan'}

FROID_C = (0.05, 0.30, 0.85)


# --------------------------------------------------------------- runes --------
def faire_glyphes():
    """Planche de 8 x 8 runes (traits blancs sur noir), faite en code."""
    N, S = 8, 64
    img = np.zeros((N * S, N * S), np.float32)
    rng = random.Random(91)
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
        val = np.clip((0.12 - d) / 0.03, 0, 1)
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


# ------------------------------------------------------------ materiaux -------
def _nouveau(nom):
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    return m, matieres.Arbre(m)


def _attr(a):
    att = a.noeud("ShaderNodeAttribute", attribute_name="bloc", attribute_type='GEOMETRY')
    sep = a.noeud("ShaderNodeSeparateColor")
    a.lier(att.outputs["Color"], sep.inputs["Color"])
    return sep.outputs["Red"], sep.outputs["Green"], sep.outputs["Blue"]


def bord(a, rayon=0.035, seuil=0.93):
    """1 sur les aretes vives (comparaison normale / normale biseautee), 0 ailleurs."""
    bv = a.noeud("ShaderNodeBevel")
    bv.samples = 6
    bv.inputs["Radius"].default_value = rayon
    g = a.noeud("ShaderNodeNewGeometry")
    d = a.noeud("ShaderNodeVectorMath", operation='DOT_PRODUCT')
    a.lier(g.outputs["Normal"], d.inputs[0])
    a.lier(bv.outputs["Normal"], d.inputs[1])
    return a.plage(d.outputs["Value"], seuil, 0.998, 1.0, 0.0)


def fin_mat(a, col, emis):
    p = a.n["Principled BSDF"]
    a.lier(col, p.inputs["Base Color"])
    if emis is None:
        p.inputs["Emission Color"].default_value = (0, 0, 0, 1)
    else:
        a.lier(emis, p.inputs["Emission Color"])
    p.inputs["Emission Strength"].default_value = 1.0
    p.inputs["Roughness"].default_value = 0.85
    cible = a.noeud("ShaderNodeTexImage")
    cible.name = "CIBLE"


def runes(a, mode, glyphes, N=5, taille=0.8):
    tc = a.noeud("ShaderNodeTexCoord")
    sp = a.noeud("ShaderNodeSeparateXYZ")
    a.lier(tc.outputs["Object"], sp.inputs[0])
    X, Y, Z = sp.outputs["X"], sp.outputs["Y"], sp.outputs["Z"]
    if mode == 'cyl':
        u = a.math('MULTIPLY', a.math('ARCTAN2', Y, X), N / TAU)
        v = a.math('MULTIPLY', Z, 1.0 / taille)
    elif mode == 'top':
        u = a.math('ADD', a.math('MULTIPLY', X, 1.0 / taille), 40.0)
        v = a.math('ADD', a.math('MULTIPLY', Y, 1.0 / taille), 40.0)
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
    present = a.plage(r2, 0.6, 0.61)
    return a.math('MULTIPLY', sc_.outputs["Red"], present)


def pierre(nom, mode, glyphes):
    """Pierre noire taillee : ton par bloc, taches de suie et de rouille, fissures,
    aretes usees plus claires, runes froides lumineuses."""
    m, a = _nouveau(nom)
    tone, runef, _ = _attr(a)
    vec = a.coord(deform=1.3, force=0.16)
    grand = a.bruit(vec, 1.0, 4.0, 0.55).outputs["Fac"]
    fin = a.bruit(vec, 11.0, 3.0, 0.6).outputs["Fac"]
    v = a.plage(a.math('ADD', a.math('MULTIPLY', grand, 0.55), a.math('MULTIPLY', fin, 0.45)), 0.3, 0.75)
    t = a.plage(a.math('ADD', a.math('MULTIPLY', tone, 0.75), a.math('MULTIPLY', v, 0.5)), 0.12, 0.9)
    col = a.rampe(t, [
        (0.0, (0.030, 0.029, 0.033)),
        (0.45, (0.080, 0.074, 0.076)),
        (1.0, (0.190, 0.175, 0.168)),
    ])
    suie = a.plage(a.bruit(vec, 2.2, 2.0, 0.5).outputs["Fac"], 0.55, 0.72)
    col = a.melange(a.math('MULTIPLY', suie, 0.55), col, (0.022, 0.02, 0.022))
    rouille = a.plage(a.bruit(vec, 3.4, 2.0, 0.5).outputs["Fac"], 0.66, 0.74)
    col = a.melange(a.math('MULTIPLY', rouille, 0.35), col, (0.15, 0.075, 0.045))
    col = a.melange(a.math('MULTIPLY', a.haut(), 0.22), col, (0.22, 0.2, 0.19))
    fis = a.fissures(vec, 2.8, 0.035)
    zone = a.plage(a.bruit(vec, 0.9, 1.0, 0.5).outputs["Fac"], 0.5, 0.55)
    fis = a.math('MULTIPLY', fis, zone)
    col = a.melange(a.math('MULTIPLY', fis, 0.8), col, (0.008, 0.008, 0.011))
    col = a.melange(a.math('MULTIPLY', bord(a), 0.6), col, (0.34, 0.31, 0.28))
    mask = a.math('MULTIPLY', runes(a, mode, glyphes), runef)
    emis = a.melange(a.math('MULTIPLY', mask, 0.95), (0, 0, 0), FROID_C)
    col = a.melange(a.math('MULTIPLY', mask, 0.7), col, (0.08, 0.2, 0.42))
    col = a._mul(col, a.plage(a.ao(0.6), 0.0, 1.0, 0.38, 1.0))
    fin_mat(a, col, emis)
    return m


def fer(nom):
    """Fer noirci, taches de rouille, aretes brillantes."""
    m, a = _nouveau(nom)
    tone, _, _ = _attr(a)
    vec = a.coord(deform=1.8, force=0.1)
    v = a.plage(a.bruit(vec, 6.0, 3.0, 0.6).outputs["Fac"], 0.3, 0.75)
    col = a.rampe(a.math('ADD', a.math('MULTIPLY', v, 0.7), a.math('MULTIPLY', tone, 0.35)), [
        (0.0, (0.018, 0.017, 0.020)),
        (0.5, (0.058, 0.054, 0.056)),
        (1.0, (0.12, 0.11, 0.105)),
    ])
    ro = a.plage(a.bruit(vec, 3.0, 4.0, 0.6).outputs["Fac"], 0.52, 0.7)
    col = a.melange(a.math('MULTIPLY', ro, 0.8), col, (0.23, 0.085, 0.03))
    ro2 = a.plage(a.bruit(vec, 14.0, 2.0, 0.6).outputs["Fac"], 0.55, 0.75)
    col = a.melange(a.math('MULTIPLY', a.math('MULTIPLY', ro, ro2), 0.7), col, (0.34, 0.12, 0.04))
    col = a.melange(a.math('MULTIPLY', bord(a, 0.02, 0.9), 0.7), col, (0.36, 0.33, 0.30))
    col = a._mul(col, a.plage(a.ao(0.4), 0.0, 1.0, 0.4, 1.0))
    fin_mat(a, col, None)
    return m


def feu(nom):
    """Feu : la chaleur (R) donne la couleur, du rouge sombre au jaune blanc ;
    bruit pour des braises tachetees."""
    m, a = _nouveau(nom)
    chaud, _, _ = _attr(a)
    vec = a.coord(echelle=(5.0, 5.0, 3.0), deform=2.0, force=0.1)
    n = a.bruit(vec, 3.0, 4.0, 0.6).outputs["Fac"]
    n2 = a.bruit(vec, 14.0, 2.0, 0.6).outputs["Fac"]
    h = a.plage(a.math('ADD', a.math('ADD', chaud, a.math('MULTIPLY', a.math('SUBTRACT', n, 0.5), 0.45)),
                       a.math('MULTIPLY', a.math('SUBTRACT', n2, 0.5), 0.2)), 0.0, 1.0)
    arrets = [(0.0, (0.02, 0.0, 0.0)), (0.18, (0.35, 0.02, 0.0)), (0.4, (1.0, 0.16, 0.01)),
              (0.65, (1.0, 0.42, 0.04)), (0.85, (1.0, 0.72, 0.2)), (1.0, (1.0, 0.92, 0.55))]
    emis = a.rampe(h, arrets)
    col = a.rampe(h, [(p, tuple(c_ * 0.55 for c_ in c)) for p, c in arrets])
    fin_mat(a, col, emis)
    return m


def bois(nom, vertical):
    """Bois ancien noirci, fil vertical ou horizontal, aretes usees."""
    m, a = _nouveau(nom)
    tone, _, _ = _attr(a)
    ech = (4.0, 4.0, 0.7) if vertical else (0.7, 6.0, 6.0)
    vec = a.coord(echelle=ech, deform=2.0, force=0.12)
    v = a.plage(a.bruit(vec, 5.0, 5.0, 0.6).outputs["Fac"], 0.3, 0.75)
    col = a.rampe(a.math('ADD', a.math('MULTIPLY', v, 0.8), a.math('MULTIPLY', tone, 0.3)), [
        (0.0, (0.012, 0.008, 0.006)),
        (0.5, (0.050, 0.030, 0.019)),
        (1.0, (0.125, 0.075, 0.042)),
    ])
    nds = a.plage(a.bruit(a.coord(echelle=(2.0, 2.0, 2.0)), 3.0, 2.0, 0.5).outputs["Fac"], 0.6, 0.7)
    col = a.melange(a.math('MULTIPLY', nds, 0.5), col, (0.008, 0.005, 0.004))
    col = a.melange(a.math('MULTIPLY', bord(a, 0.025, 0.92), 0.5), col, (0.22, 0.14, 0.085))
    col = a._mul(col, a.plage(a.ao(0.4), 0.0, 1.0, 0.4, 1.0))
    fin_mat(a, col, None)
    return m


def os_mat(nom):
    m, a = _nouveau(nom)
    tone, _, _ = _attr(a)
    vec = a.coord(deform=1.6, force=0.1)
    v = a.plage(a.bruit(vec, 7.0, 4.0, 0.6).outputs["Fac"], 0.3, 0.75)
    t = a.plage(a.math('ADD', a.math('MULTIPLY', tone, 0.8), a.math('MULTIPLY', v, 0.35)), 0.0, 1.0)
    col = a.rampe(t, [(0.0, (0.02, 0.016, 0.012)), (0.45, (0.30, 0.25, 0.17)), (1.0, (0.62, 0.56, 0.42))])
    col = a.melange(a.math('MULTIPLY', a.plage(a.bruit(vec, 2.0, 2.0, 0.5).outputs["Fac"], 0.55, 0.7), 0.45),
                    col, (0.08, 0.05, 0.03))
    col = a._mul(col, a.plage(a.ao(0.25), 0.0, 1.0, 0.3, 1.0))
    fin_mat(a, col, None)
    return m


def froid(nom):
    """Lueur froide (R = intensite) : noyau blanc bleute, bord bleu profond."""
    m, a = _nouveau(nom)
    t, _, _ = _attr(a)
    vec = a.coord(echelle=(4.0, 4.0, 4.0))
    n = a.bruit(vec, 5.0, 3.0, 0.5).outputs["Fac"]
    h = a.plage(a.math('ADD', t, a.math('MULTIPLY', a.math('SUBTRACT', n, 0.5), 0.25)), 0.0, 1.0)
    arrets = [(0.0, (0.01, 0.03, 0.08)), (0.4, (0.04, 0.2, 0.7)), (0.75, (0.12, 0.45, 0.95)),
              (1.0, (0.45, 0.75, 1.0))]
    emis = a.rampe(h, arrets)
    col = a.rampe(h, [(p, tuple(c_ * 0.6 for c_ in c)) for p, c in arrets])
    fin_mat(a, col, emis)
    return m


def creer_materiaux():
    g = faire_glyphes()
    mats = {}
    for mode in ('plan', 'cyl', 'top'):
        mats[mode] = pierre(f"src_pierre_{mode}", mode, g)
    mats['fer'] = fer("src_fer")
    mats['feu'] = feu("src_feu")
    mats['bois'] = bois("src_bois", True)
    mats['os'] = os_mat("src_os")
    mats['froid'] = froid("src_froid")
    mats['bois_h'] = bois("src_bois_h", False)
    return mats


def liste_mats(nom, mats):
    # ordre = indices de face de formes_donjon : P, FER, FEU, BOIS, OS, FROID, BOIS_H
    return [mats[MODE_RUNES[nom]], mats['fer'], mats['feu'], mats['bois'], mats['os'], mats['froid'],
            mats['bois_h']]


# ------------------------------------------------------------ utilitaires -----
def poser_au_sol(obj):
    me = obj.data
    xs = [v.co.x for v in me.vertices]
    ys = [v.co.y for v in me.vertices]
    zs = [v.co.z for v in me.vertices]
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    me.transform(Matrix.Translation((-cx, -cy, -min(zs))))
    me.update()


def nb_triangles(obj):
    obj.data.calc_loop_triangles()
    return len(obj.data.loop_triangles)


MURS = {"arche": (0.25, 0.45), "porte": (0.25, 0.45), "grille": (0.35, 0.45), "escalier": (0.3, 0.5),
        "torche": (0.25, 0.5)}


def ponderer_ilots(o, f_dos, f_cote):
    """Les faces de dos et de cote (peu vues dans le jeu) reculent dans l'atlas :
    leur ilot UV est reduit, donc plus de texels pour les faces avant."""
    me = o.data
    uvd = me.uv_layers.active.data
    parent = list(range(len(me.polygons)))

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x
    cle = {}
    for pl in me.polygons:
        for li in pl.loop_indices:
            u = uvd[li].uv
            kk = (me.loops[li].vertex_index, round(u[0], 4), round(u[1], 4))
            if kk in cle:
                a, b = find(cle[kk]), find(pl.index)
                if a != b:
                    parent[a] = b
            else:
                cle[kk] = pl.index
    groupes = {}
    for pl in me.polygons:
        groupes.setdefault(find(pl.index), []).append(pl)
    for faces in groupes.values():
        n = Vector()
        for pl in faces:
            n += pl.normal * pl.area
        if n.length < 1e-9:
            continue
        n.normalize()
        f = 1.0
        if n.y > 0.5:
            f = f_dos
        elif abs(n.x) > 0.6:
            f = f_cote
        elif n.z < -0.5:
            f = 0.3
        if f == 1.0:
            continue
        loops = [li for pl in faces for li in pl.loop_indices]
        cx = sum(uvd[li].uv[0] for li in loops) / len(loops)
        cy = sum(uvd[li].uv[1] for li in loops) / len(loops)
        for li in loops:
            uvd[li].uv = (cx + (uvd[li].uv[0] - cx) * f, cy + (uvd[li].uv[1] - cy) * f)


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
        k = POIDS_UV[o.name]
        for d in o.data.uv_layers.active.data:
            d.uv = d.uv * k
        if o.name in MURS:
            ponderer_ilots(o, *MURS[o.name])
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION',
                            margin=0.006, shape_method='CONCAVE', rotate_method='ANY')
    bpy.ops.object.mode_set(mode='OBJECT')


def densites(objets):
    out = []
    for o in objets:
        me = o.data
        uv = me.uv_layers.active.data
        a_uv = a_3d = 0.0
        for pl in me.polygons:
            if pl.normal.y > 0.5 or abs(pl.normal.x) > 0.6 or pl.normal.z < -0.5:
                continue        # dos, cotes et dessous : comptes a part (voir MURS)
            idx = list(pl.loop_indices)
            p = [uv[i].uv for i in idx]
            for i in range(1, len(p) - 1):
                a_uv += abs((p[i][0] - p[0][0]) * (p[i + 1][1] - p[0][1])
                            - (p[i + 1][0] - p[0][0]) * (p[i][1] - p[0][1])) / 2
            a_3d += pl.area
        out.append(f"{o.name:10s} {1024 * math.sqrt(a_uv / max(a_3d, 1e-9)):5.0f} texels/m (faces avant et dessus)")
    return out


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
    bpy.ops.object.bake(type='EMIT', margin=2, use_clear=True)


def materiau_final(img_coul, img_emis):
    m = bpy.data.materials.new("donjon_kit")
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
    bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 0, 0))
    sol = bpy.context.active_object
    sol.name = "sol_cuisson"
    mats = creer_materiaux()
    sel = ORDRE
    for a in sys.argv:
        if a.startswith("--seulement="):
            sel = [n for n in ORDRE if n in a.split("=")[1].split(",")]
    objets = []
    for nom in sel:
        o = getattr(F, nom)()
        objets.append(o)
    x = 0.0
    for o in objets:
        assert o.name in ORDRE, o.name
        poser_au_sol(o)
        o.location = (x, 0.0, 0.0)
        x += 9.0
        for m in liste_mats(o.name, mats):
            o.data.materials.append(m)
    deplier_uv(objets)
    print("\n".join(densites(objets)))

    img_coul = bpy.data.images.new("atlas_couleur", 1024, 1024, alpha=False)
    img_coul.generated_color = (0.04, 0.04, 0.05, 1.0)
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
        export_image_format='JPEG', export_jpeg_quality=66,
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
