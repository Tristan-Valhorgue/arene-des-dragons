# -*- coding: utf-8 -*-
"""Materiaux proceduraux utilises UNIQUEMENT pour la cuisson des atlas.

Chaque materiau contient un noeud image nomme 'CIBLE' (non relie) : c'est
la cible de la cuisson. Les valeurs de couleur sont lineaires (Cycles).
Textures en coordonnees objet : continues par-dessus les coutures UV.
Attention a l'echelle : l'atlas fait ~80 texels par metre, donc motifs larges.
"""
import bpy


class Arbre:
    """Petit assistant pour cabler des noeuds sans se perdre dans les index."""

    def __init__(self, mat):
        self.nt = mat.node_tree
        self.n = self.nt.nodes
        self.l = self.nt.links

    def noeud(self, typ, **props):
        x = self.n.new(typ)
        for k, v in props.items():
            setattr(x, k, v)
        return x

    def lier(self, sortie, entree):
        self.l.new(sortie, entree)

    def val(self, sock, v):
        sock.default_value = v

    # --- briques -----------------------------------------------------------
    def coord(self, echelle=(1, 1, 1), deform=None, force=0.0):
        tc = self.noeud("ShaderNodeTexCoord")
        mp = self.noeud("ShaderNodeMapping")
        self.lier(tc.outputs["Object"], mp.inputs["Vector"])
        mp.inputs["Scale"].default_value = echelle
        out = mp.outputs["Vector"]
        if deform is not None:
            # deformation par un bruit : fissures organiques
            nz = self.bruit(out, deform, 2.0, 0.5)
            c = self.noeud("ShaderNodeVectorMath", operation='SCALE')
            self.lier(self.noeud_couleur(nz), c.inputs[0])
            c.inputs["Scale"].default_value = force
            a = self.noeud("ShaderNodeVectorMath", operation='ADD')
            self.lier(out, a.inputs[0]); self.lier(c.outputs[0], a.inputs[1])
            out = a.outputs[0]
        return out

    def noeud_couleur(self, nz):
        return nz.outputs["Color"]

    def bruit(self, vec, echelle, detail, rugo):
        nz = self.noeud("ShaderNodeTexNoise")
        self.lier(vec, nz.inputs["Vector"])
        nz.inputs["Scale"].default_value = echelle
        nz.inputs["Detail"].default_value = detail
        nz.inputs["Roughness"].default_value = rugo
        return nz

    def plage(self, sock, a, b, c=0.0, d=1.0):
        m = self.noeud("ShaderNodeMapRange", clamp=True)
        self.lier(sock, m.inputs["Value"])
        m.inputs["From Min"].default_value = a
        m.inputs["From Max"].default_value = b
        m.inputs["To Min"].default_value = c
        m.inputs["To Max"].default_value = d
        return m.outputs["Result"]

    def math(self, op, a, b=None):
        m = self.noeud("ShaderNodeMath", operation=op, use_clamp=False)
        for i, s in enumerate((a, b)):
            if s is None:
                continue
            if isinstance(s, (int, float)):
                m.inputs[i].default_value = s
            else:
                self.lier(s, m.inputs[i])
        return m.outputs[0]

    def rampe(self, sock, arrets):
        r = self.noeud("ShaderNodeValToRGB")
        self.lier(sock, r.inputs["Fac"])
        el = r.color_ramp.elements
        while len(el) > len(arrets):
            el.remove(el[-1])
        while len(el) < len(arrets):
            el.new(0.5)
        for e, (pos, col) in zip(el, arrets):
            e.position = pos
            e.color = (*col, 1.0)
        return r.outputs["Color"]

    def melange(self, fac, a, b):
        m = self.noeud("ShaderNodeMix", data_type='RGBA', clamp_factor=True)
        ins = {s.identifier: s for s in m.inputs}
        for sock, v in ((ins["Factor_Float"], fac), (ins["A_Color"], a), (ins["B_Color"], b)):
            if isinstance(v, (int, float)):
                sock.default_value = v
            elif isinstance(v, tuple):
                sock.default_value = (*v, 1.0)
            else:
                self.lier(v, sock)
        return {s.identifier: s for s in m.outputs}["Result_Color"]

    def multiplier_couleur(self, col, fac):
        return self.melange(1.0, col, col) if fac is None else self._mul(col, fac)

    def _mul(self, col, fac):
        m = self.noeud("ShaderNodeMix", data_type='RGBA', blend_type='MULTIPLY',
                       clamp_factor=True)
        ins = {s.identifier: s for s in m.inputs}
        ins["Factor_Float"].default_value = 1.0
        self.lier(col, ins["A_Color"])
        if isinstance(fac, (int, float)):
            ins["B_Color"].default_value = (fac, fac, fac, 1)
        else:
            self.lier(fac, ins["B_Color"])
        return {s.identifier: s for s in m.outputs}["Result_Color"]

    def ao(self, distance):
        a = self.noeud("ShaderNodeAmbientOcclusion", samples=16)
        a.inputs["Distance"].default_value = distance
        return a.outputs["AO"]

    def haut(self):
        """1 sur les faces tournees vers le ciel, 0 sur les flancs."""
        g = self.noeud("ShaderNodeNewGeometry")
        s = self.noeud("ShaderNodeSeparateXYZ")
        self.lier(g.outputs["Normal"], s.inputs[0])
        return self.plage(s.outputs["Z"], 0.55, 0.9)

    def hauteur(self):
        tc = self.noeud("ShaderNodeTexCoord")
        s = self.noeud("ShaderNodeSeparateXYZ")
        self.lier(tc.outputs["Object"], s.inputs[0])
        return s.outputs["Z"]

    def fissures(self, vec, echelle, largeur):
        """1 sur les lignes de fissure (bord de cellules de Voronoi)."""
        v = self.noeud("ShaderNodeTexVoronoi", feature='DISTANCE_TO_EDGE')
        self.lier(vec, v.inputs["Vector"])
        v.inputs["Scale"].default_value = echelle
        return self.plage(v.outputs["Distance"], largeur * 0.55, largeur, 1.0, 0.0)

    def sortie(self, couleur, emission):
        p = self.n["Principled BSDF"]
        self.lier(couleur, p.inputs["Base Color"])
        if emission is not None:
            self.lier(emission, p.inputs["Emission Color"])
        p.inputs["Emission Strength"].default_value = 1.0
        p.inputs["Roughness"].default_value = 0.85
        cible = self.noeud("ShaderNodeTexImage")
        cible.name = "CIBLE"


