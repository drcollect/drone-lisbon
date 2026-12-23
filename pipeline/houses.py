"""Kinds of Lisbon houses: which footprint gets which, storey heights, cut street corners. Used by 1_layers.py; src/houses.js knows the same kinds by number.
0 plain, 1 cottage, 2 Pombaline block, 3 tiled 19th-century front, 4 early 1900s with curved window heads, 5 Estado Novo and later, 6 empty house"""
import json, math, random, subprocess, collections
import numpy as np, shapely
from shapely.geometry import Polygon, LineString, Point
GF, FH, PAD = [4, 3, 4.3, 4, 4, 3.7, 4], [3.1, 2.6, 3.2, 3.3, 3.3, 2.9, 3.1], [0, .12, .4, .4, .85, .3, .1]  # ground storey, other storeys, wall above the last ceiling: same numbers in src/houses.js
AREA = [("old", [(330, -900), (930, -900), (1000, -120), (180, -170), (180, -480)]), ("old", [(-120, -1500), (420, -1500), (420, -780), (-120, -780)]), ("old", [(-985, -330), (-765, -330), (-765, -15), (-985, -15)]),
        ("baixa", [(-300, -700), (60, -700), (130, -100), (-260, -100)]), ("bairro", [(-900, -850), (-480, -850), (-480, -250), (-900, -250)]),
        ("graca", [(420, -1720), (1500, -1720), (1500, -120), (420, -120)]), ("anjos", [(-130, -2600), (1500, -2600), (1500, -1500), (-130, -1500)]),
        ("estrela", [(-2100, -2600), (-1330, -2600), (-1330, -230), (-2100, -230)]), ("estrela", [(-1330, -1300), (-860, -1300), (-860, -330), (-1330, -330)]),
        ("avenida", [(-1330, -2600), (-130, -2600), (-130, -700), (-860, -700), (-860, -1300), (-1330, -1300)]), ("santos", [(-2100, -330), (-330, -330), (-330, 700), (-2100, 700)])]
AREA = [(n, Polygon(p)) for n, p in AREA]
#        shares of kinds 1, 3, 4, 5 (Baixa and the rest: see kind()); what is left stays plain
MIX = dict(old=(.86, .05, 0, .01), bairro=(.26, .16, .03, .02), graca=(.14, .50, .07, .07), estrela=(.05, .56, .11, .09), avenida=(0, .32, .32, .16), anjos=(.02, .14, .42, .28), santos=(.03, .20, .07, .36), city=(.05, .28, .15, .18))
WHITE = ["#f4f1e8", "#f4f1e8", "#f6f3ea", "#efe9da"]; COLS = {1: WHITE*3+["#f0d692", "#eccb7a", "#eabfae", "#bcd1dc", "#cf9078", "#e9b8a0"], 2: ["#f1e3b4", "#f3efe4", "#eed795", "#efe3c8", "#e9d9b0", "#ecd0b0"],
    4: ["#efe6cf", "#e9d6c0", "#d9e0cc", "#ecc9b8", "#f0dfae", "#cfdcdc", "#e6dccb", "#e2b9a6"], 5: ["#dcd6c6", "#d5cdbb", "#e4dcc6", "#c9cdc6", "#e2cfb6", "#d9c4b2", "#cfd3d2", "#e6e2d6"]}
def area(x, z):
    p = Point(x, z); return next((n for n, a in AREA if a.contains(p)), "city")
def kind(b, x, z, q, special):
    a = area(x, z); lv, A = b["lv"], b["area"]
    if special or b["style"] in (3, 4) or b["cls"] in ("church", "cathedral", "chapel", "industrial", "warehouse", "train_station", "hangar", "kiosk", "shed", "garage", "monastery"): return 0
    if (b["cls"] in ("ruins", "vacant") or q.random() < .011) and lv <= 5 and 30 < A < 500: return 6
    if a == "baixa": return 2 if lv > 2 else 0
    if lv >= 7 or b["style"] == 2: return 5 if q.random() < .92 or a == "old" else 4
    c, t, n, m = MIX[a]
    if lv > (4 if a == "old" else 2 if a != "bairro" else 3) or A > (300 if a == "old" else 200): c = 0
    if lv < 2: t = n = 0
    r = q.random()*(1 if c or a == "old" else 1-.0)
    for k, w in ((1, c), (3, t), (4, n), (5, m)):
        if r < w: return k
        r -= w
    return 1 if a == "old" and lv <= 2 and A < 300 else 0
