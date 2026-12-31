"""The bare ground is laid in 20 m pieces, flat between their corners: on a slope it can stand a few centimetres above the floor of a house
in the middle of one, and earth shows through the tiles. Under such houses it is cut out (their floor is there; the walls hide the edge).
Used by build.py; on the files as they are: python floors.py ../../assets/bharat/*.json"""
import base64, json, math, sys, numpy as np, shapely
from shapely.geometry import Polygon
from shapely.ops import unary_union
from shapely.strtree import STRtree
def grids(D):
    H, S = (np.frombuffer(base64.b64decode(D[k]), "<i2").reshape(n, n) / 100 for k, n in (("h", D["hN"]), ("d", D["dN"])))
    def at(A, x, z):
        n = len(A); u, v = (max(0, min(n - 1.001, (q + 480) * (n - 1) / 960)) for q in (x, z)); i, j = int(u), int(v); u -= i; v -= j
        return (A[j, i] * (1 - u) + A[j, i + 1] * u) * (1 - v) + (A[j + 1, i] * (1 - u) + A[j + 1, i + 1] * u) * v
    sm = lambda t: (lambda t: t * t * (3 - 2 * t))(max(0, min(1, t)))
    def land(x, z):                                # as landY in js/03u-bharat.js
        h, d = at(H, x, z), at(S, x, z)
        if D.get("ghat"):
            s = D["step"]; top = s[1] * math.ceil(36 / s[0])
            return s[1] * (math.floor(max(0, d) / s[0]) + 1) if d < 36 else top + (max(top - 1.5, h) - top) * sm((d - 36) / 60)
        return max(1.6, 2.3 + (h - 2.3) * sm(d / 60))
    return land
def poly(rs): q = [[(r[i] / 10, r[i + 1] / 10) for i in range(0, len(r), 2)] for r in rs]; return Polygon(q[0], [h for h in q[1:] if len(h) > 2]).buffer(0)
def ring(c): return [int(round(v * 10)) for p in c[:-1] for v in p]
def cut(D):
    """in place; how many houses had earth over their floor"""
    land = grids(D); G = [poly(r) for r in D["layers"]["ground"]]; T = STRtree(G); holes = {}; n = 0
    for b in D["b"]:
        p = poly(b[0]); base = max(land(b[0][0][i] / 10, b[0][0][i + 1] / 10) for i in range(0, len(b[0][0]), 2)) + .06
        L = [int(i) for i in T.query(p) if G[i].intersection(p).area > .3]
        # (which way the piece is cut into triangles isn't known here: its highest corner decides)
        if not L or max(land(x, y) for i in L for x, y in shapely.get_coordinates(G[i])) < base - .01: continue
        n += 1; h = p.buffer(-.12, join_style=2)
        for i in L: holes.setdefault(i, []).append(h)
    out = []
    for i, r in enumerate(D["layers"]["ground"]):
        if i not in holes: out.append(r); continue
        q = G[i].difference(unary_union(holes[i]))
        out += [[ring(list(c.coords)) for c in [g.exterior, *g.interiors] if Polygon(c).area > .02] for g in getattr(q, "geoms", [q]) if g.geom_type == "Polygon" and g.area > .05]
    D["layers"]["ground"] = out; return n
if __name__ == "__main__":
    for f in sys.argv[1:]:
        if f.endswith(".ways.json"): continue
        s = open(f, encoding="utf8").read(); D = json.loads(s); a = sum(len(r) for x in D["layers"]["ground"] for r in x); n = cut(D); t = json.dumps(D, separators=(",", ":"), ensure_ascii=False); open(f, "w", encoding="utf8").write(t)
        print(f, "houses:", n, "of", len(D["b"]), "numbers", a, "->", sum(len(r) for x in D["layers"]["ground"] for r in x), "bytes", len(s), "->", len(t))
