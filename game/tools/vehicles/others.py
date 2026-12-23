"""What is not a car, and what is bolted on to cars."""
import math
from mathutils import Vector
from kit import *
import cars
U = 1 / 1024
SIGN, AC, BOARD, SCHOOL, SCHOOL2, LINE, HORN, ADVERT = [(a * U, b_ * U, c * U, d * U) for a, b_, c, d in ((0, 384, 256, 448), (256, 384, 512, 448), (512, 384, 1024, 448), (0, 448, 512, 512), (512, 448, 1024, 512), (0, 512, 512, 576), (512, 512, 1024, 576), (0, 576, 1024, 704))]
PLATE = cars.PLATE; LUCK, FARE, KEEP, SEATS = [(a * U, b_ * U, c * U, d * U) for a, b_, c, d in ((0, 704, 256, 768), (256, 704, 512, 768), (512, 704, 1024, 768), (0, 768, 512, 832))]
def decal(D, B, o, d, u, w, h, uv, off=0.006):
    """a sticker laid on whatever the ray from o along d meets: u is its direction of reading, w and h its half sizes"""
    o, d, u = Vector(o), Vector(d).normalized(), Vector(u).normalized(); up = u.cross(d) * (1 if u.cross(d).y > 0 else -1); P = [B.ray_cast(o + a, d)[0] for a in (Vector((0, 0, 0)), u * w * 0.8, up * h * 0.8, -up * h * 0.8, -u * w * 0.8)]
    if None in P: return
    a = (P[1] - P[4]).normalized(); b = (P[2] - P[3]).normalized(); quad(D, P[0] - d * (off + max(0, (P[1] + P[4] - 2 * P[0]).dot(-d) / 2)), a * w, b * h, "text", uv)

def taxi_kit(D, B, S, E, q):
    y = E["ry"](-0.3) + 0.075
    # a luggage rack of round bar, and the lamp that says TAXI
    n = 6 if q == 0 else 4; x = 0.5; z1, z2 = 0.05, -1.25
    for h in (0.05, 0.13): tube(D, [(-x, y + h, z1), (x, y + h, z1), (x, y + h, z2), (-x, y + h, z2), (-x, y + h, z1)], 0.011, "silver", n, False)
    for z in ((z1, z1 - 0.43, z1 - 0.86, z2) if q == 0 else (z1, z2)):
        for s in (-1, 1): tube(D, [(s * x, y - 0.05, z), (s * x, y + 0.13, z)], 0.010, "silver", n)
        tube(D, [(-x, y + 0.05, z), (x, y + 0.05, z)], 0.009, "silver", n)
    box(D, (0, y + 0.10, z1 + 0.11), (0.42, 0.13, 0.1), "white", 0.02); quad(D, (0, y + 0.10, z1 + 0.162), (0.2, 0, 0), (0, 0.055, 0), "text", SIGN); quad(D, (0, y + 0.10, z1 + 0.058), (-0.2, 0, 0), (0, 0.055, 0), "text", SIGN)
    if q == 0:
        for s in (-1, 1): ribbon(D, B, [(s * 3.2, 0.42, 0.6), (s * 3.2, 0.42, -0.7)], (-s, 0, 0), 0.035, "yellow", 0.004)
        ribbon(D, B, [(-0.5, 0.40, -3.2), (0.5, 0.40, -3.2)], (0, 0, 1), 0.04, "reflect", 0.004)
    g = E["zd"]; yb = E["belt"](g); yr = E["ry"](E["zrr"])                       # on the back window: A/C across the top, a good wish below; the fare card on the rear doors
    decal(D, B, (0, yr - 0.075, -4), (0, 0, 1), (-1, 0, 0), 0.24, 0.05, AC); 
    if q == 0:
        decal(D, B, (0.36, yb + 0.085, -4), (0, 0, 1), (-1, 0, 0), 0.13, 0.034, LUCK)
        for s in (-1, 1): decal(D, B, (s * 3, yb + 0.10, -0.62), (-s, 0, 0), (0, 0, -s), 0.11, 0.05, FARE)

def car_kit(D, B, S, E, q):
    if S.get("spoil"): z = E["zrr"]; box(D, (0, E["ry"](z) + 0.045, z - 0.055), (E["rw"] * 1.72, 0.03, 0.17), S.get("low", "paint"), 0.012, rx=0.1)
    if q == 0: ribbon(D, B, [(-0.42, E["belt"](E["zd"]) - 0.05 if S["axles"][1] < 0 else 1, -3.2), (0.42, E["belt"](E["zd"]) - 0.05, -3.2)], (0, 0, 1), 0.022, "chrome", 0.008) if not S.get("rails") else None


