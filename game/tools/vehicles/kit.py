"""Coachbuilding helpers for tools/vehicles/build.py: meshes as plain lists in the game's own
space (metres, y up, nose along +z, the driver's right hand at -x), every face with a named paint."""
import math
import bpy  # (Blender as a module: brings mathutils and bmesh)
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

# name: (r, g, b, takes the car's own colour?, roughness, metal, what it is: 0 plain, 1 head lamp, 2 tail lamp, 3 indicator, 4 roof sign, 5 glass, 6 text)
MAT = {
    "paint": (1, 1, 1, 1, 0.14, 0.0, 0), "black": (0.014, 0.014, 0.015, 0, 0.14, 0.0, 0), "yellow": (0.72, 0.40, 0.012, 0, 0.18, 0.0, 0), "red": (0.36, 0.022, 0.016, 0, 0.34, 0.0, 0),
    "school": (0.74, 0.42, 0.012, 0, 0.36, 0.0, 0), "cream": (0.55, 0.50, 0.38, 0, 0.4, 0.0, 0), "white": (0.56, 0.56, 0.54, 0, 0.35, 0.0, 0),
    "plastic": (0.03, 0.03, 0.033, 0, 0.62, 0.0, 0), "gap": (0.004, 0.004, 0.004, 0, 0.9, 0.0, 0), "rubber": (0.022, 0.021, 0.02, 0, 0.88, 0.0, 0), "liner": (0.006, 0.006, 0.006, 0, 1.0, 0.0, 0),
    "glass": (0.012, 0.018, 0.02, 0, 0.04, 0.0, 5), "chrome": (0.62, 0.64, 0.66, 0, 0.16, 1.0, 0), "alloy": (0.42, 0.43, 0.45, 0, 0.34, 0.75, 0), "steel": (0.26, 0.27, 0.28, 0, 0.45, 0.6, 0), "darkmetal": (0.07, 0.07, 0.075, 0, 0.5, 0.5, 0),
    "lamp": (0.42, 0.44, 0.46, 0, 0.16, 0.7, 1), "lampdark": (0.05, 0.055, 0.06, 0, 0.08, 0.2, 0), "bulb": (0.66, 0.68, 0.7, 0, 0.08, 0.5, 1), "tail": (0.34, 0.008, 0.01, 0, 0.1, 0.0, 2), "amber": (0.42, 0.13, 0.008, 0, 0.12, 0.0, 3), "pane": (0.02, 0.028, 0.03, 0, 0.05, 0.0, 0), "clear": (0.6, 0.6, 0.6, 0, 0.1, 0.1, 0),
    "seat": (0.055, 0.05, 0.048, 0, 0.9, 0.0, 0), "seatred": (0.2, 0.03, 0.025, 0, 0.7, 0.0, 0), "cabin": (0.02, 0.02, 0.02, 0, 0.95, 0.0, 0), "skin": (0.2, 0.095, 0.05, 0, 0.7, 0.0, 0), "hair": (0.01, 0.008, 0.007, 0, 0.8, 0.0, 0), "shirt": (0.4, 0.42, 0.45, 0, 0.9, 0.0, 0), "khaki": (0.26, 0.19, 0.1, 0, 0.9, 0.0, 0),
    "tarp": (0.02, 0.13, 0.42, 0, 0.5, 0.0, 0), "wood": (0.2, 0.115, 0.055, 0, 0.85, 0.0, 0), "woodlight": (0.33, 0.21, 0.11, 0, 0.85, 0.0, 0), "sack": (0.36, 0.29, 0.18, 0, 0.95, 0.0, 0), "marigold": (0.78, 0.3, 0.01, 0, 0.9, 0.0, 0), "leaf": (0.06, 0.16, 0.03, 0, 0.8, 0.0, 0),
    "canopy": (0.022, 0.022, 0.022, 0, 0.6, 0.0, 0), "autogreen": (0.03, 0.17, 0.08, 0, 0.35, 0.0, 0), "silver": (0.38, 0.39, 0.4, 0, 0.3, 0.3, 0), "text": (1, 1, 1, 0, 0.45, 0.0, 6), "reflect": (0.6, 0.03, 0.02, 0, 0.3, 0.0, 0),
}

def smooth(t): t = max(0.0, min(1.0, t)); return t * t * (3 - 2 * t)

