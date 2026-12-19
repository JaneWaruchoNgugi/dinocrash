"""Cut the stepping stone and the crown out of the mockup, and clear the number off the stone."""
import numpy as np
import cv2
from PIL import Image
from rembg import remove, new_session
from lama import inpaint

s = new_session('isnet-general-use')
im = Image.open('art/source/mockup.webp').convert('RGB')

def cut(box, name):
    r = np.array(remove(im.crop(box), session=s))
    a = r[:, :, 3]
    k, lab, st, _ = cv2.connectedComponentsWithStats((a > 100).astype(np.uint8), 8)
    big = 1 + np.argmax(st[1:, cv2.CC_STAT_AREA])
    keep = cv2.dilate((lab == big).astype(np.uint8), np.ones((7, 7), np.uint8))
    r[:, :, 3] = np.where(keep > 0, a, 0)
    Image.fromarray(r).save(f'art/build/{name}_raw.png')
    return r

stone = cut((620, 660, 870, 860), 'stone')
crown = cut((1020, 400, 1180, 540), 'crown')

# The stone's face says 1.25x: paint it out so the game can write any multiplier there.
rgb = np.ascontiguousarray(stone[:, :, :3])
m = np.zeros(rgb.shape[:2], np.uint8)
cv2.rectangle(m, (68, 20), (205, 78), 255, -1)  # text on the face (crop coordinates)
cv2.line(m, (-5, 95), (72, 56), 255, 18)  # the glowing path line
stone[:, :, 3] = np.where(cv2.line(np.zeros_like(m), (-5, 95), (40, 74), 255, 22) > 0, 0, stone[:, :, 3])
stone[:, :, :3] = inpaint(rgb, m)
Image.fromarray(stone).save('art/build/stone.png')
Image.fromarray(crown).save('art/build/crown.png')
for n, r in [('stone', stone), ('crown', crown)]:
    p = Image.new('RGBA', (r.shape[1], r.shape[0]), (255, 0, 255, 255))
    p.alpha_composite(Image.fromarray(r))
    p.convert('RGB').save(f'art/build/{n}_prev.png')
