"""The people of the real streets (js/03zf-streetpeople.js): everyday Indian clothes on RocketBox bodies.
   1. node dump.mjs DUMPDIR        (opens the bodies, closes their fingers, poses them)
   2. python build.py DUMPDIR      (Blender's Python module: thins the bodies, sews kurtas and sarees, stands the poses
                                    on the ground)
   3. python3 sheets.py DUMPDIR    (Pillow: two sheets: plain clothes painted over the old ones, spot by spot
                                    of the body; and sixteen heads)
   4. node pack.mjs DUMPDIR        (squeezes it all into assets/city/people.bin)
"""
import bpy, bmesh, json, math, os, struct, sys
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
D = sys.argv[1]
# what a corner is made of when it is sewn on: 1 upper cloth, 2 lower cloth, 3 trimming, 4 black (the body itself is told by the paint sheet)
WHO = [  # name, body, garment, cap taken off, head from another body
    ("shirt", "Police_Male_05", None, True, None), ("polo", "Male_Adult_01", "trousers", False, None), ("kurta", "Police_Male_01", "kurta", True, None), ("office", "Police_Male_01", None, True, "Male_Adult_07"),
    ("saree", "Female_Adult_08", "saree", False, "Female_Adult_04"), ("kurti", "Female_Adult_08", "kurti", False, None), ("tee", "Female_Adult_01", None, False, None), ("boy", "Male_Child_01", None, False, None), ("girl", "Female_Child_02", None, False, None)]
ORDER = [("walk", 16), ("bag", 16), ("brolly", 16), ("push", 16), ("idle", 6), ("talk", 4), ("phone", 1), ("sit", 1), ("ride", 1), ("scoot", 1), ("pillion", 1)]
TRIS = ((2000, 960), (820, 290), (260, 80))       # body, head
bones = None

def load(n): return json.load(open(D + "/" + n + ".json"))
def mesh_of(d, hatoff):
    global bones; bones = d["main"]; P = np.array(d["pos"]).reshape(-1, 3); N = np.array(d["nor"]).reshape(-1, 3); U = np.array(d["uv"]).reshape(-1, 2); tris = []
    for a, n, m in d["groups"]:
        if m in ("body", "head"):
            for i in range(a, a + n, 3): tris.append((i, m == "head"))
    keyv, vid, W, V = {}, np.zeros(len(P), int), [], []
    for i in range(len(P)):
        k = tuple(np.round(P[i], 4))
        if k not in keyv: keyv[k] = len(V); V.append(P[i]); W.append(d["w"][i])
        vid[i] = keyv[k]
    F, UV, H = [], [], []
    for i, h in tris:
        f = (vid[i], vid[i + 1], vid[i + 2]); uv = U[i:i + 3].copy()
        if len(set(f)) < 3: continue
        c = uv.mean(0); u, v = c[0], 1 - c[1]
        if h and v > 0.62 and u < 0.37 and not (0.2 < u and v > 0.83): 
            if u < 0.2 or v < 0.8: 
                if d["name"] != "Female_Child_02" and u < 0.2: continue      # the inside of the mouth
        if hatoff and h and v > 0.56 and not (0.2 < u < 0.37 and v > 0.84): continue
        if d["name"] == "Police_Male_05" and not h and (0.305 < u < 0.366 or 0.64 < u < 0.698) and 0.475 < v < 0.575: continue      # the boards on an officer's shoulders
        if "Police" in d["name"] and h and c[1] < 0.2 and (u > 0.325 or c[1] > 0.135): continue      # scraps of the cap
        F.append(f); UV.append(uv); H.append(h)
    return np.array(V), W, F, UV, H

def under(V, W, F, UV, H, at, garment):
    """what a skirt or a long shirt hides is left out, so it cannot poke through"""
    if garment is None: return F, UV, H
    lo = {"saree": 0.16, "trousers": 0.11}.get(garment, at["L_Calf"][1] + 0.16); hi = {"saree": at["Spine"][1] - 0.02, "trousers": at["L_Calf"][1] + 0.12}.get(garment, at["Spine1"][1] - 0.09); ok = []
    for i, f in enumerate(F):
        c = V[list(f)].mean(0); arm = any("Arm" in bones[b] or "Hand" in bones[b] or "Finger" in bones[b] or "Forearm" in bones[b] for k in f for b, x in W[k] if x > 0.3) or abs(c[0]) > 0.3
        if arm or not (lo < c[1] < hi): ok.append(i)
    return [F[i] for i in ok], [UV[i] for i in ok], [H[i] for i in ok]

