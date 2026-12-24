"""Makes the pictures js/03yc-streets.js lays on the ground, the trees and the far skyline of the real places
(assets/bharat/street/). Run from game/:  python3 tools/bharat/streets.py   (numpy, scipy, Pillow)
Leaves and bark come from the Poly Haven scans already in the game (assets/world/tree.glb = island_tree_02,
assets/nature/palm_bark, assets/world/asphalt, all CC0); everything else is drawn here from noise."""
import io, json, math, random, struct
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
OUT = "assets/bharat/street/"; rng = np.random.default_rng(7); rnd = random.Random(7)

def noise(n, beta, lo=1, hi=1e9, seed=0, ax=1.0):          # tileable 1/f noise, 0..1; ax stretches it
    r = np.random.default_rng(seed); f = np.fft.fftfreq(n)*n; X, Y = np.meshgrid(f*ax, f); R = np.hypot(X, Y); R[0, 0] = 1
    A = R**(-beta/2)*((R >= lo) & (R <= hi)); A[0, 0] = 0; q = np.fft.ifft2(np.fft.fft2(r.standard_normal((n, n)))*A).real
    q = (q-q.mean())/q.std(); return np.clip(q*.18+.5, 0, 1)
def sm(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def rgb(*c): return np.array(c, float)
def save(a, name, q=80): Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(OUT+name, quality=q, optimize=True)
def normal(h, k):
    dx = (np.roll(h, -1, 1)-np.roll(h, 1, 1))*k; dy = (np.roll(h, -1, 0)-np.roll(h, 1, 0))*k; l = np.sqrt(dx*dx+dy*dy+1)
    return np.dstack([(-dx/l*.5+.5)*255, (dy/l*.5+.5)*255, (1/l*.5+.5)*255])
def glb(path):
    b = open(path, "rb").read(); jl = struct.unpack("<I", b[12:16])[0]; j = json.loads(b[20:20+jl]); base = 28+jl; out = []
    for im in j["images"]: v = j["bufferViews"][im["bufferView"]]; o = base+v.get("byteOffset", 0); out.append(Image.open(io.BytesIO(b[o:o+v["byteLength"]])).convert("RGB"))
    return out

# ---- four octaves of soft noise, one a channel: the shaders' dice
Image.fromarray(np.dstack([noise(256, 2.6, 1, 40, 1), noise(256, 1.8, 2, 90, 2), noise(256, 1.2, 5, 128, 3), noise(256, 2.2, 1, 128, 4)]).__mul__(255).astype(np.uint8), "RGBA").save(OUT+"noise.png", optimize=True)

# ---- asphalt: the scan without its two long cracks (they would show every few metres; ours are laid one by one)
a = np.asarray(Image.open("assets/world/asphalt_diff.jpg").convert("RGB"), float); n = a.shape[0]; g = a.mean(2)
dark = nd.gaussian_filter(g, 2, mode="wrap") < nd.gaussian_filter(g, 40, mode="wrap")-11
m = nd.gaussian_filter(nd.binary_dilation(dark, iterations=14).astype(float), 6, mode="wrap")[..., None]; m = np.clip(m*1.6, 0, 1)
b = np.roll(a, (330, 250), (0, 1)); mb = np.roll(m, (330, 250), (0, 1)); c = np.roll(a, (610, 137), (0, 1)); b = b*(1-mb)+c*mb
a = a*(1-m)+b*m; low = nd.gaussian_filter(a, (60, 60, 0), mode="wrap"); a = a-low+low.mean((0, 1)); a = (a-a.mean((0, 1)))*.8+rgb(74, 74, 75)
save(a, "asphalt.jpg", 72)

# ---- footpath: interlocking wavy blocks, 20 x 10 cm, one tile = 1.6 m
N = 768; y, x = np.mgrid[0:N, 0:N]/N*16; ro = np.floor(y); wav = .085*np.sin(x*math.pi*2)
yy = y+wav; ro = np.floor(yy); fy = yy-ro; xx = x/2+(ro % 2)*.5+.03*np.sin(yy*math.pi*2); co = np.floor(xx); fx = xx-co
d = np.minimum(np.minimum(fy, 1-fy)*.1, np.minimum(fx, 1-fx)*.2); h = sm(.0015, .009, d)
idr = ((co % 8)*8+(ro % 16)*131).astype(int); tone = np.random.default_rng(5).random(4096)[idr % 4096]; fine = noise(N, .7, 8, 400, 11); blot = noise(N, 2, 2, 40, 12)
v = 150+(tone-.5)*34+(fine-.5)*95+(blot-.5)*40; p = v[..., None]*rgb(1, .985, .95); p = p*(.42+.58*h[..., None])+(1-h[..., None])*rgb(26, 22, 15); save(p, "paver.jpg", 78)
save(normal(h*2.2+fine*.5+tone*.35, 1.1), "paver_nor.jpg", 80)

# ---- stone and cement: fine grain, soft blotches, a few pits; the slabs and their joints are drawn by the shader
N = 512; g = noise(N, .5, 20, 256, 21); b = noise(N, 1.7, 2, 60, 22); pits = sm(.86, .97, noise(N, .9, 14, 120, 23)); v = 160+(g-.5)*70+(b-.5)*70-pits*42
save(v[..., None]*rgb(1, .985, .955), "stone.jpg", 80); save(normal(g*.7+b*1.2-pits*1.6, 1.0), "stone_nor.jpg", 80)

# ---- things painted and spilt on the ground: one sheet with see-through parts (cells: CELL in js/03yc-streets.js)
A = Image.new("RGBA", (1024, 1024)); A.paste((60, 60, 60, 0), (0, 0, 1024, 1024))
def put(x, y, col, al): Q = np.dstack([np.broadcast_to(np.asarray(col, float), al.shape+(3,)) if np.ndim(col) == 1 else col, np.clip(al, 0, 1)*255]); A.paste(Image.fromarray(np.clip(Q, 0, 255).astype(np.uint8), "RGBA"), (x, y))
def edge(w, h, s, sd, k=6): e = np.minimum(np.minimum(np.arange(w)[None, :], np.arange(w)[::-1][None, :]), np.minimum(np.arange(h)[:, None], np.arange(h)[::-1][:, None])).astype(float); q = np.asarray(Image.fromarray((noise(256, 1.4, 3, 128, sd)*255).astype(np.uint8)).resize((w, h)), float)/255; return sm(0, s, e+(q-.5)*k*2), q
def paint(x, y, w, h, col, sd, wear=.42):                                      # road paint: chipped, thin in places
    e, q = edge(w, h, 3, sd, 3); q2 = np.asarray(Image.fromarray((noise(512, 1.25, 5, 200, sd+50)*255).astype(np.uint8)).crop((0, 0, w, h)), float)/255
    put(x, y, rgb(*col)*(1)-((q[..., None]-.4)*46), e*sm(wear-.1, wear+.09, q2*.55+q*.45)*.92)
paint(0, 0, 64, 256, (222, 220, 210), 31, .37); paint(64, 0, 64, 256, (214, 168, 46), 32, .4); paint(128, 0, 128, 256, (226, 224, 214), 33, .39)      # white strip, yellow strip, zebra bar
def shape(x, y, w, h, fn, sd, col=(224, 222, 212)):
    im = Image.new("L", (w*2, h*2)); fn(ImageDraw.Draw(im), w*2, h*2); mk = np.asarray(im.resize((w, h), Image.LANCZOS), float)/255; q = noise(512, 1.25, 5, 200, sd)[:h, :w]; put(x, y, rgb(*col)-((q[..., None]-.4)*40), mk*sm(.34, .5, q)*.9)
shape(256, 0, 96, 256, lambda d, w, h: (d.rectangle((w*.4, h*.3, w*.6, h), 255), d.polygon([(w*.5, 0), (w*.92, h*.36), (w*.08, h*.36)], 255)), 41)
shape(352, 0, 128, 256, lambda d, w, h: (d.rectangle((w*.6, h*.3, w*.76, h), 255), d.rectangle((w*.36, h*.24, w*.76, h*.33), 255), d.polygon([(0, h*.285), (w*.4, h*.1), (w*.4, h*.47)], 255)), 42)
def crack(d, w, h, x, y, a, l, r):
    while l > 0:
        nx, ny = x+math.cos(a)*9, y+math.sin(a)*9; d.line((x, y, nx, ny), fill=255, width=max(2, int(r))); x, y = nx, ny; a += rnd.uniform(-.5, .5); l -= 9; r *= .992
        if rnd.random() < .07 and r > 2: crack(d, w, h, x, y, a+rnd.choice((-1, 1))*rnd.uniform(.6, 1.2), l*.5, r*.7)
        if not (8 < nx < w-8 and 8 < ny < h-8): break
for i, (cx, cy, w_, h_) in enumerate(((480, 0, 256, 256), (736, 0, 256, 256), (480, 840, 256, 180))):      # cracks, three kinds: hairlines, half see-through
    im = Image.new("L", (1024, 1024)); d = ImageDraw.Draw(im); st = random.Random(400+i); rnd, keep = st, rnd
    if i == 1:
        for k in range(5): crack(d, 1024, 1024, rnd.uniform(300, 720), rnd.uniform(300, 720), k*1.3+rnd.uniform(-.4, .4), 420, 6)
    else: crack(d, 1024, 1024, 30, rnd.uniform(380, 640), rnd.uniform(-.2, .2), 1500 if i == 0 else 900, 7)
    rnd = keep; mk = np.asarray(im.resize((w_, h_), Image.LANCZOS), float)/255; brk = sm(.3, .5, noise(256, 1.4, 2, 60, 410+i))[:h_, :w_]; put(cx, cy, rgb(30, 29, 28), np.clip(np.maximum(mk*1.25, nd.gaussian_filter(mk, 2)*.7), 0, .62)*(.35+.65*brk))
def patch(x, y, w, h, sd, col, rim):                                           # a filled trench or pothole: tar near the road's own tone, an uneven outline, a thin bead of sealant round it
    v, u = np.mgrid[-1:1:h*1j, -1:1:w*1j]; q = np.asarray(Image.fromarray((noise(256, 1.9, 2, 60, sd)*255).astype(np.uint8)).resize((w, h)), float)/255; f2 = np.asarray(Image.fromarray((noise(256, 1.2, 6, 128, sd+5)*255).astype(np.uint8)).resize((w, h)), float)/255
    r = (np.abs(u)**5+np.abs(v)**5)**.2+(q-.5)*.42*np.minimum(1, h/w+.35)+(f2-.5)*.03; gr = noise(512, .4, 20, 256, sd+9)[:h, :w]; bead = sm(.80, .84, r)*(1-sm(.87, .9, r)); c = rgb(*col)+(gr[..., None]-.5)*52+(q[..., None]-.5)*22
    put(x, y, c*(1-bead[..., None]*.8)+bead[..., None]*.8*rgb(*rim), sm(.91, .86, r)*(.80+.15*bead))
patch(0, 256, 256, 192, 61, (62, 62, 63), (34, 34, 35)); patch(256, 256, 256, 96, 62, (80, 79, 77), (42, 41, 40)); patch(256, 352, 256, 96, 63, (66, 65, 65), (36, 36, 36))
def blot(x, y, w, sd, col, k, a):
    v, u = np.mgrid[-1:1:w*1j, -1:1:w*1j]; r = np.hypot(u, v); q = noise(256, 2.0, 2, 128, sd); q = np.asarray(Image.fromarray((q*255).astype(np.uint8)).resize((w, w)), float)/255; put(x, y, rgb(*col), sm(.95, .15, r+(q-.5)*k)*a*(.6+.8*q))
blot(512, 256, 192, 71, (18, 17, 18), 1.3, .62); blot(704, 256, 192, 72, (16, 15, 15), 1.8, .5); blot(896, 256, 128, 73, (92, 26, 16), 2.4, .6)      # oil, oil, paan
u = np.linspace(-1, 1, 128); U, V = np.meshgrid(u, u); r = np.hypot(U, V)                          # a soft round shadow, for what stands on the ground
put(768, 840, rgb(12, 11, 10), sm(1, .25, r)*.62)
def lid(d, w, h):
    d.ellipse((4, 4, w-4, h-4), 255)
v, u = np.mgrid[-1:1:192j, -1:1:192j]; r = np.hypot(u, v); rib = ((np.abs((u*8) % 1-.5) < .28) ^ (np.abs((v*8) % 1-.5) < .28)); q = noise(256, 1.4, 3, 128, 81)[:192, :192]
c_ = 58+rib*26+(q-.5)*50; c_ = np.where((r > .8) & (r < .86), 22, c_); c_ = np.where(r > .86, 92+(q-.5)*60, c_); put(0, 448, c_[..., None]*rgb(1, .96, .9), sm(.985, .96, r))             # manhole
gr = np.zeros((192, 256)); gr[:] = 72; gr[:, (np.arange(256) % 22) < 11] = 12; gr[:12] = gr[-12:] = 84; gr[:, :10] = gr[:, -10:] = 84; put(192, 448, (gr+(noise(256, 1.4, 3, 128, 82)[:192]-.5)*40)[..., None]*rgb(1, .97, .92), np.ones((192, 256)))     # drain grating
L4 = glb("assets/world/tree.glb"); LF = L4[4]; la = np.asarray(LF, float); mk = nd.binary_opening(la.max(2) > 26, iterations=2); lab, cnt = nd.label(mk); leaves = []
for i, s in enumerate(nd.find_objects(lab)):
    if (lab[s] == i+1).sum() < 5000: continue
    aa = nd.gaussian_filter((lab[s] == i+1).astype(float), 1.1); leaves.append(Image.fromarray(np.dstack([np.clip(la[s], 0, 255), np.clip((aa-.35)*3, 0, 1)*255]).astype(np.uint8), "RGBA"))
print("leaves", [l.size for l in leaves])
def leaf(size, ang, tint=(1, 1, 1), i=None, wide=1.0):
    l = leaves[rnd.randrange(len(leaves)) if i is None else i]; k = size/l.height; l = l.resize((max(2, int(l.width*k*wide)), max(3, int(size))), Image.LANCZOS)
    a = np.asarray(l, float).copy(); a[..., :3] *= rgb(*tint); return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), "RGBA").rotate(ang, expand=True, resample=Image.BICUBIC)
