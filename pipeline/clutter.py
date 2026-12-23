"""What stands in the streets besides the things the map knows: scooters, recycling banks, wheelie bins, road signs, bollards, cabinets, meters, vans, scaffolding, name plates, tram wire posts.
Called once by 1_layers.py after everything else is placed. Has its own random numbers, so nothing placed before it moves. Nothing solid comes nearer than 0.8 m to a line that is ridden."""
import os, math, random, collections
import numpy as np, shapely
from shapely.geometry import LineString, Point
from shapely.strtree import STRtree
WALK, ROAD = [0, 5, 7, 11, 12], [1, 2, 13]

FEW = .3 if os.environ.get("PLACE") else 1.  # scooters by the kerb: Belém and Restelo have far fewer than the centre
def fill(G):
    hw, veh, walls, B, props, trees, gira, shops, crossings, tramw, jn, tramu, junction, cls_at, clear, wallpos, WORLD, RIDE, log = (G[k] for k in "hw veh walls B props trees gira shops crossings tramw jn tramu junction cls_at clear wallpos WORLD RIDE log".split())
    old, bairro, mour, baixa = (G[k] for k in ("old", "bairro", "mour", "baixa")); R = random.Random(4711); r2 = lambda v: round(float(v), 2)
    rl = STRtree([r["line"] for r in hw if RIDE(r)]); wt = STRtree([LineString([w["p"][:2], w["p"][2:]]) for w in walls]); C_jn = shapely.prepared.prep(jn); C_tr = shapely.prepared.prep(tramu); C_W = shapely.prepared.prep(WORLD.buffer(-3))
    grid = collections.defaultdict(list)
    def take(x, z, r): grid[(int(x//5), int(z//5))].append((x, z, r))
    def free(x, z, r):
        i, j = int(x//5), int(z//5)
        return all((x-a)**2+(z-b)**2 > (r+c)**2 for u in (-1, 0, 1) for v in (-1, 0, 1) for a, b, c in grid.get((i+u, j+v), ()))
    spot = lambda x, z, r, ok: cls_at(x, z) in ok and all(cls_at(x+r*math.cos(a), z+r*math.sin(a)) in ok for a in (0, .785, 1.571, 2.356, 3.142, 3.927, 4.712, 5.498))  # finer than clear()
    ride = lambda x, z: float(rl.query_nearest(Point(x, z), return_distance=True, all_matches=False)[1][0])
    inside = lambda x, z: C_W.contains(Point(x, z))
    for k, rad in dict(lamp=.2, bollard=.2, signal=.3, postbox=.4, bench=1.0, bin=.6, kiosk=1.9, fountain=2.2, bikestand=1.2, busstop=2.2, cafe=1.3).items():
        for p in props[k]: take(p[0], p[1], rad)
    for t in trees: take(t[0], t[1], .55)
    for c in props["car"]:
        for o in (-1.35, 0, 1.35): take(c[0]+math.sin(c[2])*o, c[1]-math.cos(c[2])*o, .92)
    for g in gira:
        dx, dz = math.sin(g["a"]), -math.cos(g["a"]); ry = -g["a"]-math.pi/2
        for i in range(-1, g["n"]+1):
            s = (i-(g["n"]-1)/2)*.78; x, z = g["x"]+dx*s, g["z"]+dz*s; take(x, z, .55); take(x+math.sin(ry)*1.4, z+math.cos(ry)*1.4, .9)
    far_ = collections.defaultdict(list)
    def apart(k, x, z, d):
        if any((x-a)**2+(z-b)**2 < d*d for a, b in far_[k]): return False
        far_[k].append((x, z)); return True
    out = {k: [] for k in "moto eco wheelie sign meter cabinet van scaffold plate span tpole pbike carton pot hydrant".split()}; new_boll, new_bin, new_bench = [], [], []
    cr = [Point(c) for c in crossings]; crt = STRtree(cr); sh = STRtree([Point(wallpos(walls[s["w"]], s["u"])[:2]) for s in shops])
    near_c = lambda x, z, d: len(crt.query(Point(x, z), predicate="dwithin", distance=d)) > 0
    class Way:
        def __init__(w, r):
            w.r, w.L, w.h = r, r["line"].length, r["hw"]; w.c = np.array(r["line"].coords); w.s = np.r_[0, np.cumsum(np.hypot(*np.diff(w.c, axis=0).T))]
        def at(w, s):
            i = min(max(int(np.searchsorted(w.s, s))-1, 0), len(w.s)-2); d = w.c[i+1]-w.c[i]; l = math.hypot(*d) or 1; return *(w.c[i]+d*(s-w.s[i])/l), d[0]/l, d[1]/l
        def side(w, s, sd, o): x, z, dx, dz = w.at(s); return x-dz*sd*o, z+dx*sd*o, dx, dz  # sd 1 = right-hand side
        def pave(w, s, sd, m=8):  # width of the pavement
            o = w.h+.45
            while o < w.h+m and cls_at(*w.side(s, sd, o)[:2]) in WALK: o += .25
            return max(0, o-w.h-.25)
    W = [Way(r) for r in veh if r["k"] not in ("trunk", "trunk_link", "primary_link", "service", "motorway", "motorway_link") and r["line"].length > 12]
    face = lambda fx, fz: math.atan2(-fx, -fz); street = [(i, w) for i, w in enumerate(walls) if w["k"] == 1 and not w["lint"]]
    # ---------------- delivery vans in a gap between parked cars, near shops
    for w in W:
        if w.h < 3.1 or w.r["k"] in ("primary", "secondary_link", "tertiary_link"): continue
        for sd in ((1, -1) if w.h > 3.9 else (1,)):
            s = 10.
            while s < w.L-10:
                x, z, dx, dz = w.side(s, sd, w.h-1.02)
                if inside(x, z) and len(sh.query(Point(x, z), predicate="dwithin", distance=22)) and all(clear(x+dx*o, z+dz*o, 1.0, ROAD) and free(x+dx*o, z+dz*o, 1.0) for o in (-3.4, -1.8, 0, 1.8)) and not C_jn.contains(Point(x, z)) and not C_tr.contains(Point(x, z)) and not near_c(x, z, 7) and ride(x, z) > 1.75 and apart("van", x, z, 70):
                    h = math.atan2(dx, -dz)+(math.pi if sd < 0 else 0); f = 1 if sd > 0 else -1; out["van"].append([r2(x), r2(z), round(h, 3), R.randrange(5), 1 if R.random() < .7 else 0])
                    for o in (-1.5, 0, 1.5, -2.9*f): take(x+dx*o, z+dz*o, 1.0)
                    for k in range(R.randint(1, 3)):
                        X, Z, *_ = w.side(s-f*(2.6+k*.5), sd, w.h+.5+R.random()*.25)
                        if clear(X, Z, .3, WALK) and free(X, Z, .35) and ride(X, Z) > 1.2: out["carton"].append([r2(X), r2(Z), r2(R.uniform(0, 6.28)), R.randrange(4)]); take(X, Z, .35)
                s += 3
    # ---------------- scooters and small motorbikes: rows in the gaps between parked cars, on broad pavements, single ones by the wall
    def moto_row(w, s, sd, o, n, lean, ok, deep):
        spots = []
        for i in range(n):
            x, z, dx, dz = w.side(s+i*.86, sd, o); 
            if not (inside(x, z) and clear(x, z, deep, ok) and free(x, z, .55)) or C_jn.contains(Point(x, z)) or C_tr.contains(Point(x, z)) or near_c(x, z, 4.5) or ride(x, z) < .8+.95: break
            a = math.atan2(dx, -dz)+lean; spots.append([r2(x+R.uniform(-.05, .05)), r2(z+R.uniform(-.05, .05)), round(a+R.gauss(0, .05), 3), R.randrange(4), R.randrange(12)])
        return spots
    for w in W:
        if w.r["k"] in ("primary",): continue
        for sd in (1, -1):
            s, park = 7., w.h > 3.9 or (w.h >= 3.1 and sd == 1)
            while s < w.L-7:
                n, got = R.randint(4, 9), []; lean = R.choice((-1, 1))*R.uniform(1.05, 1.35)
                if park and R.random() < .17*FEW: got = moto_row(w, s, sd, w.h-1.0, n, lean, ROAD, .75)
                elif R.random() < .06*FEW and w.pave(s, sd) > 3.3: got = moto_row(w, s, sd, w.h+1.15, min(n, 6), lean, WALK, .7)
                if len(got) >= 3:
                    for p in got: take(p[0], p[1], .5)
                    if R.random() < .8 or len(got) < 5: out["moto"] += got
                    else: out["moto"] += [p for p in got if R.random() < .8]
                    s += len(got)*.86+R.uniform(60, 150)
                else: s += 2.4
    # ---------------- recycling banks: glass, paper, packaging; at the kerb of broader pavements or in the parking strip
    for w in sorted(W, key=lambda w: -w.L):
        for sd in (1, -1):
            s = 9.
            while s < w.L-9:
                pv = w.pave(s, sd); o = w.h+.95 if pv > 2.9 else w.h-.95 if w.h > 3.6 and pv > .8 else None
                if o:
                    P = [w.side(s+k*1.5, sd, o) for k in (-1, 0, 1)]
                    if all(inside(x, z) and clear(x, z, .75, WALK if o > w.h else ROAD) and free(x, z, .78) and not C_jn.contains(Point(x, z)) and not C_tr.contains(Point(x, z)) and not near_c(x, z, 7) and ride(x, z) > 1.6 for x, z, *_ in P) and apart("eco", *P[1][:2], 150):
                        q = [0, 1, 2]; R.shuffle(q)
                        for (x, z, dx, dz), k in zip(P, q):
                            a = face(-dz*sd, dx*sd); out["eco"].append([r2(x), r2(z), round(a+R.gauss(0, .035), 3), k]); take(x, z, .78)
                        for k in range(R.choice((0, 1, 1, 2, 3))):
                            X, Z, dx, dz = w.side(s+R.uniform(-2.2, 2.2), sd, o+(1.0 if o > w.h else 1.5))
                            if clear(X, Z, .25, WALK) and free(X, Z, .3) and ride(X, Z) > 1.15: out["carton"].append([r2(X), r2(Z), r2(R.uniform(0, 6.28)), R.randrange(6)]); take(X, Z, .3)
                s += 6
    # ---------------- scaffolding on a front now and then
    for i, w in R.sample(street, len(street)):
        L = math.dist(w["p"][:2], w["p"][2:]); b = B[w["b"]]; H_ = b["eave"]; bays = int((L-.3)//2.4)
        if not (7.6 < L < 24 and 7 < H_ < 24 and 3 <= bays <= 8): continue
        pts = [wallpos(w, L/2+(k-(bays-1)/2)*2.4) for k in range(bays)]
        if not all(inside(x, z) and clear(x+nx*.75, z+nz*.75, .5, WALK) and free(x+nx*.62, z+nz*.62, .7) and ride(x+nx*1.15, z+nz*1.15) > .95 for x, z, nx, nz in pts) or not apart("scaf", *pts[0][:2], 330): continue
        x, z, nx, nz = wallpos(w, L/2); out["scaffold"].append([r2(x), r2(z), round(face(nx, nz), 4), bays, max(2, int((H_+.6)//2)), R.randrange(3)])
        for x, z, nx, nz in pts: take(x+nx*.6, z+nz*.6, 1.2)
    # ---------------- road signs. Kinds: 0 no parking, 1 no stopping, 2 no entry, 3 give way, 4 stop, 5 one way, 6 crossing, 7 parking, 8 limit 30, 9 cycle track, 10 dead end, 11 bend, 12 no heavy lorries
    def sign(w, s, sd, k, to, sub=0):  # to = 1: read by those who ride along the way's direction
        for o in (.38, .55, .8):
            for e in (0, .7, -.7, 1.5, -1.5):
                if not 1 < s+e < w.L-1: continue
                x, z, dx, dz = w.side(s+e, sd, w.h+o)
                if inside(x, z) and spot(x, z, .2, WALK+[13]) and free(x, z, .3) and ride(x, z) > .85 and not near_c(x, z, 1.9):
                    out["sign"].append([r2(x), r2(z), round(face(-dx*to, -dz*to)+R.gauss(0, .07), 3), k, sub]); take(x, z, .25); return True
    for w in W:
        t = w.r["t"]; one = t.get("oneway") == "yes"; ends = [junction[w.r["nodes"][0]] > 2, junction[w.r["nodes"][-1]] > 2]; big = w.r["k"] in ("primary", "secondary", "tertiary"); e = min(w.h+4.5, w.L*.3)
        if ends[1] and w.L > 24 and R.random() < (.25 if big else .6): sign(w, w.L-e, 1, 4 if R.random() < .3 else 3, 1)
        if ends[0] and not one and w.L > 24 and R.random() < (.25 if big else .6): sign(w, e, -1, 4 if R.random() < .3 else 3, -1)
        if one and ends[1] and w.L > 24 and R.random() < .75: sign(w, w.L-e, -1, 2, -1)
        if one and ends[0] and w.L > 24 and R.random() < .7: sign(w, e, R.choice((1, -1)), 5, 1)
        elif ends[0] and w.L > 45 and R.random() < .3: sign(w, e+2, 1, R.choice((8, 8, 12, 11, 10)), 1)
        s = 18+R.uniform(0, 14)
        while s < w.L-14:
            sd = R.choice((1, -1)); park = w.h > 3.9 or (w.h >= 3.1 and sd == 1); sign(w, s, sd, R.choice((7, 7, 0)) if park else R.choice((0, 0, 0, 1)), sd if not one else 1, R.choice((0, 1, 2, 3))); s += R.uniform(26, 52)
    for x, z in crossings:
        c = [w for w in W if w.r["line"].distance(Point(x, z)) < 1.2]
        if c: w = c[0]; s = w.r["line"].project(Point(x, z)); sign(w, s-2.5, 1, 6, 1); w.r["t"].get("oneway") == "yes" or sign(w, s+2.5, -1, 6, -1)
    # ---------------- parking meters where cars stand
    for w in W:
        if w.h < 3.1 or w.L < 40: continue
        for sd in ((1, -1) if w.h > 3.9 else (1,)):
            s = R.uniform(14, 40)
            while s < w.L-10:
                x, z, dx, dz = w.side(s, sd, w.h+.5)
                if inside(x, z) and spot(x, z, .25, WALK+[13]) and free(x, z, .4) and ride(x, z) > .95 and apart("meter", x, z, 60): out["meter"].append([r2(x), r2(z), round(face(dz*-sd*-1, dx*sd*-1), 3)]); take(x, z, .3); s += 60
                s += 3
    # ---------------- bollard rows along the kerb of narrow pavements
    for w in W:
        for sd in (1, -1):
            s, pv = 5., w.pave(w.L/2, sd)
            if not .7 < pv < 3.4 or R.random() > (.36 if pv < 2.2 else .17): continue
            while s < w.L-5:
                run = R.uniform(9, 42); e = min(w.L-5, s+run)
                while s < e:
                    x, z, *_ = w.side(s, sd, w.h+.3)
                    if inside(x, z) and cls_at(x, z) in WALK+[13] and free(x, z, .32) and ride(x, z) > .85 and not C_jn.contains(Point(x, z)): new_boll.append([r2(x), r2(z), 0]); take(x, z, .12)
                    s += 1.55
                s += R.uniform(8, 60)
    # ---------------- litter bins and hydrants at the kerb
    for w in W:
        for sd in (1, -1):
            s = R.uniform(8, 30)
            while s < w.L-6:
                x, z, dx, dz = w.side(s, sd, w.h+.55); k = "bin" if R.random() < .72 else "hydrant"
                if w.pave(s, sd) > 1.3 and inside(x, z) and spot(x, z, .25, WALK+[13]) and free(x, z, .45) and ride(x, z) > 1.0 and not near_c(x, z, 2.2) and apart(k, x, z, 58 if k == "bin" else 120):
                    (new_bin if k == "bin" else out["hydrant"]).append([r2(x), r2(z), round(face(-dz*sd, dx*sd), 2)]); take(x, z, .3); s += 20
                s += 5
    # ---------------- streets for people on foot: benches, bins and plant tubs along the sides, clear of the middle
    for w in [Way(r) for r in hw if r["k"] in ("pedestrian", "living_street", "footway") and r["line"].length > 16]:
        for sd in (1, -1):
            s = R.uniform(5, 14)
            while s < w.L-5:
                o = 1.2
                while o < 9 and cls_at(*w.side(s, sd, o)[:2]) in WALK: o += .3
                if o < 3.1: s += 6; continue
                o = min(o-1.5, 5.5) if o < 8.8 else 3.4; x, z, dx, dz = w.side(s, sd, o); k = R.random()
                if inside(x, z) and spot(x, z, .8, WALK) and free(x, z, .8) and ride(x, z) > 1.7:
                    a = face(dz*sd, -dx*sd)
                    if k < .3 and apart("pbench", x, z, 24): new_bench.append([r2(x), r2(z), round(a, 2)]); take(x, z, 1.0)
                    elif k < .55 and apart("bin", x, z, 45): new_bin.append([r2(x), r2(z), round(a, 2)]); take(x, z, .4)
                    elif apart("tub", x, z, 11): out["pot"].append([r2(x), r2(z), round(a+R.choice((0, 0, 1.571)), 2), 0 if R.random() < .6 else R.randrange(1, 5)]); take(x, z, .6)
                s += R.uniform(4, 11)
    # ---------------- benches and tubs under the trees of squares and broad pavements
    for t in trees:
        if t[2] in ("cypress", "olive") or cls_at(t[0], t[1]) not in WALK or R.random() > .3: continue
        a = R.choice((0, 1.571, 3.142, 4.712))+R.uniform(-.1, .1); x, z = t[0]-math.sin(a)*1.35, t[1]-math.cos(a)*1.35
        if inside(x, z) and spot(x, z, 1.1, WALK) and spot(x, z, .6, WALK) and free(x, z, .75) and ride(x, z) > 1.75 and apart("pbench", x, z, 13): new_bench.append([r2(x), r2(z), round(a, 2)]); take(x, z, 1.0)
    # ---------------- along the walls: cabinets, wheelie bins, cartons, single scooters
    for i, w in street:
        L = math.dist(w["p"][:2], w["p"][2:]); b = B[w["b"]]
        if L < 3.2: continue
        def by(u, off, r, ok=WALK, gap=.85, dist=None):
            x, z, nx, nz = wallpos(w, u); x += nx*off; z += nz*off
            return (x, z, nx, nz) if inside(x, z) and all(cls_at(x+nx*a-nz*b_, z+nz*a+nx*b_) in ok for a in (.2, .45) for b_ in (-r, 0, r)) and free(x, z, r) and ride(x, z) > gap+r else None
        if R.random() < .19 and L > 4:
            u = R.choice((.85, L-.85)); q = by(u, .24, .42)
            if q: out["cabinet"].append([r2(q[0]), r2(q[1]), round(face(*q[2:]), 3), R.randrange(4)]); take(q[0], q[1], .5)
        if R.random() < (.05 if w["shop"] else .19) and b.get("lv", 3) >= 2:
            u, n, c = R.uniform(.6, L-.6), R.choice((1, 1, 2, 2, 3)), R.choice((0, 0, 1, 2, 3))
            for k in range(n):
                q = by(u+k*.68, .42, .34) if u+k*.68 < L-.4 else None
                if q: out["wheelie"].append([r2(q[0]), r2(q[1]), round(face(*q[2:])+R.gauss(0, .12), 3), c if k == 0 or R.random() < .5 else R.randrange(4)]); take(q[0], q[1], .33)
            if R.random() < .45:
                q = by(min(L-.3, max(.3, u-.6)), .34, .28)
                if q: out["carton"].append([r2(q[0]), r2(q[1]), r2(R.uniform(0, 6.28)), R.randrange(7)]); take(q[0], q[1], .3)
        elif w["shop"] and R.random() < .22:
            for k in range(R.randint(1, 3)):
                q = by(R.uniform(.4, L-.4), .36, .3)
                if q: out["carton"].append([r2(q[0]), r2(q[1]), r2(R.uniform(0, 6.28)), R.randrange(7)]); take(q[0], q[1], .3)
        elif R.random() < .13:
            q = by(R.uniform(1.1, L-1.1), .5, .5, WALK+[2], .75)
            if q and free(q[0]-q[3]*.6, q[1]+q[2]*.6, .4) and free(q[0]+q[3]*.6, q[1]-q[2]*.6, .4): out["moto"].append([r2(q[0]), r2(q[1]), round(math.atan2(-q[3], -q[2])+(math.pi if R.random() < .5 else 0), 3), R.randrange(4), R.randrange(12)]); [take(q[0]+k*q[3]*.6, q[1]-k*q[2]*.6, .4) for k in (-1, 0, 1)]
    # ---------------- private bicycles: at the stands, and chained to a post or a lamp
    for p in props["bikestand"]:
        for k in R.sample((-1, 0, 1), R.choice((0, 1, 2, 2, 3))): out["pbike"].append([p[0], p[1], p[2], R.randrange(8), k])
    for p in props["lamp"]+out["sign"]:
        if R.random() > .05: continue
        a = R.uniform(0, 6.28)
        for _ in range(6):
            a += 1.05; x, z = p[0]+math.cos(a)*.3, p[1]+math.sin(a)*.3; e = [(x-math.sin(a)*o, z+math.cos(a)*o) for o in (-.8, 0, .8)]
            if all(clear(X, Z, .2, WALK) and ride(X, Z) > .95 for X, Z in e) and all(free(X, Z, .3) for X, Z in (e[0], e[2])): out["pbike"].append([r2(x), r2(z), round(-a, 3), R.randrange(8), 9]); [take(X, Z, .3) for X, Z in e]; break
    # ---------------- name plates on house corners: [x, z, turn, name, 0 tile | 1 stone]
    named = [r for r in hw if r["t"].get("name")]; nt = STRtree([r["line"] for r in named]); jp = collections.defaultdict(list); use = collections.Counter(n for r in hw for n in set(r["nodes"]))
    for r in named:
        for i, n in enumerate(r["nodes"]):
            if use[n] > 1 and i < len(r["line"].coords): jp[r["t"]["name"]].append(r["line"].coords[i])
    jp = {k: shapely.STRtree([Point(c) for c in v]) for k, v in jp.items()}
    for i, w in street:
        x1, z1, x2, z2 = w["p"]; L = math.dist((x1, z1), (x2, z2)); b = B[w["b"]]
        if L < 3 or b["eave"] < 4.2: continue
        dx, dz = (x2-x1)/L, (z2-z1)/L; mx, mz, nx, nz = wallpos(w, L/2); best = None
        for j in nt.query(Point(mx+nx*3, mz+nz*3), predicate="dwithin", distance=14):
            l = named[j]["line"]; s = l.project(Point(mx, mz)); a, c = l.interpolate(max(0, s-1)), l.interpolate(min(l.length, s+1)); e = a.distance(c) or 1
            if abs((c.x-a.x)*dx+(c.y-a.y)*dz)/e < .86: continue
            o = l.interpolate(s); d = o.distance(Point(mx, mz))
            if (o.x-mx)*nx+(o.y-mz)*nz > 0 and (best is None or d < best[0]): best = (d, named[j]["t"]["name"])
        if not best or best[1] not in jp or len(best[1]) > 44: continue
        for u in (.62, L-.62):
            x, z, *_ = wallpos(w, u)
            if inside(x, z) and len(jp[best[1]].query(Point(x, z), predicate="dwithin", distance=17)) and apart("p"+best[1], x, z, 24) and apart("plates"+str(int(x//40))+"_"+str(int(z//40)), x, z, 1.1):
                p = Point(x, z); out["plate"].append([r2(x), r2(z), round(face(nx, nz), 3), best[1], 0 if (old.contains(p) or bairro.contains(p) or mour.contains(p)) != (R.random() < .12) else 1]); break
    # ---------------- tram wires hang from cross wires between the fronts; where there is no front, from a post
    for l in tramw:
        s = 6.
        while s < l.length-2:
            p, q = l.interpolate(s), l.interpolate(min(l.length, s+.5)); D = p.distance(q) or 1; dx, dz = (q.x-p.x)/D, (q.y-p.y)/D; s += 7
            if not inside(p.x, p.y) or not all((p.x-a)**2+(p.y-b)**2 > 23**2 for a, b in far_["span"]): continue
            ends = []
            for sd in (1, -1):
                ray = LineString([(p.x, p.y), (p.x-dz*sd*15, p.y+dx*sd*15)]); hit = None
                for i in wt.query(ray, predicate="intersects"):
                    if walls[i]["k"] == 1 and B[walls[i]["b"]]["eave"] > 7.4: d = ray.project(ray.intersection(wt.geometries[i])); hit = d if hit is None or d < hit else hit
                if hit is not None and hit < 13: ends.append((p.x-dz*sd*hit, p.y+dx*sd*hit, 0)); continue
                for o in np.arange(1.9, 9, .3):
                    x, z = p.x-dz*sd*o, p.y+dx*sd*o
                    if clear(x, z, .25, WALK+[4]) and free(x, z, .35) and ride(x, z) > .95: ends.append((x, z, 1)); break
            if len(ends) < 2: continue
            far_["span"].append((p.x, p.y)); a, b = ends; out["span"].append([r2(p.x), r2(p.y), *(r2(v) for v in (*a[:2], *b[:2])), a[2], b[2]])
            for e in ends:
                if e[2]: out["tpole"].append([r2(e[0]), r2(e[1]), round(face(p.x-e[0], p.y-e[1]), 3)]); take(e[0], e[1], .25)
    # ---------------- terraces: rows of parasols with their tables, on broad streets for people on foot and on broad pavements, with a way left free along the fronts
    new_cafe = []; here = lambda x, z, dx, dz, a: inside(x, z) and spot(x, z, 1.25, WALK) and free(x, z, 1.2) and ride(x, z) > 2.45 and not C_tr.contains(Point(x, z)) and not near_c(x, z, 4.5)
    for w in [Way(r) for r in hw if r["k"] in ("pedestrian", "living_street", "footway", "residential", "tertiary", "unclassified", "secondary") and r["line"].length > 22]:
        base = 0 if w.r["k"] in ("pedestrian", "living_street", "footway") else w.h+.5
        for sd in (1, -1):
            s = R.uniform(6, 18)
            while s < w.L-6:
                o = base+.6
                while o < base+12 and cls_at(*w.side(s, sd, o)[:2]) in WALK: o += .3
                broad = o-base; at = base+(max(2.5, min(broad-3.3, 5.2)) if not base else 1.75); x, z, dx, dz = w.side(s, sd, at)
                if broad < (4.7 if not base else 4.4) or not len(sh.query(Point(x, z), predicate="dwithin", distance=13)) or not here(x, z, dx, dz, 0) or R.random() < .4 or not apart("terrace", x, z, 46): s += 5; continue
                a, m = face(dz*sd, -dx*sd), 0
                for i in range(R.randint(2, 5)):
                    x, z, *_ = w.side(s, sd, at)
                    if s > w.L-3 or not here(x, z, dx, dz, a): break
                    new_cafe.append([r2(x), r2(z), round(a+R.choice((0, 1.571))+R.uniform(-.06, .06), 2), 1]); take(x, z, 1.25); m += 1; s += 2.95
                x, z, *_ = w.side(s-1.1, sd, at)
                if m > 1 and inside(x, z) and spot(x, z, .5, WALK) and free(x, z, .3) and ride(x, z) > 1.9: out["pot"].append([r2(x), r2(z), round(a+1.571, 2), 0]); take(x, z, .6)
                s += 6
    # ---------------- last look: a van stands clear of every ridden line with its whole length, and scooters leave room where riders cut a corner
    def gap(x, z, hx, hz, h): c, s = math.cos(h), math.sin(h); return min(ride(x+u*hx*c-v*hz*s, z+u*hx*s+v*hz*c) for u in (-1, 0, 1) for v in (-1, -.5, 0, .5, 1))
    bends = []
    for r in hw:
        if not RIDE(r): continue
        c = np.array(r["line"].coords); bends += [c[0], c[-1]]
        for i in range(1, len(c)-1):
            a, b = c[i]-c[i-1], c[i+1]-c[i]
            if a@b < .87*math.hypot(*a)*math.hypot(*b): bends.append(c[i])
    bt = STRtree([Point(b) for b in bends]); bend = lambda x, z: len(bt.query(Point(x, z), predicate="dwithin", distance=6.5)) > 0; n0 = len(out["van"]), len(out["moto"])
    out["van"] = [v for v in out["van"] if gap(v[0], v[1], .9, 2.1, v[2]) > .95]; out["moto"] = [m for m in out["moto"] if gap(m[0], m[1], .26, .88, m[2]) > (2.1 if bend(m[0], m[1]) else .85)]; log("taken away again", n0[0]-len(out["van"]), "vans", n0[1]-len(out["moto"]), "scooters")
    props["bollard"] += new_boll; props["bin"] += new_bin; props["bench"] += new_bench; props["cafe"] += new_cafe
    for k, v in out.items(): props[k] += v
    log("street clutter", {k: len(v) for k, v in out.items()}, "bollards", len(new_boll), "bins", len(new_bin), "benches", len(new_bench), "terrace tables", len(new_cafe))