# ---------------------------------------------------------------- buses and lorry cabs: a rounded box with rows of windows
def coach(S, q, M=None):
    """S: L, W, floor, roof heights, windows [(z from, z to)], arches; the whole shell in one skin"""
    M = M or Mesh(); hw = S["W"] / 2; z1, z2 = S["z"]; y0, y1 = S["y"]; w0, w1 = S["win"]; ax = S["axles"]; R = S["R"]; ra = R + 0.08; rc = S.get("round", 0.22); body = S["paint"]; band = S.get("band"); nc = {0: 5, 1: 3, 2: 1}[q]
    zs = {z1 - rc, z2 + rc}
    for a, b in S["panes"]: zs |= {a, b}
    na = {0: 8, 1: 5, 2: 2}[q]
    for a in ax:
        for k in range(na + 1): zs.add(round(a + ra * math.cos(k / na * math.pi), 4))
    zs = sorted(zs, reverse=True); sc = []
    for z in zs:
        if not sc or sc[-1] - z > 0.02 or any(abs(z - p) < 1e-6 for q_ in S["panes"] for p in q_):
            if sc and sc[-1] - z < 1e-6: continue
            sc.append(z)
    rake = S.get("rake", 0.10); nose = S.get("nosebow", 0.09); fr = S.get("front", 0.88)
    cols = [("F", 0), ("F", fr * 0.5), ("F", fr)] + [("C", k / nc) for k in range(1, nc)] + [("S", z) for z in sc] + [("D", 1 - k / nc) for k in range(1, nc)] + [("R", S.get("rearw", 0.8)), ("R", 0.4), ("R", 0)]
    lv = [y0, y0 + 0.12] + ([S["belt"][0], S["belt"][1]] if S.get("belt") else [(y0 + w0) / 2]) + [w0, (w0 + w1) / 2, w1, (w1 + y1) / 2, y1 - 0.1] + ([y1 - 0.035] if q < 2 else [])
    lv = sorted(set(lv))
    def lean(y): return max(0.0, (y - S.get("rakefrom", 1.2))) * rake
    def pt(c, y):
        k, t = c; in_ = S.get("tumble", 0.03) * smooth((y - w0) / (y1 - w0)) + (0.03 * smooth((y0 + 0.25 - y) / 0.25)); 
        if y > y1 - 0.11: in_ += {0: 0.0}.get(0, 0) + 0.10 * ((y - (y1 - 0.1)) / 0.1) ** 1.5 if y > y1 - 0.1 else 0
        X = hw - in_; front = k in "FC"; e = z1 - lean(y) - in_ * 0.5 if front else z2 + in_ * 0.5
        if k == "S": return (X, y, min(t, z1 - rc))
        xc = X - rc; b = nose if front else 0.04
        if k in "FR": x = min(xc, X * t); return (x, y, e - (b if front else -b) * (x / X) ** 2)
        a = t * math.pi / 2; ze = e - (b if front else -b) * (xc / X) ** 2; zs_ = z1 - rc if front else z2 + rc; return (xc + rc * math.sin(a), y, zs_ + (ze - zs_) * math.cos(a))
    G = []
    for i, y in enumerate(lv):
        row = []
        for c in cols:
            yy = y
            if c[0] == "S":
                for a in ax:
                    d = abs(c[1] - a)
                    if d <= ra + 1e-6: yl = R + math.sqrt(max(0, ra * ra - d * d)); yy = max(yy, yl + (i * 0.004))
            row.append(pt(c, yy))
        G.append(row)
    pn = S["panes"]; fw = S.get("wind", (w0 - 0.15, w1)); rw = S.get("back", (w0 + 0.1, w1))
    def mat(a, b):
        y = (lv[a] + lv[a + 1]) / 2; c, d = cols[b], cols[b + 1]
        if c[0] == "S" and d[0] == "S" and w0 < y < w1 and any(c[1] <= p[0] + 1e-6 and d[1] >= p[1] - 1e-6 for p in pn): return "glass"
        if d[0] == "F" and w0 < y < w1: return "glass"
        if c[0] == "R" and w0 < y < w1 and S.get("rearglass", True): return "glass"
        if w0 < y < w1: return S.get("pillar", body)
        if y > y1 - 0.12 and S.get("roofpaint"): return S["roofpaint"]
        if band and S["belt"][0] < y < S["belt"][1]: return band
        if y < y0 + 0.12: return S.get("skirt", "plastic")
        return body
    g = Mesh(); g.skin(G, mat, (0, 1.4, (z1 + z2) / 2)); weld(g); 
    if q < 2: cars.inset(g, "glass", 0.025)
    M.join(g); T = G[-1]; tp = S.get("roofpaint", body); M.skin([[(x * (1 - t), y + 0.075 * math.sin(t * math.pi / 2), z + (max(-1, min(1, (((z1 + z2) / 2) - z))) * 0.0)) for x, y, z in T] for t in ((0, 0.1, 0.35, 1) if q < 2 else (0, 1))], tp, (0, -9, 0))
    inn = [(max(0, x - 0.35), y, z) for x, y, z in G[0]]; M.skin([G[0], inn], "liner", (0, 9, 0)); M.skin([inn, [(0, y, z) for x, y, z in inn]], "liner", (0, 9, 0)); M.mirror(); weld(M, 2e-4); return M

def bus_wheels(M, S, q):
    tk = S["W"] / 2 - 0.17; S["track"] = tk
    for i, a in enumerate(S["axles"]):
        for s in (-1, 1): cars.wheel(M, s * tk, S["R"], a, S["R"], 0.27, s, q, "steel", 1 + i)

def lamps(D, B, S, q, zf, zb):
    for s in (-1, 1):
        x, y = S["lampat"]; n = 14 if q == 0 else 6; r = S.get("lampr", 0.105)
        sheet(D, B, [Vector((s * a, b, zf + 1)) for a, b in cars.oval(x, y, r * 1.18, r * 1.18, n, S.get("lampsq", 2))], Vector((0, 0, -1)), "lampdark", 0.006, 1); sheet(D, B, [Vector((s * a, b, zf + 1)) for a, b in cars.oval(x, y, r, r, n, S.get("lampsq", 2))], Vector((0, 0, -1)), "lamp", 0.012, 1)
        if q == 0: sheet(D, B, [Vector((s * a, b, zf + 1)) for a, b in cars.oval(x, y, r * 0.45, r * 0.45, 10, 2)], Vector((0, 0, -1)), "bulb", 0.017, 1); sheet(D, B, [Vector((s * a, b, zf + 1)) for a, b in cars.oval(x + 0.2, y, 0.05, 0.07, 10, 3)], Vector((0, 0, -1)), "amber", 0.012, 1)
        x, y = S["tailat"]
        for k, m in enumerate(("tail", "amber") if q < 2 else ("tail",)): sheet(D, B, [Vector((s * a, b, zb - 1)) for a, b in cars.oval(x, y - k * 0.17, 0.07, 0.07, n, 2.6)], Vector((0, 0, 1)), m, 0.012, 1)