def _nouveau(nom):
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    return m, Arbre(m)


LAVE_SOMBRE = (0.30, 0.045, 0.006)
LAVE = (1.0, 0.28, 0.025)
LAVE_CLAIRE = (1.0, 0.62, 0.16)


def pierre(nom, clair, lave_seuil, lave_haut, taille=False):
    """Basalte / pierre taillee : gris brun sombre, cendre sur le dessus,
    fissures noires, fissures de lave pres du sol."""
    m, a = _nouveau(nom)
    vec = a.coord(deform=1.3, force=0.18)
    grand = a.bruit(vec, 0.9, 4.0, 0.55).outputs["Fac"]
    fin = a.bruit(vec, 7.0, 3.0, 0.6).outputs["Fac"]
    v = a.math('ADD', a.math('MULTIPLY', grand, 0.75), a.math('MULTIPLY', fin, 0.35))
    v = a.plage(v, 0.38, 0.82)
    k = clair
    col = a.rampe(v, [
        (0.0, (0.030 * k, 0.026 * k, 0.024 * k)),
        (0.45, (0.070 * k, 0.060 * k, 0.052 * k)),
        (0.8, (0.115 * k, 0.098 * k, 0.083 * k)),
        (1.0, (0.150 * k, 0.128 * k, 0.108 * k)),
    ])
    # taches de rouille / roche chauffee
    rouille = a.plage(a.bruit(vec, 2.2, 2.0, 0.5).outputs["Fac"], 0.62, 0.72)
    col = a.melange(a.math('MULTIPLY', rouille, 0.45), col, (0.16 * k, 0.075 * k, 0.04 * k))
    # cendre claire sur les surfaces horizontales
    col = a.melange(a.math('MULTIPLY', a.haut(), 0.55), col, (0.21, 0.19, 0.17))
    # fissures sombres
    fis = a.fissures(vec, 1.15 if not taille else 0.9, 0.075)
    zone = a.plage(a.bruit(vec, 0.55, 1.0, 0.5).outputs["Fac"], 0.47, 0.5)
    fis = a.math('MULTIPLY', fis, zone)
    col = a.melange(a.math('MULTIPLY', fis, 0.85), col, (0.012, 0.009, 0.008))
    # lave dans une partie des fissures, surtout en bas
    bas = a.plage(a.hauteur(), lave_haut * 0.55, lave_haut, 1.0, 0.0)
    choix = a.plage(a.bruit(vec, 0.8, 1.0, 0.5).outputs["Fac"], lave_seuil, lave_seuil + 0.02)
    lave = a.math('MULTIPLY', a.math('MULTIPLY', fis, bas), choix)
    col = a.melange(lave, col, LAVE_SOMBRE)
    emis = a.melange(lave, (0, 0, 0), LAVE)
    # occlusion : creux et pied plus sombres
    col = a._mul(col, a.plage(a.ao(0.6), 0.0, 1.0, 0.35, 1.0))
    a.sortie(col, emis)
    return m


