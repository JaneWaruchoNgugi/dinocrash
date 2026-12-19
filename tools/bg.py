"""Clear the dino, the stepping stones, the crown, the glowing path and every changing
number off the mockup, so the game can draw its own. Writes art/build/bg.png."""
import numpy as np
import cv2
from PIL import Image
from rembg import remove, new_session
from lama import inpaint

im = np.array(Image.open('art/source/mockup.webp').convert('RGB'))
H, W = im.shape[:2]
s = new_session('isnet-general-use')

def cutout(box):
    x0, y0, x1, y1 = box
    a = np.array(remove(Image.fromarray(im[y0:y1, x0:x1]), session=s))[:, :, 3]
    m = np.zeros((H, W), np.uint8)
    m[y0:y1, x0:x1] = (a > 30) * 255
    return m

scene = np.zeros((H, W), np.uint8)
scene |= cutout((10, 470, 500, 830))                    # the dino
cv2.fillPoly(scene, [np.array([(0, 700), (60, 690), (130, 700), (200, 780), (280, 800), (260, 840), (0, 845)])], 255)  # dust cloud
cv2.rectangle(scene, (448, 735), (645, 842), 255, -1)   # 1.05x block
cv2.fillPoly(scene, [np.array([(622, 690), (680, 662), (855, 668), (862, 760), (800, 850), (700, 860), (628, 790)])], 255)  # 1.25x stone
cv2.fillPoly(scene, [np.array([(828, 610), (870, 582), (1012, 590), (1018, 690), (960, 735), (850, 730), (826, 680)])], 255)  # 1.50x stone
cv2.fillPoly(scene, [np.array([(1000, 545), (1030, 522), (1192, 525), (1205, 615), (1180, 660), (1010, 655)])], 255)  # 2.00x stone
cv2.ellipse(scene, (1098, 470), (110, 85), 0, 0, 360, 255, -1)  # crown and its glow
for a, b in [((240, 832), (470, 782)), ((600, 752), (700, 712)), ((790, 678), (870, 636)), ((960, 605), (1045, 572))]:
    cv2.line(scene, a, b, 255, 24)                      # glowing path
scene = cv2.dilate(scene, np.ones((15, 15), np.uint8))

hud = np.zeros((H, W), np.uint8)
for x0, y0, x1, y1 in [
    (742, 58, 990, 108),    # balance amount
    (185, 294, 350, 348),   # 0 / 15
    (118, 346, 410, 376),   # progress dots
    (575, 298, 760, 368),   # current multiplier
    (960, 298, 1145, 368),  # next reward
]:
    hud[y0:y1, x0:x1] = 255

# The selected 100 chip is orange: give it the plain green look of the 50 chip first.
chip50 = im[1030:1092, 615:762].copy()
im[1030:1092, 780:927] = chip50

def blend_rows(img, x0, y0, x1, y1, right_only=False):
    """Fill a box on a button whose colour only changes top to bottom: each row runs
    from the colour just left of the box to the colour just right of it."""
    r = img.astype(np.float32)
    t = np.linspace(0, 1, x1 - x0)[:, None]
    for y in range(y0, y1):
        R = r[y, x1 + 1:x1 + 6].mean(0)
        L = R if right_only else r[y, x0 - 6:x0 - 1].mean(0)
        r[y, x0:x1] = L * (1 - t) + R * t
    img[:] = np.clip(r, 0, 255).astype(np.uint8)

out = inpaint(im, scene | hud)
for box in [(325, 1040, 390, 1084), (490, 1040, 560, 1084), (650, 1040, 728, 1084), (812, 1040, 900, 1084),
            (470, 962, 760, 1024),   # bet amount
]:
    blend_rows(out, *box)
blend_rows(out, 166, 1203, 372, 1258, right_only=True)  # cash-out amount, next to the coins
Image.fromarray(out).save('art/build/bg.png')
Image.fromarray(scene | hud).save('art/build/bg_mask.png')
Image.fromarray(out).convert('RGB').save('art/build/bg_prev.jpg', quality=85)