BUS = dict(W=2.5, z=(5.15, -5.15), y=(0.34, 3.0), win=(1.52, 2.44), belt=(1.32, 1.42), axles=(2.75, -2.65), R=0.48, paint="red", band="cream", roofpaint="silver", skirt="plastic", round=0.24, rake=0.05, panes=[(4.55, 3.75)] + [(3.6 - k * 1.16, 2.54 - k * 1.16) for k in range(7)], lampat=(0.86, 0.78), tailat=(1.0, 1.0), pillar="red")
SCHOOLBUS = dict(W=2.26, z=(3.7, -3.7), y=(0.36, 2.72), win=(1.42, 2.18), belt=(1.0, 1.07), axles=(2.2, -1.9), R=0.42, paint="school", band="gap", round=0.24, rake=0.10, panes=[(3.1, 2.45)] + [(2.3 - k * 1.0, 1.38 - k * 1.0) for k in range(6)], lampat=(0.76, 0.74), tailat=(0.9, 0.95))

def bus(S, q, school=False):
    M = coach(S, q); B = M.bvh(); D = Mesh(); z1, z2 = S["z"]; hw = S["W"] / 2; w0, w1 = S["win"]
    lamps(D, B, S, q, z1, z2)
    # the board above the windscreen, the lettering, the plates
    yb = (w1 + S["y"][1] - 0.1) / 2 + 0.02
    def zat(y, back=False, x=0): return B.ray_cast(Vector((x, y, -9 if back else 9)), Vector((0, 0, 1 if back else -1)))[0].z
    if q < 2:
        t = SCHOOL if school else BOARD; quad(D, (0, yb, zat(yb) + 0.012), (0.8, 0, 0), (0, 0.11, 0), "text", t)
        if school: quad(D, (0, w0 - 0.2, zat(w0 - 0.2, True) - 0.012), (-0.7, 0, 0), (0, 0.1, 0), "text", SCHOOL)
        for s in (-1, 1): quad(D, (s * (hw + 0.012), w0 - 0.30 if school else 0.98, -0.1 if school else 0.05), (0, 0, -s * (1.5 if school else 1.9)), (0, 0.11 if school else 0.27, 0), "text", SCHOOL2 if school else ADVERT)
        if not school:
            for s in (-1, 1): quad(D, (s * (hw + 0.012), w1 + 0.21, 2.35), (0, 0, -s * 0.72), (0, 0.09, 0), "text", BOARD); quad(D, (s * (hw + 0.012), 1.36, -3.7), (0, 0, -s * 0.5), (0, 0.055, 0), "text", SEATS)          # where it goes, by the door
            quad(D, (0, 0.95, zat(0.95, True) - 0.012), (-0.6, 0, 0), (0, 0.075, 0), "text", KEEP)
        if not school: quad(D, (0, w0 - 0.32, zat(w0 - 0.32, True) - 0.012), (-0.8, 0, 0), (0, 0.1, 0), "text", LINE)
        quad(D, (0, 0.62, zat(0.62) + 0.05), (0.26, 0, 0), (0, 0.06, 0), "text", PLATE); quad(D, (0.0, 0.66, zat(0.66, True) - 0.05), (-0.26, 0, 0), (0, 0.06, 0), "text", PLATE)
    # bumpers, grille, mirrors, wipers, gutters
    f = 0.075; box(D, (0, 0.46, z1 - 0.02), (S["W"] * 0.94, 0.2, 0.2), "steel" if not school else "plastic", 0.05); box(D, (0, 0.5, z2 + 0.0), (S["W"] * 0.94, 0.18, 0.16), "plastic", 0.04)
    if q == 0:
        for k in range(5): ribbon(D, B, [(-0.55, 0.78 + k * 0.05, z1 + 1), (0.55, 0.78 + k * 0.05, z1 + 1)], (0, 0, -1), 0.022, "gap", 0.006, 0.3)
        for x in (-0.55, 0.45): tube(D, [(x, w0 - 0.1, zat(w0 - 0.08, x=x) + 0.03), (x + 0.12, w0 + 0.6, zat(w0 + 0.6, x=x) + 0.035)], 0.012, "plastic", 4)
        for s in (-1, 1): ribbon(D, B, [(s * 3, w1 + 0.1, z1 - 0.4), (s * 3, w1 + 0.1, z2 + 0.4)], (-s, 0, 0), 0.03, "plastic" if school else "cream", 0.02, 1.0)
        if school:
            for s in (-1, 1):
                for y in (w0 + 0.22, w0 + 0.42): tube(D, [(s * (hw - 0.0), y, 2.3), (s * (hw - 0.0), y, -3.6)], 0.012, "school", 4)
    if q < 2:
        for s in (-1, 1): tube(D, [(s * (hw - 0.12), w1 + 0.05, z1 - 0.2), (s * (hw + 0.1), w1 + 0.05, z1 + 0.22), (s * (hw + 0.12), w1 - 0.1, z1 + 0.24)], 0.016, "plastic", 5); box(D, (s * (hw + 0.12), w1 - 0.28, z1 + 0.24), (0.2, 0.36, 0.06), "plastic", 0.03)
    # the folding doors on the kerb side (the left): a frame, two tall leaves of glass
    for zd in S.get("doors", (z1 - 0.95,)):
        x = hw + 0.016; o = Mesh(); 
        for a, b, m, e in ((-0.52, 0.52, "gap", 0.0), (-0.49, -0.01, S["paint"], 0.008), (0.01, 0.49, S["paint"], 0.008), (-0.44, -0.06, "pane", 0.014), (0.06, 0.44, "pane", 0.014), (-0.44, -0.06, "chrome", 0.03), (0.06, 0.44, "chrome", 0.03)): quad(o, (x + e, 1.22, zd + (a + b) / 2), (0, 0, -(b - a) / 2), (0, 0.016, 0), m) if m == "chrome" else quad(o, (x + e, (0.42 + w1 + 0.06) / 2 + (0.06 if m == "pane" else 0), zd + (a + b) / 2), (0, 0, -(b - a) / 2), (0, (w1 + 0.06 - 0.42) / 2 * (0.86 if m == "pane" else 0.99 if m != "gap" else 1), 0), m)
        D.join(o)
    # inside: the floor, rows of seats, people on some of them, the driver on the right
    fl = 0.95 if not school else 0.9; box(D, (0, fl, (z1 + z2) / 2 - 0.1), (S["W"] - 0.2, 0.04, z1 - z2 - 0.5), "cabin")
    if q == 0:
        k = 0; z = z1 - 2.1
        while z > z2 + 0.7:
            for s in (-1, 1):
                box(D, (s * (hw - 0.52), fl + 0.62, z), (0.86, 0.6, 0.07), "seatred" if not school else "seat", 0.03, rx=0.12)
                if (k * 7 + 3) % 5 < 2 + (0 if school else 1): cars.person(D, s * (hw - 0.32 - 0.38 * ((k * 3) % 2)), fl + 0.36, z + 0.16, 3, ("shirt", "khaki", "seatred", "tarp", "cream")[k % 5])
                k += 1
            z -= 0.95 if not school else 0.85
    cars.person(D, -hw + 0.6, fl + 0.45, z1 - 1.0, 3, "khaki")
    M.join(D); bus_wheels(M, S, q); return M