def stick(im, l, x, y): im.alpha_composite(l, (max(0, min(im.width-l.width, int(x-l.width/2))), max(0, min(im.height-l.height, int(y-l.height/2)))))
for cx, sd, dense in ((448, 1, 46), (704, 2, 90)):                                # fallen leaves, few and many
    im = Image.new("RGBA", (256, 192), (70, 54, 30, 0))
    for k in range(dense):
        t = rnd.choice(((1.5, .95, .5), (1.2, .8, .45), (1.7, 1.2, .5), (.8, .7, .4))); rr = rnd.gauss(0, .36); aa = rnd.uniform(0, 7); stick(im, leaf(rnd.uniform(13, 22), rnd.uniform(0, 360), t), 128+math.cos(aa)*rr*110, 96+math.sin(aa)*rr*80)
    A.paste(im, (cx, 448))
im = Image.new("RGBA", (256, 192), (120, 112, 100, 0)); d = ImageDraw.Draw(im)              # a little litter: paper, a cup, a wrapper
for k in range(9):
    x, y, a, s = rnd.uniform(30, 226), rnd.uniform(30, 160), rnd.uniform(0, 6), rnd.uniform(5, 13); c = rnd.choice(((214, 208, 196), (190, 184, 170), (150, 60, 44), (60, 92, 130), (176, 150, 90))); d.polygon([(x+math.cos(a+q)*s*(1 if j % 2 else .7), y+math.sin(a+q)*s*.8) for j, q in enumerate((0, 1.3, 3.0, 4.6))], fill=c+(255,))
