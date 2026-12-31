"""Step 2 of the real Indian places (js/03u-bharat.js): GEO/<area>.json + elevation → assets/bharat/<area>.json
  python build.py GEO_DIR ../../assets/bharat
Metres, x east, z south, from the area's centre; lengths are stored in decimetres.
Streets, footprints, water and parks are the real ones. HEIGHTS: only a few buildings have a
storey count in the open data; the rest are estimated from the footprint, use and place."""
import json, math, re, sys, base64, random, numpy as np, tifffile
from shapely.geometry import shape, Polygon, LineString, Point, box
from shapely.ops import unary_union
from shapely.affinity import affine_transform
from shapely.strtree import STRtree
from shapely import prepared, contains_xy, distance, points, make_valid
GEO, OUT = sys.argv[1], sys.argv[2]
H = 400                      # half the side of the built square
W = {"motorway":14,"trunk":14,"primary":11,"secondary":9,"tertiary":7.5,"residential":6,"living_street":4,"unclassified":6,"service":4,"unknown":3.4,"pedestrian":6,"footway":2.2,"path":2,"steps":2.6}
NOT_ = r"store|trust|samiti|group|ग्रुप|ghat|nasik|darshan|hotel|guest|tour|समिति|yoga|design|sarai|school|academy|worldwide|golden temple|darbaar|swarn mandir|committee|monkey|kukke|सेवा"
def faith_name(n, cat):      # a house of worship's own name (the lists also have shops, trusts, groups and pages about places elsewhere)
    if not n or len(n) > 60 or re.search(NOT_, n, re.I): return False
    if re.search(r"gurudwara|gurdwara", n, re.I): return True
    if re.search(r"temple|mandir|mahadev|\bdevi\b|मंदिर|मन्दिर|महादेव|शिवालय|संकठा", n, re.I): return cat != "religious_organization"
    return bool(re.search(r"\bchurch\b|cathedral|\bmasjid\b|\bmosque\b", n, re.I)) and "worship" in cat
# ---- what the other buildings are used for: Overture's category -> a kind js/03zb-daily.js can fit out
USE = {}
for k_,v_ in dict(food="restaurant casual_eatery food_service bar lounge food_and_drink", fast="fast_food_restaurant", cafe="cafe coffee_shop non_alcoholic_beverage_venue smoothie_juice_bar", cloth="fashion_and_apparel_store", grocery="food_and_beverage_store convenience_store warehouse_club_store",
    chem="pharmacy_and_drug_store", elec="electronics_store", books="books_music_and_video_store", gen="shopping specialty_store arts_crafts_and_hobby_store hardware_home_and_garden_store flowers_and_gifts_store sporting_goods_store second_hand_store personal_care_and_beauty_store musical_instrument_and_pro_audio_store", mall="shopping_mall department_store",
    bank="bank_or_credit_union", hotel="hotel lodging resort inn bed_and_breakfast private_lodging", school="elementary_school middle_school high_school preschool specialty_school educational_service", college="college_university", police="police_station",
    health="hospital outpatient_care_facility dental_clinic health_care diagnostics_imaging_or_lab_service reproductive_perinatal_and_womens_care", cinema="movie_theater", gym="gym fitness_studio sport_or_fitness_facility", office="government_office corporate_or_business_office professional_service b2b_office_and_professional_service travel_service financial_service real_estate_service",
    museum="museum art_gallery", library="library", salon="personal_or_beauty_service").items():
    for c_ in v_.split(): USE[c_] = k_
NEED = dict(grocery="Kirana Store", food="Dhaba", fast="Fast Food", chem="Medical Store", bank="Bank", school="Primary School", college="College", police="Police Station", health="Hospital", cinema="Cinema", mall="Shopping Mall", gym="Gym", library="Public Library")      # where the map lists none: one with a plain name
AREAS = {
 "mumbai":   dict(c=(18.9225,72.8325), tile="N18_00_E072", scale=1.0, floors=(3,6), lane=1.6, land=2.3, relief=0.25, ghat=0, walk=2.2),
 "jaipur":   dict(c=(26.9239,75.8255), tile="N26_00_E075", scale=0.85, floors=(2,4), lane=1.5, land=6.0, relief=0.8, ghat=0, walk=2.4),
 "varanasi": dict(c=(25.3085,83.0095), tile="N25_00_E083", scale=0.62, floors=(2,5), lane=1.25, land=10.4, relief=0.6, ghat=1, walk=1.2),
 "amritsar": dict(c=(31.6200,74.8765), tile="N31_00_E074", scale=0.85, floors=(2,5), lane=1.5, land=2.3, relief=0.1, ghat=0, walk=2.4),
}
# where the residents (js/06db-localsdata.js) learn, work and buy and the map has nothing: a use and a plain name for a building
# (by its door, cm), and stalls [kind, x, z, yaw] in cm and hundredths. Always last, so that no other thing's number changes
OURS = {"amritsar": dict(uses={(14674,-3499): ("museum","Sikh History Museum")}),      # (the halls round the pool: the map puts a cash machine in them)
    "varanasi": dict(uses={(-2727,22616): ("school","Primary School"), (3928,18875): ("weave","SILK LOOMS"), (-4507,25420): ("food","कचौड़ी जलेबी"), (1444,24576): ("chem","Medical Store")},
    things=[["cart:flowers",5830,22640,105,0],["cart:chai",4940,24150,105,0],["cart:veg",-300,24280,157,0],["cart:fruit",820,25380,223,0]])}
STEP, RISE = 1.4, 0.4        # the ghats: tread and riser (big stone steps)
def polys(g):
    if g.is_empty: return []
    if g.geom_type == "Polygon": return [g]
    return [p for q in getattr(g, "geoms", []) for p in polys(q)]
def ring(c): return [int(round(v*10)) for p in list(c)[:-1] for v in p[:2]]
def out(p): return [ring(p.exterior.coords)] + [ring(r.coords) for r in p.interiors if Polygon(r).area > .5]
def clean(g): return g if g.is_valid else make_valid(g)
def dem(cfg, n):
    """bare-ish earth on an n×n grid: lowest nearby, then blurred (the raw data includes roofs)"""
    a = tifffile.imread(f"{GEO}/{cfg['tile']}.tif"); la, lo = cfg["c"]; R, C = a.shape
    s = 25; r0 = (math.ceil(la)-la)*R; c0 = (lo-math.floor(lo))*C
    m = a[int(r0)-s:int(r0)+s+1, int(c0)-s:int(c0)+s+1].astype(float)
    k = 2; P = np.pad(m, k, mode="edge"); low = np.min([P[i:i+m.shape[0], j:j+m.shape[1]] for i in range(2*k+1) for j in range(2*k+1)], axis=0)
    for _ in range(10):
        P = np.pad(low, 1, mode="edge"); low = (P[:-2,1:-1]+P[2:,1:-1]+P[1:-1,:-2]+P[1:-1,2:]+4*P[1:-1,1:-1])/8
    dy = 111000/R; dx = 111320*math.cos(math.radians(la))/C; q = np.linspace(-480, 480, n)
    fy = q/dy+s; fx = q/dx+s; i = np.clip(fy.astype(int),0,2*s-1); j = np.clip(fx.astype(int),0,2*s-1); u=(fx-j)[None,:]; v=(fy-i)[:,None]
    g = (low[np.ix_(i,j)]*(1-u)+low[np.ix_(i,j+1)]*u)*(1-v)+(low[np.ix_(i+1,j)]*(1-u)+low[np.ix_(i+1,j+1)]*u)*v
    return g-np.median(g)