CAB = dict(W=1.82, z=(2.5, 0.95), y=(0.42, 2.0), win=(1.2, 1.78), axles=(1.72, -1.35), R=0.36, paint="paint", round=0.16, rake=0.32, rakefrom=1.12, nosebow=0.07, tumble=0.10, panes=[(1.95, 1.2)], lampat=(0.66, 0.72), lampr=0.09, tailat=(9, 9), skirt="plastic", rearglass=False)
def truck(q):
    S = CAB; M = coach(dict(S, axles=(1.72,)), q); B = M.bvh(); D = Mesh()
    for s in (-1, 1):
        sheet(D, B, [Vector((s * a, b, 4)) for a, b in cars.oval(0.66, 0.74, 0.13, 0.085, 14 if q == 0 else 6, 3)], Vector((0, 0, -1)), "lampdark", 0.005, 1); sheet(D, B, [Vector((s * a, b, 4)) for a, b in cars.oval(0.66, 0.74, 0.115, 0.07, 14 if q == 0 else 6, 3)], Vector((0, 0, -1)), "lamp", 0.011, 1)
    box(D, (0, 0.5, 2.5), (1.7, 0.2, 0.16), "plastic", 0.04)
    if q < 2:
        sheet(D, B, [Vector((a, b, 4)) for a, b in cars.oval(0, 0.8, 0.42, 0.07, 14, 4)], Vector((0, 0, -1)), "gap", 0.005, 1); quad(D, (0, 0.5, 2.585), (0.25, 0, 0), (0, 0.06, 0), "text", PLATE); quad(D, (0, 0.62, -2.74), (-0.25, 0, 0), (0, 0.06, 0), "text", PLATE); quad(D, (0, 0.98, -2.725), (-0.7, 0, 0), (0, 0.09, 0), "text", HORN)
        for s in (-1, 1): box(D, (s * 1.03, 1.38, 2.02), (0.16, 0.3, 0.05), "plastic", 0.02); tube(D, [(s * 0.86, 1.3, 1.98), (s * 1.0, 1.32, 2.02)], 0.012, "plastic", 4)
    if q == 0:
        for s in (-1, 1):
            ribbon(D, B, [(s * 3, 1.16, 1.98), (s * 3, 0.62, 1.98), (s * 3, 0.55, 1.12), (s * 3, 1.86, 1.12)], (-s, 0, 0), 0.01, "gap", 0.003); box(D, (s * 0.915, 1.08, 1.24), (0.03, 0.03, 0.14), "plastic", 0.008)
        for x in (-0.5, 0.25): tube(D, [(x, 1.2, 2.5), (x + 0.3, 1.32, 2.47)], 0.009, "plastic", 4)
    # frame, dropside body with ribs, the load under a roped blue tarpaulin
    for s in (-1, 1): box(D, (s * 0.38, 0.6, -0.9), (0.09, 0.16, 3.7), "darkmetal")
    box(D, (0, 0.76, -0.9), (1.86, 0.1, 3.56), "wood")
    for s in (-1, 1): box(D, (s * 0.92, 1.0, -0.9), (0.05, 0.42, 3.56), "tarp" if False else "yellow", 0.01)
    box(D, (0, 1.0, -2.68), (1.86, 0.42, 0.05), "yellow", 0.01); box(D, (0, 1.15, 0.88), (1.86, 0.75, 0.05), "yellow", 0.01)
    if q == 0:
        for s in (-1, 1):
            for k in range(7): box(D, (s * 0.955, 1.0, 0.7 - k * 0.55), (0.03, 0.44, 0.06), "reflect", 0.0)
    G = []; nz = {0: 14, 1: 8, 2: 3}[q]; nx = {0: 14, 1: 8, 2: 4}[q]
    for i in range(nz + 1):
        z = 0.84 - i / nz * 3.5; e = min(1, min(i, nz - i) / nz * 6); row = []
        for j in range(nx + 1):
            a = math.pi * (1 - j / nx); w = 0.95 + 0.012 * math.sin(i * 2.3 + j * 1.7); h = (0.86 + 0.05 * math.sin(i * 1.3) + 0.035 * math.sin(j * 2.1 + i)) * (0.72 + 0.28 * e); p = 0.42
            x = w * math.copysign(abs(math.cos(a)) ** p, math.cos(a)); y = 1.18 + h * abs(math.sin(a)) ** p + (0.02 * math.cos(i * math.pi) if q == 0 else 0); 
            if i in (0, nz): z_ = z
            row.append((x, y, z))
        G.append(row)
    D.skin(G, "tarp", (0, 1.2, -0.9)); 
    for g, d in ((G[0], 1), (G[-1], -1)): D.skin([g, [(x, 1.15, z) for x, y, z in g]], "tarp", (0, 1.2, -0.9))
    if q == 0:
        for k in (2, 5, 8, 11): tube(D, [(x * 1.012, y + 0.012, z) for x, y, z in G[k]], 0.011, "sack", 4, False)
    for s in (-1, 1): box(D, (s * 0.75, 0.62, -2.68), (0.24, 0.13, 0.05), "plastic"); box(D, (s * 0.72, 0.62, -2.71), (0.1, 0.09, 0.02), "tail"); box(D, (s * 0.82, 0.62, -2.71), (0.06, 0.09, 0.02), "amber")
    cars.person(D, -0.45, 0.78, 1.45, 3, "shirt"); box(D, (0, 1.02, 1.2), (1.5, 0.5, 0.1), "seat", 0.03); box(D, (0, 1.15, 2.1), (1.5, 0.12, 0.3), "cabin", 0.03)
    M.join(D); S["track"] = 0.77
    for i, a in enumerate(S["axles"]):
        for s in (-1, 1): cars.wheel(M, s * 0.77, S["R"], a, S["R"], 0.2 if i == 0 else 0.3, s, q, "steel", 1 + i)
    return M