A.paste(im, (0, 640))
e, q = edge(256, 192, 40, 91, 40); put(256, 640, rgb(136, 116, 88), e*sm(.3, .75, q)*.75)                                    # a drift of dust
def soil(w): v, u = np.mgrid[-1:1:w*1j, -1:1:w*1j]; m_ = np.maximum(abs(u), abs(v)); q = noise(256, 1.2, 4, 128, 93)[:w, :w]; c = (rgb(78, 60, 42)+(q[..., None]-.5)*90); rim = m_ > .84; c = np.where(rim[..., None], rgb(150, 143, 130)+(q[..., None]-.5)*50, c); put(512, 640, c, np.where(m_ < .985, 1.0, 0))
soil(192)                                                                     # the square of earth a street tree stands in
gap = noise(256, 2.4, 2, 40, 97)[:192, :256]; cells = nd.distance_transform_edt(np.asarray(Image.fromarray((sm(.47, .5, gap)*255).astype(np.uint8))) > 128); put(704, 640, rgb(84, 70, 52)+(noise(256, .8, 5, 128, 98)[:192, :256, None]-.5)*70, edge(256, 192, 26, 99, 30)[0]*sm(.5, .54, gap))      # where the paving is gone
def txt(s, x, y, w, h, font):
    from PIL import ImageFont
    f = ImageFont.truetype(font, 150); im = Image.new("L", (900, 220)); ImageDraw.Draw(im).text((450, 110), s, 255, f, "mm"); im = im.crop(im.getbbox()).resize((w, h), Image.LANCZOS); mk = np.asarray(im, float)/255; q = noise(512, 1.25, 5, 200, 44)[:h, :w]; put(x, y, rgb(222, 220, 210), mk*sm(.34, .5, q)*.9)