def islands(F, H, least):
    """leave out eyelashes, teeth and other crumbs from far away"""
    par = {}
    def g(a):
        while par.setdefault(a, a) != a: par[a] = par[par[a]]; a = par[a]
        return a
    for f in F: par[g(f[0])] = g(f[1]); par[g(f[1])] = g(f[2])
    n = {}
    for f in F: n[g(f[0])] = n.get(g(f[0]), 0) + 1
    return [i for i, f in enumerate(F) if n[g(f[0])] >= least]

def slim(V, W, F, UV, H, n, keep):
    """thin a body to n triangles with Blender's edge collapse, holding on to seams, weights and the face"""
    me = bpy.data.meshes.new("b"); me.from_pydata([tuple(v) for v in V], [], [tuple(int(i) for i in f) for f in F]); uvl = me.uv_layers.new(name="u"); mi = me.polygons
    for p, uv, h in zip(mi, UV, H):
        p.material_index = 0
        for k, l in enumerate(p.loop_indices): uvl.data[l].uv = uv[k]
    me.materials.append(bpy.data.materials.new("a")); me.materials.append(bpy.data.materials.new("b")); o = bpy.data.objects.new("b", me); bpy.context.scene.collection.objects.link(o)
    for i in range(22): o.vertex_groups.new(name=str(i))
    k = o.vertex_groups.new(name="keep")
    for i, w in enumerate(W):
        for b, x in w: o.vertex_groups[b].add([i], x, "REPLACE")
        hb = max(w, key=lambda e: e[1])[0]; k.add([i], keep(V[i], hb), "REPLACE")
    if len(F) > n:
        m = o.modifiers.new("d", "DECIMATE"); m.ratio = n / len(F); 
        if n > 300: m.vertex_group = "keep"; m.vertex_group_factor = 1.0; m.use_collapse_triangulate = True
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); r = e.to_mesh(); r.calc_loop_triangles(); uvd = r.uv_layers[0].data
    V2 = np.array([v.co[:] for v in r.vertices]); W2 = []
    for v in r.vertices:
        g = sorted(((x.group, x.weight) for x in v.groups if x.group < 22 and x.weight > 0.01), key=lambda e: -e[1])[:2] or [(0, 1.0)]; s = sum(x for _, x in g); W2.append([(b, x / s) for b, x in g])
    F2, UV2, H2 = [], [], []
    for t in r.loop_triangles: F2.append(tuple(t.vertices)); UV2.append(np.array([uvd[l].uv[:] for l in t.loops])); H2.append(False)
    e.to_mesh_clear(); bpy.data.objects.remove(o); return V2, W2, F2, UV2, H2

B = lambda n: bones.index(n)
class Out:
    def __init__(s): s.p, s.n, s.uv, s.w, s.r, s.sh, s.st, s.f = [], [], [], [], [], [], [], []
    def add(s, p, n, uv, w, r, sh, st): s.p.append(p); s.n.append(n); s.uv.append(uv); s.w.append(w); s.r.append(r); s.sh.append(sh); s.st.append(st); return len(s.p) - 1

def normals(V, F):
    n = np.zeros_like(V)
    for a, b, c in F: x = np.cross(V[b] - V[a], V[c] - V[a]); n[a] += x; n[b] += x; n[c] += x
    return n / np.maximum(1e-9, np.linalg.norm(n, axis=1))[:, None]

