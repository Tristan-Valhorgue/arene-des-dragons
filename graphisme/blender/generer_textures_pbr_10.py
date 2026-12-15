# -*- coding: utf-8 -*-
"""Génère 7 ensembles de textures PBR 1024×1024 (Albedo, Normal Map, Roughness)
pour donner ×10 plus de micro-détails visuels aux 10 ennemis Blender sans exploser la VRAM mobile.
"""
import os, numpy as np
from PIL import Image

TEX_DIR = r"c:\Users\T\Documents\qg\arene-des-dragons\graphisme\blender\tex_pbr_10"
os.makedirs(TEX_DIR, exist_ok=True)
S = 1024

def value_noise(w, h, scale_x, scale_y, seed=0):
    rng = np.random.default_rng(seed)
    gx, gy = max(2, int(w // scale_x)), max(2, int(h // scale_y))
    grid = rng.random((gy, gx), dtype=np.float32)
    img = Image.fromarray((grid * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)
    return np.asarray(img, dtype=np.float32) / 255.0

def fbm2d(w, h, base_x, base_y, octaves=4, seed=0):
    out = np.zeros((h, w), dtype=np.float32)
    amp, norm = 1.0, 0.0
    for i in range(octaves):
        out += value_noise(w, h, max(2, base_x >> i), max(2, base_y >> i), seed + i * 31) * amp
        norm += amp
        amp *= 0.5
    return out / norm

def height_to_normal(hmap, strength=4.5):
    dx = np.roll(hmap, -1, axis=1) - np.roll(hmap, 1, axis=1)
    dy = np.roll(hmap, -1, axis=0) - np.roll(hmap, 1, axis=0)
    nx = -dx * strength
    ny = -dy * strength
    nz = np.ones_like(hmap)
    l = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    rgb = np.stack([(nx / l * 0.5 + 0.5), (ny / l * 0.5 + 0.5), (nz / l * 0.5 + 0.5)], axis=-1)
    return (np.clip(rgb, 0, 1) * 255).astype(np.uint8)

def save_pbr(name, albedo_rgb, hmap, rough_f, n_strength=5.0):
    Image.fromarray(np.clip(albedo_rgb * 255, 0, 255).astype(np.uint8)).save(os.path.join(TEX_DIR, f"{name}_col.png"))
    Image.fromarray(height_to_normal(hmap, n_strength)).save(os.path.join(TEX_DIR, f"{name}_nrm.png"))
    Image.fromarray((np.clip(rough_f, 0.05, 0.98) * 255).astype(np.uint8)).save(os.path.join(TEX_DIR, f"{name}_rgh.png"))
    print(f"[TEX OK] {name} (1024x1024 col/nrm/rgh)")

# 1. Snow Fur (vertical layered directional strands)
h_fur = fbm2d(S, S, 64, 16, 4, 10) * 0.55 + fbm2d(S, S, 16, 4, 3, 20) * 0.45
col_fur = np.stack([0.82 + 0.16 * h_fur, 0.87 + 0.12 * h_fur, 0.93 + 0.07 * h_fur], axis=-1)
save_pbr("fur", col_fur, h_fur, 0.92 - 0.15 * h_fur, 7.5)

# 2. Ogre / Beast Skin (organic pores, mottled creases, subtle veins)
h_skin = fbm2d(S, S, 96, 96, 5, 30) * 0.6 + fbm2d(S, S, 16, 16, 3, 40) * 0.4
col_skin = np.stack([0.84 + 0.16 * h_skin, 0.82 + 0.16 * h_skin, 0.78 + 0.18 * h_skin], axis=-1)
save_pbr("skin", col_skin, h_skin, 0.78 - 0.16 * h_skin, 5.5)

# 3. Ancient Bark & Wood (deep vertical grooves)
h_wood = fbm2d(S, S, 128, 18, 5, 50) * 0.7 + np.abs(fbm2d(S, S, 32, 6, 3, 60) - 0.5) * 0.6
col_wood = np.stack([0.70 + 0.30 * h_wood, 0.64 + 0.32 * h_wood, 0.56 + 0.30 * h_wood], axis=-1)
save_pbr("wood", col_wood, h_wood, 0.92 - 0.18 * h_wood, 9.0)

# 4. Craggy Mossy Granite Stone (sharp Voronoi-like cracks & mineral grain)
n1 = fbm2d(S, S, 96, 96, 5, 70)
cracks = np.abs(fbm2d(S, S, 64, 64, 4, 80) - 0.5) * 2.0
h_stone = np.clip(n1 * 0.55 + np.power(cracks, 0.65) * 0.45, 0, 1)
col_stone = np.stack([0.65 + 0.35 * h_stone, 0.68 + 0.32 * h_stone, 0.62 + 0.34 * h_stone], axis=-1)
save_pbr("stone", col_stone, h_stone, 0.94 - 0.22 * h_stone, 10.0)

# 5. Glacier Ice Crystal (fractured crystalline planes + glossy specular)
h_ice = np.abs(fbm2d(S, S, 80, 80, 4, 90) - 0.5) * 1.6 + fbm2d(S, S, 24, 24, 3, 100) * 0.3
h_ice = np.clip(h_ice, 0, 1)
col_ice = np.stack([0.74 + 0.26 * h_ice, 0.88 + 0.12 * h_ice, 0.96 + 0.04 * h_ice], axis=-1)
save_pbr("ice", col_ice, h_ice, 0.10 + 0.22 * (1.0 - h_ice), 8.0)

# 6. Woven Cloth & Leather (fine crosshatch weave + wrinkles)
yy, xx = np.mgrid[0:S, 0:S]
weave = (np.sin(xx * 0.7) * 0.5 + 0.5) * 0.5 + (np.sin(yy * 0.7) * 0.5 + 0.5) * 0.5
h_cloth = fbm2d(S, S, 96, 48, 4, 110) * 0.72 + weave * 0.28
col_cloth = np.stack([0.78 + 0.22 * h_cloth, 0.78 + 0.22 * h_cloth, 0.78 + 0.22 * h_cloth], axis=-1)
save_pbr("cloth", col_cloth, h_cloth, 0.88 - 0.14 * h_cloth, 6.0)

# 7. Hammered Forged Steel & Obsidian (micro-dents & fine scratches)
h_metal = fbm2d(S, S, 64, 64, 4, 120) * 0.6 + fbm2d(S, S, 16, 48, 3, 130) * 0.4
col_metal = np.stack([0.82 + 0.18 * h_metal, 0.84 + 0.16 * h_metal, 0.88 + 0.12 * h_metal], axis=-1)
save_pbr("metal", col_metal, h_metal, 0.16 + 0.28 * (1.0 - h_metal), 6.5)

print("ALL 7 PBR 1024x1024 TEXTURE SETS GENERATED!")
