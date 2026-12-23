"""CC0 surface scans -> two sheets (colour, normal.xy + height), one square per layer, evened out so that they tile quietly.
Layers: see LAYERS; the azulejo layer is drawn here."""
import os, sys, zipfile, subprocess, io, math
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); RAW = f"{ROOT}/data/tex/raw"; OUT = f"{ROOT}/public/tex"; S = 1024
os.makedirs(OUT, exist_ok=True)
# name, source, saturation, mean colour (sRGB 0-255) or None, contrast
LAYERS = [("calcada", "a:PavingStones119", .28, (188, 184, 174), .95), ("asphalt", "a:Asphalt031", .4, (104, 104, 106), 1.1), ("sett", "a:PavingStones115B", .5, (112, 112, 114), .95),
          ("grass", "a:Grass004", .9, (98, 116, 56), .9), ("gravel", "p:floor_pebbles_01", .8, (178, 156, 122), .9), ("concrete", "a:Concrete034", .6, (166, 162, 154), 1.2),
          ("plaster", "a:Plaster001", .3, (200, 200, 200), 1.6), ("roof", "a:RoofingTiles014A", .9, (176, 98, 66), 1.0), ("limestone", "p:sandstone_blocks_08", .45, (206, 198, 180), 1.0),
          ("rubble", "p:castle_wall_slates", .7, (170, 152, 124), .95), ("azulejo", None, 1, None, 1), ("slab", "a:PavingStones136", .4, (196, 188, 170), 1.0)]
UA = "asset-fetch/1.0"
def fetch(src):
    if not src: return
    k, i = src.split(":"); d = f"{RAW}/{i}"; os.makedirs(d, exist_ok=True)
    if k == "a":
        if not os.path.exists(f"{d}/a.zip"): subprocess.run(["curl", "-sfL", "-A", UA, "-o", f"{d}/a.zip", f"https://ambientcg.com/get?file={i}_1K-JPG.zip"], check=True)
    else:
        for m in ("diff", "nor_gl", "disp"):
            if not os.path.exists(f"{d}/{m}.jpg"): subprocess.run(["curl", "-sfL", "-A", UA, "-o", f"{d}/{m}.jpg", f"https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/{i}/{i}_{m}_1k.jpg"], check=True)
def load(src):
    k, i = src.split(":"); d = f"{RAW}/{i}"
    if k == "a":
        z = zipfile.ZipFile(f"{d}/a.zip"); g = lambda s: next((Image.open(io.BytesIO(z.read(n))) for n in z.namelist() if n.endswith(s)), None)
        r = g("_Color.jpg"), g("_NormalGL.jpg"), g("_Displacement.jpg")
    else: r = tuple(Image.open(f"{d}/{m}.jpg") for m in ("diff", "nor_gl", "disp"))
    return [np.asarray(x.convert("RGB").resize((S, S), Image.LANCZOS)).astype(np.float32) if x else np.full((S, S, 3), 128., np.float32) for x in r]