def bois():
    """Bois calcine : charbon fendille en ecailles, braises au pied."""
    m, a = _nouveau("src_bois")
    vec = a.coord(echelle=(5.0, 5.0, 1.3), deform=2.0, force=0.12)
    v = a.bruit(vec, 1.4, 5.0, 0.6).outputs["Fac"]
    v = a.plage(v, 0.35, 0.75)
    col = a.rampe(v, [
        (0.0, (0.028, 0.022, 0.018)),
        (0.5, (0.068, 0.049, 0.036)),
        (1.0, (0.13, 0.09, 0.062)),
    ])
    ecailles = a.fissures(a.coord(echelle=(3.2, 3.2, 1.6)), 2.2, 0.11)
    col = a.melange(a.math('MULTIPLY', ecailles, 0.9), col, (0.008, 0.006, 0.005))
    col = a.melange(a.math('MULTIPLY', a.haut(), 0.35), col, (0.15, 0.135, 0.12))
    bas = a.plage(a.hauteur(), 0.05, 0.4, 1.0, 0.0)
    choix = a.plage(a.bruit(vec, 0.7, 1.0, 0.5).outputs["Fac"], 0.56, 0.58)
    braise = a.math('MULTIPLY', a.math('MULTIPLY', ecailles, bas), choix)
    col = a.melange(a.math('MULTIPLY', braise, 0.6), col, LAVE_SOMBRE)
    emis = a.melange(a.math('MULTIPLY', braise, 0.6), (0, 0, 0), LAVE)
    col = a._mul(col, a.plage(a.ao(0.5), 0.0, 1.0, 0.45, 1.0))
    a.sortie(col, emis)
    return m


def lave():
    """Faces internes des roches fendues : coeur incandescent."""
    m, a = _nouveau("src_lave")
    vec = a.coord()
    v = a.bruit(vec, 4.0, 3.0, 0.6).outputs["Fac"]
    e = a.rampe(a.plage(v, 0.35, 0.7), [(0.0, (0.75, 0.13, 0.01)), (0.5, LAVE), (1.0, LAVE_CLAIRE)])
    col = a.rampe(a.plage(v, 0.35, 0.7), [(0.0, (0.15, 0.025, 0.004)), (1.0, LAVE_SOMBRE)])
    a.sortie(col, e)
    return m


def creer():
    return {
        "basalte": pierre("src_basalte", 1.6, 0.55, 0.55),
        "pilier": pierre("src_pilier", 1.9, 0.55, 1.0, taille=True),
        "roche": pierre("src_roche", 1.7, 0.6, 1.2),
        "bois": bois(),
        "lave": lave(),
    }