def settle(b, i, x, z, roof, special):
    """Kind, number of storeys, eaves, surface and colour of one house."""
    q = random.Random(i*104729+5); t = kind(b, x, z, q, special); b["t_"], b["no"] = t, b.get("no", [])
    if not t: return
    if t != 6:
        lv = max(1, round((b["eave"]-GF[t])/FH[t]+1)); lv = min(lv, 3 if q.random() < .8 else 4) if t == 1 else lv; b["lv"] = lv; b["eave"] = GF[t]+(lv-1)*FH[t]+PAD[t]; b["top"] = b["ref"]+b["eave"]
    tagged = b["p"].get("facade_color") or b["t"].get("building:colour")
    if t in COLS and not tagged: b["col"] = q.choice(COLS[t])
    b["style"] = {1: 1 if q.random() < .05 else 0, 2: 1 if q.random() < .1 else 0, 3: 1, 4: 1 if q.random() < .12 else 0, 5: 2}.get(t, b["style"]); b["flat"] = (q.random() < .55 if roof is None else roof == "flat") if t == 5 else t == 6 or (roof == "flat" and t != 3)
# ---------------------------------------------------------------- walls
HAND = set()  # OSM ids of the houses modelled by hand: their walls stay whole, famous.py looks for them by their length
def pieces(P0, P1, nx, nz, i, B, tree, eps):
    """A wall in pieces: free, above a lower neighbour (with the height where it begins), or hidden behind a higher one."""
    L = float(np.hypot(*(P1-P0))); o = np.array([nx, nz])*eps; e = LineString([P0+o, P1+o]); top = B[i]["top"]; iv = []
    for j in tree.query(e, predicate="intersects"):
        if j == i: continue
        g = e.intersection(B[j]["poly"])
        for l in getattr(g, "geoms", [g]):
            if l.geom_type != "LineString" or l.length < .05: continue
            u, v = sorted((e.project(Point(l.coords[0])), e.project(Point(l.coords[-1])))); iv.append((u, v, B[j]["top"]))
    if not iv: return [(P0, P1, None, False)]
    if B[i]["id"] in HAND:
        h = [max([t for a, c, t in iv if a <= L*s <= c], default=None) for s in (.15, .5, .85)]
        return [(P0, P1, None if None in h else min(h)-2.5, None not in h and min(h) >= top-.3)]
    cut = sorted({0., L, *(min(max(c, 0.), L) for u, v, _ in iv for c in (u, v))}); out = []
    for u, v in zip(cut[:-1], cut[1:]):
        if v-u < .02: continue
        m = (u+v)/2; h = [t for a, c, t in iv if a <= m <= c]; h = max(h) if h else None; s = None if h is None else "h" if h >= top-.3 else round(h, 2)
        if out and (out[-1][2] == s or v-u < .3): out[-1][1] = v
        elif out and out[-1][1]-out[-1][0] < .3: out[-1][1:] = [v, s]
        else: out.append([u, v, s])
    if not out: return [(P0, P1, None, False)]
    for a, c in zip(out[:-1], out[1:]):  # what is seen reaches a little behind what is hidden: no slits
        if a[2] == "h" and c[2] != "h" and a[1]-a[0] > .6: a[1] -= .25; c[0] -= .25
        elif c[2] == "h" and a[2] != "h" and c[1]-c[0] > .6: a[1] += .25; c[0] += .25
    d = (P1-P0)/L
    return [(P0+d*u, P0+d*v, None if s in (None, "h") else s-2.5, s == "h") for u, v, s in out]
