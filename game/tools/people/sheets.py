"""Two sheets for the street people.
   people-body.webp, 3 x 3 bodies: red = light and shade (128 = plain), green = skin, blue = upper cloth; what is neither
   is lower cloth. The old clothes are not kept: every spot of the sheet knows where on the body it lies, so collars,
   button strips, sleeves, waists and sandals are drawn by measure, and only soft folds remain of the old picture.
   people-head.webp, 4 x 4 heads that fit any body of their own hair style: alpha 0 as painted, 128 skin (light and
   shade), 255 cloth."""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
D = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); P = HERE + "/../../assets/people/"; S = 1024; C = 341; Z = 682
def lum(a): return a @ np.array([0.3, 0.55, 0.15])
def blur(a, r):
    if not r: return a
    h, w = a.shape; n = int(r * 3) + 1; q = np.pad(a.astype(float), n, "edge"); g = np.exp(-np.outer(np.fft.fftfreq(q.shape[0]) ** 2, np.ones(1)) * 2 * (np.pi * r) ** 2); k = np.exp(-np.fft.rfftfreq(q.shape[1]) ** 2 * 2 * (np.pi * r) ** 2); return np.fft.irfft2(np.fft.rfft2(q) * g * k, q.shape)[n:n + h, n:n + w]
def smooth(t): t = np.clip(t, 0, 1); return t * t * (3 - 2 * t)
def grow(im, ok, n=10):
    """spread the paint past the seams"""
    for _ in range(n):
        acc = np.zeros_like(im, float); w = np.zeros(ok.shape)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)): s = np.roll(ok, (dy, dx), (0, 1)); acc += np.roll(im, (dy, dx), (0, 1)) * s[..., None]; w += s
        f = (~ok) & (w > 0); im[f] = (acc[f] / w[f][:, None]); ok = ok | f
    return im