# ---------------------------------------------------------------- the auto-rickshaw
AUTO = dict(axles=(1.0, -0.86), R=0.225, W=1.3, track=0.0)
def auto(q):
    M = Mesh(); n = {0: 16, 1: 10, 2: 6}[q]; st = {0: 3, 1: 2, 2: 1}[q]; low, top = "autogreen", "yellow"
    hull(M, [(-1.3, 0.36, 0.86, 0.54, 4), (-1.15, 0.30, 0.92, 0.63, 5), (-0.2, 0.28, 0.90, 0.645, 6)], low, n, st)                    # the back: engine and bench box
    hull(M, [(-0.25, 0.26, 0.36, 0.63, 6), (0.45, 0.26, 0.36, 0.58, 5), (0.95, 0.28, 0.38, 0.36, 4)], "plastic", n, st)              # the floor
    G = []                                                                                                                             # the front: a curved shield under the windscreen
    for y, z, w in ((0.34, 1.12, 0.26), (0.5, 1.24, 0.34), (0.72, 1.24, 0.42), (0.95, 1.14, 0.50), (1.1, 1.05, 0.55)): G.append([(w * math.sin(a), y, z - 0.62 * (1 - math.cos(a)) * (w / 0.55)) for a in [(k / n * 2 - 1) * 1.45 for k in range(n + 1)]])
    M.skin(G, low, (0, 0.7, 0.4)); M.skin([[(x * 0.96, y, z - 0.03) for x, y, z in r] for r in G], "plastic", (0, 0.7, 0.4), True)
    box(M, (0, 1.1, 0.95), (1.02, 0.05, 0.34), "plastic", 0.02)
    # posts, windscreen, canvas hood
    for s in (-1, 1): tube(M, [(s * 0.54, 1.08, 0.92), (s * 0.54, 1.66, 0.62)], 0.022, "plastic", 5); tube(M, [(s * 0.62, 0.88, -0.3), (s * 0.61, 1.68, -0.3)], 0.018, "plastic", 5)
    quad(M, (0, 1.38, 0.775), (0.52, 0, 0), (0, 0.27, -0.14), "glass"); H = []
    for z, h, w in ((0.74, 1.66, 0.57), (0.55, 1.735, 0.60), (-0.1, 1.77, 0.63), (-0.9, 1.75, 0.63), (-1.18, 1.66, 0.61), (-1.32, 1.35, 0.60), (-1.34, 0.88, 0.60)): H.append([(w * math.copysign(abs(math.cos(a)) ** 0.45, math.cos(a)), h - 0.42 * 0 - (1 - abs(math.sin(a)) ** 0.45) * (0.16 if z > -0.35 else max(0, h - 0.9) if z < -1 else 0.80), z) for a in [math.pi * (1 - k / n) for k in range(n + 1)]])
    M.skin(H, lambda a, b: "canopy" if a > 0 else top, (0, 1.2, -0.4)); M.skin([[(x * 0.97, y - 0.025, z + 0.0) for x, y, z in r] for r in H], "canopy", (0, 1.2, -0.4), True)
    quad(M, (0, 1.36, -1.352), (-0.3, 0, 0), (0, 0.13, 0.0), "gap")
    if q < 2:
        for r in (H[2], H[3]): tube(M, [(x * 1.01, y + 0.006, z) for x, y, z in r], 0.012, "yellow", 4, False)
        quad(M, (0, 0.62, -1.315), (-0.2, 0, 0), (0, 0.055, 0), "text", PLATE); quad(M, (0, 0.52, 1.27), (0.16, 0, 0), (0, 0.045, 0.0), "text", PLATE)
        box(M, (0, 0.62, -0.72), (1.1, 0.1, 0.46), "seat", 0.04); box(M, (0, 0.98, -0.72), (1.08, 0.12, 0.46), "seatred", 0.05); box(M, (0, 1.2, -1.0), (1.08, 0.42, 0.1), "seatred", 0.04, rx=0.15); box(M, (0, 0.72, 0.22), (0.5, 0.14, 0.3), "seat", 0.05); tube(M, [(0, 0.38, 0.22), (0, 0.7, 0.22)], 0.1, "plastic", 8)
        for s in (-1, 1): box(M, (s * 0.68, 1.22, 0.9), (0.1, 0.13, 0.03), "plastic", 0.02); tube(M, [(s * 0.54, 1.16, 0.88), (s * 0.68, 1.2, 0.9)], 0.008, "plastic", 4)
        box(M, (0.42, 1.2, 0.72), (0.13, 0.12, 0.09), "yellow", 0.015)                                                                 # the meter
    ball(M, (0, 0.92, 1.235), (0.085, 0.085, 0.05), "lamp", n, 6)
    for s in (-1, 1): ball(M, (s * 0.4, 0.86, 1.05), (0.035, 0.035, 0.03), "amber", 6, 4); box(M, (s * 0.5, 0.74, -1.31), (0.12, 0.09, 0.03), "tail", 0.01)
    bar = Mesh(); bar.part = 4; tube(bar, [(0, 0.4, 0.98), (0, 1.02, 0.80)], 0.025, "plastic", 6); tube(bar, [(-0.33, 1.04, 0.70), (0, 1.03, 0.80), (0.33, 1.04, 0.70)], 0.018, "plastic", 5); M.join(bar)
    cars.person(M, 0, 0.72, 0.2, 3, "khaki", (0, 1.02, 0.66))
    f = Mesh(); f.part = 4; hull(f, [(0.74, 0.34, 0.50, 0.07, 3), (1.0, 0.44, 0.52, 0.085, 3), (1.26, 0.28, 0.42, 0.06, 3)], "autogreen", 8, st); M.join(f)
    cars.wheel(M, 0, AUTO["R"], AUTO["axles"][0], AUTO["R"], 0.11, 1, q, "steel", 1)
    for s in (-1, 1): cars.wheel(M, s * 0.52, AUTO["R"], AUTO["axles"][1], AUTO["R"], 0.11, s, q, "steel", 2)
    return M

