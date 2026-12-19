# Art pipeline

The game's art comes from the two source images in `art/source/`:

- `mockup.webp`: the full game screen. It becomes the background, with the dino, the stepping stones, the crown, the glowing path and every changing number removed so the game can draw its own.
- `dino-sheet.webp`: the T-rex sheet (idle, run, jump, landing, falling, hurt, victory, collect; six frames each). Each frame is cut out and packed into `dino.webp`.
- `LilitaOne-Regular.ttf`: the game's font (SIL Open Font License).

Requirements: Python 3 with `rembg`, `onnxruntime`, `opencv-python-headless`, `pillow`, `numpy` and `torch` 2.8 or older (newer versions dropped TorchScript loading). Background clean-up uses the LaMa inpainting model: download `big-lama.pt` from https://github.com/Sanster/models/releases/download/add_big_lama/big-lama.pt and point `LAMA_MODEL` at it (default `../models/big-lama.pt`).

From the repository root:

```sh
mkdir -p art/build
export PYTHONPATH=tools
python tools/cut_rows.py   # cut each animation row out of the sheet
python tools/frames.py     # split rows into frames -> art/build/dino_atlas.png + .json
python tools/sprites.py    # stepping stone (label painted out) and crown from the mockup
python tools/bg.py         # clean background -> art/build/bg.png
python tools/phone_bg.py   # taller phone background -> art/build/phone_bg.png
python tools/export.py     # write src/assets/* and public/favicon.webp
```

The first `rembg` run downloads its segmentation model (about 170 MB).
