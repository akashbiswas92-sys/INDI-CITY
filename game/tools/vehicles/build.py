"""The vehicles of the real streets (js/03ze-streetcars.js), modelled in numbers and written to
assets/city/vehicles.bin. Invented makes: no real maker's badge, lettering or livery.
Run: python build.py [name ...] && node pack.mjs   (needs Blender's Python module: pip install bpy)"""
import bpy
import sys, os, json, struct, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import cars, others

def tail_door(W, y0, y1, w=0.62): return [(W * w, y0), (W * w * 1.02, (y0 + y1) / 2), (W * w * 0.98, y1)]
TAXI = dict(W=1.56, R=0.285, tyre=0.165, axles=(1.17, -1.18), wheel="steel", sill=0.21, chin=(0.2, 0.27), taper=(0.13, 0.08), sq=(2.6, 3.4), corner=(0.27, 0.13), bow=(0.13, 0.05), crown=0.05,
    belt=[(-1.85, 0.94), (-1.2, 0.955), (0.3, 0.93), (0.72, 0.945), (0.95, 0.925), (1.35, 0.86), (1.62, 0.79), (1.82, 0.71)], wide=[(0.2, 0.93), (0.34, 0.985), (0.55, 1.0), (0.70, 0.995), (0.76, 0.98), (0.96, 0.95)],
    nose=[(0.2, 1.70), (0.32, 1.79), (0.48, 1.81), (0.58, 1.775), (0.70, 1.745), (0.95, 1.6)], tail=[(0.27, -1.72), (0.38, -1.80), (0.52, -1.81), (0.60, -1.77), (0.8, -1.765), (1.0, -1.735)],
    glass=dict(W=1.44, roofW=1.2, front=(0.86, 0.22), rear=(-1.70, -1.55), roof=[(-1.55, 1.525), (-1.1, 1.555), (-0.4, 1.565), (0.05, 1.555), (0.22, 1.535)], crown=0.045, bow=(0.12, 0.05), corner=(0.13, 0.12), bars=[("pillar", 0.03), ("glass", 0.86), ("bar", 0.09), ("glass", 0.70), ("bar", 0.05), ("glass", 0.2), ("pillar", 0.05)]),
    lamp=(0.555, 0.655, 0.155, 0.082, 0.16), taill=(0.62, 0.76, 0.085, 0.15, -0.05), lampy=0.655, taily=0.76, grille=(0.30, 0.655, 0.045), slats=2, slat="plastic", badge=0.0, mouth=(0.46, 0.325, 0.055), fog=(0.6, 0.33), plate=(0.465, 0.6), split=[(0.56, False), (0.56, True)],
    doors=[[(0.70, 0.94), (0.80, 0.62), (0.74, 0.30), (0.66, 0.26), (-0.27, 0.26), (-0.28, 0.955)], [(-0.27, 0.26), (-0.72, 0.26), (-0.80, 0.42), (-0.98, 0.66), (-1.06, 0.955)]], handles=[(-0.14, 0.78), (-0.92, 0.79)], strip=(0.72, -0.82, 0.53), bonnet=[(0.60, 1.72), (0.655, 1.35), (0.66, 0.95)], gate=[(0.0, 0.565), (0.60, 0.57), (0.57, 0.95)], fuel=(-1.42, 0.74),
    low="black", roofpaint="yellow", pillar="black", handle="plastic", mirrorpaint="black", seatz=-0.12, chin2=0.25, driver="khaki", aerial=0.1, extra=others.taxi_kit)
HATCH = dict(W=1.70, R=0.30, tyre=0.185, axles=(1.24, -1.25), wheel="cover", sill=0.2, chin=(0.19, 0.27), taper=(0.13, 0.085), sq=(2.5, 3.0), corner=(0.32, 0.18), bow=(0.17, 0.07), crown=0.055, rib=0.016, flare=0.022,
    belt=[(-1.95, 1.0), (-1.4, 0.99), (0.2, 0.925), (0.78, 0.935), (1.0, 0.92), (1.45, 0.85), (1.75, 0.76), (1.95, 0.66)], wide=[(0.19, 0.92), (0.33, 0.975), (0.55, 0.995), (0.70, 1.0), (0.755, 0.985), (1.0, 0.95)],
    nose=[(0.19, 1.80), (0.3, 1.90), (0.46, 1.935), (0.60, 1.90), (0.72, 1.82), (0.95, 1.6)], tail=[(0.27, -1.80), (0.4, -1.90), (0.55, -1.92), (0.66, -1.87), (0.85, -1.86), (1.0, -1.80)],
    glass=dict(W=1.56, roofW=1.16, front=(1.0, 0.16), rear=(-1.76, -1.40), roof=[(-1.40, 1.425), (-1.0, 1.465), (-0.45, 1.485), (0.0, 1.47), (0.16, 1.445)], crown=0.05, bow=(0.15, 0.07), corner=(0.17, 0.16), bars=[("pillar", 0.03), ("glass", 0.98), ("bar", 0.09), ("glass", 0.66), ("pillar", 0.2)]),
    lamp=(0.60, 0.68, 0.19, 0.078, 0.30), taill=(0.70, 0.86, 0.085, 0.13, -0.15), lampy=0.68, taily=0.86, grille=(0.32, 0.655, 0.035), slats=1, badge=0.02, mouth=(0.50, 0.33, 0.075), fog=(0.61, 0.35), plate=(0.50, 0.70), split=[(0.60, True)],
    doors=[[(0.74, 0.94), (0.86, 0.62), (0.80, 0.30), (0.72, 0.25), (-0.28, 0.25), (-0.30, 0.95)], [(-0.28, 0.25), (-0.76, 0.25), (-0.84, 0.42), (-1.03, 0.68), (-1.16, 0.98)]], handles=[(-0.14, 0.79), (-0.98, 0.83)], bonnet=[(0.52, 1.84), (0.66, 1.5), (0.70, 1.02)], gate=[(0.0, 0.62), (0.62, 0.63), (0.60, 0.98)], fuel=(-1.5, 0.8),
    mirrorpaint="paint", seatz=-0.1, chin2=0.24, aerial=-1.2, spoil=True, extra=others.car_kit)