# ---------------------------------------------------------------- two wheels
def spokes(M, z, R, q, part, w=0.09, cast=False):
    o = Mesh(); o.part = part; n = {0: 28, 1: 14, 2: 8}[q]; c = (0, R, z); h = w / 2
    G = lambda p, m: lathe_x(o, c, p, n, m)
    G([(R * 0.86, -h * 0.8), (R * 0.95, -h), (R, -h * 0.4), (R, h * 0.4), (R * 0.95, h), (R * 0.86, h * 0.8)] if q < 2 else [(R * 0.85, -h), (R, 0), (R * 0.85, h)], "rubber"); G([(R * 0.86, h * 0.8), (R * 0.80, h * 0.6), (R * 0.80, -h * 0.6), (R * 0.86, -h * 0.8)], "chrome" if not cast else "silver")
    if q < 2:
        for s in (-1, 1): lathe_x(o, (0, R, z), [(0.055, 0.0), (0.055, 0.04), (0.001, 0.05)], 8, "silver", s)
        k = (5 if cast else 18) if q == 0 else (5 if cast else 8)
        for j in range(k):
            a = j / k * 2 * math.pi; s = 1 if j % 2 else -1
            tube(o, [(s * 0.03 if not cast else 0, R + math.cos(a) * 0.04, z + math.sin(a) * 0.04), (0, R + math.cos(a) * R * 0.82, z + math.sin(a) * R * 0.82)], 0.022 if cast else 0.0035, "silver", 5 if cast else 3, False)
    M.join(o)

SCOOTER = dict(axles=(0.62, -0.60), R=0.225, W=0.66, track=0.0)
def scooter(q):
    M = Mesh(); n = {0: 16, 1: 10, 2: 6}[q]; st = {0: 4, 1: 2, 2: 1}[q]
    hull(M, [(-0.98, 0.60, 0.70, 0.05, 2.4), (-0.86, 0.44, 0.76, 0.12, 2.6), (-0.55, 0.36, 0.77, 0.165, 3), (-0.2, 0.34, 0.75, 0.155, 3.2), (-0.06, 0.30, 0.62, 0.13, 4)], "paint", n, st)     # tail and side panels
    hull(M, [(-0.90, 0.745, 0.80, 0.09, 3), (-0.5, 0.75, 0.835, 0.14, 3), (-0.08, 0.72, 0.785, 0.11, 3)], "seat", n, st)                                                                         # seat
    box(M, (0, 0.30, 0.10), (0.33, 0.07, 0.44), "plastic", 0.02)
    G = []; az = curve([(0.27, 0.30), (0.45, 0.37), (0.65, 0.41), (0.82, 0.395), (0.92, 0.36)]); aw = curve([(0.27, 0.13), (0.4, 0.17), (0.6, 0.205), (0.76, 0.215), (0.86, 0.17), (0.92, 0.07)]); ny = {0: 10, 1: 5, 2: 2}[q]          # apron
    for y, z, w in [(0.27 + 0.65 * k / ny, az(0.27 + 0.65 * k / ny), aw(0.27 + 0.65 * k / ny)) for k in range(ny + 1)]: G.append([(w * math.sin(a), y, z + 0.055 * math.cos(a * 1.0) - 0.05) for a in [(k / n * 2 - 1) * 1.5 for k in range(n + 1)]])
    M.skin(G, "paint", (0, 0.6, 0.0)); M.skin([[(x * 0.95, y, z - 0.02) for x, y, z in r] for r in G], "plastic", (0, 0.6, 0.0), True)
    b = Mesh(); b.part = 4
    MG = [[(0.062 * math.sin(a), 0.225 + (0.252 + 0.028 * math.cos(a)) * math.sin(t), 0.62 + (0.252 + 0.028 * math.cos(a)) * math.cos(t)) for a in [(k / 6 * 2 - 1) * 1.7 for k in range(7)]] for t in [0.12 + k / (3 * st) * 2.3 for k in range(3 * st + 1)]]; b.skin(MG, "paint", (0, 0.225, 0.62)); b.skin(MG, "plastic", (0, 0.225, 0.62), True)                                                              # mudguard, forks, handlebar cowl with the lamp in it
    for s in (-1, 1): tube(b, [(s * 0.055, 0.24, 0.62), (s * 0.05, 0.46, 0.55)], 0.016, "silver", 5)
    hull(b, [(0.24, 0.93, 1.02, 0.07, 2.4), (0.36, 0.90, 1.05, 0.13, 2.6), (0.47, 0.91, 1.02, 0.085, 2.6)], "paint", n, st)
    sheet(b, b.bvh(), [Vector((a, c, 2)) for a, c in cars.oval(0, 0.965, 0.075, 0.042, 10, 2.6)], Vector((0, 0, -1)), "lamp", 0.006, 1)
    if q < 2:
        for s in (-1, 1): tube(b, [(s * 0.1, 0.99, 0.33), (s * 0.24, 1.0, 0.28), (s * 0.35, 0.985, 0.22)], 0.017, "plastic", 6); tube(b, [(s * 0.2, 1.0, 0.3), (s * 0.27, 1.17, 0.27)], 0.006, "plastic", 4); ball(b, (s * 0.29, 1.2, 0.27), (0.062, 0.042, 0.014), "plastic", 10, 6); sheet(b, b.bvh(), [Vector((a, c, 2)) for a, c in cars.oval(s * 0.085, 0.925, 0.028, 0.018, 8, 2)], Vector((0, 0, -1)), "amber", 0.006, 1)
    M.join(b); B = M.bvh(); sheet(M, B, [Vector((a, c, -3)) for a, c in cars.oval(0, 0.64, 0.085, 0.04, 10, 3)], Vector((0, 0, 1)), "tail", 0.006, 1)
    if q < 2:
        quad(M, (0, 0.47, -0.99), (-0.09, 0, 0), (0, 0.05, 0.012), "text", PLATE); box(M, (0, 0.5, -0.95), (0.05, 0.2, 0.05), "plastic", 0.01); tube(M, [(-0.15, 0.30, -0.35), (-0.17, 0.28, -0.6), (-0.17, 0.31, -0.92)], [0.025, 0.045, 0.045], "darkmetal", 8); tube(M, [(-0.1, 0.76, -0.86), (-0.12, 0.83, -1.0), (0.12, 0.83, -1.0), (0.1, 0.76, -0.86)], 0.012, "silver", 5, False); box(M, (0.1, 0.28, -0.42), (0.1, 0.2, 0.42), "darkmetal", 0.04); tube(M, [(0.1, 0.24, 0.0), (0.2, 0.02, -0.06)], 0.01, "darkmetal", 4)
    cars.wheel(M, 0, 0.225, 0.62, 0.225, 0.09, 1, q, "five", 1); cars.wheel(M, 0, 0.225, -0.60, 0.225, 0.09, 1, q, "five", 2); return M