def curve(keys):
    """monotone cubic through (x, y) keys, flat beyond the ends"""
    xs = [k[0] for k in keys]; ys = [k[1] for k in keys]; n = len(xs)
    if n == 1: return lambda x: ys[0]
    d = [(ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]) for i in range(n - 1)]; m = [d[0]] + [0 if d[i - 1] * d[i] <= 0 else 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]) for i in range(1, n - 1)] + [d[-1]]
    def f(x):
        if x <= xs[0]: return ys[0]
        if x >= xs[-1]: return ys[-1]
        i = 0
        while x > xs[i + 1]: i += 1
        h = xs[i + 1] - xs[i]; t = (x - xs[i]) / h; t2 = t * t; t3 = t2 * t
        return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1]
    return f

class Mesh:
    """verts, faces (index lists), a paint and a part number for each face, texture corners where there is lettering"""
    def __init__(s): s.v = []; s.f = []; s.m = []; s.p = []; s.uv = {}; s.crease = {}; s.part = 0
    def add(s, v): s.v.append((float(v[0]), float(v[1]), float(v[2]))); return len(s.v) - 1
    def face(s, idx, mat, uv=None):
        s.f.append(tuple(idx)); s.m.append(mat); s.p.append(s.part)
        if uv: s.uv[len(s.f) - 1] = uv
    def join(s, o, M=None):
        b = len(s.v)
        for v in o.v: s.v.append(M(v) if M else v)
        for i, f in enumerate(o.f):
            if i in o.uv: s.uv[len(s.f)] = o.uv[i]
            s.f.append(tuple(j + b for j in f)); s.m.append(o.m[i]); s.p.append(o.p[i] or s.part)
        return s
    def mirror(s):
        o = Mesh(); o.v = [(-x, y, z) for x, y, z in s.v]; o.f = [tuple(reversed(f)) for f in s.f]; o.m = list(s.m); o.p = list(s.p); o.uv = {k: list(reversed(u)) for k, u in s.uv.items()}; return s.join(o)
    def grid(s, G, mat, flip=False, closed=False):
        """a sheet of quads over rows of points; mat may be a function (row, column) -> name or None"""
        I = [[s.add(p) for p in r] for r in G]; n = len(G[0])
        for a in range(len(G) - 1):
            for b in range(n if closed else n - 1):
                k = mat(a, b) if callable(mat) else mat
                if not k: continue
                c = (b + 1) % n; q = [I[a][b], I[a][c], I[a + 1][c], I[a + 1][b]]
                pts = [s.v[i] for i in q]; q = [i for j, i in enumerate(q) if j == 0 or math.dist(pts[j], pts[j - 1]) > 1e-5]
                if len(q) > 2 and math.dist(s.v[q[0]], s.v[q[-1]]) < 1e-5: q.pop()
                if len(q) > 2: s.face(list(reversed(q)) if flip else q, k)
    def skin(s, G, mat, c=(0, 0.75, 0), inward=False):
        """a sheet that faces away from c (or towards it)"""
        o = Mesh(); o.part = s.part; o.grid(G, mat); C = Vector(c); t = 0.0
        for f in o.f:
            a, b, d = (Vector(o.v[i]) for i in f[:3]); n = (b - a).cross(d - a); m = sum((Vector(o.v[i]) for i in f), Vector()) / len(f); t += n.dot((m - C).normalized())
        if (t < 0) != inward: o.f = [tuple(reversed(f)) for f in o.f]
        s.join(o); return s
    def bvh(s): return BVHTree.FromPolygons([Vector(v) for v in s.v], s.f)

def frame_of(d):
    d = Vector(d).normalized(); a = Vector((0, 1, 0)) if abs(d.y) < 0.9 else Vector((1, 0, 0)); u = d.cross(a).normalized(); return u, u.cross(d).normalized()

def tube(M, pts, r, mat, n=6, caps=True):
    """a round bar along points; r a number or one for each point"""
    P = [Vector(p) for p in pts]; R = r if isinstance(r, (list, tuple)) else [r] * len(P); G = []; u = None
    for i, p in enumerate(P):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        if u is None: u, w = frame_of(d)
        u = (u - d * u.dot(d)).normalized(); w = d.cross(u)
        G.append([p + (u * math.cos(k / n * 2 * math.pi) + w * math.sin(k / n * 2 * math.pi)) * R[i] for k in range(n)])
    M.grid(G, mat, closed=True, flip=False)
    if caps:
        for e, g in ((0, G[0]), (1, G[-1])):
            I = [M.add(p) for p in g]; M.face(I if not e else I[::-1], mat)
    return M