import glob
F = [f for f in glob.glob("/usr/share/fonts/**/*.ttf", recursive=True) if "Sans" in f and "Bold" in f and "Obl" not in f and "Ital" not in f]; print("font", F[:2]); txt("SLOW", 0, 840, 256, 180, F[0]); txt("BUS", 256, 840, 224, 180, F[0])
A.save(OUT+"decals.webp", quality=84, method=6, exact=True)

# ---- trees: sprays of real leaves
T = Image.new("RGBA", (1024, 1024), (46, 56, 24, 0))
def bg(im, c): a = np.asarray(im).copy(); m = a[..., 3] == 0; a[m, :3] = c; return Image.fromarray(a, "RGBA")
def twig(d, p, a, l, w, col=(62, 50, 38, 255)):
    for k in range(int(l/10)): q = (p[0]+math.cos(a)*10, p[1]+math.sin(a)*10); d.line((*p, *q), fill=col, width=max(1, int(w*(1-k*10/l)+1))); p = q; a += rnd.uniform(-.13, .13)
    return p, a
def spray(kind):                                                                # 512 px = about 2.5 m of crown: many fine twigs in loose bunches, an uneven edge, sky between them
    rs = 8 if kind == "rain" else 4; im = Image.new("RGBA", (1024, 1024)); d = ImageDraw.Draw(im); q = np.asarray(Image.fromarray((noise(256, 1.7, 2, 24, 300+rs)*255).astype(np.uint8)).resize((1024, 1024)), float)/255; tips = []; stalks = []
    for k in range(9): a = k*math.tau/9+rnd.uniform(-.3, .3); twig(d, (512+rnd.uniform(-60, 60), 512+rnd.uniform(-60, 60)), a, rnd.uniform(230, 380), 7)
    while len(tips) < (330 if kind == "rain" else 420):
        a = rnd.uniform(0, math.tau); r = 455*math.sqrt(rnd.random()); x, y = 512+math.cos(a)*r, 512+math.sin(a)*r; hole = q[int(y), int(x)]-.5+.13*(1-r/300)
        if hole < -.015 or r > 380+q[int(y), int(x)]*110: continue
        tips.append((x, y, a+rnd.uniform(-1.3, 1.3), r))
    n = len(tips)
    for i, (x, y, a, r) in enumerate(tips):
        dep = .36+.74*(i/n)**1.1; hue = rnd.uniform(-1, 1)                          # the ones behind are dark; each twig a green of its own
        if kind == "rain":                                                      # a feather: pairs of small leaflets along a thin stalk
            L = rnd.uniform(66, 104); aa = a
            for s in range(8):
                t = s/7; px, py = x+math.cos(aa)*L*(t-.4), y+math.sin(aa)*L*(t-.4); aa += .04
                for sd in (-1, 1): w = 27*(1-.45*abs(t-.45)); g_ = rnd.uniform(.88, 1.14)*dep; stick(im, leaf(w, -math.degrees(aa+sd*1.1)-90, ((1.06+.10*hue)*g_, 1.02*g_, .80*g_), wide=.68), px+math.cos(aa+sd*1.1)*w*.5, py+math.sin(aa+sd*1.1)*w*.5)
        else:
            for s in range(6): aa = a+(s-2.5)*.55+rnd.uniform(-.2, .2); w = rnd.uniform(34, 50); g_ = rnd.uniform(.82, 1.18)*dep; stick(im, leaf(w, -math.degrees(aa)-90, ((.92+.10*hue)*g_, .93*g_, .74*g_), wide=.9), x+math.cos(aa)*w*.6, y+math.sin(aa)*w*.6)
    return bg(im.resize((512, 512), Image.LANCZOS), (52, 58, 30))
