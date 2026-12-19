"""Inpaint with LaMa (big-lama.pt, TorchScript, from github.com/Sanster/models). Path in LAMA_MODEL."""
import os
import numpy as np
import torch

_model = None

def inpaint(img, mask):
    """img: HxWx3 uint8 RGB, mask: HxW (nonzero = fill). Returns HxWx3 uint8."""
    global _model
    if _model is None:
        _model = torch.jit.load(os.environ.get('LAMA_MODEL', '../models/big-lama.pt'), map_location='cpu').eval()
    h, w = mask.shape
    ph, pw = (8 - h % 8) % 8, (8 - w % 8) % 8
    im = np.pad(img, ((0, ph), (0, pw), (0, 0)), mode='reflect')
    m = np.pad((mask > 0).astype(np.float32), ((0, ph), (0, pw)))
    t = torch.from_numpy(im).permute(2, 0, 1)[None].float() / 255
    tm = torch.from_numpy(m)[None, None]
    with torch.no_grad():
        out = _model(t, tm)[0].permute(1, 2, 0).numpy()
    out = np.clip(out * 255, 0, 255).astype(np.uint8)[:h, :w]
    keep = (mask > 0)[..., None]
    return np.where(keep, out, img)