# ---- the way in and up: every building gets a door you can reach, stairs to every storey and the roof, a lift if tall
from scipy import ndimage
import shapely
from floors import cut                             # no earth over the floors (floors.py)
from names import invent                         # no real shop names (names.py)
def rect(x, z, a, w, l, v0=0.0):
    c, s = math.cos(a), math.sin(a); f = lambda u,v: (x-s*u+c*v, z+c*u+s*v)
    return Polygon([f(-w/2,v0), f(w/2,v0), f(w/2,l), f(-w/2,l)])
SHAFTS = [(2.5,4.0), (2.2,3.4)]                 # width, depth (two flights side by side and a half landing)
def edges(p):
    o = list(p.exterior.coords); o = o if p.exterior.is_ccw else o[::-1]
    return [(o[i], o[i+1]) for i in range(len(o)-1)]
ROADS = None                                     # the streets with their weight, for the place being built: (tree, lines, weights, names)
def fronts(x, y, nx, ny, street=None):
    """how well a door here faces a street: its class, how near, how squarely; street: only the one of that name"""
    if not ROADS: return 0
    t, L, W_, N_ = ROADS; best = 0; pt = Point(x, y)
    for i in t.query(pt.buffer(30)):
        if street and not any(q.lower() in (N_[i] or "").lower() for q in street): continue
        q = L[i].interpolate(L[i].project(pt)); dx, dy = q.x-x, q.y-y; g = math.hypot(dx, dy)
        if g > 30 or g < .3: continue
        c = (dx*nx+dy*ny)/g
        if c > .55: best = max(best, (6 if street else W_[i])*c*(1 if g < 12 else (32-g)/20))
    return best
def doors(p, free, want=None, street=None):
    """spots on the outline with reachable ground in front, best first: on the street the building faces; want: nearest to that point"""
    r = []
    for a,b in edges(p):
        l = math.dist(a,b)
        if l < 1.7: continue
        nx, ny = (b[1]-a[1])/l, -(b[0]-a[0])/l
        for t in ([.5] if l < 5 else [.5,.25,.75]) + ([.9/l+.02, 1-.9/l-.02] if l > 2.4 else []):
            x, y = a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t
            k = [free(x+nx*q, y+ny*q) for q in (.55,.85)]
            if k[0] and k[1]: r.append((math.hypot(x-want[0], y-want[1]) if want else -(1 if k[1] == 2 else 0)-min(l,8)/8-(t==.5)*.5-fronts(x, y, nx, ny)-(fronts(x, y, nx, ny, street) if street else 0), x, y, nx, ny))
    return sorted(r)[:6]
def reach(p, door, solids, targets):
    """can someone 0.7 m wide walk from the door to every target?"""
    x0,y0,x1,y1 = p.bounds; q = .2; X,Y = np.meshgrid(np.arange(x0,x1+q,q), np.arange(y0,y1+q,q))
    g = p.buffer(-.36)
    if solids: g = g.difference(unary_union([s.buffer(.42) for s in solids]))
    x,y,nx,ny = door; g = g.union(LineString([(x,y),(x-nx*.75,y-ny*.75)]).buffer(.16))
    m = contains_xy(g, X.ravel(), Y.ravel()).reshape(X.shape); lab,_ = ndimage.label(m)
    at = lambda a,b: lab[min(lab.shape[0]-1,max(0,int(round((b-y0)/q)))), min(lab.shape[1]-1,max(0,int(round((a-x0)/q))))]
    s = at(x-nx*.6, y-ny*.6); return s > 0 and all(at(*t) == s for t in targets), lab == s, m
