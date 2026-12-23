"""The well-known buildings that are modelled by hand (src/models/famous.js): last step of 1_layers.py.
Everything random is drawn before this, so nothing else in the city moves. The generated house stays in the list and keeps its roof and
back walls, with the height and colour of the model; the front walls that the model draws get "fam" and are left out by 2_mesh.mjs.
"""
import json, math, subprocess, collections
import numpy as np, shapely
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import unary_union
from shapely.strtree import STRtree
from rasterio.features import rasterize
from affine import Affine

HANG = ("lampwall", "plate", "scaffold", "cabinet", "wheelie", "carton", "pot")  # things that lean on a wall
STAY = ("busstop", "tpole", "span", "garland", "laundry", "signal", "fountain", "bikestand", "lamp")

def poly_of(p):
    """First ring of a stored outline."""
    return Polygon(p[0] if isinstance(p[0][0], (list, tuple)) else p).buffer(0)

def apply(G):
    B, walls, builds, hidden, props, shops, tiles, trees, passages, ground, polys, cells, P, C, holes, TILE, RES, N, OUT, ROOT, log = (G[k] for k in "B walls builds hidden props shops tiles trees passages ground polys cells P C holes TILE RES N OUT ROOT log".split())
    D = json.loads(subprocess.run(["node", f"{ROOT}/pipeline/famous.mjs"], check=True, capture_output=True, text=True).stdout)
    by = collections.defaultdict(list)
    for i, b in enumerate(B): by[b["id"]].append(i)
    u = lambda p, q: (np.array(q, float)-np.array(p, float))/max(math.dist(p, q), 1e-6)
    def on(w, a, c):
        """Does this wall lie on the front a-c, facing the same way?"""
        p, q = w["p"][:2], w["p"][2:]; m = [(p[0]+q[0])/2, (p[1]+q[1])/2]
        return LineString([a, c]).distance(Point(m)) < .9 and abs(float(u(p, q) @ u(a, c))) > .95
    mine = collections.defaultdict(list)
    for k, w in enumerate(walls): mine[w["b"]].append(k)
    changed, under, lines_ = set(), [], []
    for g in D["gen"]:
        ids = by.get(g["osm"], [])
        if not ids: log("famous: no house", g["osm"]); continue
        every = g["front"] == "all"; got = 0.
        for i in ids:
            F = [k for k in mine[i] if every or any(on(walls[k], *f) for f in g["front"])]
            if len(ids) > 1 and not F: continue  # other parts of a large complex stay as they are
            for k in F: walls[k]["fam"] = 1; got += math.dist(walls[k]["p"][:2], walls[k]["p"][2:]); lines_.append(LineString([walls[k]["p"][:2], walls[k]["p"][2:]]))
            ref = float(ground(np.array([g["at"][0]]), np.array([g["at"][1]]))[0]); o = builds[i]; o["ref"], o["eave"] = round(ref, 2), g["H"]
            for k in ("col", "style", "flat"):
                if k in g: o[k] = g[k]
            changed.add(i); b = B[i]; b["top_"] = ref+g["H"]
        want = sum(math.dist(*f) for f in g["front"]) if not every else got
        if abs(want-got) > .8: log("famous: front of", g["osm"], "is", round(want, 1), "m, walls", round(got, 1), "m")
        under += [Polygon(p) for p in g.get("under", [])]
        for p in passages:
            if p[3] in ids: log("famous: a passage under", g["osm"], [round(v) for v in p[1].centroid.coords[0]])
    # walls between neighbours: what the lower or higher house now shows
    T = lambda i: B[i].get("top_", B[i]["top"])
    near = STRtree([B[i]["poly"] for i in changed]); tree = STRtree([b["poly"] for b in B]); n_ = 0
    for w in [w for w in walls if w["bot"] is not None or w["b"] in changed]+[dict(h, new=1) for h in hidden]:
        if w.get("fam") or w["k"] == 3: continue
        a, c = np.array(w["p"][:2]), np.array(w["p"][2:]); L = float(np.hypot(*(c-a)))
        if L < .1 or not (w["b"] in changed or len(near.query(LineString([a, c]).buffer(.6), predicate="intersects"))): continue
        d = (c-a)/L; hs = []
        for s in (.15, .5, .85):
            m = a+(c-a)*s+np.array([d[1], -d[0]])*.35; t = [T(j) for j in tree.query(Point(*m), predicate="intersects") if j != w["b"]]; hs.append(max(t) if t else None)
        if None in hs: continue
        top = T(w["b"]); bot = round(min(hs)-2.5, 2)
        if w.pop("new", 0):
            if min(hs) < top-.3: w.update(k=0, bot=bot); walls.append(w); n_ += 1
        elif w["bot"] is not None: w["bot"] = bot
    # floors one can ride on: ground and no building in the raster
    S = unary_union([p.intersection(holes) for p in under]) if under else Polygon()
    for k, t in tiles.items():
        i, j = map(int, k.split("_")); cell = box(i*TILE, j*TILE, (i+1)*TILE, (j+1)*TILE)
        if S.is_empty or not S.intersects(cell): continue
        q = shapely.set_precision(S.intersection(cell), .005); bits = []
        for p in polys(q): cells(p, *cell.bounds, bits)
        t["ground"] += [[C["CALC"], P(b)] for b in bits]; f = f"{OUT}/raster/{k}.bin"; ras = np.fromfile(f, np.uint8).reshape(N, N); full = unary_union(under).intersection(cell)
        m = rasterize([(full, 1)], out_shape=(N, N), transform=Affine(RES, 0, i*TILE, 0, RES, j*TILE), dtype="uint8"); ras[(m == 1) & (ras == 255)] = C["CALC"]; ras.tofile(f)
    # what was hung on those fronts, and what would stand in doors and on steps
    fr = STRtree(lines_); keep = [Polygon(p).buffer(0) for p in D["free"]]; fz = STRtree(keep); cut = collections.Counter()
    for k, v in props.items():
        if k == "laundry": continue
        o = []
        for p in v:
            q = Point(p[0], p[1])
            if (k in HANG and len(fr.query(q, predicate="dwithin", distance=.9))) or (k not in STAY and len(fz.query(q, predicate="intersects"))): cut[k] += 1
            else: o.append(p)
        v[:] = o
    bare = unary_union([Polygon(p).buffer(0) for p in D["bare"]]); bars, was = G["bars"], len(G["bars"]); out = []
    for w in bars:
        l = LineString(w["l"]); m = l.difference(bare) if l.intersects(bare) else l
        out += [{**w, "l": [[round(c, 2) for c in p] for p in q.coords]} for q in getattr(m, "geoms", [m]) if q.length > .5]
    bars[:] = out; cut["bar"] = was-len(out)
    can = G["can"]; was = len(can); can[:] = [c for c in can if not bare.intersects(poly_of(c["poly"]).representative_point())]; cut["canopy"] = was-len(can)
    a = len(props["laundry"]); props["laundry"][:] = [p for p in props["laundry"] if not walls[p[0]].get("fam")]; cut["laundry"] = a-len(props["laundry"])
    blank = unary_union([LineString(q) for q in D["blank"]])
    for w in walls:
        if LineString([w["p"][:2], w["p"][2:]]).centroid.distance(blank) < .9: w["shop"] = 0; w["bare"] = 1  # no shop, no outside stairs
    def hid(s): p = walls[s["w"]]["p"]; return walls[s["w"]].get("fam") or LineString([p[:2], p[2:]]).interpolate(s["u"]).distance(blank) < 1.2
    a = len(shops); shops[:] = [s for s in shops if not hid(s)]; cut["shop"] = a-len(shops)
    tr = [t for t in trees if len(fz.query(Point(t[0], t[1]).buffer(.4), predicate="intersects"))]
    log("famous buildings", len(D["gen"]), "houses changed", len(changed), "walls left to the models", sum(1 for w in walls if w.get("fam")), "new gable walls", n_, "removed", dict(cut), "trees on their steps", [[round(t[0]), round(t[1])] for t in tr])
    G["famous_ids"] = D["ids"]