def azulejo():
    """2x2 blocks of patterned tiles, each block 4x4 tiles of 14 cm: brushed pigment on a tin glaze, no two tiles quite alike."""
    K = 3; T = S//8*K; im = Image.new("RGB", (S*K, S*K), "#ece7da"); d = ImageDraw.Draw(im); rs = np.random.RandomState(3)
    blue, dk, mid, yl, gr, wh, br, lt = "#3d64a0", "#22407a", "#6d90bd", "#d3a03f", "#4f7f62", "#ece7da", "#8d5638", "#b7c9da"
    def pie(cx, cy, r, a, b, c): d.pieslice([cx-r, cy-r, cx+r, cy+r], a, b, fill=c)
    def dia(cx, cy, r, c): d.polygon([(cx, cy-r), (cx+r, cy), (cx, cy+r), (cx-r, cy)], fill=c)
    def star(cx, cy, r, c, n=8, q=.45, o=0): d.polygon([(cx+(r if i % 2 == 0 else r*q)*math.sin(i*math.pi/n+o), cy-(r if i % 2 == 0 else r*q)*math.cos(i*math.pi/n+o)) for i in range(2*n)], fill=c)
    def petal(cx, cy, a, r0, r1, w, c): u = (math.sin(a), -math.cos(a)); v = (-u[1], u[0]); P = [(cx+u[0]*(r0+(r1-r0)*t)+v[0]*w*s*math.sin(math.pi*t**.8), cy+u[1]*(r0+(r1-r0)*t)+v[1]*w*s*math.sin(math.pi*t**.8)) for s, tt in ((1, range(0, 13)), (-1, range(12, -1, -1))) for t in [q/12 for q in tt]]; d.polygon(P, fill=c)
    C = lambda x, y: ((x, y, 0), (x+T, y, 90), (x+T, y+T, 180), (x, y+T, 270))
    for ty in range(8):
        for tx in range(8):
            q = (tx//4)+2*(ty//4); x, y = tx*T, ty*T; c = (x+T/2, y+T/2)
            if q == 0:   # rings meeting at the tile corners, star between
                for cx, cy, a in C(x, y):
                    pie(cx, cy, T*.49, a, a+90, blue); pie(cx, cy, T*.40, a, a+90, wh); pie(cx, cy, T*.36, a, a+90, mid); pie(cx, cy, T*.33, a, a+90, wh); pie(cx, cy, T*.19, a, a+90, dk)
                    for k in range(3): petal(cx, cy, math.radians(a+90+15+k*30), T*.17, T*.32, T*.035, blue)
                star(*c, T*.25, blue, 4, .3); star(*c, T*.17, dk, 4, .35, math.pi/4); dia(*c, T*.06, yl)
            elif q == 1: # carpet pattern in blue and ochre
                for cx, cy, a in C(x, y): pie(cx, cy, T*.45, a, a+90, yl); pie(cx, cy, T*.38, a, a+90, wh); pie(cx, cy, T*.24, a, a+90, blue); pie(cx, cy, T*.12, a, a+90, yl)
                for k in range(4): petal(*c, k*math.pi/2, T*.06, T*.48, T*.10, blue); petal(*c, k*math.pi/2, T*.14, T*.40, T*.04, wh)
                for k in range(4): petal(*c, k*math.pi/2+.785, T*.05, T*.24, T*.06, yl)
                d.ellipse([c[0]-T*.07, c[1]-T*.07, c[0]+T*.07, c[1]+T*.07], fill=dk)
            elif q == 2: # large rosette over 2x2 tiles
                X, Y = x+(T if tx % 2 == 0 else 0), y+(T if ty % 2 == 0 else 0); a0 = {(0, 0): 180, (1, 0): 270, (1, 1): 0, (0, 1): 90}[(tx % 2, ty % 2)]
                pie(X, Y, T*.97, a0, a0+90, lt); pie(X, Y, T*.90, a0, a0+90, wh)
                for k in range(4): petal(X, Y, math.radians(a0+90+11.25+k*22.5), T*.30, T*.86, T*.085, blue if k % 2 else mid)
                pie(X, Y, T*.32, a0, a0+90, dk); pie(X, Y, T*.24, a0, a0+90, wh); pie(X, Y, T*.15, a0, a0+90, blue)
                ox, oy = x+(0 if tx % 2 == 0 else T), y+(0 if ty % 2 == 0 else T); pie(ox, oy, T*.30, (a0+180) % 360, (a0+180) % 360+90, blue); pie(ox, oy, T*.20, (a0+180) % 360, (a0+180) % 360+90, wh)
            else:        # small stencil in green and manganese
                dia(*c, T*.5, gr); dia(*c, T*.42, wh)
                for k in range(4): petal(*c, k*math.pi/2, T*.04, T*.34, T*.075, br); petal(*c, k*math.pi/2+.785, T*.04, T*.22, T*.05, gr)
                for cx, cy, a in C(x, y): pie(cx, cy, T*.15, a, a+90, br); pie(cx, cy, T*.08, a, a+90, wh)
    a = np.asarray(im).astype(np.float32); N = S*K; f = lambda k, m=1: (lambda z: (z-z.mean())/z.std())(gaussian_filter(rs.rand(N, N).astype(np.float32), k, mode="wrap"))*m
    yy, xx = np.mgrid[0:N, 0:N]; wx, wy = f(7, 1.5)+f(26, 2.2), f(7, 1.5)+f(26, 2.2); a = a[(yy+wy).astype(int) % N, (xx+wx).astype(int) % N]; a = gaussian_filter(a, (1.7, 1.7, 0), mode="wrap")
    base = np.array([236, 231, 218], np.float32); ink = np.clip(np.abs(a-base).sum(-1, keepdims=True)/150, 0, 1); br_ = (f(2.2)*.45+f(9)*.6+f(40)*.5)[..., None]; a = a+(base-a)*np.clip(.16+br_*.10, 0, .5)*ink; edge = np.clip(ink-gaussian_filter(ink, (7, 7, 0), mode="wrap"), 0, 1); a *= 1-.35*edge
    for ty in range(8):
        for tx in range(8): a[ty*T:(ty+1)*T, tx*T:(tx+1)*T] = a[ty*T:(ty+1)*T, tx*T:(tx+1)*T]*(.90+.14*rs.rand())*(1+(rs.rand(3)-.5)*.05)
    a *= 1+.02*f(1.2)[..., None]+.025*f(60)[..., None]; a = np.asarray(Image.fromarray(a.clip(0, 255).astype(np.uint8)).resize((S, S), Image.LANCZOS)).astype(np.float32)
    t = S//8; h = np.full((S, S), 170., np.float32)+gaussian_filter(rs.rand(S, S), 9, mode="wrap")*60; g = np.zeros((S, S), bool)
    for i in range(8): g[(i*t-1) % S], g[i*t], g[:, (i*t-1) % S], g[:, i*t] = True, True, True, True
    a[g] = a[g]*.4+np.array([128, 122, 110])*.6; h[g] = 60
    for _ in range(16): cy, cx = rs.randint(0, 8, 2)*t+rs.choice([3, t-3], 2); m = ((np.mgrid[0:S, 0:S][0]-cy)**2+(np.mgrid[0:S, 0:S][1]-cx)**2) < (3+rs.rand()*5)**2; a[m] = (176, 160, 138); h[m] = 70
    h = gaussian_filter(h, .8, mode="wrap"); gx, gy = np.roll(h, -1, 1)-np.roll(h, 1, 1), np.roll(h, -1, 0)-np.roll(h, 1, 0)
    return a, np.stack([128-gx*.5, 128+gy*.5, h], -1)
def layer(L):
    n, src, sat, mean, con = L
    if not src: return azulejo()
    c, nm, dp = load(src); gray = c.mean(-1, keepdims=True); c = gray+(c-gray)*sat
    low = gaussian_filter(c, (S/9, S/9, 0), mode="wrap"); c = c-low*.85+low.mean((0, 1))*.85
    m = c.mean((0, 1)); c = (c-m)/m.mean()*np.mean(mean)*con+np.array(mean)
    h = dp[..., 0]; lo, hi = np.percentile(h, [1, 99]); h = np.clip((h-lo)/max(hi-lo, 1), 0, 1)*255
    return c, np.stack([nm[..., 0], nm[..., 1], h], -1)
with ThreadPoolExecutor(8) as ex: list(ex.map(fetch, [l[1] for l in LAYERS])); R = list(ex.map(layer, LAYERS))
for k, nm, q in ((0, "color", 80), (1, "normal", 78)):
    im = Image.fromarray(np.clip(np.concatenate([r[k] for r in R]), 0, 255).astype(np.uint8)); im.save(f"{OUT}/{nm}.webp", quality=q, method=4)
    if k == 0: im.resize((340, 340*len(LAYERS)//1)).crop((0, 0, 340, 340*len(LAYERS))).save(f"{ROOT}/shots/_c.png")
    print(nm, os.path.getsize(f"{OUT}/{nm}.webp")//1024, "KB")
a = Image.open(f"{ROOT}/shots/_c.png"); sh = Image.new("RGB", (340*6, 680)); [sh.paste(a.crop((0, i*340, 340, i*340+340)), (i % 6*340, i//6*340)) for i in range(12)]; sh.save(f"{ROOT}/shots/layers.png")