BIKE = dict(axles=(0.66, -0.62), R=0.295, W=0.72, track=0.0)
def bike(q):
    M = Mesh(); n = {0: 16, 1: 9, 2: 6}[q]; st = {0: 4, 1: 2, 2: 1}[q]
    hull(M, [(-0.12, 0.72, 0.86, 0.08, 2.6), (0.05, 0.69, 0.95, 0.125, 2.6), (0.25, 0.70, 0.98, 0.14, 2.6), (0.42, 0.76, 0.95, 0.10, 2.4)], "paint", n, st)                                 # tank
    hull(M, [(-0.92, 0.80, 0.86, 0.08, 3), (-0.6, 0.76, 0.86, 0.13, 3), (-0.2, 0.745, 0.83, 0.12, 3), (-0.06, 0.76, 0.84, 0.10, 3)], "seat", n, st)                                    # seat
    hull(M, [(-0.5, 0.50, 0.70, 0.09, 2.8), (-0.3, 0.46, 0.75, 0.115, 2.8), (-0.1, 0.50, 0.74, 0.10, 2.8)], "paint", n, st); hull(M, [(-1.06, 0.72, 0.78, 0.04, 2.6), (-0.9, 0.66, 0.79, 0.07, 2.6), (-0.6, 0.66, 0.77, 0.09, 2.6)], "paint", n, st)
    box(M, (0, 0.44, 0.02), (0.22, 0.24, 0.36), "darkmetal", 0.05); tube(M, [(0, 0.5, 0.08), (0, 0.72, 0.18)], 0.085 if q == 2 else [0.085, 0.09], "steel", 8)
    if q == 0:
        for k in range(5): box(M, (0, 0.54 + k * 0.038, 0.1 + k * 0.02), (0.21, 0.012, 0.21), "silver", 0.0)
    if q < 2:
        for s in (-1, 1):
            tube(M, [(s * 0.06, 0.92, 0.42), (s * 0.08, 0.66, 0.34), (s * 0.1, 0.33, 0.2), (s * 0.1, 0.33, -0.2), (s * 0.1, 0.60, -0.42)], 0.016, "darkmetal", 5); tube(M, [(s * 0.11, 0.295, -0.62), (s * 0.1, 0.36, -0.12)], 0.018, "darkmetal", 5); tube(M, [(s * 0.125, 0.33, -0.6), (s * 0.125, 0.70, -0.48)], 0.026, "chrome", 7); tube(M, [(s * 0.09, 0.33, 0.12), (s * 0.24, 0.33, 0.12)], 0.013, "plastic", 5)
        tube(M, [(-0.05, 0.55, 0.24), (-0.10, 0.36, 0.26), (-0.14, 0.27, 0.0), (-0.16, 0.30, -0.4)], 0.018, "chrome", 6); tube(M, [(-0.16, 0.30, -0.38), (-0.17, 0.33, -0.6), (-0.17, 0.36, -0.98)], [0.03, 0.042, 0.036], "chrome", 9); tube(M, [(-0.1, 0.80, -0.84), (-0.13, 0.88, -1.0), (0.13, 0.88, -1.0), (0.1, 0.80, -0.84)], 0.012, "chrome", 5, False)
        quad(M, (0, 0.52, -1.06), (-0.09, 0, 0), (0, 0.05, 0.0), "text", PLATE); box(M, (0, 0.56, -1.0), (0.04, 0.24, 0.08), "plastic", 0.01)
    box(M, (0, 0.70, -1.07), (0.13, 0.07, 0.04), "tail", 0.02)
    b = Mesh(); b.part = 4
    for s in (-1, 1): tube(b, [(s * 0.075, 0.295, 0.67), (s * 0.075, 0.6, 0.55), (s * 0.075, 0.97, 0.42)], [0.026, 0.02, 0.016], "chrome", 7 if q == 0 else 5)
    ball(b, (0, 0.90, 0.52), (0.09, 0.09, 0.09), "paint", n, 6); sheet(b, b.bvh(), [Vector((a, c, 2)) for a, c in cars.oval(0, 0.9, 0.078, 0.078, n, 2)], Vector((0, 0, -1)), "lamp", 0.01, 1)
    G = [[(0.05 * math.sin(a), 0.295 + (0.335 + 0.02 * math.cos(a)) * math.sin(t), 0.66 + (0.335 + 0.02 * math.cos(a)) * math.cos(t)) for a in [(k / 6 * 2 - 1) * 1.5 for k in range(7)]] for t in [0.25 + k / (3 * st) * 1.9 for k in range(3 * st + 1)]]; b.skin(G, "paint", (0, 0.295, 0.66)); b.skin(G, "plastic", (0, 0.295, 0.66), True)
    if q < 2:
        tube(b, [(-0.36, 1.0, 0.18), (-0.26, 1.03, 0.26), (-0.1, 0.99, 0.40), (0.1, 0.99, 0.40), (0.26, 1.03, 0.26), (0.36, 1.0, 0.18)], 0.014, "chrome", 6)
        for s in (-1, 1): tube(b, [(s * 0.28, 1.025, 0.245), (s * 0.375, 0.997, 0.168)], 0.019, "rubber", 6); tube(b, [(s * 0.22, 1.03, 0.29), (s * 0.29, 1.19, 0.26)], 0.006, "chrome", 4); ball(b, (s * 0.31, 1.22, 0.26), (0.062, 0.042, 0.014), "chrome", 10, 6); ball(b, (s * 0.16, 0.89, 0.46), (0.03, 0.026, 0.035), "amber", 6, 4)
    M.join(b); spokes(M, 0.66, 0.295, q, 1, 0.08); spokes(M, -0.62, 0.295, q, 2, 0.095); return M