SEDAN = dict(W=1.74, R=0.31, tyre=0.195, axles=(1.38, -1.28), wheel="ten", sill=0.2, chin=(0.19, 0.28), taper=(0.14, 0.10), sq=(2.5, 2.8), corner=(0.34, 0.24), bow=(0.18, 0.10), crown=0.055, rib=0.016,
    belt=[(-2.2, 0.925), (-1.9, 0.965), (-1.5, 0.985), (0.2, 0.915), (0.82, 0.925), (1.1, 0.905), (1.55, 0.84), (1.9, 0.755), (2.12, 0.66)], wide=[(0.19, 0.92), (0.33, 0.975), (0.55, 0.995), (0.70, 1.0), (0.755, 0.985), (1.0, 0.95)],
    nose=[(0.19, 1.98), (0.3, 2.08), (0.46, 2.12), (0.6, 2.09), (0.72, 2.0), (0.95, 1.8)], tail=[(0.28, -1.98), (0.42, -2.09), (0.58, -2.12), (0.72, -2.10), (0.92, -2.09), (1.0, -2.05)],
    glass=dict(W=1.58, roofW=1.16, front=(1.06, 0.22), rear=(-1.62, -0.90), roof=[(-0.90, 1.41), (-0.6, 1.45), (-0.15, 1.465), (0.1, 1.45), (0.22, 1.43)], crown=0.05, bow=(0.16, 0.10), corner=(0.18, 0.17), bars=[("pillar", 0.03), ("glass", 1.0), ("bar", 0.09), ("glass", 0.72), ("pillar", 0.18)]),
    lamp=(0.62, 0.68, 0.19, 0.07, 0.26), taill=(0.66, 0.80, 0.15, 0.075, 0.10), lampy=0.68, taily=0.80, grille=(0.34, 0.655, 0.055), slats=3, badge=0.0, mouth=(0.52, 0.325, 0.07), fog=(0.62, 0.345), plate=(0.49, 0.70), split=[(0.56, True)],
    doors=[[(0.82, 0.93), (0.96, 0.62), (0.90, 0.30), (0.82, 0.25), (-0.20, 0.25), (-0.22, 0.94)], [(-0.20, 0.25), (-0.80, 0.25), (-0.87, 0.42), (-1.06, 0.68), (-1.14, 0.965)]], handles=[(-0.06, 0.79), (-0.96, 0.82)], bonnet=[(0.54, 2.02), (0.69, 1.6), (0.73, 1.1)], gate=[(0.60, 0.96), (0.60, 0.72), (0.52, 0.60), (0.0, 0.60)], fuel=(-1.62, 0.78),
    mirrorpaint="paint", seatz=0.0, chin2=0.24, aerial=-0.8, extra=others.car_kit)