# ---------------------------------------------------------------- corners
CUT = dict(old=.1, bairro=.3, graca=.4, estrela=.5, avenida=.6, anjos=.62, santos=.45, city=.5, baixa=0)
def corners(B, hw, tree, passages, way, ROOT, log):
    """Takes the corner off houses at street crossings. Returns the new short walls: house, two ends."""
    HAND.clear(); HAND.update(g["osm"] for g in json.loads(subprocess.run(["node", f"{ROOT}/pipeline/famous.mjs"], check=True, capture_output=True, text=True).stdout)["gen"])
    ways = [r["line"] for r in hw if r["k"] != "steps"]; wt = shapely.STRtree(ways); arch = {p[3] for p in passages}; out = []
    free = lambda i, p: not any(j != i for j in tree.query(Point(p), predicate="dwithin", distance=.5))
    def along(p, d, n):  # a street that runs along this side
        for k in wt.query(Point(p+n*.5), predicate="dwithin", distance=11):
            s = ways[k].project(Point(p)); a, c = (np.array(ways[k].interpolate(max(0, min(ways[k].length, s+e))).coords[0]) for e in (-2, 2)); v = c-a; m = (a+c)/2-p
            if np.hypot(*v) > 1 and abs(v @ d)/np.hypot(*v) > .8 and m @ n > .4: return True
        return False
    for i, b in enumerate(B):
        g = b["poly"]; q = random.Random(i*7177+3); c = g.representative_point(); A = area(c.x, c.y)
        if b["id"] in HAND or i in arch or g.area < 70 or b["lv"] < 2 or b["cls"] in ("church", "cathedral", "chapel", "industrial", "train_station", "monastery"): continue
        r = np.array(g.exterior.coords)[:-1]; n = len(r); new = []; done = 0
        for k in range(n):
            p, a, c_ = r[k], r[k-1], r[(k+1) % n]; u, v = a-p, c_-p; U, V = np.hypot(*u), np.hypot(*v)
            if U < 6 or V < 6 or done > 1: new.append(p); continue
            u, v = u/U, v/V; dot = u @ v; cr = u[0]*v[1]-u[1]*v[0]  # the ring runs so that the outside of p->q is (dz, -dx)
            if abs(dot) > .5 or cr > 0: new.append(p); continue
            n1, n2 = np.array([-u[1], u[0]]), np.array([v[1], -v[0]])
            if not (free(i, p+n1*1.2-u*0+u*2.5) and free(i, p+n2*1.2+v*2.5) and free(i, p-(u+v)*1.2) and along(p+u*3, u, n1) and along(p+v*3, v, n2)) or q.random() > CUT.get(A, 0): new.append(p); continue
            e = 1.95; P, Q = p+u*e, p+v*e; new += [P, Q]; out.append(dict(b=i, p=[*P, *Q], a=A)); done += 1
        if done:
            g2 = shapely.geometry.polygon.orient(Polygon(new, [h.coords for h in g.interiors]), way)
            if g2.is_valid: b["poly"] = g2
            else: out = [o for o in out if o["b"] != i]
    log("street corners cut", len(out), dict(collections.Counter(o["a"] for o in out))); return out
def corner_shops(cs, street, sg, B, used, shops, log):
    """A café or a shop in most cut corners: one door in the corner, a window on either side."""
    n = 0; tree = shapely.STRtree(sg)
    for ci, c in enumerate(cs):
        q = random.Random(ci*331+7); x1, z1, x2, z2 = c["p"]; m = Point((x1+x2)/2, (z1+z2)/2); b = B[c["b"]]
        w = [i for i in tree.query(m, predicate="dwithin", distance=2.2) if street[i][1]["b"] == c["b"]]; mid = [i for i in w if sg[i].distance(m) < .3 and sg[i].length < 3.4]
        if not mid: continue
        s = street[mid[0]][1]; b["no"].append([round(m.x, 2), round(m.y, 2), round((z2-z1)/sg[mid[0]].length, 3), round(-(x2-x1)/sg[mid[0]].length, 3)]); s["cor"] = 1
        if q.random() > .72 or b["t_"] == 6 or b["eave"] < 3.5: continue
        k = q.choice(["cafe", "cafe", "cafe", "bar", "rest", "rest", "food", "pharm", "book", "gift"]); s["shop"] = 1; used[mid[0]].append(0); shops.append(dict(w=street[mid[0]][0], u=round(sg[mid[0]].length/2, 2), k=k, c=ci)); n += 1
        for i in w:
            L = sg[i].length
            if i == mid[0] or L < 4.2: continue
            n_ = max(1, int(L//4.6)); sl = 0 if sg[i].project(m) < L/2 else n_-1; used[i].append(sl); street[i][1]["shop"] = 1; shops.append(dict(w=street[i][0], u=round((sl+.5)*L/n_, 2), k=k, c=ci))
    log("corner shops", n)
