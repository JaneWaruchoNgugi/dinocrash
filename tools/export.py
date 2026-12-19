"""Write the game's images (WebP) into src/assets and the favicon into public/."""
import json
import shutil
from PIL import Image

def webp(src, dst, q=86, size=None):
    im = Image.open(src)
    if size:
        im = im.resize(size, Image.LANCZOS)
    im.save(dst, 'WEBP', quality=q, method=6)

webp('art/build/bg.png', 'src/assets/background.webp', 84)
webp('art/build/phone_bg.png', 'src/assets/phone-bg.webp', 84)
webp('art/build/stone.png', 'src/assets/stone.webp', 90)
webp('art/build/crown.png', 'src/assets/crown.webp', 90)
webp('art/build/dino_atlas.png', 'src/assets/dino.webp', 88)
shutil.copy('art/build/dino_atlas.json', 'src/assets/dino.json')
shutil.copy('art/source/LilitaOne-Regular.ttf', 'src/assets/LilitaOne-Regular.ttf')
# Favicon: the first idle frame's head.
meta = json.load(open('art/build/dino_atlas.json'))
cw, ch = meta['cell']
Image.open('art/build/dino_atlas.png').crop((cw // 2 - 20, 0, cw // 2 + 110, 130)).save('public/favicon.webp', 'WEBP', quality=90)