T.paste(spray("rain"), (0, 0)); T.paste(spray("fig"), (512, 0))
im = Image.new("RGBA", (512, 1024)); d = ImageDraw.Draw(im)                          # ashoka: long wavy leaves hanging down
for k in range(5): twig(d, (256, 20), math.pi/2+(k-2)*.16, 800, 7)
for i in range(190): t = i/190; y = 60+rnd.random()*800; x = 256+rnd.uniform(-1, 1)*(90+110*math.sin(min(1, y/500)*1.6)); g_ = (.5+.6*t); stick(im, leaf(rnd.uniform(130, 175), 180+(256-x)*.12+rnd.uniform(-14, 14), (.80*g_, .92*g_, .66*g_), wide=.62), x, y+40)
T.paste(bg(im.resize((256, 512), Image.LANCZOS), (40, 60, 24)), (0, 512))
im = Image.new("RGBA", (512, 1024)); d = ImageDraw.Draw(im)                          # a palm frond, root at the bottom (v = 0)
for s in range(74):
    t = s/73; y = 1010-t*960; w = 235*math.sin(min(1, .16+t*1.05)*math.pi)**.55*(1 if t < .8 else 1-(t-.8)*2.4)
    if t < .1: continue
    for sd in (-1, 1): g_ = rnd.uniform(.72, 1.12); an = sd*(62-26*t+rnd.uniform(-5, 5)); stick(im, leaf(max(20, w), -an, (.94*g_, .98*g_, .66*g_), wide=.24), 256+sd*w*.5*math.sin(math.radians(abs(an))), y-w*.5*math.cos(math.radians(an)))
