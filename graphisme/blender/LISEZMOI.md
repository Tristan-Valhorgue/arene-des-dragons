# Kits de décor 3D (Blender → jeu)

Un kit par monde : `models/<monde>.glb`, fabriqué sans ouvrir Blender par
`graphisme/blender/kit_<monde>.py`. Le jeu les lit avec un petit lecteur maison
(dans `decors.js`, pas de GLTFLoader) : **le format ci-dessous est un contrat**,
tout écart casse l'affichage.

Mondes : `volcan` (fait le 10/12, modèle à suivre), `glacier`, `foret`, `cieux`,
`nuit`, `plage`, `hub`.

## Lancer

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python graphisme\blender\kit_<monde>.py
```

Blender 5.3 : l'API Python a changé depuis les versions 3.x / 4.x ; en cas
d'erreur, interroger l'API depuis Blender (`dir()`, `bl_rna.properties`) au lieu
de deviner. Aucun module à télécharger, uniquement ce que Blender fournit.

## Contrat du fichier `models/<monde>.glb`

- GLB sans extension, **sans compression Draco / meshopt**, 700 Ko au plus.
- 6 à 9 objets, un nœud par objet, nommés en minuscules sans accent :
  `<type>_<a|b|c>` (ex. `basalte_a`, `pilier_b`, `roche_c`).
- Chaque objet : un seul maillage, une seule primitive, attributs `POSITION`,
  `NORMAL`, `TEXCOORD_0` (flottants), indices sur 16 bits, données non entrelacées.
- Origine de chaque objet : **centre de sa base, posé sur le sol** (Y = 0 dans le
  fichier, Y vers le haut, 1 unité = 1 mètre). Le nœud ne porte qu'une
  `translation` (objets rangés en ligne, 4,5 m d'écart) : pas de rotation ni
  d'échelle sur le nœud (les appliquer dans la géométrie).
- **Une seule matière pour tout le kit** : texture de couleur 1024 × 1024 et
  texture de lueur 512 × 512 (noire là où rien ne brille ; toujours présente),
  toutes deux en JPEG dans le fichier ; rugosité 0,85, métal 0, facteur de lueur 1.
- Triangles : 14 000 au plus pour le kit. Les objets posés en nombre autour de
  l'arène (arbres, rochers, cristaux, pics) : **1 200 au plus chacun** ; les
  autres : 1 500 au plus. Ombrage propre (arêtes vives marquées), pas de faces
  internes, normales vers l'extérieur.

## Fichiers

- `kit_volcan.py`, `formes.py`, `matieres.py`, `apercu_volcan.py` : le kit du
  volcan. **Ne pas les modifier et ne pas relancer `kit_volcan.py`** (il réécrit
  `models/volcan.glb`, utilisé par le jeu). On peut importer leurs fonctions ;
  pour en changer une, la recopier dans son propre fichier.
- Un nouveau monde écrit seulement : `kit_<monde>.py` (+ `formes_<monde>.py` si
  besoin), `models/<monde>.glb`, et ses aperçus dans `essais/blender/<monde>/`
  (planche de tous les objets 1600 × 900, gros plans, les deux textures en PNG,
  `stats_glb.txt`). Les aperçus se font sur le GLB **relu dans une scène vide**.

## Style

Références : les décors peints du monde (`qg/img_dragon/decors/<monde>-fond.jpeg`
et `<monde>-sol.jpeg`) et ce que le jeu dessine déjà pour ce monde (bloc
`if(name==='<monde>')` de `buildEnv` dans `index.html`). Formes simples et
lisibles de loin, silhouettes marquées, couleurs du décor peint.