def fix(M0):
    """turn every closed lump's faces outwards"""
    import bmesh
    bm = bmesh.new(); vs = [bm.verts.new(v) for v in M0.v]; fs = []
    for i, f in enumerate(M0.f):
        try: g = bm.faces.new([vs[j] for j in f]); g.index = i; fs.append((g, i))
        except ValueError: pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    pos = {v: i for i, v in enumerate(vs)}
    for g, i in fs:
        o = M0.f[i]; q = tuple(pos[v] for v in g.verts); k = q.index(o[0]); q = q[k:] + q[:k]
        if q != o:
            if i in M0.uv: u = dict(zip(o, M0.uv[i])); M0.uv[i] = [u[j] for j in q]
            M0.f[i] = q
    bm.free(); return M0

def box(M, c, s, mat, r=0.0, rx=0.0, ry=0.0, taper=1.0, seg=1):
    """a box with its edges taken off (r); taper: how much narrower its top is"""
    hx, hy, hz = s[0] / 2, s[1] / 2, s[2] / 2; r = min(r, hx * 0.98, hy * 0.98, hz * 0.98); o = Mesh(); q = max(1, seg)
    if r <= 0: rings = [(-hy, 0), (hy, 0)]
    else: rings = [(-hy + r * (1 - math.cos(a)), r * (1 - math.sin(a))) for a in [k / q * math.pi / 2 for k in range(q + 1)]]; rings += [(-y, i) for y, i in reversed(rings)]
    G = []
    for y, i in rings:
        k = 1 + (taper - 1) * (y + hy) / (2 * hy); X = (hx - i) * k; Z = (hz - i) * k; e = max(0.0, r - i) * k * (0.999 if r > 0 else 0); row = []
        for cx, cz, a0 in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)):
            for t in ([0] if r <= 0 else [k2 / q for k2 in range(q + 1)]):
                a = (a0 + t) * math.pi / 2; row.append((cx * (X - e) + e * math.cos(a), y, cz * (Z - e) + e * math.sin(a)))
        G.append(row)
    o.grid(G, mat, closed=True, flip=True)
    for g, fl in ((G[0], 0), (G[-1], 1)): I = [o.add(p) for p in g]; o.face(I if not fl else I[::-1], mat)
    ca, sa, cb, sb = math.cos(rx), math.sin(rx), math.cos(ry), math.sin(ry)
    def T(v): x, y, z = v; y, z = y * ca - z * sa, y * sa + z * ca; x, z = x * cb + z * sb, -x * sb + z * cb; return (x + c[0], y + c[1], z + c[2])
    weld(o); M.join(o, T); return M

def weld(M, eps=1e-5):
    k = {}; new = []; mp = []
    for v in M.v:
        t = tuple(round(c / eps) for c in v)
        if t not in k: k[t] = len(new); new.append(v)
        mp.append(k[t])
    F = []; Ms = []; Ps = []; U = {}
    for i, f in enumerate(M.f):
        g = []; uu = []
        for j, q in enumerate(f):
            if mp[q] not in g: g.append(mp[q]); uu.append(M.uv[i][j] if i in M.uv else None)
        if len(g) > 2:
            if i in M.uv: U[len(F)] = uu
            F.append(tuple(g)); Ms.append(M.m[i]); Ps.append(M.p[i])
    M.v, M.f, M.m, M.p, M.uv = new, F, Ms, Ps, U; return M

