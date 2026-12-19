"""Phone background (portrait). Keeps the HUD panels at the top and the controls at the
bottom at full size, enlarges the scene between them by 1.4x (cropping its sides), and
grows open sky above it with LaMa. Writes art/build/phone_bg.png.
The game maps scene points with the same numbers (see PHONE_MAP in src/game/config.ts)."""
import numpy as np
from PIL import Image
from lama import inpaint

TOP, CUT = 392, 912   # scene band in the wide art
K, X0 = 1.4, 200      # enlargement and the wide-art x at the phone's left edge
H = 1800
bg = np.array(Image.open('art/build/bg.png').convert('RGB'))
W = bg.shape[1]
band = np.array(Image.fromarray(bg[TOP:CUT]).resize((round(W * K), round((CUT - TOP) * K)), Image.LANCZOS))
band = band[:, round(X0 * K):round(X0 * K) + W]
bottom = bg[CUT:]
gap = H - TOP - band.shape[0] - bottom.shape[0]
out = np.zeros((H, W, 3), np.uint8)
out[:TOP] = bg[:TOP]
out[TOP + gap:TOP + gap + band.shape[0]] = band
out[H - bottom.shape[0]:] = bottom
# Open sky: deep blue at the top fading into the band's own sky colours at the bottom.
import cv2
edge = cv2.GaussianBlur(band[:6].mean(0, keepdims=True).astype(np.float32), (0, 0), sigmaX=40)[0]
# Where trees reach the top edge, fade to pale sky instead of a green column.
green = np.clip((edge[:, 1] - edge[:, 2]) / 30 + 0.5, 0, 1)[:, None]
edge = edge * (1 - green) + np.array([170, 210, 245], np.float32) * green
edge = cv2.GaussianBlur(edge[None], (0, 0), sigmaX=30)[0]
deep = np.array([40, 120, 222], np.float32)
t = np.linspace(0, 1, gap)[:, None, None] ** 1.6
sky = deep * (1 - t) + edge[None] * t
# Soft cloud banks from smoothed noise.
rng = np.random.default_rng(7)
n = cv2.resize(rng.random((gap // 40 + 2, W // 60 + 2)).astype(np.float32), (W, gap), interpolation=cv2.INTER_CUBIC)
n = cv2.GaussianBlur(n, (0, 0), 18)
cloud = np.clip((n - 0.55) * 3.2, 0, 1)[..., None] * np.sin(np.linspace(0.2, 3.0, gap))[:, None, None]
sky = sky * (1 - cloud * 0.8) + np.array([250, 252, 255], np.float32) * cloud * 0.8
out[TOP:TOP + gap] = np.clip(sky, 0, 255).astype(np.uint8)
mask = np.zeros((H, W), np.uint8)
mask[TOP:TOP + 26] = 255                     # join under the HUD panels
mask[TOP + gap - 20:TOP + gap + 14] = 255    # join with the scene
seam = H - bottom.shape[0]
mask[seam - 18:seam + 18, :258] = 255   # blend the join beside the bet panel
mask[seam - 18:seam + 18, 952:] = 255
res = inpaint(out, mask)
Image.fromarray(res).save('art/build/phone_bg.png')
print('gap', gap, 'band', band.shape)
