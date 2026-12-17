"""Refonte Blender 5.3 AAA des 5 bâtiments entourés du QG :
   guilde.glb, dj.glb, pvp.glb, exp.glb, cav.glb
   Exécuter via : blender --background --python graphisme/blender/rework_qg_5_aaa.py
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import generer_qg_uhq as G

clear_scene = G.clear_scene
mat = G.mat
add_bm = G.add_bm
mk_box = G.mk_box
mk_cyl = G.mk_cyl
mk_cone = G.mk_cone
mk_rock = G.mk_rock
mk_arch = G.mk_arch
mk_column = G.mk_column
mk_banner = G.mk_banner
export_uhq = G.export_uhq


def mk_gable_roof(name, w, d, h, m_roof, m_trim, loc=(0, 0, 0), rot_z=0.0):
    """Vrai toit à deux pentes avec débord, chevrons et faîtage sculpté (fini les pyramides carrées !)."""
    bm = bmesh.new()
    hw, hd = w * 0.5, d * 0.5
    v0 = bm.verts.new((-hw, -hd, 0))
    v1 = bm.verts.new((hw, -hd, 0))
    v2 = bm.verts.new((hw, hd, 0))
    v3 = bm.verts.new((-hw, hd, 0))
    v4 = bm.verts.new((-hw, 0, h))
    v5 = bm.verts.new((hw, 0, h))
    # 2 grands pans de toit + 2 pignons + dessous
    bm.faces.new((v0, v1, v5, v4))
    bm.faces.new((v2, v3, v4, v5))
    bm.faces.new((v3, v0, v4))
    bm.faces.new((v1, v2, v5))
    bm.faces.new((v3, v2, v1, v0))
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=2, use_grid_fill=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    ob = add_bm(name, bm, m_roof, loc=loc, rot=(0, 0, rot_z), smooth=False)
    # Faîtage doré / bois au sommet
    mk_box(name + "_ridge", w + 0.35, 0.24, 0.26, m_trim,
           loc=(loc[0], loc[1], loc[2] + h + 0.06), rot=(0, 0, rot_z), bevel=0.05)
    return ob


def mk_hull_curved(name, length, width, height, m_hull, m_trim, loc=(0, 0, 0)):
    """Vraie coque courbe de galion (effilée à la proue et relevée à la poupe)."""
    bm = bmesh.new()
    segs_y = 14
    segs_u = 10
    rings = []
    for iy in range(segs_y + 1):
        t = iy / segs_y  # 0 = poupe (-Y), 1 = proue (+Y)
        y = (t - 0.5) * length
        # Profil de largeur effilé vers la proue et légèrement pincé à la poupe
        w_fac = math.sin(min(1.0, t * 0.92 + 0.08) * math.pi) ** 0.62
        if t > 0.72:
            w_fac *= max(0.06, 1.0 - ((t - 0.72) / 0.28) ** 1.35 * 0.92)
        hw = max(0.08, width * 0.5 * w_fac)
        # Tonture (sheer) : relevé à la poupe et à la proue
        sheer = 0.55 * ((t - 0.45) ** 2) * 3.2
        z_bot = 0.08 + max(0.0, (t - 0.78) * 1.4)
        z_top = height + sheer + (0.45 if t < 0.28 else 0.0)
        ring = []
        for iu in range(segs_u + 1):
            u = iu / segs_u  # 0 = bâbord haut, 0.5 = quille bas, 1 = tribord haut
            ang = (u - 0.5) * math.pi
            x = math.sin(ang) * hw * (1.0 + 0.12 * math.cos(ang))
            z = z_top - math.cos(ang) * (z_top - z_bot)
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)
    for iy in range(segs_y):
        for iu in range(segs_u):
            bm.faces.new((rings[iy][iu], rings[iy + 1][iu], rings[iy + 1][iu + 1], rings[iy][iu + 1]))
    # Pont supérieur fermé
    for iy in range(segs_y):
        bm.faces.new((rings[iy][0], rings[iy][segs_u], rings[iy + 1][segs_u], rings[iy + 1][0]))
    # Tableau arrière fermé
    bm.faces.new(rings[0])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    add_bm(name, bm, m_hull, loc=loc, smooth=True)
    # Listons dorés / bois sur les flancs
    mk_box(name + "_keel", 0.26, length * 0.92, 0.35, m_trim, loc=(loc[0], loc[1], loc[2] + 0.16), bevel=0.05)


def mk_billowing_sail(name, w, h, bulge, m_sail, loc=(0, 0, 0), rot_z=0.0):
    """Voile 3D bombée gonflée par le vent !"""
    bm = bmesh.new()
    nx, nz = 8, 8
    grid = []
    for iz in range(nz + 1):
        v = iz / nz
        row = []
        for ix in range(nx + 1):
            u = ix / nx
            x = (u - 0.5) * w * (0.86 + 0.14 * math.sin(v * math.pi))
            z = (v - 0.5) * h
            y = math.sin(u * math.pi) * math.sin(v * math.pi) * bulge
            row.append(bm.verts.new((x, y, z)))
        grid.append(row)
    for iz in range(nz):
        for ix in range(nx):
            bm.faces.new((grid[iz][ix], grid[iz][ix + 1], grid[iz + 1][ix + 1], grid[iz + 1][ix]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    add_bm(name, bm, m_sail, loc=loc, rot=(0, 0, rot_z), smooth=True)


# ==================== 1. HALLE DE GUILDE AAA (guilde.glb) ====================
def build_guilde_aaa():
    clear_scene()
    m_st1 = mat("st1", "#857d72", 0.84)
    m_st2 = mat("st2", "#a39a8c", 0.78)
    m_wl  = mat("wl",  "#ede2cc", 0.86)
    m_wd  = mat("wd",  "#4e3422", 0.84)
    m_wd2 = mat("wd2", "#6d482f", 0.80)
    m_rf  = mat("cl_rf", "#1d4b8f", 0.54, 0.08)   # inféré 'cloth' -> tuiles d'ardoise bleue !
    m_bn  = mat("bn",  "#2868db", 0.68)
    m_gd  = mat("gd",  "#f2c44d", 0.24, 0.62)
    m_wm  = mat("wm",  "#ffe28a", 0.15, 0.0, "#ffca5c", 2.4)

    # Soubassement en pierre de taille avec marches et contreforts
    mk_box("g_base", 6.4, 5.0, 0.95, m_st1, loc=(0, 0, 0.48), bevel=0.10)
    mk_box("g_plinth", 6.7, 5.3, 0.25, m_st2, loc=(0, 0, 0.12), bevel=0.06)
    for sx in (-3.1, 3.1):
        for sy in (-2.2, 0.0, 2.2):
            mk_box(f"g_but_{sx}_{sy}", 0.52, 0.52, 2.2, m_st2, loc=(sx, sy, 1.1), bevel=0.06)

    # Corps principal à colombages médiévaux (rez-de-chaussée pierre + étage colombages en encorbellement)
    mk_box("g_body1", 5.8, 4.4, 1.85, m_st2, loc=(0, 0, 1.85), bevel=0.06)
    mk_box("g_body2", 6.1, 4.7, 1.85, m_wl,  loc=(0, 0, 3.65), bevel=0.05)

    # Colombages en chêne sombre (poteaux verticaux, linteaux et croisillons en X !)
    for x in (-2.95, -1.65, -0.55, 0.55, 1.65, 2.95):
        mk_box(f"g_post_{x}", 0.20, 4.86, 1.95, m_wd, loc=(x, 0, 3.65), bevel=0.03)
    for z in (2.78, 3.65, 4.55):
        mk_box(f"g_beam_{z}", 6.26, 4.88, 0.20, m_wd, loc=(0, 0, z), bevel=0.03)
    for x in (-2.3, 2.3):
        mk_box(f"g_diag1_{x}", 0.15, 4.84, 1.45, m_wd, loc=(x, 0, 3.65), rot=(0, 0.55, 0), bevel=0.02)
        mk_box(f"g_diag2_{x}", 0.15, 4.84, 1.45, m_wd, loc=(x, 0, 3.65), rot=(0, -0.55, 0), bevel=0.02)

    # VRAI toit à deux pentes pentu en ardoise bleue royale + 2 lucarnes + pignon central !
    mk_gable_roof("g_roof_main", 6.8, 5.5, 3.25, m_rf, m_gd, loc=(0, 0, 4.58))
    # Pignon transversal central (au-dessus de l'entrée, face -Y qui devient +Z)
    mk_gable_roof("g_roof_cross", 3.4, 2.8, 2.25, m_rf, m_gd, loc=(0, -1.5, 4.58), rot_z=math.pi * 0.5)
    # 2 lucarnes en chien-assis lumineuses sur les côtés du toit
    for sx in (-2.0, 2.0):
        mk_box(f"g_dorm_{sx}", 1.1, 1.1, 1.15, m_wl, loc=(sx, -1.6, 5.45), bevel=0.04)
        mk_gable_roof(f"g_dorm_r_{sx}", 1.35, 1.35, 0.85, m_rf, m_gd, loc=(sx, -1.6, 6.02), rot_z=math.pi * 0.5)
        mk_box(f"g_dorm_w_{sx}", 0.58, 0.14, 0.68, m_wm, loc=(sx, -2.16, 5.48), bevel=0.02)

    # Tourelle octogonale en pierre de taille sur le coin droit (+X, -Y)
    mk_cyl("g_tow", 1.18, 1.28, 6.2, m_st2, loc=(3.25, -1.65, 3.1), seg=8)
    mk_cyl("g_tow_ring", 1.38, 1.22, 0.35, m_gd, loc=(3.25, -1.65, 6.2), seg=8)
    mk_cone("g_tow_rf", 1.52, 2.85, m_rf, loc=(3.25, -1.65, 7.75), seg=8, flare=0.14)
    mk_cyl("g_tow_fin", 0.08, 0.14, 0.9, m_gd, loc=(3.25, -1.65, 9.5), seg=8)
    mk_box("g_tow_win", 0.42, 0.18, 0.85, m_wm, loc=(3.25, -2.84, 4.6), bevel=0.03)

    # Porche monumental couvert à l'entrée (-Y) : marches, 2 colonnes de pierre, arche, double porte ferrée
    mk_box("g_steps", 2.8, 1.3, 0.48, m_st1, loc=(0, -2.85, 0.24), bevel=0.06)
    for sx in (-1.18, 1.18):
        mk_column(f"g_pcol_{sx}", sx, -3.05, 0.48, 2.35, 0.24, m_st2, m_gd)
    mk_arch("g_parch", 1.18, 0.22, m_st2, loc=(0, -3.05, 2.65), rot=(math.pi * 0.5, 0, 0))
    mk_gable_roof("g_proof", 2.9, 1.8, 1.25, m_rf, m_gd, loc=(0, -2.75, 2.92), rot_z=math.pi * 0.5)
    mk_box("g_door", 1.55, 0.28, 2.15, m_wd2, loc=(0, -2.26, 1.72), bevel=0.04)
    mk_box("g_dbar", 1.62, 0.34, 0.16, m_gd, loc=(0, -2.28, 1.75), bevel=0.02)

    # Grand blason / rosace dorée lumineuse au-dessus du porche + fenêtres chaudes
    mk_cyl("g_rose_f", 0.86, 0.86, 0.22, m_gd, loc=(0, -2.42, 4.35), rot=(math.pi * 0.5, 0, 0), seg=16)
    mk_cyl("g_rose_g", 0.66, 0.66, 0.26, m_wm, loc=(0, -2.44, 4.35), rot=(math.pi * 0.5, 0, 0), seg=16)
    for sx in (-2.05, 2.05):
        mk_box(f"g_win1_{sx}", 0.78, 0.16, 0.92, m_wm, loc=(sx, -2.38, 3.65), bevel=0.03)
        mk_box(f"g_wf1_{sx}", 0.92, 0.22, 0.12, m_wd, loc=(sx, -2.40, 3.18), bevel=0.02)

    # Grande cheminée en pierre sur l'arrière + 2 bannières royales
    mk_box("g_chim", 0.95, 0.95, 3.2, m_st1, loc=(-1.95, 1.45, 6.2), bevel=0.08)
    mk_box("g_chim_t", 1.18, 1.18, 0.28, m_st2, loc=(-1.95, 1.45, 7.85), bevel=0.05)
    for sx in (-2.85, 2.85):
        mk_banner(f"g_ban_{sx}", sx, -3.2, 0.0, 0.95, 2.2, m_wd, m_bn, m_gd)

    export_uhq("guilde.glb")


# ==================== 2. CITADELLE GOTHIQUE DU DONJON AAA (dj.glb) ====================
def build_dj_aaa():
    clear_scene()
    m_st1 = mat("st1", "#3a334d", 0.80)
    m_st2 = mat("st2", "#554c70", 0.74)
    m_st3 = mat("st3", "#70658f", 0.70)
    m_rf  = mat("cl_rf", "#1b1230", 0.48, 0.14)
    m_gd  = mat("gd",  "#f0c048", 0.24, 0.60)
    m_ir  = mat("ir",  "#22202a", 0.36, 0.78)
    m_em  = mat("em",  "#c878ff", 0.12, 0.0, "#a855f7", 3.2)
    m_em2 = mat("em2", "#ffe08a", 0.15, 0.0, "#ffbe44", 2.4)
    m_bn  = mat("bn",  "#8b2fc9", 0.65)

    # Double socle rocheux & rempart fortifié octogonal
    mk_box("dj_plinth", 7.8, 7.8, 1.0, m_st1, loc=(0, 0, 0.5), bevel=0.14)
    mk_box("dj_wall",   6.6, 6.6, 4.4, m_st2, loc=(0, 0, 3.1), bevel=0.12)

    # 8 Contreforts gothiques sculptés le long des murs
    for s in (-1, 1):
        for off in (-1.8, 1.8):
            mk_box(f"dj_bfx_{s}_{off}", 0.55, 0.95, 4.2, m_st1, loc=(off, s * 3.55, 2.8), bevel=0.06)
            mk_box(f"dj_bfy_{s}_{off}", 0.95, 0.55, 4.2, m_st1, loc=(s * 3.55, off, 2.8), bevel=0.06)

    # 24 Créneaux & mâchicoulis tout autour du rempart
    for i in range(6):
        u = -2.75 + i * 1.1
        for s in (-1, 1):
            mk_box(f"dj_crx_{s}_{i}", 0.55, 0.45, 0.65, m_st3, loc=(u, s * 3.22, 5.55), bevel=0.04)
            mk_box(f"dj_cry_{s}_{i}", 0.45, 0.55, 0.65, m_st3, loc=(s * 3.22, u, 5.55), bevel=0.04)

    # 4 Tours d'angle octogonales élancées avec couronnes crénelées + flèches gothiques + fenêtres lumineuses
    for sx in (-3.15, 3.15):
        for sy in (-3.15, 3.15):
            mk_cyl(f"dj_t_{sx}_{sy}", 1.12, 1.28, 7.6, m_st2, loc=(sx, sy, 3.8), seg=8)
            mk_cyl(f"dj_tc_{sx}_{sy}", 1.38, 1.16, 0.55, m_st3, loc=(sx, sy, 7.7), seg=8)
            mk_cyl(f"dj_tg_{sx}_{sy}", 1.42, 1.42, 0.16, m_gd, loc=(sx, sy, 7.45), seg=8)
            mk_cone(f"dj_tr_{sx}_{sy}", 1.48, 3.4, m_rf, loc=(sx, sy, 9.65), seg=8, flare=0.14)
            mk_cyl(f"dj_tf_{sx}_{sy}", 0.07, 0.13, 1.0, m_gd, loc=(sx, sy, 11.75), seg=8)
            # Fenêtre lumineuse sur chaque tour
            mk_box(f"dj_tw_{sx}_{sy}", 0.36, 0.18, 0.95, m_em2, loc=(sx, sy + (-1.22 if sy < 0 else 1.22), 5.3), bevel=0.03)

    # Donjon central (Keep) majestueux + flèche impériale + anneau arcanique flottant
    mk_box("dj_keep", 3.9, 3.9, 5.6, m_st2, loc=(0, 0, 7.4), bevel=0.12)
    mk_box("dj_keep_c", 4.35, 4.35, 0.45, m_st3, loc=(0, 0, 10.3), bevel=0.08)
    mk_cone("dj_keep_rf", 2.95, 4.2, m_rf, loc=(0, 0, 12.6), seg=8, flare=0.12)
    mk_cyl("dj_keep_fin", 0.09, 0.18, 1.2, m_gd, loc=(0, 0, 15.1), seg=8)
    mk_arch("dj_halo", 2.05, 0.12, m_em, loc=(0, 0, 11.4), arc=math.pi * 2, seg_a=32, seg_t=10)

    # Portail monumental avec escalier, double arche ogivale et vraie herse en fer forgé (-Y)
    mk_box("dj_stps", 3.2, 1.6, 0.55, m_st1, loc=(0, -3.9, 0.28), bevel=0.06)
    mk_arch("dj_arch1", 1.38, 0.34, m_st3, loc=(0, -3.45, 2.35), rot=(math.pi * 0.5, 0, 0))
    mk_arch("dj_arch2", 1.15, 0.16, m_gd,  loc=(0, -3.52, 2.35), rot=(math.pi * 0.5, 0, 0))
    mk_box("dj_void", 2.1, 0.4, 2.6, m_ir, loc=(0, -3.28, 1.85), bevel=0.02)
    for gx in (-0.75, -0.38, 0.0, 0.38, 0.75):
        mk_cyl(f"dj_bar_{gx}", 0.045, 0.045, 2.55, m_ir, loc=(gx, -3.50, 1.85), seg=6)
    for gz in (1.1, 1.75, 2.4):
        mk_box(f"dj_hbar_{gz}", 1.9, 0.08, 0.08, m_ir, loc=(0, -3.50, gz), bevel=0.01)

    # Rosace gothique lumineuse violet/or au-dessus du portail + 2 bannières violettes
    mk_cyl("dj_ros_f", 1.12, 1.12, 0.26, m_gd, loc=(0, -3.40, 4.55), rot=(math.pi * 0.5, 0, 0), seg=16)
    mk_cyl("dj_ros_g", 0.88, 0.88, 0.30, m_em, loc=(0, -3.44, 4.55), rot=(math.pi * 0.5, 0, 0), seg=16)
    for sx in (-2.05, 2.05):
        mk_banner(f"dj_ban_{sx}", sx, -3.9, 0.5, 0.85, 2.2, m_ir, m_bn, m_gd)

    export_uhq("dj.glb")


# ==================== 3. VRAI GRAND COLISÉE D'ARÈNE AAA (pvp.glb) ====================
def build_pvp_aaa():
    clear_scene()
    m_st1 = mat("st1", "#b8aa92", 0.78)
    m_st2 = mat("st2", "#8e826e", 0.84)
    m_st3 = mat("st3", "#d8ccb4", 0.72)
    m_snd = mat("st_snd", "#e0bc7e", 0.94)
    m_lin = mat("em_lin", "#d94e34", 0.55)
    m_gd  = mat("gd",  "#f2c249", 0.22, 0.65)
    m_ir  = mat("ir",  "#e2eaf6", 0.18, 0.85)
    m_wd  = mat("wd",  "#5a3b26", 0.82)
    m_r   = mat("bn_r", "#d9342e", 0.66)
    m_b   = mat("bn_b", "#266be0", 0.66)
    m_em  = mat("em",  "#ffd966", 0.14, 0.0, "#ffae2b", 2.6)

    # Grande piste de sable doré en contrebas + cercle de combat rouge/or au centre !
    mk_cyl("p_sand", 4.5, 4.7, 0.36, m_snd, loc=(0, 0, 0.18), seg=36)
    mk_arch("p_ring_o", 2.55, 0.12, m_lin, loc=(0, 0, 0.37), arc=math.pi * 2, seg_a=36, seg_t=8)
    mk_arch("p_ring_i", 1.35, 0.09, m_em,  loc=(0, 0, 0.38), arc=math.pi * 2, seg_a=32, seg_t=8)

    # 4 Rangs de gradins en amphithéâtre bien marqués (qui montent vers l'enceinte !)
    for k, (r_in, r_out, z0, h) in enumerate([
        (3.55, 4.05, 0.36, 0.52),
        (3.98, 4.50, 0.88, 0.55),
        (4.42, 4.96, 1.43, 0.58),
        (4.86, 5.45, 2.01, 0.62)
    ]):
        # Anneau plein de gradin (tore aplati/épais)
        mk_arch(f"p_st_{k}", (r_in + r_out) * 0.5, (r_out - r_in) * 0.55, m_st2 if k % 2 else m_st1,
                loc=(0, 0, z0 + h * 0.45), arc=math.pi * 2, seg_a=36, seg_t=8)

    # Mur d'enceinte massif du Colisée (R = 5.35, épais, 16 piliers + 16 arcs + 2 niveaux)
    R = 5.35
    N = 16
    # Couronne inférieure + intermédiaire + supérieure épaisses
    mk_arch("p_wall_b", R, 0.48, m_st2, loc=(0, 0, 0.48), arc=math.pi * 2, seg_a=36, seg_t=10)
    mk_arch("p_wall_m", R, 0.34, m_st3, loc=(0, 0, 2.25), arc=math.pi * 2, seg_a=36, seg_t=10)
    mk_arch("p_wall_t", R, 0.38, m_st3, loc=(0, 0, 3.85), arc=math.pi * 2, seg_a=36, seg_t=10)
    for i in range(N):
        a = (i / N) * math.pi * 2
        cx, cy = math.cos(a) * R, math.sin(a) * R
        # Gros contrefort / pilier de Colisée (pas une fine tige !)
        mk_box(f"p_pil_{i}", 0.68, 0.72, 3.85, m_st1, loc=(cx, cy, 1.92), rot=(0, 0, a), bevel=0.06)
        # Demi-colonne sculptée sur la face extérieure
        mk_column(f"p_col_{i}", cx * 1.05, cy * 1.05, 0.35, 3.45, 0.22, m_st3, m_gd)
        # Arche entre deux piliers + mur de parapet inférieur
        am = a + math.pi / N
        ax, ay = math.cos(am) * R, math.sin(am) * R
        mk_box(f"p_par_{i}", 0.46, 1.45, 1.35, m_st2, loc=(ax, ay, 0.95), rot=(0, 0, am), bevel=0.04)
        mk_arch(f"p_arc_{i}", 0.85, 0.18, m_st3, loc=(ax, ay, 2.35), rot=(math.pi * 0.5, 0, am + math.pi * 0.5), seg_a=12, seg_t=6)
        mk_box(f"p_cr_{i}", 0.62, 0.58, 0.48, m_st3, loc=(cx, cy, 4.30), rot=(0, 0, a), bevel=0.05)

    # 2 Loges Impériales couvertes opposées (Est = Rouge, Ouest = Bleu) comme dans un vrai tournoi !
    for sx, mc in [(-R - 0.1, m_b), (R + 0.1, m_r)]:
        mk_box(f"p_logb_{sx}", 1.6, 2.8, 1.4, m_st3, loc=(sx, 0, 3.2), bevel=0.06)
        mk_gable_roof(f"p_logr_{sx}", 2.0, 3.2, 1.25, mc, m_gd, loc=(sx, 0, 4.45), rot_z=math.pi * 0.5)
        mk_banner(f"p_lban_{sx}", sx * 1.12, -1.5, 1.8, 0.95, 2.3, m_wd, mc, m_gd)
        mk_banner(f"p_lban2_{sx}", sx * 1.12, 1.5, 1.8, 0.95, 2.3, m_wd, mc, m_gd)

    # Portail monumental d'entrée (-Y) avec fronton, bouclier géant & 2 épées croisées !
    for sx in (-1.45, 1.45):
        mk_box(f"p_gp_{sx}", 0.85, 0.95, 4.6, m_st3, loc=(sx, -R - 0.35, 2.3), bevel=0.07)
    mk_box("p_glint", 4.1, 1.05, 0.65, m_st3, loc=(0, -R - 0.35, 4.65), bevel=0.06)
    mk_gable_roof("p_gped", 4.3, 1.2, 1.35, m_st1, m_gd, loc=(0, -R - 0.35, 4.95))
    mk_cyl("p_gsh", 0.82, 0.55, 0.24, m_gd, loc=(0, -R - 0.92, 5.25), rot=(math.pi * 0.5, 0, 0), seg=6)
    for s in (-1, 1):
        mk_box(f"p_sw_{s}", 0.26, 0.10, 3.3, m_ir, loc=(s * 0.38, -R - 0.85, 5.45), rot=(0, s * 0.55, 0), bevel=0.03)
        mk_box(f"p_gd_{s}", 0.78, 0.16, 0.16, m_gd, loc=(s * 1.08, -R - 0.85, 4.30), rot=(0, s * 0.55, 0), bevel=0.03)

    # 4 Braseros enflammés sur le sommet du Colisée
    for a_deg in (45, 135, 225, 315):
        a = math.radians(a_deg)
        bx, by = math.cos(a) * R, math.sin(a) * R
        mk_cyl(f"p_br_{a_deg}", 0.42, 0.30, 0.55, m_gd, loc=(bx, by, 4.42), seg=8)
        mk_cone(f"p_fl_{a_deg}", 0.34, 0.85, m_em, loc=(bx, by, 5.02), seg=8)

    export_uhq("pvp.glb")


# ==================== 4. GALION DRACONIQUE + PHARE AAA (exp.glb) ====================
def build_exp_aaa():
    clear_scene()
    m_wd1 = mat("wd1", "#6b4226", 0.80)
    m_wd2 = mat("wd2", "#472a16", 0.86)
    m_dk  = mat("wd_dk", "#a8794c", 0.84)
    m_gd  = mat("gd",  "#f0c048", 0.24, 0.62)
    m_sl  = mat("cl_sl", "#f5ebd6", 0.74)
    m_rd  = mat("bn_rd", "#c9342e", 0.68)
    m_st  = mat("st",  "#ece4d6", 0.80)
    m_wm  = mat("wm",  "#ffe28a", 0.14, 0.0, "#ffbe42", 2.8)

    # 1) GALION DRACONIQUE COURBE (coque sculptée, château arrière, 3 mâts, voiles 3D bombées, proue dragon)
    sx, sy = 2.6, -0.5
    mk_hull_curved("e_hull", 7.8, 3.15, 1.75, m_wd1, m_gd, loc=(sx, sy, 0.0))
    # Château arrière (poupe) avec cabines lumineuses et balustrade
    mk_box("e_stern", 2.45, 2.1, 1.35, m_wd2, loc=(sx, sy - 2.45, 2.25), bevel=0.08)
    mk_box("e_stern_r", 2.65, 2.25, 0.18, m_gd, loc=(sx, sy - 2.45, 2.98), bevel=0.04)
    for wx in (-0.75, 0.0, 0.75):
        mk_box(f"e_swin_{wx}", 0.42, 0.14, 0.55, m_wm, loc=(sx + wx, sy - 3.52, 2.28), bevel=0.02)
    # 2 Lanternes dorées de poupe
    for wx in (-0.95, 0.95):
        mk_cyl(f"e_lant_{wx}", 0.16, 0.12, 0.42, m_wm, loc=(sx + wx, sy - 3.55, 3.35), seg=6)
    # Beaupré + Figure de proue dorée (tête de dragon)
    mk_cyl("e_bow", 0.09, 0.16, 2.8, m_wd2, loc=(sx, sy + 4.45, 2.55), rot=(1.12, 0, 0), seg=8)
    mk_cone("e_prow", 0.34, 0.95, m_gd, loc=(sx, sy + 4.05, 2.05), rot=(1.15, 0, 0), seg=8)

    # Grand mât + Mât de misaine + Voiles bombées 3D avec bandes rouge impérial
    for idx, (my, mh, sw, sh) in enumerate([(0.3, 6.4, 3.3, 2.75), (2.25, 5.1, 2.55, 2.15)]):
        mk_cyl(f"e_mast_{idx}", 0.10, 0.16, mh, m_wd2, loc=(sx, sy + my, 1.5 + mh * 0.5), seg=10)
        mk_cyl(f"e_yard_{idx}", 0.07, 0.07, sw + 0.45, m_wd2, loc=(sx, sy + my + 0.12, 1.5 + mh * 0.68), rot=(0, math.pi * 0.5, 0), seg=8)
        mk_billowing_sail(f"e_sail_{idx}", sw, sh, 0.72, m_sl, loc=(sx, sy + my + 0.35, 1.5 + mh * 0.48))
        # Bande héraldique rouge au centre de la voile
        mk_billowing_sail(f"e_sred_{idx}", sw * 0.26, sh * 0.96, 0.76, m_rd, loc=(sx, sy + my + 0.38, 1.5 + mh * 0.48))
        # Nid-de-pie doré + flamme au sommet du mât
        mk_cyl(f"e_nest_{idx}", 0.36, 0.28, 0.32, m_wd1, loc=(sx, sy + my, 1.5 + mh * 0.84), seg=8)
        mk_box(f"e_flag_{idx}", 0.95, 0.06, 0.36, m_rd, loc=(sx + 0.45, sy + my, 1.5 + mh - 0.18), bevel=0.01)

    # 2) PONTON EN BOIS SUR PILOTIS + PHARE CÔTIER BLANC & ROUGE
    mk_box("e_pier", 5.2, 2.2, 0.28, m_dk, loc=(-2.2, 0.2, 0.92), bevel=0.05)
    for px in (-4.4, -2.8, -1.2, 0.1):
        for py in (-0.75, 1.15):
            mk_cyl(f"e_pil_{px}_{py}", 0.14, 0.16, 1.55, m_wd2, loc=(px, py, 0.55), seg=8)
    # Phare blanc & rouge à lanterne dorée
    lx, ly = -4.7, 3.2
    mk_cyl("e_lh_b", 1.32, 1.55, 1.2, m_st, loc=(lx, ly, 0.6), seg=14)
    mk_cyl("e_lh_1", 1.05, 1.28, 2.4, m_st, loc=(lx, ly, 2.3), seg=14)
    mk_cyl("e_lh_2", 0.92, 1.06, 1.4, m_rd, loc=(lx, ly, 4.1), seg=14)
    mk_cyl("e_lh_g", 1.18, 0.96, 0.35, m_gd, loc=(lx, ly, 4.95), seg=14)
    mk_cyl("e_lh_l", 0.72, 0.72, 1.05, m_wm, loc=(lx, ly, 5.65), seg=12)
    mk_cone("e_lh_r", 1.05, 1.45, m_rd, loc=(lx, ly, 6.85), seg=12, flare=0.12)

    export_uhq("exp.glb")


# ==================== 5. MINE-CAVERNE CRISTALLINE STRATIFIÉE AAA (cav.glb) ====================
def build_cav_aaa():
    clear_scene()
    m_rk1 = mat("st_rk1", "#5a534c", 0.88)
    m_rk2 = mat("st_rk2", "#443f3a", 0.92)
    m_rk3 = mat("st_rk3", "#6f675d", 0.84)
    m_ms  = mat("st_ms",  "#4f7d3a", 0.90)  # Chapeaux de mousse naturelle fondus avec l'herbe !
    m_dk  = mat("dk",     "#0c0812", 1.0)
    m_wd  = mat("wd",     "#5c3a21", 0.85)
    m_ir  = mat("ir",     "#3b404c", 0.38, 0.78)
    m_cr1 = mat("em_cr1", "#38e8b0", 0.12, 0.1, "#10b981", 3.2)
    m_cr2 = mat("em_cr2", "#7dd3fc", 0.12, 0.1, "#0ea5e9", 2.8)
    m_wm  = mat("wm",     "#ffd97d", 0.14, 0.0, "#ffad33", 2.6)

    # Falaise rocheuse stratifiée en gradins anguleux (zéro sphère lisse !)
    strata = [
        (0.0,  1.8, 3.2, (4.8, 3.4, 3.4), m_rk1, 0.36, 1.1),
        (-3.0, 0.8, 2.2, (2.9, 2.5, 2.6), m_rk2, 0.38, 2.3),
        (3.1,  0.9, 2.3, (3.0, 2.6, 2.7), m_rk2, 0.36, 3.7),
        (-1.4, 2.2, 5.2, (3.2, 2.6, 2.5), m_rk3, 0.40, 4.9),
        (1.6,  2.1, 5.0, (3.0, 2.5, 2.4), m_rk1, 0.38, 6.2),
        (0.0,  2.6, 6.6, (2.4, 2.0, 2.0), m_rk3, 0.42, 7.5),
        (-4.2,-0.5, 1.1, (2.2, 2.0, 1.4), m_rk2, 0.34, 8.8),
        (4.3, -0.4, 1.2, (2.2, 2.0, 1.5), m_rk2, 0.34, 9.4),
    ]
    for i, (x, y, z, sc, m, scu, sd) in enumerate(strata):
        mk_rock(f"c_rk_{i}", 1.0, m, loc=(x, y, z), scale=sc, sculpt=scu, freq=3.4, seed=sd, seg=14, ring=10)
    # Chapeaux de mousse verte au sommet des gradins pour fondre la caverne dans la colline
    for i, (x, y, z, sc) in enumerate([(-2.8, 0.9, 4.1, (2.2, 1.8, 0.65)), (2.9, 1.0, 4.2, (2.2, 1.8, 0.65)), (0.0, 2.4, 7.8, (1.8, 1.5, 0.55))]):
        mk_rock(f"c_ms_{i}", 1.0, m_ms, loc=(x, y, z), scale=sc, sculpt=0.22, freq=2.8, seed=11 + i, seg=12, ring=8)

    # Entrée de mine voûtée en bois massif + cavité sombre + rails de mine en fer !
    mk_cyl("c_hole", 1.75, 1.75, 2.2, m_dk, loc=(0, -1.65, 1.65), rot=(math.pi * 0.5, 0, 0), seg=16)
    for sx in (-1.85, 1.85):
        mk_box(f"c_post_{sx}", 0.42, 0.48, 3.25, m_wd, loc=(sx, -2.55, 1.62), bevel=0.05)
        mk_box(f"c_br_{sx}", 0.28, 0.32, 1.25, m_wd, loc=(sx * 0.72, -2.55, 2.75), rot=(0, -sx * 0.42, 0), bevel=0.03)
    mk_box("c_lintel", 4.55, 0.62, 0.52, m_wd, loc=(0, -2.55, 3.35), bevel=0.06)
    # Rails de mine & traverses sortant de la grotte
    for rx in (-0.65, 0.65):
        mk_box(f"c_rail_{rx}", 0.10, 4.4, 0.12, m_ir, loc=(rx, -3.5, 0.14), bevel=0.01)
    for ty in range(7):
        mk_box(f"c_tie_{ty}", 1.75, 0.22, 0.08, m_wd, loc=(0, -1.8 - ty * 0.62, 0.06), bevel=0.01)

    # Grappes de cristaux lumineux émeraude & cyan jaillissant des rochers + 2 lanternes de mineur
    crystals = [
        (-2.9, -2.2, 1.2, 0.32, 1.65, (0.25, -0.35, 0.2), m_cr1),
        (-3.3, -1.9, 1.0, 0.24, 1.25, (0.15, -0.55, 0.6), m_cr2),
        (2.8,  -2.3, 1.3, 0.34, 1.75, (0.2, 0.38, -0.2),  m_cr1),
        (3.3,  -1.8, 1.1, 0.24, 1.30, (-0.1, 0.52, -0.4), m_cr2),
        (-1.1, -1.8, 4.3, 0.28, 1.45, (-0.2, -0.25, 0.1), m_cr2),
        (1.3,  -1.7, 4.4, 0.26, 1.35, (-0.15, 0.28, -0.2), m_cr1),
    ]
    for i, (x, y, z, r, h, rot, m) in enumerate(crystals):
        mk_cone(f"c_cr_{i}", r, h, m, loc=(x, y, z), rot=rot, seg=6, smooth=False)
    for sx in (-1.92, 1.92):
        mk_cyl(f"c_lan_{sx}", 0.18, 0.14, 0.42, m_wm, loc=(sx, -2.92, 2.35), seg=6)

    export_uhq("cav.glb")


if __name__ == "__main__":
    build_guilde_aaa()
    build_dj_aaa()
    build_pvp_aaa()
    build_exp_aaa()
    build_cav_aaa()
    print("=== 5 BÂTIMENTS QG AAA RE-SCULPTÉS AVEC SUCCÈS ===")