def ball(M, c, s, mat, n=10, m=7, rx=0.0, top=None):
    """an egg; top: a second paint for the upper half"""
    o = Mesh(); G = [[(math.sin(b / m * math.pi) * math.cos(a / n * 2 * math.pi) * s[0], math.cos(b / m * math.pi) * s[1], math.sin(b / m * math.pi) * math.sin(a / n * 2 * math.pi) * s[2]) for a in range(n)] for b in range(m + 1)]
    o.grid(G, (lambda a, b: top if top and a < m // 2 else mat), closed=True, flip=False); weld(o); fix(o); ca, sa = math.cos(rx), math.sin(rx)
    M.join(o, lambda v: (v[0] + c[0], v[1] * ca - v[2] * sa + c[1], v[1] * sa + v[2] * ca + c[2])); return M

def lathe_x(M, c, prof, n, mat, side=1):
    """a wheel part: (radius, out) turned about the x axis; mat a name or function (ring) -> name"""
    G = [[(c[0] + side * o, c[1] + r * math.cos(a / n * 2 * math.pi), c[2] + r * math.sin(a / n * 2 * math.pi)) for a in range(n)] for r, o in prof]
    o = Mesh(); o.grid(G, (lambda a, b: mat(a) if callable(mat) else mat), closed=True, flip=side < 0); weld(o); M.join(o); return M

def sheet(M, bv, pts, d, mat, off=0.004, rings=2, cen=None):
    """a lamp, a grille, a sticker: an outline laid on the bodywork. pts: 3-D points in front of it, thrown along d"""
    D = Vector(d).normalized(); P = [Vector(p) for p in pts]; C = Vector(cen) if cen else sum(P, Vector()) / len(P); G = []; last = None
    def hit(p):
        h = bv.ray_cast(p - D * 2, D); return (h[0] - D * off) if h[0] else None
    for k in range(rings + 1): t = 1 - k / rings; G.append([hit(C + (p - C) * t) if t > 0 else hit(C) for p in P])
    ok = [h for r in G for h in r if h]
    if not ok: return M
    G = [[h or min(ok, key=lambda q: (q - (C + (p - C) * (1 - k / rings))).length) for p, h in zip(P, r)] for k, r in enumerate(G)]
    o = Mesh(); o.grid(G, mat, closed=True); weld(o)
    n = Vector()
    for f in o.f: a, b, c = (Vector(o.v[i]) for i in f[:3]); n += (b - a).cross(c - a)
    if n.dot(D) > 0: o.f = [tuple(reversed(f)) for f in o.f]
    M.join(o); return M

def ribbon(M, bv, pts, d, w, mat, off=0.0025, step=0.12, closed=False):
    """a shut line or a strip following the bodywork"""
    D = Vector(d).normalized(); P = [Vector(p) for p in pts] + ([Vector(pts[0])] if closed else []); S = [P[0]]
    for a, b in zip(P, P[1:]):
        n = max(1, round((b - a).length / step)); S += [a.lerp(b, k / n) for k in range(1, n + 1)]
    L = []; R = []
    for i, p in enumerate(S):
        t = (S[min(i + 1, len(S) - 1)] - S[max(i - 1, 0)]); t = (t - D * t.dot(D)).normalized(); s = t.cross(D).normalized() * (w / 2)
        for A, q in ((L, p - s), (R, p + s)):
            h = bv.ray_cast(q - D * 2, D); A.append((h[0] - D * off) if h[0] else None)
    for i in range(len(S) - 1):
        q = [L[i], R[i], R[i + 1], L[i + 1]]
        if any(x is None for x in q) or max((q[0] - q[3]).length, (q[1] - q[2]).length) > step * 3: continue
        n = (q[1] - q[0]).cross(q[2] - q[0]); I = [M.add(x) for x in q]; M.face(I if n.dot(D) < 0 else I[::-1], mat)
    return M

def quad(M, c, u, v, mat, uv=None):
    """a flat plate: centre, half-width vector, half-height vector"""
    c, u, v = Vector(c), Vector(u), Vector(v); I = [M.add(c - u - v), M.add(c + u - v), M.add(c + u + v), M.add(c - u + v)]
    M.face(I, mat, [(uv[0], uv[3]), (uv[2], uv[3]), (uv[2], uv[1]), (uv[0], uv[1])] if uv else None); return M

def hull(M, keys, mat, n=12, steps=3, axis=None):
    """a smooth body through cross-sections (z, bottom, top, half-width, squareness)"""
    c = [curve([(k[0], k[i]) for k in keys]) for i in range(1, 5)] if keys[0][0] < keys[-1][0] else None; G = []; zs = []
    for a, b in zip(keys, keys[1:]): zs += [a[0] + (b[0] - a[0]) * k / steps for k in range(steps)]
    zs.append(keys[-1][0])
    for z in zs:
        lo, hi, w, sq = (f(z) for f in c); row = []
        for k in range(n): a = k / n * 2 * math.pi; e = 2 / sq; row.append((w * math.copysign(abs(math.cos(a)) ** e, math.cos(a)), (lo + hi) / 2 + (hi - lo) / 2 * math.copysign(abs(math.sin(a)) ** e, math.sin(a)), z))
        G.append(row)
    o = Mesh(); o.part = M.part; o.grid(G, mat, closed=True)
    for g, e in ((G[0], 0), (G[-1], 1)): I = [o.add(p) for p in g]; o.face(I if e else I[::-1], mat if not callable(mat) else mat(0, 0))
    weld(o); fix(o); M.join(o); return M

def rot(o, part, M):
    for i in range(len(o.p)): o.p[i] = part
    M.join(o); return M

def pack(M, crease=38, rays=72, ground=True):
    """corner normals (soft up to `crease` degrees), light that reaches each corner; → arrays for one mesh"""
    weld(M, 1e-5); V = [Vector(v) for v in M.v]; cosc = math.cos(math.radians(crease)); fn = []; fa = []; at = [[] for _ in V]
    for i, f in enumerate(M.f):
        n = Vector()
        for k in range(1, len(f) - 1): n += (V[f[k]] - V[f[0]]).cross(V[f[k + 1]] - V[f[0]])
        fa.append(n.length); fn.append(n.normalized() if n.length > 1e-12 else Vector((0, 1, 0)))
        for j in f: at[j].append(i)
    bv = M.bvh(); rng = np.random.default_rng(7); u = rng.random((rays, 2)); r = np.sqrt(u[:, 0]); ph = u[:, 1] * 2 * np.pi; H = np.stack([r * np.cos(ph), r * np.sin(ph), np.sqrt(1 - u[:, 0])], 1)
    key = {}; out = []; idx = []
    def ao(p, n):
        a, b = frame_of(n); lit = 0.0
        for h in H:
            d = a * h[0] + b * h[1] + n * h[2]; hit = bv.ray_cast(p + n * 0.012 + d * 0.004, d, 1.6)
            if hit[0] is not None and MAT[M.m[hit[2]]][6] != 5: lit += 0.35 * min(1.0, hit[3] / 1.6); continue
            lit += 1.0 if d.y > -0.05 or not ground else 0.45 * smooth((p.y + 0.1) / 0.9) + 0.1
        return lit / rays
    for i, f in enumerate(M.f):
        mat = M.m[i]; co = []
        for k, j in enumerate(f):
            n = Vector()
            for q in at[j]:
                if fn[q].dot(fn[i]) >= cosc and M.p[q] == M.p[i] and (M.m[q] == mat or mat not in ("glass",)): n += fn[q] * (fa[q] + 1e-9)
            n = n.normalized() if n.length > 1e-12 else fn[i]; uv = M.uv[i][k] if i in M.uv else (0.0, 0.0)
            t = (j, round(n.x * 60), round(n.y * 60), round(n.z * 60), mat, M.p[i], round(uv[0] * 4096), round(uv[1] * 4096))
            if t not in key: key[t] = len(out); out.append((V[j], n, mat, M.p[i], uv))
            co.append(key[t])
        for k in range(1, len(co) - 1): idx += [co[0], co[k], co[k + 1]]
    pos = np.array([list(o[0]) for o in out], np.float32); nor = np.array([list(o[1]) for o in out], np.float32); uv = np.array([o[4] for o in out], np.float32)
    col = np.zeros((len(out), 4), np.uint8); fin = np.zeros((len(out), 4), np.uint8)
    for i, (p, n, mat, part, _) in enumerate(out):
        c = MAT[mat]; a = ao(p, n); g = (lambda x: int(round(255 * math.sqrt(max(0, min(1, x))))))          # (square-rooted, so dark paints keep their shade in 8 bits)
        col[i] = [g(c[0]), g(c[1]), g(c[2]), 255 if c[3] else 0]; fin[i] = [int(c[4] * 255), int(c[5] * 255), int(max(0.05, a) * 255), c[6] + 8 * part]
    return dict(pos=pos, nor=nor, uv=uv, col=col, fin=fin, idx=np.array(idx, np.uint32))