def plan(p, floors, free, rnd, others=(), want=None, street=None):
    """door, stairs, lift, partitions: or None if nobody can get in"""
    D = doors(p, free, want, street)
    ok_ = [d for d in D if all(o.distance(LineString([(d[1]+d[3]*.4,d[2]+d[4]*.4),(d[1]+d[3]*.95,d[2]+d[4]*.95)])) > .37 for o in others)]      # exact: nobody's corner in the way
    if ok_: D = ok_
    if not D: return None
    inner = p.buffer(-.12); pi = prepared.prep(inner); E = edges(p)
    if floors < 2 and p.area < 60:
        for d in D:
            if reach(p, d[1:], [], [])[0]: return dict(d=d[1:], s=None, l=None, w=[])
        return dict(d=D[0][1:], s=None, l=None, w=[])
    tries = 0
    for w,l in SHAFTS:
        c = []
        for a,b in E:
            L = math.dist(a,b)
            if L < w: continue
            tx,ty = (b[0]-a[0])/L, (b[1]-a[1])/L; ix,iy = -ty, tx
            for t in np.arange(0, L, max(.6, L/14)):
                for (ax,ay,wd) in ((-ix,-iy,l+.16),(tx,ty,w/2+.16),(-tx,-ty,w/2+.16)):
                    x,y = a[0]+tx*t+ix*wd, a[1]+ty*t+iy*wd; c.append((x,y,math.atan2(ay,ax)))
        rnd.shuffle(c)
        for x,y,a in c:
            R = rect(x,y,a,w,l); front = rect(x,y,a,w,0,-1.0)
            if not (pi.contains(R) and pi.contains(front)): continue
            for d in D[:3]:
                if R.distance(Point(d[1]-d[3]*.7, d[2]-d[4]*.7)) < .5: continue
                ca,sa = math.cos(a), math.sin(a); T = [(x-sa*u-ca*.62, y+ca*u-sa*.62) for u in (-w/4,w/4)]; tries += 1
                if tries > 40: break
                if not reach(p, d[1:], [R], T)[0]: continue
                out_ = dict(d=d[1:], s=(x,y,a,w,l), l=None, w=[]); solids = [R]
                if floors >= 4 and p.area > 95:           # the lift: beside the stairs if it fits, else on a wall
                    lc = [(x-sa*u, y+ca*u, a) for u in (w/2+1.05, -w/2-1.05)]+[q for q in c[:160]]
                    for lx,ly,la_ in lc:
                        LR = rect(lx,ly,la_,1.8,1.8); fr = rect(lx,ly,la_,1.5,0,-1.1)
                        if pi.contains(LR) and pi.contains(fr) and LR.distance(R) > .1 and fr.distance(R) > .01 and LR.distance(front) > .01 and LR.distance(Point(d[1],d[2])) > 1.3:
                            T2 = T+[(lx-math.cos(la_)*.62, ly-math.sin(la_)*.62)]
                            if reach(p, d[1:], [R,LR], T2)[0]: out_["l"] = (lx,ly,la_); solids = [R,LR]; T = T2; break
                if p.area > 75:                              # rooms: cross walls, each with an opening
                    m = p.minimum_rotated_rectangle.exterior.coords; e1,e2 = sorted([(m[0],m[1]),(m[1],m[2])], key=lambda e:-math.dist(*e)); L = math.dist(*e1); ux,uy = (e1[1][0]-e1[0][0])/L, (e1[1][1]-e1[0][1])/L
                    n = max(1, int(L//7)); W_ = []; keep = unary_union([s.buffer(1.05) for s in solids]+[Point(d[1],d[2]).buffer(1.7)])
                    for k in range(1, n+1):
                        bx,by = e1[0][0]+ux*L*k/(n+1), e1[0][1]+uy*L*k/(n+1); ch = LineString([(bx-uy*200,by+ux*200),(bx+uy*200,by-ux*200)]).intersection(p)
                        for g in ([ch] if ch.geom_type == "LineString" else getattr(ch,"geoms",[])):
                            if g.length < 2.6 or g.intersects(keep): continue
                            gp = g.length*rnd.uniform(.35,.65); parts = [(0,gp-.65),(gp+.65,g.length)]
                            W_ += [(g.interpolate(i), g.interpolate(j)) for i,j in parts if j-i > .2]
                    if W_:
                        ls = [LineString([a_,b_]).buffer(.06) for a_,b_ in W_]; ok,lab,m_ = reach(p, d[1:], solids+ls, T)
                        if ok and lab.sum() > .93*m_.sum(): out_["w"] = [(a_.x,a_.y,b_.x,b_.y) for a_,b_ in W_]
                return out_
    for d in D:
        if reach(p, d[1:], [], [])[0]: return dict(d=d[1:], s=None, l=None, w=[])
    return dict(d=D[0][1:], s=None, l=None, w=[])
def street(done, main, segs, water):
    """0.4 m raster of where you can walk outdoors from the streets: 2 on a main street, 1 elsewhere"""
    q = .4; n = int(2*H/q); c = (np.arange(n)+.5)*q-H; X,Y = np.meshgrid(c,c); XX,YY = X.ravel(),Y.ravel(); solid = np.zeros(n*n, bool)
    for p in done:
        b = p.buffer(.36); x0,y0,x1,y1 = b.bounds; i0,i1,j0,j1 = [max(0,min(n,int((v+H)/q)+o)) for v,o in ((x0,0),(x1,2),(y0,0),(y1,2))]
        A,B_ = np.meshgrid(np.arange(i0,i1), np.arange(j0,j1)); k = (B_*n+A).ravel(); solid[k] |= contains_xy(b, XX[k], YY[k])
    if not water.is_empty: solid |= contains_xy(water.buffer(.5), XX, YY)
    solid = solid.reshape(n,n); solid[:12]=solid[-12:]=True; solid[:,:12]=solid[:,-12:]=True
    lab,_ = ndimage.label(~solid); big_ = np.bincount(lab[lab>0]).argmax(); ok = lab == big_; m = contains_xy(main, XX, YY).reshape(n,n); m = ndimage.binary_dilation(m, iterations=4)
    def f(x,y):
        i,j = int((x+H)/q), int((y+H)/q)
        return 0 if i<0 or j<0 or i>=n or j>=n or not ok[j,i] else 2 if m[j,i] else 1
    return f
# What is known about real buildings (published addresses and heritage listings), by name:
# the street the main door is on, the storeys (0: not known) and what is really in it ("": leave as the map has it)
CAUSEWAY = ("Colaba Road", "Shahid Bhagat Singh"); PAREKH = ("Nathalal",); MERRY = ("Boman Behram",); LANSDOWNE = ("Lansdowne",); STRAND = ("Ramchandani",); CIRCLE = ("Wellington Circus",); CAMA = ("Madame Cama",)
FACTS = {
 "Taj Mahal Tower": (STRAND, 20, "hotel"), "Regal Cinema": (CIRCLE, 3, "cinema"), "Majestic Aamdaar Niwas": (CIRCLE, 5, ""), "Maharashtra Police Headquarters": (("Shivaji",), 3, "police"),
 "Dhanraj Mahal": (("Shivaji",), 0, ""), "Royal Bombay Yacht Club": (("Shivaji",), 0, ""), "COTTAGE EMPORIUM": (("Shivaji",), 0, "gen"), "Department of Atomic Energy": (("Shivaji",), 0, "office"),
 "Hotel Suba Palace": (("Battery",), 5, "hotel"), "Gordon House Hotel": (("Battery",), 5, "hotel"), "Apollo Hotel": (LANSDOWNE, 4, "hotel"), "KC College of Management Studies": (LANSDOWNE, 0, "college"), "Linden House": (LANSDOWNE, 0, ""),
 "Indian Mercantile Mansion": (CAMA, 0, ""), "Amarchand Mansion": (CAMA, 0, ""), "YWCA International Centre": (CAMA, 0, "hotel"), "St Anne's High Scool": (CAMA, 0, "school"),
 "YMCA-Young Men Christian Association": (PAREKH, 0, "hotel"), "Clark House": (PAREKH, 0, ""), "Tanna House": (PAREKH, 4, "office"), "Cathedral of the Holy Name": (PAREKH, 0, ""), "Archbishop's House": (PAREKH, 0, ""),
 "Colaba Bus Depot": ((), 0, "office"), "GM Best office": ((), 0, "office"), "Indian Trade Promotion Organization": ((), 0, "office"), "Archdiocese of Bombay": ((), 0, "office"), "MSLTA guest House": ((), 0, "hotel"),
 "New India Assurance": (("Cooperage",), 0, "office"), "Campion School": (("Cooperage",), 5, "school"), "Holy Name High School": (("Convent",), 0, "school"), "Eucharistic Congress Building": (("Convent",), 0, "office"),
 "Metro House": (CAUSEWAY, 4, ""), "Holland House": (CAUSEWAY, 0, ""), "Cafe Leopold": (CAUSEWAY, 0, "cafe"), "Wesley Church ( C.N.I )": (CAUSEWAY, 0, ""), "Cusrow Baug": (CAUSEWAY, 0, ""), "Donald House": (CAUSEWAY, 0, "food"), "Rahim Mansion - I": (CAUSEWAY, 0, ""), "Rahim Mansion - II": (CAUSEWAY, 0, "food"), "Kulsum Terrace": (CAUSEWAY, 0, ""), "Cafe Churchill": (CAUSEWAY, 0, "cafe"),
 "Fosbery House 1921": (MERRY, 4, ""), "Churchill Chambers": (MERRY, 4, ""), "Hotel Diplomat": (MERRY, 4, "hotel"), "Sargent House": (("Allana",), 4, ""), "Hotel Ascot": (("Garden",), 4, "hotel"), "Sea Palace Hotel": (STRAND, 4, "hotel"), "Evelyn House": (STRAND, 0, ""), "Electric House": (("BEST",), 0, "office"),
 "government schoool manak chowk": ((), 0, "school"),      # (Jaipur: the map puts a jeweller's in it, its own name says what it is)
 "Hotel Kishan Aga Beg's": ((), 0, "hotel"), "Hotel Oliver": ((), 0, "hotel"), "Hotel Prosser's": ((), 0, "hotel"), "Northcote Nursing Home": ((), 0, "health"), "Colaba Police Colony": ((), 0, "flats"), "Merry Weather Pumping Station": ((), 1, "") }
# (and where the name of the street is not enough: the spot on the outline)
SPOT = {"Regal Cinema": (-4,-254), "Majestic Aamdaar Niwas": (-63,-220), "Indian Mercantile Mansion": (-72,-285.5), "Department of Atomic Energy": (172,-136), "Holy Name High School": (-182,-65)}
fact = lambda name, b: FACTS.get((b.get("names") or {}).get("primary") or "") if name in ("mumbai", "jaipur") else None
ONLY = sys.argv[3:]
for name, cfg in AREAS.items():
    if ONLY and name not in ONLY: continue
    rnd = random.Random(7); la, lo = cfg["c"]; kx = 111320*math.cos(math.radians(la)); ky = 110900
    T = lambda g: clean(affine_transform(shape(g), [kx,0,0,-ky,-lo*kx,la*ky]))
    d = json.load(open(f"{GEO}/{name}.json")); big, sq = box(-480,-480,480,480), box(-H,-H,H,H)
    water = unary_union([T(w["geometry"]) for w in d.get("water",[]) if w.get("subtype") in ("ocean","water","river") and "Polygon" in w["geometry"]["type"]]+[Polygon()]).intersection(big)
    if not water.is_empty: water = max(polys(water), key=lambda p: p.area) if name == "amritsar" else max(polys(water), key=lambda p: p.area).buffer(6).buffer(-12).buffer(6).simplify(.4); water = max(polys(water), key=lambda p: p.area)
    if name == "amritsar":           # the Amrit Sarovar: the causeway joins the island of the Harmandir Sahib to the bank
        ux,uz = .826,.564; HS = (2.6,2.6); way = LineString([(HS[0]-ux*9,HS[1]-uz*9),(HS[0]-ux*80,HS[1]-uz*80)]).buffer(3.2, cap_style=2); isle = rect(*HS, math.atan2(uz,ux), 23, 11.5, -11.5)
        water = Polygon(water.exterior).simplify(.8).difference(isle.union(way)); water = max(polys(water), key=lambda p: p.area)
    # ---- streets
    segs = []
    for s in d["segment"]:
        if s.get("subtype") != "road" or s["geometry"]["type"] != "LineString": continue
        lv = s.get("level_rules") or []
        if any((l.get("value") or 0) < 0 for l in lv): continue          # subways
        fl = [v for f in (s.get("road_flags") or []) for v in (f.get("values") or [])]
        if "is_tunnel" in fl: continue
        L = T(s["geometry"]).intersection(big)
        if not water.is_empty: L = L.difference(water.buffer(1))
        c = s.get("class") or "unknown"; w = W.get(c, 4)*(1 if c in ("primary","secondary") and name != "varanasi" else cfg["scale"])
        for l in ([L] if L.geom_type == "LineString" else getattr(L,"geoms",[])):
            if l.length > 1.5: segs.append((l, max(w, 2.0), c, (s.get("names") or {}).get("primary")))
    wt_ = dict(primary=4, secondary=4, tertiary=3.6, residential=3, unclassified=3, living_street=2.4, pedestrian=2.4, service=1, unknown=1); wt_ = {**wt_, **(dict(footway=1.6, path=1.2, steps=1.2, service=2) if cfg["lane"] < 1.7 and name == "varanasi" else {})}
    rs_ = [q for q in segs if wt_.get(q[2])]; ROADS = (STRtree([q[0] for q in rs_]), [q[0] for q in rs_], [wt_[q[2]]+(.5 if q[3] else 0) for q in rs_], [q[3] for q in rs_])
    foot = {"footway","path","steps","pedestrian"}
    lane = {"living_street","unknown"} | ({"residential","service"} if name == "varanasi" else set())
    main = unary_union([l.buffer(w/2, cap_style=2 if w > 6 else 1, join_style=1, quad_segs=3) for l,w,c,_ in segs if c not in foot and c not in lane])
    small = unary_union([l.buffer(w/2, quad_segs=2) for l,w,c,_ in segs if c in lane or c in foot])
    main = main.buffer(1.5, quad_segs=2).buffer(-1.5, quad_segs=2).intersection(sq).simplify(.12)
    keep = unary_union([main.buffer(.9), unary_union([l.buffer(max(cfg["lane"], w/2 if c not in lane|foot else 0), quad_segs=2) for l,w,c,_ in segs])])
    # ---- buildings
    B = []
    for b in d["building"]:
        for p in polys(T(b["geometry"])): B.append((p, b))
    B.sort(key=lambda q: -q[0].area); kept, tree_n = [], 0; small_pts = [q[0].centroid for q in B]
    cent = STRtree(small_pts); lines = STRtree([s[0] for s in segs]); accepted = []
    def road_len(p): return sum(segs[i][0].intersection(p).length for i in lines.query(p))
    for i,(p,b) in enumerate(B):
        c = p.centroid
        if p.area < 9 or abs(c.x) > H-3 or abs(c.y) > H-3: continue
        if (b.get("class") or "") in ("roof",) and p.area < 60: continue
        if p.area > 3500:                                     # a compound drawn as one block: a courtyard with wings round it
            inside = sum(1 for j in cent.query(p) if j != i and p.contains(small_pts[j]))
            if inside >= 3 or road_len(p) > 90: p = p.difference(p.buffer(-9, join_style=2))
        # a tower surveyed as part of a bigger, lower building (the Taj's, 20 storeys) is a building of its own
        for q in d.get("building_part") or []:
            if (q.get("num_floors") or 0) < 10 or (q.get("num_floors") or 0) < 2*(b.get("num_floors") or 0): continue
            for t in polys(T(q["geometry"])):
                if t.area > 150 and t.intersection(p).area > .9*t.area and t.area < .7*p.area:
                    nm = (b.get("names") or {}).get("primary") or ""; p = max(polys(p.difference(t.buffer(.15, join_style=2))), key=lambda g: g.area)
                    if "Taj Mahal Palace" in nm:      # and the low lobby at the tower's foot, facing the sea: the hotel's main entrance since the tower was built; the palace keeps its old door on the pool court
                        ax_, az_, ux_, uz_ = 93.9, 42.4, .9196, .3928; F_ = lambda u,v: (ax_+ux_*u-uz_*v, az_+uz_*u+ux_*v); south = Polygon([F_(-300,.08),F_(300,.08),F_(300,300),F_(-300,300)]); north = Polygon([F_(-300,-.08),F_(300,-.08),F_(300,-300),F_(-300,-300)])
                        lob = max(polys(p.intersection(north)), key=lambda g: g.area); p = max(polys(p.intersection(south)), key=lambda g: g.area); b = {**b, "want": (64.3, 89.9), "tower": 2}
                        accepted.append((lob, dict(names=dict(primary="Taj Mahal Palace, lobby"), num_floors=2, tower=2, want=(114.7, 30.3)))); print("taj: palace", round(p.area), "lobby", round(lob.area), "m2")
                    accepted.append((t, dict(names=dict(primary="Taj Mahal Tower" if "Taj" in nm else nm + " Tower"), num_floors=q["num_floors"], tower=1))); print("tower of", nm, round(t.area), "m2,", q["num_floors"], "storeys")
        accepted.append((p, b))
    done, res = [], []
    # the monuments' own footprints (their models: js/03u-bharat.js) come first
    def mon(poly, floors, nm, kind): done.append(poly); res.append((poly, dict(names=dict(primary=nm), num_floors=floors, mon=kind)))
    solidm = Polygon(); fore = Polygon()
    if name == "mumbai": solidm = rect(217.5-.614*11,59.3-.789*11,math.atan2(.789,.614),46,22,0).buffer(1.5)       # the Gateway: 43.6 x 19.7 m in the survey
    if name == "jaipur":
        # Hawa Mahal: 41 m of front on the bazaar, one room deep
        L = min((s[0] for s in segs if s[1] > 8 and s[0].length > 20), key=lambda l: l.distance(Point(132,-10))); t = L.project(Point(132,-10)); a_,b_ = L.interpolate(max(0,t-8)), L.interpolate(min(L.length,t+8)); ang = math.atan2(b_.y-a_.y, b_.x-a_.x)
        fx,fy = -math.sin(ang), math.cos(ang); s_ = -1 if fx > 0 else 1; fx,fy = fx*s_, fy*s_        # away from the street, west
        c0 = L.interpolate(t); off = .5
        while rect(c0.x+fx*off, c0.y+fy*off, math.atan2(fy,fx), 41.3, 8).buffer(1.8).intersects(main): off += .5
        hx,hy = c0.x+fx*off, c0.y+fy*off; mon(rect(hx,hy,math.atan2(fy,fx),41.3,8), 5, "Hawa Mahal", "hawa"); hawa = [hx,hy,math.atan2(fy,fx)]
        solidm = unary_union([rect(-92,-118,math.pi/2,30,24,-24), rect(hx,hy,math.atan2(fy,fx),46,0,-30)])       # (and nothing in front of Hawa Mahal)
    if name == "varanasi": mon(rect(118,-257,0,14,7,-7), 1, "Kashi Vishwanath Temple", "gold")          # in the middle of the temple's court
    if name == "amritsar":
        mon(rect(*HS, math.atan2(uz,ux), 16, 8, -8), 2, "Harmandir Sahib (Golden Temple)", "harm")
        solidm = unary_union([way.buffer(.5), isle, *[LineString([(x_,z_),(x_+dx*95,z_+dz*95)]).buffer(4, cap_style=2) for x_,z_,dx,dz in ((40,-65,uz,-ux),(48,67,.75,.66),(-58,58,-uz,ux),(100,-12,ux,uz))]])      # the ways in through the ring of buildings
    if name == "amritsar":               # the Akal Takht, facing the causeway: its surveyed outline squared up
        ak = [p for p,b in B if "Akal Takht" in ((b.get("names") or {}).get("primary") or "")]
        if ak:
            q_ = ak[0].minimum_rotated_rectangle; print("akal takht", [round(v) for v in q_.bounds], round(q_.area), "in water", round(q_.intersection(water).area)); mon(__import__("shapely.geometry.polygon", fromlist=["orient"]).orient(q_, 1.0), 3, "Sri Akal Takht Sahib", "akal"); e_ = sorted((list(zip(q_.exterior.coords, q_.exterior.coords[1:]))), key=lambda t: -math.dist(*t))[0]; l_ = math.dist(*e_); nx,ny = (e_[1][1]-e_[0][1])/l_, -(e_[1][0]-e_[0][0])/l_
            if nx*(HS[0]-q_.centroid.x)+ny*(HS[1]-q_.centroid.y) < 0: nx,ny = -nx,-ny
            from shapely.affinity import translate; solidm = solidm.union(unary_union([q_, translate(q_, nx*34, ny*34)]).convex_hull.buffer(.5)); fore = unary_union([q_, translate(q_, nx*34, ny*34)]).convex_hull      # its forecourt, open to the marble walk
    if done: keep = keep.union(unary_union([m.buffer(1.3) for m in done]))
    if not solidm.is_empty: keep = keep.union(solidm)
    for p,b in accepted:
        nm_ = (b.get("names") or {}).get("primary") or ""
        if name == "varanasi" and "Vishwanath Temple" in nm_ and p.area > 2000:      # surveyed as one block: a court with cloisters round it and four gates
            x0,y0,x1,y1 = p.bounds; p = Polygon(p.exterior).difference(Polygon(p.exterior).buffer(-6, join_style=2)).difference(LineString([(118,y0-9),(118,y1+9)]).buffer(3)).difference(LineString([(x0-9,-257),(x1+9,-257)]).buffer(3)); b = dict(names=dict(primary="Vishwanath Dham"), num_floors=1); parts_ = 8
        else: parts_ = 6 if p.interiors else 1
        q = p.difference(keep)
        if not water.is_empty: q = q.difference(water.buffer(38 if cfg["ghat"] else 14 if name == "amritsar" else 7))
        near = [o for o in done if o.intersects(q)]            # (footprints from two sources may overlap)
        if near: q = q.difference(unary_union(near).buffer(.05))
        q = q.buffer(-.4, join_style=2).buffer(.4, join_style=2).simplify(.25)
        for r in sorted(polys(q), key=lambda t: -t.area)[:max(parts_, 8 if name == "amritsar" and p.area > 9000 else 1)]:
            if r.area < 9 or not sq.contains(r): continue
            done.append(r); res.append((r,b))
    # blocks nobody could reach from a street become part of the neighbour they lean on
    free = street([r for r,_ in res], main, segs, water)
    for _ in range(12):
        shut = [i for i,(r,b) in enumerate(res) if not doors(r, free)]
        if not shut: break
        tree_ = STRtree([r for r,_ in res]); gone = set(); touched = set()
        for i in sorted(shut, key=lambda i: res[i][0].area):
            if i in gone or i in touched: continue
            r = res[i][0]; best = None
            for j in tree_.query(r.buffer(1.6)):
                if j == i or j in gone or j in touched or res[j][1].get("mon"): continue
                sh_ = r.buffer(1.0).intersection(res[j][0]).area
                if sh_ > .4 and (best is None or sh_ > best[0]): best = (sh_, j)
            if best:
                j = best[1]; u = r.union(res[j][0]).buffer(.85, join_style=2).buffer(-.85, join_style=2).simplify(.2)
                others = [res[k][0] for k in tree_.query(u) if k not in (i,j) and k not in gone]
                if others: u = u.difference(unary_union(others).buffer(.03))
                u = max(polys(u), key=lambda t: t.area); big1 = i if r.area > res[j][0].area and not (res[j][1].get("names") or {}).get("primary") else j; res[j] = (u, res[big1][1]); gone.add(i); touched.add(j)
            else: gone.add(i); touched.add(i)
        res = [q for k,q in enumerate(res) if k not in gone]
    print(name, "unreachable after joining:", sum(1 for r,_ in res if not doors(r, free)), "of", len(res)); done = [r for r,_ in res]
    blds = []; low_ = 0; all_ = STRtree(done)
    # the houses of worship: Overture's places, each given to the building it is in (or beside); then everything else by its use
    holy = {}; uses = {}; pn = lambda f: (f.get("names") or {}).get("primary"); val = lambda f: f.get("confidence") or 0; cat = lambda f: f.get("basic_category") or ""
    own = {id(r) for r,b in res if b.get("mon") or b.get("tower") or (fact(name, b) or (0,0,""))[2] or (b.get("class") or "") in ("temple","mosque","church","cathedral") or re.search(r"Yantra|Dham|Akal Takht|\b(Mandir|Temple|Masjid|Mosque|Cathedral|Church)\b", (b.get("names") or {}).get("primary") or "")}
    def give(f, to, lo, hi, reach_, bar):
        pt = T(f["geometry"]); c_ = [(done[j].distance(pt), j) for j in all_.query(pt.buffer(reach_))]
        c_ = [(q + (0 if lo < done[j].area < hi else 30), j) for q,j in c_ if q < reach_ and id(done[j]) not in to and id(done[j]) not in bar and lo*.55 < done[j].area < hi*2.2 and done[j].buffer(-1.2).area > 3]
        if c_: to[id(done[min(c_)[1]])] = pn(f)
        return bool(c_)
    near_mon = lambda f, d_: any(b.get("mon") and r.distance(T(f["geometry"])) < d_ for r,b in res)
    pl_ = sorted((f for f in d.get("place",[]) if val(f) > .5 and faith_name(pn(f), cat(f)) and re.search("worship|religious", cat(f)) and not near_mon(f, 12)), key=lambda f: -val(f)); seen_ = {(b.get("names") or {}).get("primary") for _,b in res}
    pl_ = [f for f in pl_ if pn(f) not in seen_ and not any(pn(f).split(" (")[0].lower()[:12] == (q or "").lower()[:12] for q in seen_)]
    n_ = sum(give(f, holy, 25, 420, 14, own) for f in pl_); print(name, "houses of worship from places", n_, "of", len(pl_), [pn(f) for f in pl_])
    kinds = {}; got = {}
    for f in sorted((f for f in d.get("place",[]) if val(f) > .5 and cat(f) in USE and pn(f) and len(pn(f)) < 42), key=lambda f: -val(f)):
        t_ = {}; k_ = USE[cat(f)]
        if give(f, t_, 30 if k_ not in ("mall","hotel","college","health","cinema","school") else 90, 900, 9, own | set(holy) | set(uses)): r_ = next(iter(t_)); uses[r_] = t_[r_]; kinds[r_] = k_; got[k_] = got.get(k_,0)+1
    for r,b in res:
        if (fact(name, b) or (0,0,""))[2] not in ("", "flats"): kinds[id(r)] = fact(name, b)[2]
    made_ = []; rr = random.Random(5); fr_ = [r for r,b in res if id(r) not in uses and id(r) not in holy and id(r) not in own and r.distance(main) < 6]
    for k_,nm_ in NEED.items():
        if got.get(k_) or not fr_: continue
        want = dict(mall=700, cinema=420, health=380, college=420, school=300).get(k_, 90); r_ = min(fr_, key=lambda r: abs(math.log(r.area/want))+rr.random()*.1); fr_.remove(r_); uses[id(r_)] = nm_; kinds[id(r_)] = k_; made_.append(k_)
    print(name, "uses", got, "added with a plain name", made_)
    for r,b in res:
        nm = (b.get("names") or {}).get("primary"); n = b.get("num_floors"); a = r.area; est = 0
        if not n and b.get("height"): n = max(1, round(b["height"]/3.2))
        if not n:
            est = 1; lo_, hi = cfg["floors"]; n = rnd.randint(lo_, hi)
            if a < 28: n = 1
            elif a < 60: n = min(n, 3)
            if name == "mumbai" and a > 700 and n < 4: n = 4
            if (b.get("class") or "") in ("roof","garage","shed"): n = 1
        cl = b.get("class") or ""; k = 1 if cl in ("temple","cathedral","church","mosque") or (nm and re.search(r"\b(Mandir|Temple|Masjid|Mosque|Cathedral|Church)\b", nm)) else 0
        if id(r) in holy and not b.get("mon"): k = 1; nm = holy[id(r)]
        if nm and "Yantra" in nm: k = 2
        if b.get("mon"): k = {"hawa":3,"gold":1,"harm":1,"akal":1}[b["mon"]]
        if nm and "Akal Takht" in nm: k = 1
        if k in (1,2): n = 2 if b.get("mon") == "harm" else 3 if nm and "Akal Takht" in nm else 1
        if fact(name, b) and fact(name, b)[1]: n = fact(name, b)[1]; est = 0
        if nm == "Taj Mahal Palace": n = 6; est = 0
        pl = plan(r, n, free, rnd, [done[j] for j in all_.query(r.buffer(2)) if done[j] is not r], b.get("want") or (SPOT.get(nm) if fact(name, b) else None), (fact(name, b) or ((),))[0])
        if not pl: continue
        if b.get("mon") == "hawa":              # its stairs in the middle, where all five storeys are; the door at the back
            x,y,g_ = hawa; ca,sa = math.cos(g_), math.sin(g_); f = lambda u,v: (x-sa*u+ca*v, y+ca*u+sa*v); q = f(1.1,6.0)
            dr = [d for d in doors(r, free)]; pl = dict(d=pl["d"], s=(*f(-3.4,4.9), g_+math.pi/2, 2.5, 4.0), l=None, w=[])
            print("hawa", hawa, "door", pl["d"], reach(r, pl["d"], [rect(*pl["s"])], [(pl["s"][0]-math.cos(pl["s"][2])*.62, pl["s"][1]-math.sin(pl["s"][2])*.62)])[0])
        if b.get("mon") == "harm":              # its four doors: the first is the one from the causeway; the stairs in a corner
            f = lambda u,v: (HS[0]-uz*u+ux*v, HS[1]+ux*u+uz*v); a_ = math.atan2(uz,ux); pl = dict(d=(*f(0,-8), -ux, -uz), s=(*f(-6.4,2.6), a_, 2.5, 4.0), l=None, w=[]); print("harmandir", reach(r, pl["d"], [rect(*pl["s"])], [f(-6.4,1.98)])[0])
        if k == 1: pl["w"] = []
        if n > 1 and not pl["s"]: n = 1; low_ += 1          # too small for a staircase: one storey
        i1 = lambda v: int(round(v*100)); d_ = pl["d"]
        blds.append([out(r), int(n), k, nm or 0, est, [i1(d_[0]),i1(d_[1]),i1(math.atan2(d_[3],d_[2]))], [i1(v) for v in pl["s"]] if pl["s"] else 0, [i1(v) for v in pl["l"]] if pl["l"] else 0, [i1(v) for w_ in pl["w"] for v in w_], kinds.get(id(r), 0), uses.get(id(r), 0)])
    print(name, "with stairs", sum(1 for q in blds if q[6]), "lifts", sum(1 for q in blds if q[7]), "rooms", sum(1 for q in blds if q[8]), "single-storey for lack of room", low_, "storeys", sum(q[1] for q in blds))
    used = unary_union(done)
    land = sq.difference(water) if not water.is_empty else sq
    walk = main.buffer(cfg["walk"], quad_segs=2).difference(main)
    if name == "varanasi": walk = walk.union(small)
    else: walk = walk.union(small.difference(main))
    pav = walk.intersection(land).difference(used.buffer(.02))
    if name == "amritsar": court = Polygon(water.exterior).buffer(6).buffer(-5).buffer(15).union(fore).difference(water).difference(used.buffer(.02)).difference(main); pav = pav.union(court).union(way.difference(used)).union(isle.difference(used))
    if name == "varanasi": pav = pav.union(box(78,-281,157,-233).difference(used.buffer(.02)).difference(main))      # the temple's paved court
    if cfg["ghat"]: pav = pav.difference(water.buffer(36)); main = main.difference(water.buffer(36))
    pav = pav.buffer(-.15).buffer(.15).simplify(.1)
    green = unary_union([T(l["geometry"]) for l in d.get("land_use",[]) if "Polygon" in l["geometry"]["type"] and l.get("class") in ("park","garden","grass","recreation_ground","pitch","playground")]+[Polygon()]).intersection(land).difference(used).difference(main).difference(pav).buffer(-.2).buffer(.2)
    main = main.intersection(land)
    # layers cut into 20 m squares, so they follow the ground
    def cells(g):
        r = []
        for q in polys(g):
            x0,y0,x1,y1 = q.bounds
            for i in range(int(x0//20), int(x1//20)+1):
                for j in range(int(y0//20), int(y1//20)+1):
                    for c in polys(q.intersection(box(i*20,j*20,i*20+20,j*20+20))):
                        if c.area > .05: r.append(out(c))
        return r
    apron = water.buffer(36) if cfg["ghat"] else Polygon()
    ground = land.difference(unary_union([main, pav, green, apron]))
    lay = dict(road=cells(main), pave=cells(pav), green=cells(green), ground=cells(ground))
    kerb = [ring(list(r.coords)) for p in polys(pav) for r in [p.exterior,*p.interiors] if Polygon(r).area > 2]
    # ---- heights and the distance to the water
    N = 49; g = np.clip(dem(cfg, N)*cfg["relief"], -2.5, 3.5); land_h = cfg["land"]+g
    M = 481 if name == "amritsar" else 241; q = np.linspace(-480,480,M); X,Y = np.meshgrid(q,q)
    if not water.is_empty:
        P = points(X.ravel(),Y.ravel()); ins = contains_xy(water, X.ravel(), Y.ravel())
        sd = np.where(ins, -distance(P, water.exterior), distance(P, water)).reshape(M,M)
    else: sd = np.full((M,M), 200.)
    ghats = []
    if cfg["ghat"]:
        def cont(t): return water.buffer(t, quad_segs=6)
        prev = cont(0)
        k = 0
        while k*STEP < 36:
            nx = cont(min(36, (k+1)*STEP)); band = nx.difference(prev).intersection(sq)
            rs = [ring(list(l.coords)+[l.coords[-1]]) for l in getattr(prev.boundary.intersection(sq),"geoms",[prev.boundary.intersection(sq)]) if l.geom_type == "LineString" and l.length > 1]
            ghats.append([[c for p in polys(band) for c in [out(p)] if p.area > .5], rs]); prev = nx; k += 1
    shore = []
    if not water.is_empty:
        b = water.exterior.intersection(sq.buffer(-.01)); shore = [ring(list(l.coords)+[l.coords[-1]]) for l in getattr(b,"geoms",[b]) if l.geom_type == "LineString" and l.length > 1]
    # ---- trees: the mapped ones, more in the parks and along the big streets
    trees = [[p.x,p.y] for p in (T(t["geometry"]) for t in d.get("land",[]) if t.get("class") == "tree") if sq.contains(p)]
    bad = prepared.prep(unary_union([used.buffer(1.6), main.buffer(.5), water.buffer(3) if not water.is_empty else Polygon()]))
    def tr(x,y,gap):
        if not bad.contains(Point(x,y)) and abs(x)<H-4 and abs(y)<H-4 and all((x-a)**2+(y-b)**2 > gap*gap for a,b in trees): trees.append([x,y])
    for p in polys(green):
        x0,y0,x1,y1 = p.bounds
        for _ in range(int(p.area/70)):
            x,y = rnd.uniform(x0,x1), rnd.uniform(y0,y1)
            if p.contains(Point(x,y)) and p.exterior.distance(Point(x,y)) < 14: tr(x,y,7)
    gap = {"mumbai":13,"jaipur":26,"varanasi":34,"amritsar":30}[name]; lamps = []
    for l,w,c,_ in segs:
        if c in foot or c in lane: continue
        t = rnd.uniform(0,gap); 
        while t < l.length:
            a,b = l.interpolate(t), l.interpolate(min(l.length,t+.5)); L = a.distance(b) or 1; nx,ny = -(b.y-a.y)/L, (b.x-a.x)/L; s = rnd.choice((-1,1)); o = w/2+1.1
            tr(a.x+nx*s*o, a.y+ny*s*o, 8); t += gap*rnd.uniform(.7,1.3)
    treeP = STRtree([Point(t) for t in trees]) if trees else None
    for l,w,c,_ in segs:
        if c in foot: continue
        g_ = 26 if c not in lane else 40; t = g_/2; s = 1
        while t < l.length:
            a,b = l.interpolate(t), l.interpolate(min(l.length,t+.5)); L = a.distance(b) or 1; nx,ny = -(b.y-a.y)/L, (b.x-a.x)/L; o = w/2+.5; x,y = a.x+nx*s*o, a.y+ny*s*o; P_ = Point(x,y)
            if abs(x)<H-4 and abs(y)<H-4 and not main.contains(P_) and used.distance(P_) > .25 and (water.is_empty or water.distance(P_) > (37 if cfg["ghat"] else 3)) and all((x-e[0])**2+(y-e[1])**2 > 200 for e in lamps): lamps.append([x,y,math.atan2(-nx*s,-ny*s)])
            t += g_; s = -s
    # ---- things in the street: where the map has them (toilets, cash machines, bus stops, signals, taps), and vendors' carts and swings of ours
    things = []; D_ = [Point(q[5][0]/100, q[5][1]/100) for q in blds]; dt = STRtree(D_); lt_ = [Point(l[0],l[1]) for l in lamps]+[Point(t) for t in trees]; ob = STRtree(lt_) if lt_ else None
    wet_ = water.buffer(3) if not water.is_empty else Polygon(); solid_ = prepared.prep(unary_union([used.buffer(1.0), wet_, main.buffer(.05)])); taken = []
    if cfg["ghat"]: wet_ = water.buffer(40); solid_ = prepared.prep(unary_union([used.buffer(1.0), wet_, main.buffer(.05)]))
    def free_(q, dgap): return sq.buffer(-6).contains(q) and not solid_.intersects(q) and not any(q.distance(D_[j]) < dgap for j in dt.query(q.buffer(dgap))) and not (ob is not None and any(q.distance(lt_[j]) < .7 for j in ob.query(q.buffer(.8)))) and not any(q.distance(t) < 1.4 for t in taken)
    def place_(kd, x, y, w, l, rad, nm_=0, road=False, dgap=2.6):          # the nearest free spot of its size, turned to the street
        best = None
        for r_ in np.arange(0, rad, .8):
            for t in range(max(1, int(r_*5))):
                a_ = t/max(1,int(r_*5))*2*math.pi; px,py = x+math.cos(a_)*r_, y+math.sin(a_)*r_; P_ = Point(px,py)
                if not sq.contains(P_) or used.contains(P_): continue
                L = min((segs[i][0] for i in lines.query(P_.buffer(30)) if segs[i][2] not in foot), key=lambda l_: l_.distance(P_), default=None)
                if L is None: continue
                s_ = L.project(P_); c_ = L.interpolate(s_); e_ = L.interpolate(min(L.length, s_+1)); b_ = L.interpolate(max(0, s_-1)); g_ = math.atan2(e_.y-b_.y, e_.x-b_.x); nx,ny = -math.sin(g_), math.cos(g_)
                if (c_.x-px)*nx+(c_.y-py)*ny < 0: nx,ny = -nx,-ny
                yaw = math.atan2(-nx, -ny); q = rect(px,py,math.atan2(ny,nx),w,l/2,-l/2)
                if road and q.distance(main) > 2.5: continue
                if free_(q.union(rect(px,py,math.atan2(-ny,-nx),w*.8,l/2+.8,0)) if not road else q, dgap): taken.append(q); things.append([kd,int(round(px*100)),int(round(py*100)),int(round(yaw*100)),nm_]); return True
        return False
    inf = lambda *c_: [(T(f["geometry"]).centroid, (f.get("names") or {}).get("primary") or 0) for f in d.get("infrastructure",[]) if f.get("class") in c_ and f["geometry"]["type"] == "Point" and sq.buffer(-8).contains(T(f["geometry"]))]
    cnt = {}
    for kd,cl,w,l,rad,least in (("sulabh",("toilets",),5.4,4.6,34,1),("atm",("atm",),2,2,24,2),("bus",("bus_stop","bus_station"),4.4,1.7,24,2),("tap",("drinking_water","fountain"),1.4,.9,16,2)):
        for p_,nm_ in inf(*cl): cnt[kd] = cnt.get(kd,0)+place_(kd, p_.x, p_.y, w, l, rad, nm_, kd == "bus")
        mains = [s_[0] for s_ in segs if s_[2] not in foot and s_[0].length > 25]; t = 0
        while cnt.get(kd,0) < least and t < 60: t += 1; p_ = rr.choice(mains).interpolate(rr.random(), normalized=True); cnt[kd] = cnt.get(kd,0)+place_(kd, p_.x, p_.y, w, l, 14, 0, kd == "bus")
    for p_,_ in inf("traffic_signals"):
        L = min((s_ for s_ in segs if s_[2] not in foot), key=lambda s_: s_[0].distance(p_)); s_ = L[0].project(p_); e_ = L[0].interpolate(min(L[0].length, s_+2)); b_ = L[0].interpolate(max(0, s_-2)); g_ = math.atan2(e_.y-b_.y, e_.x-b_.x); c_ = L[0].interpolate(s_)
        for sg in (1,-1):
            for o_ in np.arange(L[1]/2+.4, L[1]/2+14, .5):
                px,py = c_.x-math.sin(g_)*o_*sg, c_.y+math.cos(g_)*o_*sg; q = Point(px,py)
                if not main.contains(q) and used.distance(q) > .4 and sq.buffer(-4).contains(q) and not any(q.distance(t) < 1 for t in taken): things.append(["signal",int(px*100),int(py*100),int(round(math.atan2(math.cos(g_)*sg, math.sin(g_)*sg)*100)),0]); taken.append(q.buffer(.2)); cnt["signal"] = cnt.get("signal",0)+1; break
    t = k = 0; carts = ["chai","golgappa","fruit","juice","snack","veg","corn","kulfi"]; streets_ = [s_ for s_ in segs if s_[2] not in foot and s_[1] > 5 and s_[0].length > 12] or [s_ for s_ in segs if s_[0].length > 12]
    while k < 26 and t < 260:
        t += 1; p_ = rr.choice(streets_)[0].interpolate(rr.random(), normalized=True)
        if place_("cart:"+carts[k % 8], p_.x, p_.y, 2.1, 1.3, 8): k += 1
    cnt["cart"] = k
    for g_ in sorted(polys(green), key=lambda g: -g.area)[:4]:
        c_ = g_.representative_point()
        if g_.area > 260: cnt["play"] = cnt.get("play",0)+place_("play", c_.x, c_.y, 11, 8, 20)
    t = 0; spots = [g_.representative_point() for g_ in sorted(polys(green), key=lambda g: -g.area)[:12]]          # swimming pools, in a park or on open ground
    while cnt.get("pool",0) < 2 and t < 420:
        p_ = spots[t] if t < len(spots) else Point(rr.uniform(-370,370), rr.uniform(-370,370)); t += 1
        if all(math.hypot(q[1]/100-p_.x, q[2]/100-p_.y) > 120 for q in things if q[0] == "pool"): cnt["pool"] = cnt.get("pool",0)+place_("pool", p_.x, p_.y, 17.4, 14, 12)
    print(name, "street", cnt)
    roads = [[ring(list(l.coords)+[l.coords[-1]]), int(w*10), c, nm or 0] for l,w,c,nm in segs if l.intersects(sq) and c not in ("footway","path","steps")]
    for q in blds:
        if (q[5][0],q[5][1]) in OURS.get(name,{}).get("uses",{}): q[9],q[10] = OURS[name]["uses"][(q[5][0],q[5][1])]
    things += OURS.get(name,{}).get("things",[])
    invent(blds, things)
    b64 = lambda a: base64.b64encode(np.asarray(a).round().astype("<i2").tobytes()).decode()
    o = dict(v=1, name=name, half=H, center=[la,lo], ghat=cfg["ghat"], step=[STEP,RISE], hN=N, h=b64(land_h*100), dN=M, d=b64(np.clip(sd,-300,300)*100),
        layers=lay, kerb=kerb, ghats=ghats, shore=shore, water=cells(water.intersection(big)), b=blds, trees=[[round(v*10) for v in t] for t in trees],
        lamps=[[round(l[0]*10),round(l[1]*10),round(l[2]*100)] for l in lamps], roads=roads, things=things)
    print(name, "houses with the ground cut out", cut(o))
    s = json.dumps(o, separators=(",",":"), ensure_ascii=False); open(f"{OUT}/{name}.json","w").write(s)
    import gzip
    print(name, len(s)//1024,"KB, gz",len(gzip.compress(s.encode()))//1024, "| buildings",len(blds),"estimated heights",sum(b[4] for b in blds),"trees",len(trees),"lamps",len(lamps),"roads",len(roads),"dem ±",round(float(g.min()),1),round(float(g.max()),1))
