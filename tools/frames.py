"""Split each cut-out row into six frames and pack them into one atlas (art/build/dino_atlas.png + .json)."""
import json
import cv2
import numpy as np
from PIL import Image

NAMES = ['idle', 'run', 'jump', 'land', 'fall', 'hurt', 'victory', 'collect']
CW, CH = 240, 250  # atlas cell
FOOT = 12          # gap between the feet and the bottom of a cell

def split(a):
    """The solid part of each dino (alpha > 128) is its own piece; every softer or
    smaller pixel (dust, coins, edges) goes to whichever body is nearest."""
    k, lab, st, cen = cv2.connectedComponentsWithStats((a > 128).astype(np.uint8), 8)
    bodies = sorted((i for i in range(1, k) if st[i, cv2.CC_STAT_AREA] > 3000), key=lambda i: cen[i][0])
    seeds = np.zeros(a.shape, np.uint8)
    for i in bodies:
        seeds[lab == i] = 1
    # Label of the nearest body pixel for every pixel.
    _, near = cv2.distanceTransformWithLabels(1 - seeds, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    ys, xs = np.nonzero(seeds)
    owner_of_seed = np.zeros(near.max() + 1, np.int32)
    owner_of_seed[near[ys, xs]] = lab[ys, xs]
    owner = owner_of_seed[near]
    soft = a > 25
    return [((owner == i) & soft).astype(np.uint8) for i in bodies]

meta = {'cell': [CW, CH], 'foot': FOOT, 'anims': {}}
atlas = np.zeros((CH * len(NAMES), CW * 6, 4), np.uint8)
for ri, name in enumerate(NAMES):
    rgba = np.array(Image.open(f'art/build/row_{name}.png'))
    masks = split(rgba[:, :, 3])
    frames = []
    for m in masks:
        f = rgba.copy()
        f[:, :, 3] = np.where(cv2.dilate(m, np.ones((3, 3), np.uint8)) > 0, f[:, :, 3], 0)
        ys, xs = np.nonzero(f[:, :, 3] > 20)
        frames.append(f[ys.min():ys.max() + 1, xs.min():xs.max() + 1] if len(xs) else None)
    # One scale per row, so nothing jumps in size between frames.
    hmax = max(fr.shape[0] for fr in frames if fr is not None)
    wmax = max(fr.shape[1] for fr in frames if fr is not None)
    sc = min(1, (CH - FOOT - 4) / hmax, (CW - 4) / wmax)
    count = 0
    for ci, fr in enumerate(frames):
        if fr is None or (fr[:, :, 3] > 100).sum() < 3000:
            continue
        if sc < 1:
            fr = np.array(Image.fromarray(fr).resize((round(fr.shape[1] * sc), round(fr.shape[0] * sc)), Image.LANCZOS))
        hh, ww = fr.shape[:2]
        oy = CH - FOOT - hh
        ox = (CW - ww) // 2
        cell = atlas[ri * CH + oy: ri * CH + oy + hh, count * CW + ox: count * CW + ox + ww]
        cell[:] = fr
        count += 1
    meta['anims'][name] = {'row': ri, 'frames': count}
    print(name, count, round(sc, 3))

Image.fromarray(atlas).save('art/build/dino_atlas.png')
json.dump(meta, open('art/build/dino_atlas.json', 'w'))
prev = Image.new('RGBA', (atlas.shape[1], atlas.shape[0]), (60, 140, 60, 255))
prev.alpha_composite(Image.fromarray(atlas))
prev.convert('RGB').save('art/build/atlas_prev.jpg')
