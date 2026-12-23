"""Traffic lights: where cars stop and where the posts stand. Reads the raw map and the finished layers, so it runs after 1_layers.py and needs no new world.
   .venv/bin/python pipeline/signals.py  ->  src/sim/signals.js  { stops: [[x, z, heading, junction, axis, post x, post z]], n: junctions, two: junctions with a crossing street }"""
import json, math, os, collections, pathlib, numpy as np
from scipy.spatial import cKDTree
from shapely.geometry import LineString, Point
from shapely import STRtree
ROOT = pathlib.Path(__file__).resolve().parents[1]; SFX = "_"+os.environ["PLACE"] if os.environ.get("PLACE") else ""; L = json.load(open(ROOT/f"data/build{SFX}/layers.json")); C = L["cfg"]
LON0, LAT0 = -9.13655, 38.70755; f0 = math.radians(LAT0); KX = 111412.84*math.cos(f0)-93.5*math.cos(3*f0); KZ = 111132.954-559.822*math.cos(2*f0)+1.175*math.cos(4*f0)
X0, Z0, TILE = C["X0"], C["Z0"], C["tile"]; X1, Z1 = X0+(C["NX"]-1)*C["grid"], Z0+(C["NZ"]-1)*C["grid"]; N = int(TILE/.5); ras = {}
def cls(x, z):
    i, j = math.floor(x/TILE), math.floor(z/TILE); k = f"{i}_{j}"
    if k not in ras:
        p = ROOT/f"data/build{SFX}/raster/{k}.bin"; ras[k] = np.fromfile(p, np.uint8).reshape(N, N) if p.exists() else None
    r = ras[k]; return 254 if r is None else int(r[min(N-1, int((z-j*TILE)/.5)), min(N-1, int((x-i*TILE)/.5))])
WALK = (0, 5, 7, 11, 12); free = lambda x, z, r=.4: all(cls(x+a*r, z+b*r) in WALK for a, b in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)))
near_ = {"lamp": .7, "bollard": .45, "postbox": .8, "bench": 1.3, "bin": .7, "kiosk": 2.3, "busstop": 2.4, "bikestand": 1.2, "tpole": .6, "sign": .5, "meter": .6, "cabinet": .9, "car": 2.2, "van": 2.4, "moto": 1.1, "eco": 1., "wheelie": .7, "pot": .7, "cafe": 1.4, "fountain": 2.4, "hydrant": .5}
P = [(q[0], q[1], r) for k, r in near_.items() for q in L["props"].get(k, [])] + [(q[0], q[1], .8) for q in L["trees"]]; pt = cKDTree(np.array([p[:2] for p in P]))
rails = STRtree([LineString(np.array(r["p"], float)[:, :2]) for r in L["trams"]]); railg = rails.geometries
clearof = lambda x, z: all(math.hypot(P[i][0]-x, P[i][1]-z) > P[i][2] for i in pt.query_ball_point((x, z), 2.6)) and all(railg[i].distance(Point(x, z)) > 1.7 for i in rails.query(Point(x, z).buffer(2)))
E = [e for e in L["graph"]["edges"] if e["k"] == 0 and e["w"] > 2.2]; G = [LineString(e["p"]) for e in E]; T = STRtree(G); deg = collections.defaultdict(list)
for i, e in enumerate(E): deg[e["a"]].append((i, -1)); deg[e["b"]].append((i, 1))  # direction in which one arrives at the corner
raw = []
for q in json.load(open(ROOT/f"data/osm{SFX}/raw.json"))["elements"]:
    t = q.get("tags", {})
    if q["type"] != "node" or not (t.get("highway") == "traffic_signals" or t.get("crossing") == "traffic_signals" or t.get("crossing:signals") == "yes"): continue
    x, z = (q["lon"]-LON0)*KX, -(q["lat"]-LAT0)*KZ
    if not (X0+25 < x < X1-25 and Z0+25 < z < Z1-25): continue
    i = int(T.query_nearest(Point(x, z), all_matches=False)[0]); d = G[i].distance(Point(x, z))
    if d < 3: raw.append((x, z, t.get("traffic_signals:direction") or t.get("direction"), t.get("highway") == "traffic_signals"))
