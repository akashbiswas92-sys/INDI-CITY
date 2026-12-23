"""Two sheets, 3 x 3 people: bodies and heads. The alpha says what a spot is: 0 as painted, 128 skin, 255 cloth;
   skin and cloth are stored as light and shade only (128 = plain), the game gives them their colour."""
import json, os, sys, glob
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
D = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); P = HERE + "/../../assets/people/"; S = 1024; C = 341
body = np.zeros((S, S, 4), np.uint8); head = np.zeros((S, S, 4), np.uint8)
FACE = [(175, 100), (205, 75), (265, 60), (330, 78), (350, 108), (358, 150), (375, 155), (405, 160), (402, 205), (512, 245), (512, 330), (430, 330), (400, 345), (265, 440), (120, 345), (0, 330), (0, 240), (100, 208), (105, 160), (140, 155), (165, 165)]
def lum(a): return a @ np.array([0.3, 0.55, 0.15])
def grow(im, ok, n=10):
    """spread the paint past the seams"""
    for _ in range(n):
        acc = np.zeros_like(im, float); w = np.zeros(ok.shape)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)): s = np.roll(ok, (dy, dx), (0, 1)); acc += np.roll(im, (dy, dx), (0, 1)) * s[..., None]; w += s
        f = (~ok) & (w > 0); im[f] = (acc[f] / w[f][:, None]); ok = ok | f
    return im
for f in glob.glob(D + "/map_*.json"):
    m = json.load(open(f)); name = os.path.basename(f)[4:-5]; cx, cy = m["cell"] % 3, m["cell"] // 3; B = np.asarray(Image.open(P + m["src"] + "/body.jpg").convert("RGB").resize((S, S)), float); Hd = np.asarray(Image.open(P + m["src"] + "/head.jpg").convert("RGB").resize((S, S)), float)
    regs = ["trunk", "arm", "hand", "leg", "foot"]; R = Image.new("L", (S, S), 0); dr = ImageDraw.Draw(R); hc = Image.new("L", (S, S), 0); dh = ImageDraw.Draw(hc)
    for t, h, r in zip(m["tri"], m["head"], m["reg"]):
        p = [(u * S, (1 - v) * S) for u, v in t]
        if h: dh.polygon(p, fill=255, outline=255)
        else: dr.polygon(p, fill=regs.index(r) + 1, outline=regs.index(r) + 1)
    R = np.asarray(R); L = lum(B); r, g, b = B[..., 0], B[..., 1], B[..., 2]; fleshy = (r > 105) & (r - b > 34) & (r > g * 1.12) & (g > b * 1.0); fleshy = np.asarray(Image.fromarray((fleshy * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(9))) > 127
    out = np.zeros((S, S, 4)); out[..., :3] = B; skin = (R == 3) | ((R == 2) & fleshy) | ((R == 1) & fleshy & (name in ("saree", "tee", "shirt"))); cloth = ((R == 1) | (R == 2) | (R == 4)) & ~skin
    if name == "polo": skin |= (R == 4) & fleshy & (r > g * 1.27); cloth &= ~skin
    for k in (1, 2, 4):
        q = cloth & (R == k)
        if q.sum(): out[q, :3] = np.clip(L[q] / np.median(L[q]), 0.35, 1.6)[:, None] * 128 * 0.95
    if skin.sum(): md = np.median(B[skin], 0); out[skin, :3] = np.clip(B[skin] / md, 0.3, 1.7) * 128
    out[skin, 3] = 128; out[cloth, 3] = 255; out = grow(out, R > 0); w = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).resize((C, C), Image.BOX); body[cy * C:cy * C + C, cx * C:cx * C + C] = np.asarray(w)
    # heads
    ok = np.asarray(hc) > 0; r, g, b = Hd[..., 0], Hd[..., 1], Hd[..., 2]; yy, xx = np.mgrid[0:S, 0:S] / S; out = np.zeros((S, S, 4)); out[..., :3] = Hd; low = (yy > 0.62) & ((xx < 0.38) | (yy > 0.86)); L = lum(Hd)
    if name in ("saree", "kurti"):
        fm = Image.new("L", (512, 512), 0); ImageDraw.Draw(fm).polygon(FACE, fill=255); fm = np.asarray(fm.resize((S, S)).filter(ImageFilter.GaussianBlur(9)), float) / 255; sk = (fm > 0.5) & ~low; hair = ~sk & ~low; out[hair, :3] = (L[hair] / 255 * np.array([[62], [48], [42]])).T; feather = sk & (fm < 0.97)
    elif name == "tee": sk = ~low & (r > 105) & (r > b * 1.25); hair = ~sk; feather = np.zeros_like(sk)
    else: sk = ~low & (r > 78) & (r > b * 1.18); sk = np.asarray(Image.fromarray((sk * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(7))) > 127; feather = np.zeros_like(sk)
    face = sk & (yy > 0.15) & (yy < 0.42) & (abs(xx - 0.5) < 0.18); md = np.median(Hd[face], 0); out[sk, :3] = np.clip(Hd[sk] / md, 0.12, 1.6) * 128
    if feather.any(): out[feather, :3] *= (0.25 + 0.75 * ((fm[feather] - 0.5) / 0.47))[:, None]
    out[sk, 3] = 128
    cl = np.zeros_like(sk)
    if name == "guard": cl = (b > r * 1.05) & ~((yy > 0.62) & (xx < 0.115))
    if name == "girl": cl = ~low & (r > b * 1.1) & (b > g * 1.12); cl |= ~low & ~sk
    if cl.any(): out[cl, :3] = np.clip(L[cl] / np.median(L[cl]), 0.3, 1.6)[:, None] * 128; out[cl, 3] = 255
    out = grow(out, ok); head[cy * C:cy * C + C, cx * C:cx * C + C] = np.asarray(Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).resize((C, C), Image.BOX))
for n, a in (("body", body), ("head", head)): q = HERE + "/../../assets/city/people-" + n + ".webp"; Image.fromarray(a).save(q, quality=86, alpha_quality=90, exact=True, method=6); print(n, os.path.getsize(q) >> 10, "KB")