SUV = dict(W=1.80, R=0.345, tyre=0.215, axles=(1.38, -1.36), wheel="five", sill=0.29, chin=(0.27, 0.34), taper=(0.10, 0.06), sq=(3.0, 3.4), corner=(0.30, 0.17), bow=(0.14, 0.06), crown=0.05, rib=0.02, gap=0.07, flare=0.035, clad=0.42,
    belt=[(-2.15, 1.08), (-1.4, 1.085), (0.2, 1.04), (0.85, 1.05), (1.1, 1.045), (1.6, 1.0), (1.92, 0.93), (2.1, 0.83)], wide=[(0.27, 0.945), (0.42, 0.985), (0.6, 0.995), (0.82, 1.0), (0.88, 0.985), (1.1, 0.955)],
    nose=[(0.27, 1.98), (0.4, 2.07), (0.6, 2.095), (0.78, 2.075), (0.90, 2.02), (1.1, 1.8)], tail=[(0.34, -2.02), (0.46, -2.08), (0.62, -2.10), (0.72, -2.05), (0.95, -2.045), (1.1, -2.01)],
    glass=dict(W=1.66, roofW=1.32, front=(1.08, 0.38), rear=(-1.97, -1.78), roof=[(-1.78, 1.665), (-1.2, 1.71), (-0.4, 1.725), (0.15, 1.71), (0.38, 1.68)], crown=0.045, bow=(0.13, 0.06), corner=(0.16, 0.14), bars=[("pillar", 0.03), ("glass", 0.92), ("bar", 0.09), ("glass", 0.82), ("bar", 0.10), ("glass", 0.42), ("pillar", 0.08)]),
    lamp=(0.66, 0.85, 0.18, 0.075, 0.12), taill=(0.75, 0.95, 0.08, 0.17, 0.0), lampy=0.85, taily=0.95, grille=(0.40, 0.83, 0.085), slats=3, badge=0.0, mouth=(0.52, 0.46, 0.085), fog=(0.66, 0.50), plate=(0.61, 0.78), split=[(0.70, True)],
    doors=[[(0.86, 1.05), (0.94, 0.7), (0.88, 0.42), (0.80, 0.34), (-0.22, 0.34), (-0.24, 1.06)], [(-0.22, 0.34), (-0.86, 0.34), (-0.92, 0.5), (-1.08, 0.78), (-1.13, 1.075)]], handles=[(-0.08, 0.92), (-0.98, 0.94)], strip=(0.84, -0.86, 0.60), bonnet=[(0.60, 2.03), (0.74, 1.6), (0.78, 1.12)], gate=[(0.0, 0.72), (0.66, 0.73), (0.64, 1.07)], fuel=(-1.66, 0.88),
    mirrorpaint="paint", seatz=0.05, seath=0.22, chin2=0.32, aerial=-1.5, rails=(0.12, -1.6), spoil=True, extra=others.car_kit)
KINDS = {"taxi": lambda q: cars.car(TAXI, q), "hatch": lambda q: cars.car(HATCH, q), "sedan": lambda q: cars.car(SEDAN, q), "suv": lambda q: cars.car(SUV, q)}
AXLE = {"taxi": TAXI, "hatch": HATCH, "sedan": SEDAN, "suv": SUV}
others.register(KINDS, AXLE)

def write(path, only):
    keep = {}
    head = {}; body = b""
    if only and os.path.exists(path):
        raw = open(path, "rb").read(); n = struct.unpack("<I", raw[4:8])[0]; h0 = json.loads(raw[8:8 + n]); base = 8 + n
        for k, e in h0.items():
            if k not in only: keep[k] = (e, base, raw)
    def pad(b): return b + b"\0" * (-len(b) % 4)
    for name in KINDS:
        if name in keep:
            e, base, raw = keep[name]
            for L in e["lod"]: d = raw[base + L["at"]:base + L["at"] + L["len"]]; L["at"] = len(body); body += d
            head[name] = e; continue
        lods = []; A = AXLE[name]; mn = mx = None
        for q in (0, 1, 2):
            M = KINDS[name](q)
            if M is None: continue
            D = pack(M, A.get("crease", 38), {0: 80, 1: 48, 2: 32}[q]); p = D["pos"]
            if q == 0: mn, mx = p.min(0), p.max(0)
            P = np.zeros((len(p), 4), np.int16); P[:, :3] = np.round(p * 2000 if abs(p).max() < 16 else p * 1000); N = np.zeros((len(p), 4), np.int8); N[:, :3] = np.round(D["nor"] * 127); U = np.round(np.clip(D["uv"], 0, 1) * 65535).astype(np.uint16)
            V = np.concatenate([P.view(np.uint8).reshape(len(p), 8), N.view(np.uint8).reshape(len(p), 4), D["col"], D["fin"], U.view(np.uint8).reshape(len(p), 4)], 1); assert V.shape[1] == 24 and len(p) < 65536
            b = pad(V.tobytes() + D["idx"].astype(np.uint16).tobytes()); lods.append(dict(at=len(body), len=len(b), v=len(p), i=len(D["idx"]))); body += b
        head[name] = dict(lod=lods, box=[round(float(x), 3) for x in list(mn) + list(mx)], axles=list(A["axles"]), R=A["R"], track=round(A.get("track", 0), 3)); print(name, [(L["i"] // 3, L["v"]) for L in lods], head[name]["box"], flush=True)
    h = json.dumps(head, separators=(",", ":")).encode(); h += b" " * (-len(h) % 4); open(path, "wb").write(b"LVSV" + struct.pack("<I", len(h)) + h + body); print(os.path.getsize(path) // 1024, "KB raw")

if __name__ == "__main__": write(os.path.join(os.path.dirname(os.path.abspath(__file__)), "vehicles.raw"), sys.argv[1:])