d.line((256, 1020, 256, 60), fill=(126, 128, 62, 255), width=9)
T.paste(bg(im.resize((256, 512), Image.LANCZOS), (62, 80, 32)), (256, 512))
bark = L4[7].resize((256, 256), Image.LANCZOS); ba = np.concatenate([np.asarray(bark, float), np.asarray(bark.transpose(Image.FLIP_TOP_BOTTOM), float)]); T.paste(Image.fromarray(np.clip(ba*.82, 0, 255).astype(np.uint8)).convert("RGBA"), (512, 512))
pb = np.asarray(Image.open("assets/nature/palm_bark_diff.jpg").convert("L").resize((128, 512)), float); pb = 128+(pb-pb.mean())*.55; pb += 10*np.sin(np.arange(512)/512*math.tau*14)[:, None]; T.paste(Image.fromarray(np.clip(pb[..., None]*rgb(1, .97, .9), 0, 255).astype(np.uint8)).convert("RGBA"), (768, 512))
im = Image.new("RGBA", (256, 1024)); d = ImageDraw.Draw(im)                          # hanging roots: a close brown fringe at the top, thinning to single hairs
for k in range(46):
    x = 128+rnd.gauss(0, 46); x = max(14, min(242, x)); l = rnd.triangular(240, 1000, 380)*(1-.35*abs(x-128)/128); y = 0; c = rnd.randint(70, 126); w = rnd.uniform(6, 12)
    while y < l: nx = x+rnd.uniform(-3, 3); d.line((x, y, nx, y+24), fill=(c, int(c*.87), int(c*.70), 255), width=max(2, int(w*(1-y/l)**.7))); x = nx; y += 24