# ---------------------------------------------------------------- the thela: four big spoked wheels, a deck, today's load
CART = dict(axles=(0.46, -0.46), R=0.38, W=1.1, track=0.47)
def cart(q, load=0):
    M = Mesh()
    for i, z in enumerate(CART["axles"]):
        for s in (-1, 1):
            o = Mesh(); o.part = 1 + i; o.part = 2; R = 0.38; n = {0: 26, 1: 14, 2: 8}[q]; c = (s * 0.47, R, z)
            lathe_x(o, c, [(R * 0.9, -0.018), (R, -0.02), (R, 0.02), (R * 0.9, 0.018)], n, lambda a: "yellow" if a != 1 else "rubber"); lathe_x(o, c, [(R * 0.9, 0.018), (R * 0.89, 0), (R * 0.9, -0.018)], n, "yellow")
            for k in range({0: 14, 1: 8, 2: 4}[q]): a = k / {0: 14, 1: 8, 2: 4}[q] * 2 * math.pi; tube(o, [(c[0], R, z), (c[0], R + math.cos(a) * R * 0.9, z + math.sin(a) * R * 0.9)], 0.007 if q < 2 else 0.014, "darkmetal", 3, False)
            tube(o, [(c[0] - 0.06, R, z), (c[0] + 0.06, R, z)], 0.04, "darkmetal", 8); 
            for j in range(len(o.p)): o.p[j] = 2 if i else 1
            M.join(o)
        tube(M, [(-0.5, 0.38, z), (0.5, 0.38, z)], 0.02, "darkmetal", 5)
        for s in (-1, 1): box(M, (s * 0.38, 0.6, z), (0.06, 0.44, 0.08), "wood")
    for s in (-1, 1): box(M, (s * 0.4, 0.84, -0.1), (0.07, 0.08, 2.3), "wood", 0.01)
    k = {0: 9, 1: 9, 2: 1}[q]
    for i in range(k): box(M, (-0.55 + (i + 0.5) * 1.1 / k, 0.9, 0.08), (1.1 / k - 0.012 * (k > 1), 0.035, 1.9), "woodlight" if i % 3 else "wood")
    tube(M, [(-0.42, 0.9, -1.22), (0.42, 0.9, -1.22)], 0.022, "wood", 6)
    if load == 0:        # sacks and crates
        for i, (x, y, z, w, h, d) in enumerate(((-0.26, 1.06, 0.6, 0.46, 0.3, 0.6), (0.26, 1.07, 0.55, 0.46, 0.32, 0.64), (-0.24, 1.06, -0.1, 0.46, 0.3, 0.62), (0.28, 1.06, -0.12, 0.44, 0.3, 0.6), (0.0, 1.33, 0.42, 0.52, 0.28, 0.66), (0.02, 1.32, -0.18, 0.5, 0.28, 0.5))): ball(M, (x, y, z), (w / 1.8, h / 1.75, d / 1.8), "sack" if i % 3 else "cream", {0: 12, 1: 8, 2: 5}[q], {0: 8, 1: 5, 2: 3}[q])
    else:                # heaps of oranges, marigold, greens in baskets
        for i, (x, z, m) in enumerate(((-0.27, 0.62, "marigold"), (0.27, 0.6, "leaf"), (-0.27, 0.05, "tail"), (0.27, 0.02, "marigold"), (0, -0.5, "leaf"))):
            tube(M, [(x, 0.92, z), (x, 1.03, z)], [0.2, 0.26], "sack", {0: 12, 1: 8, 2: 5}[q]); m = "marigold" if m == "tail" else m; r = 0.045 if m == "marigold" else 0.07
            if q == 0:
                for k2 in range(15): a = k2 * 2.4; t = math.sqrt(k2 / 15) * 0.21; ball(M, (x + math.cos(a) * t, 1.05 + 0.10 * (1 - k2 / 15), z + math.sin(a) * t), (r, r * 0.9, r), m, 6, 4)
            else: ball(M, (x, 1.04, z), (0.23, 0.11, 0.23), m, 8, 4)
    return M

def register(K, A):
    K.update({"bus": lambda q: bus(BUS, q), "school": lambda q: bus(SCHOOLBUS, q, True), "truck": truck, "auto": auto, "scooter": scooter, "bike": bike, "cart": lambda q: cart(q, 0), "cart2": lambda q: cart(q, 1)})
    A.update({"bus": BUS, "school": SCHOOLBUS, "truck": CAB, "auto": AUTO, "scooter": SCOOTER, "bike": BIKE, "cart": CART, "cart2": CART})