xy = np.array([r[:2] for r in raw]); par = list(range(len(raw)))
def root(a):
    while par[a] != a: a = par[a]
    return a
for a, b in cKDTree(xy).query_pairs(30): par[root(a)] = root(b)
J = collections.defaultdict(list)
for k in range(len(raw)): J[root(k)].append(k)
def at(i, s): l = G[i]; a, b, o = l.interpolate(max(0, s-1)), l.interpolate(min(l.length, s+1)), l.interpolate(max(0, min(l.length, s))); k = math.hypot(b.x-a.x, b.y-a.y) or 1; return o.x, o.y, (b.x-a.x)/k, (b.y-a.y)/k
stops, n, two, lost = [], 0, [], 0
for ks in J.values():
    c = xy[ks].mean(0); cand = []
    for k in ks:
        x, z, way, main = raw[k]; hit = [i for i in T.query(Point(x, z).buffer(1.5)) if G[i].distance(Point(x, z)) < 1.5] or [int(T.query_nearest(Point(x, z), all_matches=False)[0])]
        ends = [(i, d) for i in hit for d in (1, -1) if (d == 1 and Point(E[i]["p"][-1]).distance(Point(x, z)) < 1.5) or (d == -1 and Point(E[i]["p"][0]).distance(Point(x, z)) < 1.5)]
        for i, d in ends or [(hit[0], 1), (hit[0], -1)]:
            if E[i]["o"] and d < 0: continue
            if way == "forward" and d < 0 or way == "backward" and d > 0: continue
            cross = len({j for j, _ in ends}) >= 3; s = G[i].project(Point(x, z))-d*(max(E[j]["w"] for j, _ in ends)+2.5 if cross else 3.2)
            if not 1 < s < G[i].length-1 and G[i].length > 7: s = min(max(s, 1), G[i].length-1)
            px, pz, dx, dz = at(i, s); cand.append((px, pz, dx*d, dz*d, i, d, s))
    if not cand: continue
    big = max(cand, key=lambda q: E[q[4]]["w"]+2*E[q[4]]["m"]); h0 = math.atan2(big[2], -big[3]); ax = lambda q: int(abs(math.cos(math.atan2(q[2], -q[3])-h0)) < .7); many = len({ax(q) for q in cand}) > 1; kept = []
    for q in sorted(cand, key=lambda q: (q[0]-c[0])*q[2]+(q[1]-c[1])*q[3]):  # those furthest before the middle first
        if many and (c[0]-q[0])*q[2]+(c[1]-q[1])*q[3] < -3: continue  # the way out of a junction
        if any((q[2]*w[2]+q[3]*w[3]) > .8 and abs((q[0]-w[0])*q[3]-(q[1]-w[1])*q[2]) < 3.2 and abs((q[0]-w[0])*q[2]+(q[1]-w[1])*q[3]) < 26 for w in kept): continue
        kept.append(q)
    made = []
    for q in kept:
        x, z, dx, dz = q[:4]; w = E[q[4]]["w"]; post = None
        for side in (1, -1):
            for on in (1.2, .2, 2.4, -1, 3.4, -2.4):
                for o in np.arange(max(1.6, w-.6), w+4.2, .3):
                    X, Z = x+dx*on-dz*side*o, z+dz*on+dx*side*o
                    if free(X, Z) and clearof(X, Z) and not any(math.hypot(X-m[5], Z-m[6]) < 1.2 for m in made): post = (X, Z); break
                if post: break
            if post: break
        if not post: lost += 1; continue
        made.append([round(x, 1), round(z, 1), round(math.atan2(dx, -dz), 2), n, ax(q), round(post[0], 2), round(post[1], 2)])
    if made:
        if len({m[4] for m in made}) > 1: two.append(n)
        stops += made; n += 1
open(ROOT/f"src/sim/signals{SFX}.js", "w").write("// Made by pipeline/signals.py from the OpenStreetMap traffic lights. Do not edit.\nexport default "+json.dumps(dict(stops=stops, n=n, two=two), separators=(",", ":"))+";\n"); print(len(raw), "lights in the map,", len(stops), "stops with a post at", n, "junctions,", len(two), "with a crossing street,", lost, "without room for a post")