# ---------------------------------------------------------------- clothes
def spots(m):
    """for every spot of the sheet: where it lies on the body, which way it looks, which bone moves it"""
    V, F, UV, bone = m["V"], m["F"], m["UV"], m["bone"]; pos = np.zeros((Z, Z, 3)); nor = np.zeros((Z, Z, 3)); bn = np.full((Z, Z), -1)
    for f, uv in zip(F, UV):
        p = V[f]; n = np.cross(p[1] - p[0], p[2] - p[0]); n = n / max(1e-9, np.linalg.norm(n)); x = uv[:, 0] * Z; y = (1 - uv[:, 1]) * Z; x0, x1, y0, y1 = int(max(0, x.min() - 1)), int(min(Z, x.max() + 2)), int(max(0, y.min() - 1)), int(min(Z, y.max() + 2))
        d = (y[1] - y[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (y[0] - y[2])
        if abs(d) < 1e-9 or x1 <= x0 or y1 <= y0: continue
        gy, gx = np.mgrid[y0:y1, x0:x1] + 0.5; a = ((y[1] - y[2]) * (gx - x[2]) + (x[2] - x[1]) * (gy - y[2])) / d; b = ((y[2] - y[0]) * (gx - x[2]) + (x[0] - x[2]) * (gy - y[2])) / d; c = 1 - a - b; e = 0.6 / np.sqrt(abs(d)); k = (a > -e) & (b > -e) & (c > -e)
        s = (slice(y0, y1), slice(x0, x1)); pos[s][k] = (a[..., None] * p[0] + b[..., None] * p[1] + c[..., None] * p[2])[k]; nor[s][k] = n; bb = bone[f]; bn[s][k] = bb[0] if bb[0] == bb[1] or bb[0] == bb[2] else bb[1]
    return pos, nor, bn
FLESH = lambda B: np.asarray(Image.fromarray((((B[..., 0] > 105) & (B[..., 0] - B[..., 2] > 34) & (B[..., 0] > B[..., 1] * 1.12) & (B[..., 1] > B[..., 2])) * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(9))) > 127
#        waist: where the shirt goes into the trousers; sleeve: how far down the upper arm (1 = elbow, 2 = wrist), 0 = as the old one; fold: how soft the old folds are kept, and how strong
HOW = {"shirt": dict(waist=0.952, sleeve=0, fold=(2.5, 0.8), belt=0.036, placket=1, pocket=1, shoe="shoe"), "polo": dict(waist=0.90, sleeve=0, fold=(14, 0.7), placket=0.45, shoe="sandal", collar=1), "office": dict(waist=0.958, sleeve=1.95, fold=(5, 0.7), belt=0.036, placket=1, pocket=1, shoe="shoe"),
       "kurta": dict(waist=0.90, sleeve=1.95, fold=(9, 0.55), placket=0.5, shoe="sandal", band=1), "saree": dict(waist=0.70, sleeve=0.62, fold=(9, 0.6), blouse=1.10, neck=(0.105, 0.125, 0.15), shoe="sandal"), "kurti": dict(waist=0.84, sleeve=1.12, fold=(12, 0.6), neck=(0.085, 0.10, 0.06), yoke=1, shoe="sandal"),
       "tee": dict(waist=0.865, sleeve=0, fold=(3, 0.8), shoe="shoe"), "boy": dict(waist=0.60, sleeve=1.9, fold=(9, 0.7), placket=1, shoe="shoe"), "girl": dict(waist=0.24, sleeve=1.9, fold=(5, 0.8), shoe="sandal")}
def clothes(name, sheet):
    j = json.load(open(D + "/map_" + name + ".json")); m = np.load(D + "/map_" + name + ".npz"); H = HOW[name]; bones = j["bones"]; at = {k: np.array(v) for k, v in j["at"].items()}; tall = j["tall"]; pos, nor, bn = spots(m); on = bn >= 0; x, y, z = pos[..., 0], pos[..., 1], pos[..., 2]
    B = np.asarray(Image.open(P + j["src"] + "/body.jpg").convert("RGB").resize((Z, Z), Image.LANCZOS), float); is_ = lambda *k: np.isin(bn, [i for i, b in enumerate(bones) if any(q in b for q in k)])
    foot, hand, arm, leg = is_("Foot", "Toe"), is_("Hand"), is_("UpperArm", "Forearm"), is_("Thigh", "Calf"); trunk = on & ~foot & ~hand & ~arm & ~leg; flesh = FLESH(B); L = lum(B)
    # how far along the arm: 0 shoulder, 1 elbow, 2 wrist
    along = np.zeros((Z, Z))
    for s in "LR":
        a, e, w = at[s + "_UpperArm"], at[s + "_Forearm"], at[s + "_Hand"]; u = e - a; l1 = u @ u; v = w - e; l2 = v @ v; t1 = ((pos - a) @ u) / l1; t2 = ((pos - e) @ v) / l2; k = is_(s + "_Upper", s + "_Fore"); along[k] = np.where(t1 < 1, t1, 1 + np.clip(t2, 0, 2))[k]
    if H["sleeve"]: bare = arm & (along > H["sleeve"])
    else: bare = arm & flesh
    skin = hand | bare; yn = at["Neck"][1]; xn = np.abs(x)
    if "neck" in H:                               # a round neckline: wide, how deep in front, how deep behind
        w, f, b = H["neck"]; dep = np.where(z > at["Neck"][2] + 0.01, f, b) * tall / 1.6; skin |= (trunk | arm) & ((x / w) ** 2 + (np.maximum(0, yn + 0.03 - y) / dep) ** 2 < 1) & (y > yn - 0.3)
    else: skin |= trunk & flesh & (y > yn - 0.18) & (xn < 0.09)
    if name in ("shirt", "office", "kurta", "polo"): skin |= trunk & (y > yn - 0.15) & (np.hypot(x, z - at["Neck"][2]) < 0.066) & (z > at["Neck"][2] + 0.02)          # an open collar, no vest
    top = (trunk | arm | leg) & (y >= H["waist"]) & ~skin | arm & ~skin
    if "blouse" in H: mid = trunk & (y < H["blouse"]) & ~arm; skin |= mid & (y > H["waist"]); top &= ~mid
    low = on & ~skin & ~top; shade = np.ones((Z, Z)); soft, much = H["fold"]
    # soft folds from the old picture: each cloth against its own middle tone, whatever stands out (badges, belts, prints) evened first
    for k in (top, low & ~foot, skin):
        if k.sum() < 50: continue
        src = L; md = np.median(src[k]); q = src / md; q = np.where(k, q, 1); wide = blur(q, 22); odd = np.abs(q - wide) > (0.22 if k is not skin else 0.4); q = np.where(odd, wide, q); q = blur(q, soft if k is top else 5 if k is skin else 2.5); shade[k] = (1 + (np.clip(q, 0.62, 1.3) - 1) * (much if k is not skin else 0.55))[k]
    # folds of our own where cloth gathers: under the arms, at the elbows and knees, above the hem
    w = np.sin(y * 61 + x * 23 + 2.1 * np.sin(z * 37 + x * 9)) * np.sin(x * 41 - y * 17 + 1.3 * np.sin(y * 29)); shade[top | low] *= (1 + 0.035 * w)[top | low]
    def line(d, wd): return 1 - np.clip(np.abs(d) / wd, 0, 1) ** 2
    front = z > 0.0; chest = yn - 0.06
    k = trunk & top & (y > yn - 0.13) & (xn > 0.09); shade[k] = np.clip(shade[k], 0.95, 1.1)          # no boards on the shoulders
    if "belt" in H: k = (trunk | leg) & (y < H["waist"]) & (y > H["waist"] - H["belt"]); shade[k] = 0.28; k &= front & (xn < 0.022); shade[k] = 0.8
    if "placket" in H:
        y0 = H["waist"] if H["placket"] == 1 else chest - H["placket"] * 0.42 * tall / 1.72; k = top & front & (xn < 0.03) & (y > y0) & (y < yn + 0.03); shade[k] *= (1 - 0.22 * np.maximum(line(x - 0.014, 0.0035), line(x + 0.014, 0.0035)))[k]
        k &= (np.hypot(x, np.mod(y - y0, 0.085) - 0.03) < 0.0055); shade[k] *= 0.62
        k = top & front & (xn < 0.016) & (np.abs(y - y0) < 0.004); shade[k] *= 0.8
    if "pocket" in H:
        px, py, pw, ph = x - 0.082, y - (chest - 0.10), 0.052, 0.062; k = top & front & (np.abs(px) < pw) & (np.abs(py) < ph); e = np.maximum(np.abs(px) / pw, np.abs(py) / ph); shade[k & (e > 0.93)] *= 0.86; shade[k & (py > ph * 0.70) & (py < ph * 0.76)] *= 0.88
    if "band" in H or "collar" in H: k = top & (np.hypot(x, z - at["Neck"][2]) < 0.095) & (np.abs(y - (yn + 0.012)) < 0.0045); shade[k] *= 0.8
    if "yoke" in H:
        w, f, b = H["neck"]; r = np.hypot(x / w, np.maximum(0, yn + 0.03 - y) / (np.where(z > at["Neck"][2] + 0.01, f, b) * tall / 1.6)); k = top & (y > yn - 0.3) & (r < 1.24); shade[k] = 0.80 + 0.12 * np.sin(np.arctan2(yn + 0.03 - y, x) * 34)[k]; k = arm & top & (along > H["sleeve"] - 0.1); shade[k] = (0.80 + 0.1 * np.sin(z * 260))[k]
    if "blouse" in H: k = arm & top & (along > H["sleeve"] - 0.07); shade[k] *= 0.72
    if H["sleeve"] > 1.5: k = arm & top & (np.abs(along - H["sleeve"] + 0.16) < 0.014); shade[k] *= 0.84
    k = arm & skin & ~hand if H["sleeve"] else bare; near = np.abs(along - (H["sleeve"] or 0)) < 0.05; shade[k & near] *= 0.8
    # feet
    for s in "LR":
        k = is_(s + "_Foot", s + "_Toe") & on; k = k & (y < 0.115) | is_(s + "_Calf") & (y < 0.05) if H["shoe"] == "shoe" else k; a = at[s + "_Foot"]; q = (z - (a[2] - 0.05)) / (tall * 0.15)         # 0 at the heel, 1 at the toes
        if H["shoe"] == "shoe": low[k] = True; top[k] = skin[k] = False; shade[k] = np.where(y < 0.018, 0.2, 0.3)[k]
        else:
            strap = (q > 0.60) & (q < 0.80) | (np.abs(x - a[0]) < 0.007) & (q >= 0.8) & (q < 0.95) | (q < 0.12) & (y > 0.035) & (y < 0.055); up = k & (y < 0.10); skin[up] = True; low[up] = top[up] = False; shade[up] = np.where(y < 0.022, 0.34, np.where(strap, 0.42, 0.97))[up]; hi = k & (y >= 0.10); low[hi] = True; skin[hi] = top[hi] = False; shade[hi] = 0.9
    out = np.stack([np.clip(shade, 0.05, 1.9) * 128, skin * 255.0, top * 255.0], 2); out[~on] = 0; out = grow(out, on, 14); cx, cy = j["cell"] % 3, j["cell"] // 3; sheet[cy * C:cy * C + C, cx * C:cx * C + C] = np.asarray(Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).resize((C, C), Image.BOX))
body = np.zeros((S, S, 3), np.uint8)
for n in HOW: clothes(n, body)
q = HERE + "/../../assets/city/people-body.webp"; Image.fromarray(body).save(q, lossless=True, quality=100, method=6); print("body", os.path.getsize(q) >> 10, "KB")

# ---------------------------------------------------------------- heads
T = 256; W = 512; yy, xx = np.mgrid[0:W, 0:W].astype(float)
FACE = [(175, 100), (205, 75), (265, 60), (330, 78), (350, 108), (358, 150), (375, 155), (405, 160), (402, 205), (512, 245), (512, 330), (430, 330), (400, 345), (265, 440), (120, 345), (0, 330), (0, 240), (100, 208), (105, 160), (140, 155), (165, 165)]
def pic(n): return np.asarray(Image.open(P + n + "/head.jpg").convert("RGB").resize((W, W), Image.LANCZOS), float)
def oval(cx, cy, rx, ry): return ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2
noise = blur(np.random.default_rng(5).normal(size=(W, W)), 0.8); noise /= noise.std()
def head(src, face=None, wig=False, shift=(0, 0, 1), extra=None, grey=0, scarf=False, cap=False):
    """src: whose head and hair; face: whose features are laid on it (moved and sized by shift); wig: its hair is fair and is made dark"""
    Q = pic(src); r, g, b = Q[..., 0], Q[..., 1], Q[..., 2]; low = (yy > 317) & ((xx < 100) | (xx < 190) & (yy > 425) | (yy > 440) & ("Fe" not in src)) if not scarf else (yy > 317) & (xx < 100) | (xx < 185) & (yy > 430); L = lum(Q)
    if wig: fm = Image.new("L", (W, W), 0); ImageDraw.Draw(fm).polygon(FACE, fill=255); fm = blur(np.asarray(fm, float) / 255, 5); sk = (fm > 0.5) & ~low; hair = ~sk & ~low
    elif src == "Female_Adult_08": sk = ~low & (r > 105) & (r > b * 1.25); hair = ~sk & ~low; fm = np.ones((W, W))
    else: sk = ~low & (r > 78) & (r > b * 1.18); sk = np.asarray(Image.fromarray((sk * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(5))) > 127; hair = ~sk & ~low; fm = np.ones((W, W))
    mid = sk & (yy > 80) & (yy < 215) & (abs(xx - 256) < 92); out = np.zeros((W, W, 4)); out[..., :3] = Q; md = np.median(Q[mid], 0); s = np.clip(Q / md, 0.12, 1.6)
    if face:                                       # brows, eyes, nose and mouth of somebody else
        G = pic(face); dx, dy, k = shift; ix = np.clip((xx - 256) / k + 256 + dx, 0, W - 1).astype(int); iy = np.clip((yy - 165) / k + 165 + dy, 0, W - 1).astype(int); G = G[iy, ix]; w = smooth((1.0 - oval(256, 168, 84, 74)) / 0.5); g2 = np.clip(G / np.median(G[(oval(256, 168, 60, 55) < 1)], 0), 0.12, 1.6); s = s * (1 - w)[..., None] + g2 * w[..., None]
    out[sk, :3] = s[sk] * 128
    if "Male" in src and "Fe" not in src: k = ~sk & (yy > 285) & (yy < 445) & (xx > 100) & (xx < 412) & ((yy < 425) | (xx > 195)); out[k, :3] = 118; sk = sk | k; hair = hair & ~k          # a neck for whoever has a longer one
    if wig: out[hair, :3] = (L[hair] / 255 * np.array([[84], [68], [60]])).T; e = sk & (fm < 0.97); out[e, :3] *= (0.25 + 0.75 * ((fm[e] - 0.5) / 0.47))[:, None]
    elif hair.any(): out[hair, :3] = np.clip(Q[hair] * (0.8 if "Fe" in src else 1.25), 14, 110)
    if grey: out[hair, :3] = out[hair, :3] * (1 - grey) + (np.clip(95 + 34 * noise[hair], 25, 185) * grey)[:, None]
    def dark(k, t): out[..., :3] = np.where((sk & (k > 0))[..., None], out[..., :3] * (1 - (k * t)[..., None]), out[..., :3])
    for e in extra or []:
        if e == "moustache": dark(smooth((1.0 - oval(256, 199 + ((xx - 256) / 26) ** 2 * 5, 33, 8.5)) / 0.45) * (0.88 + 0.12 * noise), 0.84)
        if e == "stubble": dark(smooth((oval(256, 150, 74, 62) - 1) / 0.25) * smooth((1.0 - oval(256, 190, 118, 74)) / 0.3) * smooth((yy - 158) / 34), 0.34)
        if e == "beard": dark(np.maximum(smooth((1.0 - oval(256, 236, 78, 36)) / 0.35) * (1 - smooth((1 - oval(256, 208, 27, 8)) / 0.3)), smooth((1 - np.abs(np.abs(xx - 256) - 88) / 22) / 0.5) * smooth((yy - 160) / 12) * smooth((248 - yy) / 20)) * (0.88 + 0.12 * noise), 0.82)
        if e == "glasses":
            for cx in (218, 293): o = oval(cx, 146, 27, 20); dark(((o < 1.0) & (o > 0.72)).astype(float), 0.92); dark((o <= 0.72).astype(float), 0.12)
            dark(((np.abs(yy - 141) < 3) & (np.abs(xx - 256) < 13)).astype(float), 0.92); dark(((np.abs(yy - 141) < 2.6) & (np.abs(xx - 256) > 63) & (np.abs(xx - 256) < 118)).astype(float), 0.85)
        if e == "bindi": k = oval(256, 121, 4.6, 4.6) < 1; out[k, :3] = (150, 14, 18); out[k, 3] = 1
        if e == "kohl":
            for cx in (218, 292): dark(smooth((1 - oval(cx, 146, 22, 10)) / 0.6), 0.5)
        if e == "parting": k = hair & (np.abs(xx - 256) < 5) & (yy < 90); out[k, :3] = (112, 22, 20)
        if e == "wrinkles": dark(((np.sin(yy * 0.75 + 0.7 * np.sin(xx * 0.05)) > 0.72) & (oval(256, 98, 62, 16) < 1)).astype(float), 0.14)
    out[sk, 3] = np.where(out[sk, 3] == 1, 0, 128)
    if scarf: cl = ~low & (oval(256, 175, 108, 118) > 1) | ~low & (yy < 120) & ~sk; out[cl, :3] = np.clip(L[cl] / np.median(L[cl]), 0.3, 1.6)[:, None] * 128; out[cl, 3] = 255
    ok = lum(Q) > 6; out = grow(out, ok | sk, 8); return Image.merge("RGBA", [Image.fromarray(np.clip(out[..., i], 0, 255).astype(np.uint8)).resize((T, T), Image.BOX) for i in range(4)])          # (each by itself, or what has no alpha would lose its colour)
P5, P1, M1, M4, M7, F1, F4, F8 = "Police_Male_05", "Police_Male_01", "Male_Adult_01", "Male_Adult_04", "Male_Adult_07", "Female_Adult_01", "Female_Adult_04", "Female_Adult_08"
#  0-7 men, 8-9 ponytail, 10-11 bun, 12-13 long hair, 14 boy, 15 girl
HEADS = [head(P5, extra=["moustache"]), head(M7, extra=["stubble"]), head(M4), head(M1, extra=["stubble"]), head(P1), head(M7, P1, extra=["glasses"]), head(P5, M7, extra=["moustache", "wrinkles"], grey=0.8), head(P5, M4, extra=["stubble", "glasses"]),
         head(F1, wig=True, extra=["bindi", "kohl"]), head(F1, "Female_Child_02", True, (0, 2, 1.0), ["kohl"]), head(F4, "Female_Child_02", True, (0, 2, 1.0), ["bindi", "parting", "kohl"]), head(F4, wig=True, extra=["bindi", "glasses"], grey=0.55), head(F8, extra=["kohl", "bindi"]), head(F8, "Female_Child_02", False, (0, 2, 1.0), ["kohl"]), head("Male_Child_01"), head("Female_Child_02", scarf=True)]
sheet = Image.new("RGBA", (S, S))
for i, h in enumerate(HEADS): sheet.paste(h, (i % 4 * T, i // 4 * T))
q = HERE + "/../../assets/city/people-head.webp"; sheet.save(q, quality=88, alpha_quality=100, exact=True, method=6); print("head", os.path.getsize(q) >> 10, "KB")
