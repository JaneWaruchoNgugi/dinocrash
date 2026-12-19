"""Cut each animation row of the sprite sheet out of its background with rembg."""
import numpy as np
from PIL import Image
from rembg import remove, new_session

s = new_session('isnet-general-use')
sheet = Image.open('art/source/dino-sheet.webp').convert('RGB')
# (name, x0, y0, x1, y1): the strip of six frames under each label
ROWS = [
    ('idle', 0, 65, 768, 235), ('run', 768, 65, 1536, 235),
    ('jump', 0, 300, 768, 480), ('land', 768, 300, 1536, 480),
    ('fall', 0, 535, 768, 725), ('hurt', 768, 545, 1536, 725),
    ('victory', 0, 790, 768, 1010), ('collect', 768, 795, 1536, 1010),
]
for name, *b in ROWS:
    c = sheet.crop(b)
    r = remove(c, session=s)
    r.save(f'art/build/row_{name}.png')
    a = np.array(r)[:, :, 3]
    cols = (a > 60).sum(0)
    gaps = [i for i in range(1, len(cols)) if (cols[i] == 0) != (cols[i - 1] == 0)]
    print(name, gaps)