def body(o, V, W, F, UV, H, at, cell):
    N = normals(V, F); seen = {}
    for f, uv, h in zip(F, UV, H):
        ids = []
        for k, i in enumerate(f):
            u, v = min(1, max(0, uv[k][0])), min(1, max(0, 1 - uv[k][1])); key = (i, h, round(u, 3), round(v, 3))
            if key not in seen: seen[key] = o.add(V[i], N[i], (0.01 + 0.98 * u, 0.01 + 0.98 * v) if h else ((cell % 3 + 0.01 + 0.98 * u) / 3, (cell // 3 + 0.01 + 0.98 * v) / 3), W[i], 0, 1.0, 1 if h else 0)
            ids.append(seen[key])
        o.f.append(tuple(ids))

def smooth(t): t = max(0.0, min(1.0, t)); return t * t * (3 - 2 * t)
def sheetmesh(o, G, Wg, region, shade, both=False, closed=False):
    """a grid of cloth: rows of points, their weights, region by row"""
    G = np.array(G); nr, nc = G.shape[:2]; V = G.reshape(-1, 3); F = []
    for a in range(nr - 1):
        for b in range(nc - (0 if closed else 1)): c = (b + 1) % nc; F += [(a * nc + b, a * nc + c, a * nc + nc + c), (a * nc + b, a * nc + nc + c, a * nc + nc + b)]
    N = normals(V, F); mid = V.mean(0); s = sum(np.dot(N[i], (V[i] - mid) * (1, 0.0, 1)) for i in range(len(V)))
    if s < 0: F = [(a, c, b) for a, b, c in F]; N = -N
    seen = {}                                   # what a strip is made of is said face by face: corners on a border are there twice
    for j, f in enumerate(F):
        c = j // 2; w = nc - (0 if closed else 1); r = region(c // w, c % w); t = []
        if r is None: continue                  # a slit
        for i in f:
            if (i, r) not in seen: seen[(i, r)] = o.add(V[i], N[i], (0, 0), Wg[i // nc][i % nc], r, shade(i // nc, i % nc), 2)
            t.append(seen[(i, r)])
        o.f.append(tuple(t))

def skirt(o, V, W, at, top, bottom, flare, q, region, pleats, amp, ease=0.012, tuck=0.004, loose=False):
    """cloth hung round the hips and legs: follows the body's own outline, swings with both legs"""
    L = [i for i in range(len(V)) if any(b in (B("Pelvis"), B("Spine"), B("Spine1"), B("L_Thigh"), B("R_Thigh"), B("L_Calf"), B("R_Calf")) for b, _ in W[i]) and abs(V[i][0]) < 0.24]; P = V[L]; nc = (36, 18, 10)[q]; nr = (12, 7, 4)[q]; G, Wg = [], []; hip = at["Pelvis"][1]; knee = at["L_Calf"][1]; prev = None
    Y, E = [], []
    for a in range(nr + 1):
        t = a / nr if a < nr else 1; t = min(t, 1 - 0.055 / (top - bottom)) if a == nr - 1 else t * (1 - 0.055 / (top - bottom)) * nr / (nr - 1) if a < nr - 1 else 1; y = top + (bottom - top) * t; s = P[np.abs(P[:, 1] - y) < 0.045]; rx = (np.abs(s[:, 0]).max() if len(s) else 0.1) + ease; zf = (s[:, 2].max() if len(s) else 0.1) + ease; zb = (-s[:, 2].min() if len(s) else 0.1) + ease
        if prev: rx = max(rx, prev[0]) if y < hip + 0.05 else rx; zf = max(zf, prev[1] * 0.99); zb = max(zb, prev[2] * 0.985) if y < hip else zb
        prev = (rx, zf, zb); Y.append(y); E.append(prev)
    if loose:                                     # a long shirt hangs from the chest to the hips and does not follow the waist
        E0 = [list(e) for e in E]
        for k in range(3):
            for a in range(nr + 1):
                for i in range(a):
                    for j in range(a + 1, nr + 1): f = (Y[i] - Y[a]) / (Y[i] - Y[j]); E0[a][k] = max(E0[a][k], E[i][k] * (1 - f) + E[j][k] * f)
        E = E0
    for a in range(nr + 1):
        y = Y[a]; rx, zf, zb = E[a]; k = smooth((hip - y) / max(0.05, hip - bottom)); rx2, zf2, zb2 = rx + flare * k, zf + flare * k, zb + flare * k; row, wr = [], []
        if a == 0: rx2, zf2, zb2 = rx - ease - tuck, zf - ease - tuck, zb - ease - tuck
        for b in range(nc):
            an = b / nc * 2 * math.pi; x, z = math.cos(an), math.sin(an); f = 1 + (amp * k * (math.sin(an * pleats) + 0.5 * math.sin(an * (pleats * 2 + 1) + 1.3)) if q < 2 else 0); e = 0.86
            px = rx2 * f * math.copysign(abs(x) ** e, x); pz = (zf2 if z > 0 else zb2) * f * math.copysign(abs(z) ** e, z); row.append((px, y, pz))
            side = smooth(px / (rx2 * 1.3) + 0.5); legs = smooth((hip + 0.06 - y) / 0.22); lowr = 0.75 * smooth((knee + 0.12 - y) / 0.35)
            up = smooth((y - at["Pelvis"][1] - 0.04) / (at["Spine1"][1] - at["Pelvis"][1])) * (1 - legs); bs = {B("Spine1"): up, B("Pelvis"): (1 - legs * 0.82) * (1 - up), B("L_Thigh"): legs * 0.82 * side * (1 - lowr), B("R_Thigh"): legs * 0.82 * (1 - side) * (1 - lowr), B("L_Calf"): legs * 0.82 * side * lowr, B("R_Calf"): legs * 0.82 * (1 - side) * lowr}; wr.append(bs)
        G.append(row); Wg.append(wr)
    sheetmesh(o, G, Wg, region(nr), lambda a, b: (0.88 + 0.12 * math.sin(b / nc * 2 * math.pi * pleats)) * 0.98, closed=True)
    A = np.array(G); K = [(a * nc + b, a * nc + (b + 1) % nc, a * nc + nc + (b + 1) % nc, a * nc + nc + b) for a in range(nr) for b in range(nc)]; return A.reshape(-1, 3), [w for r0 in Wg for w in r0], [t for k0 in K for t in ((k0[0], k0[1], k0[2]), (k0[0], k0[2], k0[3]))]

def legs(o, V, W, at, top, q):
    """long trousers over somebody's shorts: a tube a leg, from inside the hem to the shoe"""
    nc = (14, 8, 5)[q]; nr = (8, 5, 3)[q]
    for sd, sg in (("L", 1), ("R", -1)):
        I = [i for i in range(len(V)) if W[i][0][0] in (B(sd + "_Thigh"), B(sd + "_Calf"))]; P = V[I]; s = P[np.abs(P[:, 1] - top) < 0.035]; c0 = (s.max(0) + s.min(0)) / 2; r0 = (s.max(0) - s.min(0)) / 2 + 0.006; ft = np.array(at[sd + "_Foot"]); G, Wg = [], []
        for a in range(nr + 1):
            t = a / nr; y = top + 0.02 - (top - 0.045) * t; k = smooth(t * 1.15); cx = c0[0] * (1 - k) + ft[0] * k; cz = c0[2] * (1 - k) + (ft[2] + 0.012) * k; rx = r0[0] * (1 - k) + 0.078 * k; rz = r0[2] * (1 - k) + 0.094 * k; rk = smooth((at["L_Calf"][1] - y) / 0.12 + 0.5)
            G.append([(cx + rx * math.cos(b / nc * 2 * math.pi) * (1 + 0.03 * math.sin(a * 2.1 + b)), y, cz + rz * math.sin(b / nc * 2 * math.pi)) for b in range(nc)]); Wg.append([{B(sd + "_Thigh"): 1 - rk, B(sd + "_Calf"): rk}] * nc)
        sheetmesh(o, G, Wg, lambda a, b: 2, lambda a, b: 0.93 + 0.05 * math.sin(a * 1.9 + b * 0.9) - (0.06 if a == nr else 0), closed=True)

def drape(o, V, W, F, path, width, q, lift=0.014, hang=0):
    """a length of cloth laid over the body: path = [(x, y, z, look direction)] shot onto the body"""
    F = [f for f in F if max(V[i][1] for i in f) < max(p[1] for p in path) + 0.05 and not any("Fore" in bones[b] or "Hand" in bones[b] or "Head" in bones[b] or "Neck" in bones[b] for i in f for b, x in W[i] if x > 0.4)]
    bv = BVHTree.FromPolygons([Vector(v) for v in V], [tuple(int(i) for i in f) for f in F]); na = (22, 12, 7)[q]; nb = (5, 3, 2)[q]; ks = np.linspace(0, 1, len(path)); P = np.array(path, float); C = lambda t: np.array([np.interp(t, ks, P[:, j]) for j in range(6)]); G, Wg = [], []; c0 = np.array([0, 1.15 * V[:, 1].max() / 1.6, 0])
    for a in range(na + 1):
        t = a / na; m = C(t); m2 = C(min(1, t + 0.02)); m1 = C(max(0, t - 0.02)); d = m2[:3] - m1[:3]; d /= max(1e-6, np.linalg.norm(d)); look = m[3:] / np.linalg.norm(m[3:]); side = np.cross(d, look); side /= max(1e-6, np.linalg.norm(side)); row, wr = [], []
        for b in range(nb + 1):
            p = m[:3] + side * (b / nb - 0.5) * width; h = bv.ray_cast(Vector(p - look * 0.6), Vector(look), 0.95); pt = np.array(h[0]) - look * lift if h[0] else None
            if pt is None: near = bv.find_nearest(Vector(p)); q0 = np.array(near[0]); pt = p if np.linalg.norm(p - q0) < 0.09 else q0 + (p - q0) / np.linalg.norm(p - q0) * 0.05; tri = near[2]
            else: tri = h[2]
            fw = {}
            for i in F[tri]:
                for bb, x in W[i]:
                    nm = bones[bb]; bb = B("Spine2") if ("Hand" in nm or "Fore" in nm) else B(nm[:2] + "Clavicle") if "Upper" in nm else B("Pelvis") if "Thigh" in nm or "Calf" in nm else bb; fw[bb] = fw.get(bb, 0) + x / 3
            row.append(pt); wr.append(fw)
        G.append(row); Wg.append(wr)
    G = np.array(G)
    for _ in range(2): G[1:-1] = 0.5 * G[1:-1] + 0.25 * (G[2:] + G[:-2])
    for a in range(len(G)):                       # clear of the blouse everywhere
        for b in range(nb + 1):
            near = bv.find_nearest(Vector(G[a, b])); q0 = np.array(near[0]); n0 = np.array(near[1]); d = float(np.dot(G[a, b] - q0, n0)); need = lift - 0.003
            if np.linalg.norm(G[a, b] - q0) < 0.06 and d < need: G[a, b] += n0 * (need - d)
    if hang: 
        last = G[-1].copy(); rows = [last + np.array([0, -hang * (k + 1) / 5, -0.012 * (k + 1)]) for k in range(5 if q < 2 else 1)] if q < 2 else [last + np.array([0, -hang, -0.05])]; G = np.concatenate([G, np.array(rows)]); Wg += [Wg[-1]] * len(rows)
    nr = len(G) - 1; sheetmesh(o, G, Wg, lambda a, b: 3 if a == nr - 1 or (q < 1 and b == 0) else 2, lambda a, b: 0.93 + 0.07 * math.cos(b * 2.2 + a * 0.4))

def clean(o):
    """two bones a corner"""
    for i, w in enumerate(o.w):
        it = sorted((w.items() if isinstance(w, dict) else w), key=lambda e: -e[1])[:2]; s = sum(x for _, x in it); o.w[i] = [(b, x / s) for b, x in it]

def qmat(q): x, y, z, w = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
def poses(d, V, W):
    """stand every pose on its lowest corner (sitting ones: hips at nought), measure the length of a step"""
    rows = []; info = {}; ia = np.array([w[0][0] for w in W]); ib = np.array([w[1][0] if len(w) > 1 else w[0][0] for w in W]); wa = np.array([w[0][1] for w in W])
    def skin(fr): M = [(qmat(f[3:]), np.array(f[:3])) for f in fr]; R = np.array([m[0] for m in M]); T = np.array([m[1] for m in M]); return wa[:, None] * (np.einsum("nij,nj->ni", R[ia], V) + T[ia]) + (1 - wa)[:, None] * (np.einsum("nij,nj->ni", R[ib], V) + T[ib]), R, T
    toe = {s: np.array(d["at"][s + "_Toe0"]) for s in "LR"}
    for k, n in ORDER:
        info[k] = [len(rows), n]; track = {"L": [], "R": []}
        for fr in d["frames"][k]:
            X, R, T = skin(fr); hip = R[0] @ np.array(d["at"]["Pelvis"]) + T[0]
            dy = -X[:, 1].min() if k not in ("sit", "ride", "scoot", "pillion") else -(hip[1] - 0.095); dz = 0 if k not in ("sit", "ride", "scoot", "pillion") else -hip[2]
            for s in "LR": b = bones.index(s + "_Toe0"); track[s].append((R[b] @ toe[s] + T[b])[[1, 2]] + (dy, dz))
            rows.append([[f[0], f[1] + dy, f[2] + dz] + f[3:] for f in fr])
        if n == 16:
            sp = []
            for s in "LR":
                t = np.array(track[s]); low = t[:, 0] < t[:, 0].min() + 0.02
                for i in range(n):
                    j = (i + 1) % n
                    if low[i] and low[j]: sp.append(t[i, 1] - t[j, 1])
            info[k].append(round(float(np.median(sp)) * n, 3))
    return rows, info

out = {}; geo = []; blob = b""; H = {"people": [], "main": None, "props": {}}; allrows = []
def pack(o):
    global blob; clean(o); n = len(o.p); v = bytearray()
    for i in range(n):
        w = o.w[i]; b0, x0 = w[0]; b1 = w[1][0] if len(w) > 1 else b0; p = o.p[i]; m = o.n[i]
        v += struct.pack("<4h4b2H4B4B", *[int(round(c * 8000)) for c in p], 0, *[max(-127, min(127, int(round(c * 127)))) for c in m], 0, int(max(0, min(1, o.uv[i][0])) * 65535), int(max(0, min(1, o.uv[i][1])) * 65535), b0, b1, int(round(x0 * 255)), o.r[i], int(max(0, min(1, o.sh[i])) * 255), o.st[i], 0, 0)
    f = np.array(o.f, dtype=np.uint16).tobytes(); at = len(blob); blob += bytes(v) + f + (b"\0\0" if len(f) % 4 else b""); return {"at": at, "v": n, "i": len(o.f) * 3}

for idx, (name, src, garment, hatoff, headof) in enumerate(WHO):
    d = load(src); V, W, F, UV, Hd = mesh_of(d, hatoff); at = d["at"]; tall = d["H"]
    ix = [i for i, h in enumerate(Hd) if not h]; mb = np.array([max(w, key=lambda e: e[1])[0] for w in W]); np.savez(D + "/map_" + name, V=V, bone=mb, F=np.array([F[i] for i in ix]), UV=np.array([UV[i] for i in ix]))          # for sheets.py
    open(D + "/map_" + name + ".json", "w").write(json.dumps({"src": src, "cell": idx, "bones": bones, "at": at, "tall": tall}))
    if garment == "kurta": ok = [i for i in range(len(F)) if Hd[i] or not (0.24 < UV[i][:, 1].min() and UV[i][:, 1].max() < 0.312 and 0.35 < UV[i][:, 0].min() and UV[i][:, 0].max() < 0.65)]; F, UV, Hd = [F[i] for i in ok], [UV[i] for i in ok], [Hd[i] for i in ok]          # no shirt collar: a plain band is sewn on below
    if headof:                                    # somebody else's head, moved on to this neck
        d2 = load(headof); V2, W2, F2, UV2, H2 = mesh_of(d2, False); k = (tall - at["Neck"][1]) / (d2["H"] - d2["at"]["Neck"][1]); V2 = (V2 - np.array(d2["at"]["Neck"])) * k + np.array(at["Neck"]); n0 = len(V); keepb = [i for i, h in enumerate(Hd) if not h]; keeph = [i for i, h in enumerate(H2) if h]
        F = [F[i] for i in keepb] + [tuple(int(j) + n0 for j in F2[i]) for i in keeph]; UV = [UV[i] for i in keepb] + [UV2[i] for i in keeph]; Hd = [False] * len(keepb) + [True] * len(keeph); V = np.concatenate([V, V2]); W = W + W2
    face = lambda p, b: 0.25 if bones[b] in ("Head",) and p[2] > at["Head"][2] + 0.03 else 0.8 if bones[b] in ("Head", "Neck") else 0.9 if "Hand" in bones[b] else 0.7
    lods = []
    for q, n in enumerate(TRIS):
        F1, U1, H1 = under(V, W, F, UV, Hd, at, garment)
        if q: ok = islands(F1, H1, 60 if q == 1 else 200); F1, U1, H1 = [F1[i] for i in ok], [U1[i] for i in ok], [H1[i] for i in ok]
        v, w, f, uv, h = [], [], [], [], []
        for part, k in ((False, n[0]), (True, n[1])):       # each with its own share, or the face would eat the coat
            ix = [i for i in range(len(F1)) if H1[i] == part]; used = sorted({j for i in ix for j in F1[i]}); re = {j: t for t, j in enumerate(used)}
            v2, w2, f2, u2, h2 = slim(V[used], [W[j] for j in used], [tuple(re[j] for j in F1[i]) for i in ix], [U1[i] for i in ix], [part] * len(ix), k, face); b0 = len(v); v += list(v2); w += w2; f += [tuple(j + b0 for j in t) for t in f2]; uv += u2; h += [part] * len(f2)
        v = np.array(v); o = Out(); body(o, v, w, f, uv, h, at, idx); s = tall / 1.72
        if garment == "trousers": legs(o, V, W, at, at["L_Calf"][1] + 0.17, q)
        body_v = np.array([i for i in range(len(V)) if i < (n0 if headof else len(V))]); Vb = V[body_v]; Wb = [W[i] for i in body_v]; Fb = [f for f, h in zip(F, Hd) if not h]
        def slit(m, trim):                         # open at both sides from the hip down
            nr = (12, 7, 4)[q]; nc = (36, 18, 10)[q]
            return lambda a, b: None if q < 2 and a / nr > 0.42 and b in (0, nc // 2) else (3 if trim and a == nr - 1 else m)
        if garment == "kurta":
            nc = (20, 12, 8)[q]; G = []; yb = at["Neck"][1]
            for h, g in ((-0.012, 0.004), (0.006, 0.0), (0.032, -0.004)): G.append([((0.066 + g) * math.cos(a), yb + 0.004 - 0.026 * math.sin(a) + h, 0.004 + (0.066 + g) * math.sin(a)) for a in [(b + 0.5) / nc * 2 * math.pi for b in range(nc)]])
            sheetmesh(o, G, [[{B("Neck"): 0.4, B("Spine2"): 0.6}] * nc] * 3, lambda a, b: 1, lambda a, b: 0.95 if a else 0.7, closed=True)
            skirt(o, Vb, Wb, at, at["Spine1"][1], at["L_Calf"][1] + 0.05, 0.04, q, lambda nr: slit(1, False), 5, 0.014, 0.007, 0.002, True)
        if garment == "kurti": sk = skirt(o, Vb, Wb, at, at["Spine1"][1] - 0.02, at["L_Calf"][1] + 0.02, 0.06, q, lambda nr: slit(1, True), 6, 0.022, 0.007, 0.002, True)
        if garment == "saree": sk = skirt(o, Vb, Wb, at, at["Spine"][1] + 0.02, 0.05, 0.075, q, lambda nr: (lambda a, b: 3 if a == nr - 1 else 2), 9, 0.035, 0.014)
        if garment in ("saree", "kurti"):
            y = lambda a: a * tall / 1.58; zt = at["L_Clavicle"][2] - 0.01; wide = 0.17 if garment == "saree" else 0.10; x1 = at["L_UpperArm"][0] * 0.60 + (0.02 if garment == "saree" else 0); ys = at["L_UpperArm"][1] + 0.07
            path = [(-0.14, y(0.95), 0.1, 0.4, 0, -1), (-0.07, y(1.05), 0.1, 0.1, 0, -1), (0.03, y(1.17), 0.1, 0, 0, -1), (x1 * 0.93, ys - 0.07, 0.09, 0, -0.45, -1), (x1, ys, zt, 0, -1, 0), (x1, ys - 0.07, -0.14, 0, -0.45, 1), (x1 * 0.95, y(1.13), -0.16, 0, 0, 1), (x1 * 0.85, y(0.99), -0.16, 0, 0, 1)]
            if garment == "kurti": path = [(0.085, y(0.86), 0.12, 0, 0, -1), (0.09, y(1.05), 0.12, 0, 0, -1)] + path[3:]
            Fb = [f for f in Fb if min(V[i][1] for i in f) > sk[0][:, 1].max() - 0.05] + [tuple(i + len(Vb) for i in t) for t in sk[2]]; Wb = Wb + [sorted(w.items(), key=lambda e: -e[1])[:2] for w in sk[1]]; Vb = np.concatenate([Vb, sk[0]])          # over the blouse, and over the skirt too
            drape(o, Vb, Wb, Fb, path, wide, q, lift=0.02, hang=0.42 if garment == "saree" else 0.25)
        lods.append(pack(o)); print(name, q, len(o.f), len(o.p))
    rows, info = poses(d, V, W); H["main"] = bones; H["people"].append({"n": name, "f": d["g"] == "f", "h": tall, "row": len(allrows), "moves": info, "lod": lods, "at": {k: at[k] for k in ("Head", "L_Hand", "R_Hand", "Spine2", "L_Fist", "R_Fist")}}); allrows += rows; print(name, info["walk"], info["bag"][2])

# ---- things carried: corners are measured from a bone, which they follow (umbrellas and bags hang straight)
def prop(name, bone, make):
    lods = []
    for q in range(2): o = Out(); make(o, q); lods.append(pack(o))
    H["props"][name] = {"bone": bone, "at": bone.replace("_Hand", "_Fist"), "lod": lods}
def lathe(o, prof, n, w, region, flat=1.0, cx=0, cz=0, shade=lambda a, b: 1.0, wave=0):
    G = [[(cx + r * math.cos(b / n * 2 * math.pi), y - (wave * r * (0.5 - 0.5 * math.cos(b / n * 2 * math.pi * 8)) if wave else 0), cz + r * flat * math.sin(b / n * 2 * math.pi)) for b in range(n)] for r, y in prof]; sheetmesh(o, G, [[{w: 1.0}] * n] * len(prof), region if callable(region) else (lambda a, b: region), shade, closed=True)
RH, LH, SP, HD = [None] * 4
def umbrella(o, q):
    b = B("R_Hand"); n = 32 if q == 0 else 16; R = 0.52
    lathe(o, [(R * math.sin(t), 0.60 + 0.20 * math.cos(t * 1.15) + 0.0) for t in (0.02, 0.3, 0.6, 0.9, 1.2, 1.5)], n, b, 1, wave=0.10, shade=lambda a, c: 1 if a < 5 else 0.85); lathe(o, [(0.008, -0.12), (0.008, 0.80)], 5, b, 4); lathe(o, [(0.001, -0.14), (0.016, -0.12), (0.016, 0.02), (0.001, 0.03)], 6, b, 4)
def tote(o, q):
    b = B("L_Hand"); lathe(o, [(0.02, -0.46), (0.17, -0.455), (0.185, -0.38), (0.17, -0.2), (0.15, -0.11), (0.14, -0.105)], 14 if q == 0 else 8, b, 1, 0.36, shade=lambda a, c: 0.85 + 0.15 * math.sin(c * 1.9 + a))
    for z in (-0.03, 0.03): sheetmesh(o, [[(x, -0.12 + (0.125) * (1 - (x / 0.085) ** 2), z + e) for x in np.linspace(-0.085, 0.085, 6)] for e in (-0.008, 0.008)], [[{b: 1.0}] * 6] * 2, lambda a, c: 3, lambda a, c: 1)
def backpack(o, q):
    b = B("Spine2"); n = 14 if q == 0 else 8; G = [[(rx * math.copysign(abs(math.cos(a)) ** 0.6, math.cos(a)), y, -0.22 + rz * math.copysign(abs(math.sin(a)) ** 0.6, math.sin(a))) for a in [k / n * 2 * math.pi for k in range(n)]] for y, rx, rz in ((0.17, 0.02, 0.01), (0.165, 0.10, 0.05), (0.10, 0.145, 0.08), (-0.1, 0.155, 0.095), (-0.24, 0.15, 0.09), (-0.27, 0.12, 0.06), (-0.275, 0.02, 0.01))]; sheetmesh(o, G, [[{b: 1.0}] * n] * 7, lambda a, c: 3 if a == 2 else 1, lambda a, c: 1, closed=True)
def helmet(o, q):
    b = B("Head"); n = 20 if q == 0 else 10; prof = [(0.001, 0.262), (0.055, 0.252), (0.10, 0.222), (0.128, 0.17), (0.136, 0.11), (0.132, 0.05), (0.118, 0.0)]
    lathe(o, prof, n, b, lambda a, c: 4 if 2 <= a <= 4 and 0.09 < c / n < 0.41 else 1, 1.12, cz=0.012)
prop("umbrella", "R_Hand", umbrella); prop("tote", "L_Hand", tote); prop("backpack", "Spine2", backpack); prop("helmet", "Head", helmet)

A = np.array(allrows); T = np.round(A[:, :, :3] * 8000).astype(np.int16); Q = np.round(A[:, :, 3:] * 32767).astype(np.int16)
H["rows"] = len(allrows); H["pose"] = len(blob); pad = np.concatenate([T, np.zeros(T.shape[:2] + (1,), np.int16), Q], 2); blob += pad.tobytes(); H["scale"] = 8000
h = json.dumps(H).encode(); h += b" " * (-len(h) % 4); open(D + "/people.raw", "wb").write(b"LVSP" + struct.pack("<I", len(h)) + h + blob); print(len(blob) >> 10, "KB raw", H["rows"], "poses")
