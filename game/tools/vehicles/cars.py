"""Cars: a lower body wrapped round a plan outline (bumpers, wings, doors in one skin, with real wheel
arches), a bonnet and deck, a glasshouse with set-in windows, then everything fixed to it."""
import math
from mathutils import Vector
from kit import *

def wheel(M, x, y, z, R, w, side, q, style, part):
    """tyre, rim and cover or spokes; x: the middle of the tyre"""
    o = Mesh(); o.part = part; n = {0: 22, 1: 12, 2: 8}[q]; h = w / 2; rr = R * 0.66
    c = (0, 0, 0)
    if q == 2: lathe_x(o, c, [(R, -h), (R, h), (rr, h), (0.001, h * 0.7)], n, lambda a: "rubber" if a < 2 else ("alloy" if style != "steel" else "steel")); 
    else:
        lathe_x(o, c, [(rr, -h * 0.8), (R * 0.9, -h), (R * 0.985, -h * 0.8), (R, -h * 0.5), (R, h * 0.5), (R * 0.985, h * 0.8), (R * 0.93, h), (R * 0.8, h * 1.02), (rr + 0.012, h * 0.9), (rr, h * 0.82)] if q == 0 else [(R * 0.9, -h), (R, -h * 0.6), (R, h * 0.6), (R * 0.93, h), (rr, h * 0.85)], n, "rubber")
        if style == "steel":       # the taxi's painted steel rim: a dish, a ring of holes, a hub cap
            lathe_x(o, c, [(rr, h * 0.82), (rr * 0.93, h * 0.86), (rr * 0.88, h * 0.5), (rr * 0.72, h * 0.42), (rr * 0.5, h * 0.62), (rr * 0.3, h * 0.66), (rr * 0.26, h * 0.85), (0.001, h * 0.9)] if q == 0 else [(rr, h * 0.82), (rr * 0.88, h * 0.5), (rr * 0.4, h * 0.62), (0.001, h * 0.85)], n, "silver")
            if q == 0:
                for k in range(8): a = k / 8 * 2 * math.pi; ball(o, (h * 0.5, math.cos(a) * rr * 0.62, math.sin(a) * rr * 0.62), (0.012, 0.022, 0.022), "gap", 6, 4)
        else:                      # a cover or an alloy: five or more broad spokes over the dark
            lathe_x(o, c, [(rr, h * 0.82), (rr * 0.94, h * 0.9), (rr * 0.88, h * 0.8), (rr * 0.86, h * 0.1), (0.001, h * 0.1)], n, lambda a: "alloy" if a < 2 else "gap")
            ns = {"five": 5, "ten": 10, "cover": 7}.get(style, 5); wd = {"five": 0.3, "ten": 0.13, "cover": 0.27}.get(style, 0.3)
            for k in range(ns):
                a = k / ns * 2 * math.pi; pts = []
                for r, f, u in ((0.16, 0.75, 1.02), (0.5, 0.82, 0.98), (0.92, 1.12, 0.84)):
                    for s in (-1, 1): b = a + s * wd * f * 0.5 / max(r, 0.35) * 0.62; pts.append((h * u, math.cos(b) * rr * r, math.sin(b) * rr * r))
                for i in (0, 2): I = [o.add(pts[j]) for j in (i, i + 1, i + 3, i + 2)]; o.face(I, "alloy")
                if q == 0:
                    for i in (0, 2):
                        for s in (0, 1): A = pts[i + s]; B = pts[i + 2 + s]; I = [o.add(A), o.add(B), o.add((B[0] - h * 0.5, B[1], B[2])), o.add((A[0] - h * 0.5, A[1], A[2]))]; o.face(I if s else I[::-1], "alloy")
            lathe_x(o, c, [(rr * 0.24, h * 0.7), (rr * 0.22, h * 1.02), (0.001, h * 1.06)], max(8, n // 2), "alloy")
    if side < 0: o = _flip(o)
    M.join(o, lambda v: (v[0] + x, v[1] + y, v[2] + z)); return M

def _flip(o):
    p = Mesh(); p.v = [(-x, y, z) for x, y, z in o.v]; p.f = [tuple(reversed(f)) for f in o.f]; p.m = o.m; p.p = o.p; return p

def person(M, x, y, z, part=3, shirt="shirt", wheel_at=None):
    """whoever is at the wheel, as seen through tinted glass: head, shoulders, arms"""
    o = Mesh(); o.part = part
    ball(o, (x, y + 0.66, z + 0.03), (0.075, 0.115, 0.095), "skin", 8, 6); ball(o, (x, y + 0.71, z + 0.008), (0.083, 0.085, 0.1), "hair", 8, 5)
    tube(o, [(x, y + 0.5, z), (x, y + 0.6, z + 0.01)], 0.05, "skin", 6); G = []
    for h, w, d in ((0.0, 0.17, 0.12), (0.25, 0.17, 0.115), (0.42, 0.215, 0.11), (0.5, 0.17, 0.09), (0.54, 0.06, 0.06)): G.append([(x + w * math.cos(a / 8 * 2 * math.pi), y + h, z + d * math.sin(a / 8 * 2 * math.pi) - 0.02) for a in range(8)])
    o.grid(G, shirt, closed=True, flip=True)
    if wheel_at:
        for s in (-1, 1): tube(o, [(x + s * 0.2, y + 0.44, z), (x + s * 0.25, y + 0.22, z + 0.14), (wheel_at[0] + s * 0.14, wheel_at[1] + 0.03, wheel_at[2])], [0.05, 0.042, 0.03], shirt, 6)
    M.join(o); return M

def car(S, q=0):
    """S: the car's measurements (see build.py); q: 0 close by, 1 across the road, 2 far off"""
    M = Mesh(); W = S["W"] / 2; ax = S["axles"]; R = S["R"]; ra = R + S.get("gap", 0.055); belt = curve(S["belt"]); prof = curve(S["wide"]); zF = curve(S["nose"]); zR = curve(S["tail"]); sill = S.get("sill", 0.2)
    nf, nc, nr = {0: (5, 5, 4), 1: (3, 3, 3), 2: (1, 2, 1)}[q]; lev = {0: [0, 0.06, 0.16, 0.32, 0.46, 0.55, 0.61, 0.75, 0.9, 0.97, 1], 1: [0, 0.12, 0.34, 0.56, 0.62, 0.9, 1], 2: [0, 0.4, 0.6, 1]}[q]
    zs1 = ax[0] + ra + 0.05; zs2 = ax[1] - ra - 0.05; na = {0: 10, 1: 6, 2: 4}[q]
    zz = [zs1]
    for k, a in enumerate(ax): zz += [a + (ra if j == 0 else -ra if j == na else ra * math.cos(j / na * math.pi)) for j in range(na + 1)]
    mid = [ax[0] - ra, ax[1] + ra]; nm = {0: 7, 1: 4, 2: 2}[q]; zz = [z for z in zz if z >= mid[0]] + [mid[0] + (mid[1] - mid[0]) * k / nm for k in range(1, nm)] + [z for z in zz if z <= mid[1]] + [zs2]
    cols = [("F", k / nf) for k in range(nf)] + [("C", k / nc) for k in range(nc)] + [("S", z) for z in zz] + [("D", 1 - k / nc) for k in range(1, nc + 1)] + [("R", 1 - k / nr) for k in range(1, nr + 1)]
    tf, tr = S.get("taper", (0.10, 0.07)); L0 = (ax[0] + ax[1]) / 2; flare = S.get("flare", 0.02)
    def plan(z): t = max(0, (z - L0) / (zF(0.55) - L0)); u = max(0, (L0 - z) / (L0 - zR(0.55))); return 1 - tf * t ** 3.2 - tr * u ** 3.2
    def xs(z, y):
        x = W * prof(y) * plan(z)
        for a in ax:
            d = math.hypot(z - a, y - R) - ra
            if y > R * 0.4: x += flare * math.exp(-(max(0, d) / 0.045) ** 2) * (1 if d > -0.02 else 0)
        return x
    bow = S.get("bow", (0.16, 0.08)); cw = S.get("corner", (0.30, 0.16))
    def pt(c, y):
        k, t = c
        if k == "S": return (xs(t, y), t)
        front = k in "FC"; zs = zs1 if front else zs2; ze = zF(y) if front else zR(y); b = bow[0] if front else -bow[1]; X = xs(zs, y); xc = X - cw[0 if front else 1]
        zc = ze - b * (xc / X) ** 2
        if k in "FR": x = xc * t; return (x, ze - b * (x / X) ** 2)
        a = t * math.pi / 2; e = 2 / S.get("sq", (2.5, 3.0))[0 if front else 1]; return (xc + (X - xc) * math.sin(a) ** e, zs + (zc - zs) * math.cos(a) ** e)
    def top(z): return belt(z)
    def low(c):
        z = c[1] if c[0] == "S" else (zF(0.4) if c[0] in "FC" else zR(0.4)); y = sill
        if c[0] in "FC": y = S.get("chin", (0.2, 0.26))[0]
        if c[0] in "RD": y = S.get("chin", (0.2, 0.26))[1]
        for a in ax:
            d = abs(z - a)
            if c[0] == "S" and d < ra: y = max(y, R + math.sqrt(max(0, ra * ra - d * d)) * S.get("archk", 1.0))
        return y
    def archy(c): return c[0] == "S" and any(abs(c[1] - a) <= ra + 1e-6 for a in ax)
    clad = S.get("clad", 0.0); G = []
    for v in lev:
        row = []
        for c in cols:
            y0 = low(c); y1 = 0.8
            for _ in range(4): x, z = pt(c, y1); y1 = top(z)
            if v < 0.62 and archy(c) and y0 > 0.5: y = y0 + (y1 - y0) * v
            else: y = y0 + (y1 - y0) * v
            x, z = pt(c, y); row.append((x, y, z))
        G.append(row)
    def bodymat(a, b):
        y = (G[a][b][1] + G[a + 1][b + 1][1]) / 2; c = cols[b]; z = G[a][b][2]
        if y < clad: return "plastic"
        return S.get("low", "paint")
    M.skin(G, bodymat); nose = G[-1]
    # the arches' inner edge, turned in, and the dark behind it
    b0 = [p for p in G[0]]; inn = [(max(0.0, x - 0.05), y + 0.002, z) if c[0] == "S" else (x * 0.9, y + 0.01, z * 0.985) for (x, y, z), c in zip(b0, cols)]; M.skin([b0, inn], lambda a, b: "plastic" if clad else S.get("low", "paint") if archy(cols[b]) else "plastic", (0, 5, 0))
    if q < 2:
        inn2 = [(min(x, 0.42), y + 0.0, z) for x, y, z in inn]; M.skin([inn, inn2], "liner", (0, 5, 0)); M.skin([inn2, [(0, y, z) for x, y, z in inn2]], "liner", (0, 5, 0))
    # bonnet, scuttle, sills under the glass, deck
    gh = S["glass"]; zc, zd = gh["front"][0], gh["rear"][0]; crown = S.get("crown", 0.055); st = {0: [0, 0.015, 0.04, 0.09, 0.18, 0.32, 0.5, 0.75, 1], 1: [0, 0.03, 0.12, 0.4, 1], 2: [0, 0.15, 1]}[q]; H = []
    def lid(t, x, y, z):
        fr = max(0.0, min(1.0, (zF(y) - z) / 0.35)) if z > 0 else 1.0; cr = crown * (0.35 + 0.65 * smooth(fr)) if z > zc - 0.3 else crown * 0.5
        rib = S.get("rib", 0.012) * math.exp(-((t - 0.36) / 0.07) ** 2) * smooth((zF(0.7) - z) / 0.3) if z > zc else 0
        return (x * (1 - t), y + cr * math.sin(min(1, t * 1.15) * math.pi / 2) ** 0.75 - rib * 0.6, z)
    for t in st: H.append([lid(t, *p) for p in nose])
    def lidmat(a, b):
        z = (H[a][b][2] + H[a][b + 1][2]) / 2; x = H[a + 1][b][0]
        if zd + 0.1 < z < zc - 0.12 and st[a] >= 0.09: return "cabin"
        if z > zc - 0.12 and z < zc + 0.07 and st[a] > 0.1: return "plastic"
        return S.get("low", "paint")
    M.skin(H, lidmat, (0, -5, 0))
    # the glasshouse
    gw = gh["W"] / 2; rw = gh["roofW"] / 2; ry = curve(gh["roof"]); zfr, zrr = gh["front"][1], gh["rear"][1]; bulge = gh.get("bulge", 0.022); gb = gh.get("bow", (0.13, 0.05)); gc = gh.get("corner", (0.16, 0.14))
    lv = {0: [0, 0.045, 0.075, 0.35, 0.65, 0.90, 0.955, 1], 1: [0, 0.07, 0.5, 0.92, 1], 2: [0, 0.07, 0.92, 1]}[q]; n1, n2 = {0: (6, 4), 1: (3, 2), 2: (1, 1)}[q]
    bars = gh["bars"]                       # the side, front to back: [("pillar" or "glass", length share)]
    tot = sum(b[1] for b in bars); sc = [("s", 0.0)]; seg = []; s0 = 0.0
    for kd, ln, *_ in bars:
        k = max(1, round({0: 3, 1: 1, 2: 1}[q] * (1 if kd == "glass" else 0.4)));
        for j in range(1, k + 1): sc.append(("s", (s0 + ln * j / k) / tot)); seg.append(kd)
        s0 += ln
    gcols = [("f", k / n1) for k in range(n1)] + [("c", k / n2) for k in range(n2)] + sc + [("d", 1 - k / n2) for k in range(1, n2 + 1)] + [("r", 1 - k / n1) for k in range(1, n1 + 1)]
    kinds = ["wind"] * (n1 + n2 // 2) + ["pillar"] * (n2 - n2 // 2) + seg + ["pillarR"] * (n2 - n2 // 2) + ["back"] * (n1 + n2 // 2)
    def ring(v):
        z1 = zc + (zfr - zc) * v; z2 = zd + (zrr - zd) * v; X = gw + (rw - gw) * v + bulge * 4 * v * (1 - v); row = []
        for k, t in gcols:
            fr = k in "fc"; b = gb[0] * (1 - 0.35 * v) if fr else -gb[1]; e = gc[0 if fr else 1]; xc = X - e; ze = z1 if fr else z2; zsd1 = z1 - b_side(gb[0], 0) - e * 0.62; zsd2 = z2 + gb[1] + e * 0.62
            if k in "fr": x = xc * t; z = ze - b * (x / X) ** 2
            elif k in "cd": a = t * math.pi / 2; zq = ze - b * (xc / X) ** 2; zs = zsd1 if fr else zsd2; p = 2 / 2.4; x = xc + e * math.sin(a) ** p; z = zs + (zq - zs) * math.cos(a) ** p
            else: x = X * (1 - 0.05 * max(0, (t - 0.55) / 0.45) ** 2 - 0.03 * max(0, (0.3 - t) / 0.3) ** 2); z = zsd1 + (zsd2 - zsd1) * t
            yb = belt(z) + (0.012 if k == "s" else crown * 0.8 * (1 - (x / X) ** 2) + 0.012); yt = ry(max(zrr, min(zfr, z))); s = v
            row.append((x, yb + (yt - yb) * s, z))
        return row
    def b_side(b, e): return b * 0.75
    Q = [ring(v) for v in lv]; roof = S.get("roofpaint", S.get("low", "paint")); pil = S.get("pillar", roof); v0, v1 = 0.07, 0.925
    def gmat(a, b):
        v = (lv[a] + lv[a + 1]) / 2; k = kinds[b]
        if k in ("wind", "back"): return "glass" if 0.05 < v < (0.95 if k == "wind" else 0.9) else ("plastic" if v < 0.05 else roof)
        if k in ("pillar", "pillarR"): return pil
        if v < v0: return "plastic"
        if v > v1: return roof
        return {"glass": "glass", "bar": "plastic", "pillar": pil, "body": pil}[k]
    g = Mesh(); g.skin(Q, gmat, (0, 1.0, 0)); weld(g)
    if q < 2: inset(g, "glass", 0.014 if q == 0 else 0.01)
    M.join(g)
    # the roof, with a little crown and the gutter along its edge
    T = Q[-1]; rs = {0: [0, 0.03, 0.08, 0.2, 0.45, 0.75, 1], 1: [0, 0.08, 0.4, 1], 2: [0, 0.3, 1]}[q]; rc = gh.get("crown", 0.05); K = []
    for t in rs:
        row = []
        for x, y, z in T:
            e = min(1, max(0, min(zfr + 0.02 - z, z - zrr + 0.02) / 0.22)); row.append((x * (1 - t), y + rc * (0.25 + 0.75 * smooth(e)) * math.sin(min(1, t * 1.1) * math.pi / 2) ** 0.8, z))
        K.append(row)
    M.skin(K, roof, (0, -5, 0))
    M.mirror(); weld(M, 2e-4)
    st_ = S.get("wheel", "cover"); tw = S["tyre"]; tk = W * plan(ax[0]) * prof(R) - tw / 2 - 0.02; S["track"] = tk
    B = M.bvh(); D = Mesh()
    if q < 2: details(S, D, B, q, dict(W=W, zF=zF, zR=zR, belt=belt, ry=ry, xs=xs, ring=ring, kinds=kinds, zc=zc, zd=zd, zfr=zfr, zrr=zrr, ra=ra, rw=rw, sill=sill, crown=crown))
    elif S.get("extra2"): S["extra2"](D, B, S)
    else:
        for s in (-1, 1): quad(D, (s * (W - 0.24), S["lampy"], zF(S["lampy"]) - 0.06), (0.13, 0, 0), (0, 0.06, 0), "lamp"); quad(D, (s * (W - 0.17), S["taily"], zR(S["taily"]) + 0.02), (-0.1, 0, 0), (0, 0.09, 0), "tail")
    for i, a in enumerate(ax):
        for s in (-1, 1): wheel(M, s * tk, R, a, R, tw, s, q, st_, 1 + i)
    M.join(D); return M

def inset(g, mat, d):
    """push the panes of one paint in by d, leaving a rebate round each"""
    import bmesh
    F = [i for i, m in enumerate(g.m) if m == mat]; nv = {}; cnt = {}
    for i in F:
        f = g.f[i]; a, b, c = (Vector(g.v[j]) for j in f[:3]); n = (b - a).cross(c - a).normalized()
        for j in f: nv[j] = nv.get(j, Vector()) + n
        for a, b in zip(f, f[1:] + f[:1]): cnt[(a, b)] = i
    mp = {}
    for j, n in nv.items():
        k = Vector(g.v[j]) - n.normalized() * d
        if abs(g.v[j][0]) < 1e-6: k.x = 0
        mp[j] = g.add(k)
    for (a, b), i in list(cnt.items()):
        if (b, a) not in cnt and not (abs(g.v[a][0]) < 1e-6 and abs(g.v[b][0]) < 1e-6): g.face([a, b, mp[b], mp[a]], "rubber")
    for i in F: g.f[i] = tuple(mp[j] for j in g.f[i])

def oval(cx, cy, w, h, n=14, e=2.6, sk=0.0):
    """a rounded outline in (across, up); sk leans it"""
    o = []
    for k in range(n): a = k / n * 2 * math.pi; c, s = math.cos(a), math.sin(a); x = w * math.copysign(abs(c) ** (2 / e), c); y = h * math.copysign(abs(s) ** (2 / e), s); o.append((cx + x, cy + y + sk * x))
    return o

def details(S, D, B, q, E):
    W, zF, zR, belt, ry, xs = E["W"], E["zF"], E["zR"], E["belt"], E["ry"], E["xs"]; full = q == 0; far = 3.2; n = 16 if full else 8
    def F(p): return [(x, y, 0) for x, y in p]
    # lamps: a dark housing let into the corner, a bright reflector and bulb in it; the tail lamps in red and amber
    lx, ly, lw, lh, lsk = S["lamp"]
    for s in (-1, 1):
        d = Vector((-s * 0.55, 0.05, -1)); org = lambda p, dd=d: [Vector((s * x, y, zF(y) - 0.12)) for x, y in p]
        sheet(D, B, org(oval(lx, ly, lw, lh, n, 2.5, lsk)), d, "lampdark", 0.004, 3 if full else 1)
        sheet(D, B, org(oval(lx - lw * 0.02, ly, lw * 0.9, lh * 0.82, n, 2.5, lsk)), d, "lamp", 0.007, 2 if full else 1)
        if full: 
            sheet(D, B, org(oval(lx - lw * 0.38, ly - 0.004 - lsk * lw * .38, lh * 0.62, lh * 0.6, 12, 2)), d, "silver", 0.010, 1); sheet(D, B, org(oval(lx - lw * 0.38, ly - 0.004 - lsk * lw * .38, lh * 0.46, lh * 0.45, 12, 2)), d, "bulb", 0.013, 1)
            sheet(D, B, org(oval(lx + lw * 0.62, ly + lsk * lw * .62, lw * 0.2, lh * 0.5, 10, 2.4)), d, "amber", 0.010, 1)
        tx, ty, tw_, th, tsk = S["taill"]; d2 = Vector((-s * 0.5, 0, 1)); og2 = lambda p: [Vector((s * x, y, zR(y) + 0.1)) for x, y in p]
        sheet(D, B, og2(oval(tx, ty, tw_, th, n, 3.2, tsk)), d2, "tail", 0.005, 3 if full else 1)
        if full: sheet(D, B, og2(oval(tx, ty - th * 0.42, tw_ * 0.72, th * 0.2, 10, 3, tsk)), d2, "clear", 0.009, 1); sheet(D, B, og2(oval(tx, ty - th * 0.02, tw_ * 0.72, th * 0.17, 10, 3, tsk)), d2, "amber", 0.009, 1)
    # grille, badge, lower mouth, fog lamps, number plates
    gx, gy, gh_ = S["grille"]; dn = Vector((0, 0, -1)); fo = lambda p: [Vector((x, y, 0)) + Vector((0, 0, 2.0)) for x, y in p]; bo = lambda p: [Vector((x, y, -2.0)) for x, y in p]
    sheet(D, B, fo(oval(0, gy, gx, gh_, 20 if full else 10, 4)), dn, "gap", 0.004, 2)
    if full:
        for k in range(S.get("slats", 2)): y = gy - gh_ + 2 * gh_ * (k + 1) / (S.get("slats", 2) + 1); ribbon(D, B, [(-gx * 0.95, y, 2), (gx * 0.95, y, 2)], dn, 0.014, S.get("slat", "chrome"), 0.010, 0.1)
        sheet(D, B, fo(oval(0, gy + S.get("badge", 0.0), 0.062, 0.05, 14, 2)), dn, "chrome", 0.016, 1); sheet(D, B, fo(oval(0, gy + S.get("badge", 0.0), 0.045, 0.034, 14, 2)), dn, "gap", 0.019, 1)
    mx, my, mh = S["mouth"]; sheet(D, B, fo(oval(0, my, mx, mh, 18 if full else 8, 5)), dn, "gap", 0.004, 2)
    if full:
        ribbon(D, B, [(-mx * 0.96, my, 2), (mx * 0.96, my, 2)], dn, 0.016, "plastic", 0.010, 0.12)
        for s in (-1, 1): sheet(D, B, [Vector((s * x, y, 2)) for x, y in oval(S["fog"][0], S["fog"][1], 0.1, 0.05, 10, 3)], Vector((-s * 0.3, 0, -1)), "gap", 0.005, 1); sheet(D, B, [Vector((s * x, y, 2)) for x, y in oval(S["fog"][0], S["fog"][1], 0.04, 0.036, 10, 2)], Vector((-s * 0.3, 0, -1)), "clear", 0.010, 1)
    def plate(y, back):
        z = (zR if back else zF)(y); p = B.ray_cast(Vector((0, y, -4 if back else 4)), Vector((0, 0, 1 if back else -1)))[0]; z = p.z + (-0.03 if back else 0.03)
        box(D, (0, y, z + (0.017 if back else -0.017)), (0.53, 0.135, 0.028), "plastic"); quad(D, (0, y, z), (0.25 * (-1 if back else 1), 0, 0), (0, 0.058, 0), "text", PLATE)
    plate(S["plate"][0], False); plate(S["plate"][1], True)
    # the lower bumper in black plastic, front and back
    # shut lines: doors, bonnet, tail gate, fuel flap; handles, side strip, mirrors, wipers
    if full:
        for s in (-1, 1):
            d = Vector((-s, 0, 0)); X = s * far
            for dr in S["doors"]: ribbon(D, B, [(X, min(y, belt(z) - 0.012), z) for z, y in dr], d, 0.007, "gap", 0.0022, 0.09)
            for hz, hy in S["handles"]:
                h = B.ray_cast(Vector((X, hy, hz)), d)[0]
                if h: sheet(D, B, [Vector((X, y, z)) for z, y in oval(hz, hy, 0.075, 0.032, 10, 2.4)], d, "gap", 0.003, 1); box(D, (h.x + s * 0.016, hy + 0.004, hz), (0.02, 0.026, 0.17), S.get("handle", "paint"), 0.008)
            if S.get("strip"): z1, z2, y = S["strip"]; ribbon(D, B, [(X, y, z1), (X, y, z2)], d, 0.045, "plastic", 0.014, 0.14)
            if s > 0 and S.get("fuel"): z, y = S["fuel"]; ribbon(D, B, [(X, b, a) for a, b in oval(z, y, 0.085, 0.085, 14, 5)], d, 0.006, "gap", 0.0022, 0.05, True)
            ribbon(D, B, [(s * x, 3, z) for x, z in S["bonnet"]], (0, -1, 0), 0.008, "gap", 0.0022, 0.1)
        if S.get("gate"): ribbon(D, B, [(x, y, -far) for x, y in S["gate"]] + [(-x, y, -far) for x, y in reversed(S["gate"])], (0, 0, 1), 0.008, "gap", 0.0025, 0.08)
        for y, bk in S.get("split", []): ribbon(D, B, [(-W * 0.7, y, -far if bk else far), (W * 0.7, y, -far if bk else far)], (0, 0, 1 if bk else -1), 0.007, "gap", 0.0022, 0.1)
        for x0 in (0.1, -0.48): p = [B.ray_cast(Vector((x0 + dx, 1.6, 2.0)), Vector((0, dy, -1.3)).normalized()) for dx, dy in ((0, -0.75), (0.45, -0.66))]; _wiper(D, B, x0, E)
        if S.get("aerial"): tube(D, [(0, ry(S["aerial"]) + E["crown"] * 0.9, S["aerial"]), (0, ry(S["aerial"]) + 0.24, S["aerial"] - 0.2)], [0.006, 0.002], "plastic", 4)
        for s in (-1, 1): tube(D, [(s * 0.02 + 0.32, S["chin2"], E["zR"](0.35) + 0.3), (s * 0 + 0.32, S["chin2"], E["zR"](0.35) - 0.0)], 0.024, "darkmetal", 7) if s > 0 else None
    for s in (-1, 1):
        mz = E["zc"] - S.get("mirror", 0.42); my2 = belt(mz) + 0.075; X = xs(mz, belt(mz)) + 0.0
        box(D, (s * (X + 0.075), my2 + 0.02, mz), (0.2, 0.125, 0.085), S.get("mirrorpaint", "plastic"), 0.03, ry=s * 0.12, seg=2 if full else 1); quad(D, (s * (X + 0.078), my2 + 0.022, mz - 0.046), (-0.08, 0, s * -0.01), (0, 0.046, 0), "chrome")
        if full: box(D, (s * (X - 0.03), my2 - 0.02, mz + 0.01), (0.09, 0.03, 0.05), "plastic", 0.008)
    if S.get("rails"):
        for s in (-1, 1): z1, z2 = S["rails"]; m = 5; tube(D, [(s * E["rw"] * 0.86, ry(z1 + (z2 - z1) * k / m) + 0.03 + 0.045 * math.sin(k / m * math.pi) ** 0.4, z1 + (z2 - z1) * k / m) for k in range(m + 1)], 0.014, "silver" if not S.get("railblack") else "plastic", 5)
    cabin(S, D, E, q)
    if S.get("extra"): S["extra"](D, B, S, E, q)

def _wiper(D, B, x0, E):
    zc, zf = E["zc"], E["zfr"]; yb = E["belt"](zc) + 0.06; yt = E["ry"](zf); P = []
    for t, dx in ((0.03, 0.0), (0.10, 0.12), (0.16, 0.24), (0.2, 0.42)):
        z = zc + (zf - zc) * t; y = yb + (yt - yb) * t; h = B.ray_cast(Vector((x0 + dx, y + 0.5, z + 0.7)), Vector((0, -0.6, -0.8)).normalized())
        if h[0]: P.append(h[0] + Vector((0, 0.012, 0.012)))
    if len(P) > 2: tube(D, P, 0.007, "plastic", 4)

def cabin(S, D, E, q):
    lidy = max(E["belt"](z) for z in (E["zc"] - 0.4, 0, E["zd"] + 0.4)) + 0.02; f = S["seatz"]; W = E["W"]; wx = W * 0.44; back = E["zd"] + 0.62; ht = S.get("seath", 0.2)
    for s in (-1, 1): box(D, (s * wx, lidy + ht / 2, f - 0.24), (0.44, ht, 0.1), "seat", 0.04, rx=0.12); box(D, (s * wx, lidy + ht + 0.075, f - 0.28), (0.24, 0.13, 0.07), "seat", 0.03)
    box(D, (0, lidy + ht * 0.35, max(back, f - 1.05)), (W * 1.5, ht * 0.8, 0.12), "seat", 0.04)
    box(D, (0, lidy + 0.0, E["zc"] - 0.4), (W * 1.62, 0.1, 0.36), "cabin", 0.04)
    if q == 0:
        c = Vector((-wx, lidy + 0.07, f + 0.33)); u = Vector((1, 0, 0)); w = Vector((0, 0.86, -0.5)); tube(D, [c + (u * math.cos(k / 14 * 2 * math.pi) + w * math.sin(k / 14 * 2 * math.pi)) * 0.17 for k in range(15)], 0.013, "plastic", 5, False); tube(D, [c - Vector((0, 0.05, -0.12)), c], 0.02, "plastic", 5); tube(D, [c - u * 0.17, c + u * 0.17], 0.012, "plastic", 4)
        box(D, (0, E["ry"](E["zfr"]) - 0.07, E["zfr"] - 0.08), (0.2, 0.055, 0.02), "plastic", 0.008)
    person(D, -wx, lidy - 0.36, f - 0.1, 3, S.get("driver", "shirt"), (-wx, lidy + 0.05, f + 0.3) if q == 0 else None)

# where things are on the lettering sheet (js/03ze-streetcars.js draws it): left, top, right, bottom, 0..1
PLATE = (0.0, 0.0, 0.25, 0.0625)