T.paste(bg(im.resize((128, 512), Image.LANCZOS), (88, 74, 58)), (896, 512))
T.save(OUT+"trees.webp", quality=78, method=6, exact=True)

# ---- the city beyond the edge: 4 bays x 4 storeys of flats, seen from far away; four kinds side by side
W = Image.new("RGB", (512, 512)); d = ImageDraw.Draw(W); K = [((214, 204, 186), (92, 98, 104)), ((196, 186, 172), (70, 76, 84)), ((226, 222, 212), (104, 116, 128)), ((150, 160, 170), (84, 104, 124))]
for k, (wall, win) in enumerate(K):
    ox, oy = (k % 2)*256, (k//2)*256; d.rectangle((ox, oy, ox+255, oy+255), fill=wall)
    for f in range(4):
        for b in range(4):
            x, y = ox+b*64, oy+f*64; j = lambda c, a: (lambda f: tuple(int(min(255, v*f*(1+rnd.uniform(-.05, .05)))) for v in c))(1+rnd.uniform(-a, a))
            if k == 3: d.rectangle((x+2, y+8, x+61, y+55), fill=j(win, .25)); d.line((x+32, y+8, x+32, y+55), fill=(170, 178, 186), width=2); continue
            if (b+k) % 2: d.rectangle((x+5, y+10, x+58, y+50), fill=(64, 62, 60)); d.rectangle((x+16, y+16, x+44, y+48), fill=j(win, .3)); d.rectangle((x+2, y+38, x+61, y+56), fill=j(tuple(int(v*.93) for v in wall), .05))
            else: d.rectangle((x+16, y+16, x+48, y+48), fill=j(win, .3)); d.rectangle((x+13, y+50, x+51, y+54), fill=(150, 140, 126)); d.line((x+32, y+16, x+32, y+48), fill=wall, width=2)
            if rnd.random() < .3: d.rectangle((x+20, y+50, x+36, y+60), fill=(188, 188, 184))
        d.rectangle((ox, oy+f*64, ox+255, oy+f*64+4), fill=tuple(int(v*.72) for v in wall))
W.save(OUT+"skyline.jpg", quality=82)
import os
for f in sorted(os.listdir(OUT)): print(f, os.path.getsize(OUT+f)//1024, "KB")
