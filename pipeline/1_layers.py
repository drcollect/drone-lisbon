"""Raw open data -> clean local-metric layers for the mesher (pipeline/2_mesh.mjs).

Frame: x east, z south, metres, origin Praca do Comercio (same constants as src/geo.js).
Writes data/build/{layers.json, terrain.npy-like .bin, raster/<i>_<j>.bin}
PLACE=belem builds the second place: its own settings, data folders (.._belem) and world, in the same frame as the centre.
"""
import json, math, os, random, collections, time, multiprocessing as mp, warnings
warnings.filterwarnings('ignore', category=RuntimeWarning)
import numpy as np, shapely
from shapely.geometry import Polygon, MultiPolygon, LineString, Point, box, MultiLineString
from shapely.ops import unary_union, polygonize, linemerge
from shapely.strtree import STRtree
from scipy.ndimage import gaussian_filter, map_coordinates
import rasterio
from rasterio.windows import from_bounds
from rasterio.features import rasterize
from affine import Affine

T0 = time.time()
def log(*a): print(f"[{time.time()-T0:6.1f}s]", *a, flush=True)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PLACE = os.environ.get("PLACE", ""); SFX = f"_{PLACE}" if PLACE else ""
cfg = json.load(open(f"{ROOT}/pipeline/config{SFX}.json"))
OUT = f"{ROOT}/data/build{SFX}"; os.makedirs(f"{OUT}/raster", exist_ok=True)
LON0, LAT0 = cfg["origin"]; f0 = math.radians(LAT0)
KX = 111412.84*math.cos(f0) - 93.5*math.cos(3*f0)
KZ = 111132.954 - 559.822*math.cos(2*f0) + 1.175*math.cos(4*f0)
def loc(lon, lat): return ((lon-LON0)*KX, -(lat-LAT0)*KZ)
TILE, GRID = cfg["tile"], cfg["grid"]
w, s, e, n = cfg["bbox"]
x0, z1 = loc(w, s); x1, z0 = loc(e, n)
I0, I1 = math.floor(x0/TILE), math.ceil(x1/TILE); J0, J1 = math.floor(z0/TILE), math.ceil(z1/TILE)
if "tiles" in cfg: I0, I1, J0, J1 = cfg["tiles"]
X0, X1, Z0, Z1 = I0*TILE, I1*TILE, J0*TILE, J1*TILE
WORLD = box(X0, Z0, X1, Z1)
log("world", X0, X1, Z0, Z1, "tiles", (I1-I0)*(J1-J0))
R = random.Random(7)

# ------------------------------------------------------------------ OSM in
els = json.load(open(f"{ROOT}/data/osm{SFX}/raw.json"))["elements"]
ways = [q for q in els if q["type"] == "way" and "geometry" in q]
rels = [q for q in els if q["type"] == "relation"]
nodes = [q for q in els if q["type"] == "node"]
for q in ways:
    q["xy"] = [loc(p["lon"], p["lat"]) for p in q["geometry"] if p]
    q.setdefault("tags", {})
for q in nodes: q["xy"] = loc(q["lon"], q["lat"]); q.setdefault("tags", {})
def good(p):
    p = shapely.make_valid(p) if not p.is_valid else p
    if p.geom_type == "GeometryCollection": p = unary_union([g for g in p.geoms if "Polygon" in g.geom_type])
    return p
def wpoly(q):
    c = q["xy"]
    return good(Polygon(c)) if len(c) >= 4 and q["geometry"][0] == q["geometry"][-1] else None
def rpoly(q):
    ls = {"outer": [], "inner": []}
    for m in q.get("members", []):
        if m["type"] == "way" and m.get("geometry"):
            c = [loc(p["lon"], p["lat"]) for p in m["geometry"] if p]
            if len(c) > 1: ls["inner" if m.get("role") == "inner" else "outer"].append(LineString(c))
    o = unary_union(list(polygonize(unary_union(ls["outer"])))) if ls["outer"] else None
    if o is None or o.is_empty: return None
    if ls["inner"]: o = o.difference(unary_union(list(polygonize(unary_union(ls["inner"])))))
    return good(o)
def polys(g):
    if g is None or g.is_empty: return []
    if g.geom_type == "Polygon": return [g]
    return [p for p in getattr(g, "geoms", []) for p in polys(p)]
def lines(g):
    if g is None or g.is_empty: return []
    if g.geom_type in ("LineString", "LinearRing"): return [g]
    return [p for p in getattr(g, "geoms", []) for p in lines(p)]
def num(v, d=None):
    try: return float(str(v).split(";")[0].replace(",", ".").replace("m", "").strip())
    except Exception: return d
def areas(pred):
    out = []
    for q in ways:
        if pred(q["tags"]):
            p = wpoly(q)
            if p is not None: out.append((q, p))
    for q in rels:
        if pred(q.get("tags", {})):
            p = rpoly(q)
            if p is not None: out.append((q, p))
    return out

class Cells:
    """A huge polygon cut once into small map cells, so that clipping little shapes against it stays cheap."""
    def __init__(self, g, size=110):
        self.p = []
        def cut_(g, a, b, c, d):
            g = shapely.clip_by_rect(g, a, b, c, d)
            if g.is_empty: return
            if max(c-a, d-b) <= size: self.p += polys(good(g)); return
            mx, mz = (a+c)/2, (b+d)/2
            for r in ((a, b, mx, mz), (mx, b, c, mz), (a, mz, mx, d), (mx, mz, c, d)): cut_(g, *r)
        cut_(g, *g.bounds); self.t = STRtree(self.p)
    def near(self, g): return unary_union([self.p[i] for i in self.t.query(g)])
    def clip(self, g):
        k = self.t.query(g, predicate="intersects")
        return unary_union([g.intersection(self.p[i]) for i in k]) if len(k) else Polygon()

# ------------------------------------------------------------------ sea and land
coast = [LineString(q["xy"]) for q in ways if q["tags"].get("natural") == "coastline" and len(q["xy"]) > 1]
big = WORLD.buffer(150, join_style=2)  # wider crops reach an unmapped gap in the coastline at a dock mouth
cut = [g for c in coast for g in lines(c.intersection(big))]
cells = list(polygonize(unary_union(cut + [big.exterior])))
right = []
for c in cut:
    a = np.array(c.coords)
    for p, q in zip(a[:-1], a[1:]):
        d = q-p; L = np.hypot(*d)
        if L < .5: continue
        # water lies to the right of the way seen on a north-up map; z points south, so "right" is (-dz, dx)
        right.append(Point(*((p+q)/2 + np.array([-d[1], d[0]])/L*.25)))
rt = STRtree(right); sea = []
for c in cells:
    inside = len(rt.query(c, predicate="contains")); near = len(rt.query(c.buffer(.6), predicate="contains"))
    if near and inside > near*.5: sea.append(c)
DOCKS = {309150548, 1226716239}
sea = unary_union(sea + [wpoly(q) for q in ways if q["id"] in DOCKS])
piers = unary_union([p for _, p in areas(lambda t: t.get("man_made") == "pier" and t.get("floating") != "yes")]) if True else None
sea = good(sea.difference(piers.buffer(.05))).buffer(-.6, join_style=2).buffer(.6, join_style=2)
land = WORLD.difference(sea)
land = unary_union([p for p in polys(land) if p.area > 60]); sea = WORLD.difference(land)
log("sea km2", round(sea.area/1e6, 2), "land km2", round(land.area/1e6, 2))

# ------------------------------------------------------------------ terrain (GEDTM30 bare earth, CC BY 4.0)
dem = f"{ROOT}/data/dem/gedtm.npz"
URL = "/vsicurl/https://s3.opengeohub.org/global/edtm/gedtm_rf_m_30m_s_20060101_20151231_go_epsg.4326.3855_v20250611.tif"
if not os.path.exists(dem):
    with rasterio.open(URL) as d:
        win = from_bounds(LON0-.10, LAT0-.075, LON0+.10, LAT0+.075, d.transform).round_offsets().round_lengths()
        a = d.read(1, window=win).astype(float); t = d.window_transform(win)
        a[a < -1e6] = 0; np.savez(dem, a=a/10, t=np.array(t)[:6])
q = np.load(dem); A, tr = q["a"], Affine(*q["t"])
def sample(xs, zs, order=3):
    lon, lat = xs/KX+LON0, -zs/KZ+LAT0; c, r = ~tr*(lon, lat)
    return map_coordinates(A, [np.asarray(r)-.5, np.asarray(c)-.5], order=order, mode="nearest")
NX, NZ = (X1-X0)//GRID+1, (Z1-Z0)//GRID+1
gx, gz = np.meshgrid(np.arange(NX)*GRID+X0, np.arange(NZ)*GRID+Z0)
seam = rasterize([(sea.buffer(8), 1)], out_shape=(NZ, NX), transform=Affine(GRID, 0, X0-GRID/2, 0, GRID, Z0-GRID/2)).astype(bool)
H = None  # fitted below, once streets and buildings are known
def ground(x, z):  # same triangle split as src/sim/terrain.js
    fx, fz = (np.asarray(x)-X0)/GRID, (np.asarray(z)-Z0)/GRID
    i = np.clip(np.floor(fx).astype(int), 0, NX-2); j = np.clip(np.floor(fz).astype(int), 0, NZ-2)
    u, v = fx-i, fz-j; a, b, c, d = H[j, i], H[j, i+1], H[j+1, i], H[j+1, i+1]
    return np.where(u+v <= 1, a+(b-a)*u+(c-a)*v, d+(c-d)*(1-u)+(b-d)*(1-v))

# ------------------------------------------------------------------ highways
VEH = {"trunk": 7, "primary": 7, "secondary": 6.5, "tertiary": 5.2, "unclassified": 4, "residential": 4.2, "living_street": 3.2, "service": 2.4,
       "trunk_link": 3.5, "primary_link": 3.5, "secondary_link": 3.4, "tertiary_link": 3.2}
FOOT = {"footway", "path", "pedestrian", "steps", "cycleway", "track"}
def under(t):
    lv = num(t.get("level"), 0) or 0; ly = num(t.get("layer"), 0) or 0
    if t.get("tunnel") == "building_passage": return False
    return t.get("tunnel") in ("yes", "culvert") or t.get("indoor") == "yes" or lv < 0 or ly < 0 or t.get("location") == "underground"
hw = []
for q in ways:
    t = q["tags"]; k = t.get("highway")
    if k not in VEH and k not in FOOT: continue
    if under(t) or len(q["xy"]) < 2: continue
    if t.get("area") == "yes" or (k in ("pedestrian", "footway") and q["geometry"][0] == q["geometry"][-1] and t.get("area") != "no" and k == "pedestrian"):
        q["isarea"] = True; continue
    L = LineString(q["xy"]).intersection(WORLD.buffer(60))
    if L.is_empty: continue
    hw.append(dict(id=q["id"], t=t, k=k, line=LineString(q["xy"]), nodes=q["nodes"], veh=k in VEH, passage=t.get("tunnel") == "building_passage" or t.get("covered") in ("yes", "arcade")))
log("highways", len(hw))

# ------------------------------------------------------------------ buildings (Overture, enriched with OSM tags)
OSMT = {("w" if q["type"] == "way" else "r")+str(q["id"]): q.get("tags", {}) for q in ways+rels}
LANDMARK = {"w663318739", "w41683195", "w115238861", "w9253917", "r19372558", "r3310877", "w96301719", "w822816252", "w663347630", "w663311597", "w96595180"}
if PLACE:  # the models say themselves which houses they replace
    import subprocess; LANDMARK = set(cfg["landmarks"]) | set(json.loads(subprocess.run(["node", "--input-type=module", "-e", f"const {{ BELEM }} = await import('{ROOT}/src/models/belem/index.js'); console.log(JSON.stringify(BELEM.flatMap((l) => [l.osm, ...(l.also ?? [])]).filter(Boolean)))"], check=True, capture_output=True, text=True).stdout))
def feats(t): f_ = f"{ROOT}/data/overture{SFX}/{t}.geojson"; return json.load(open(f_))["features"] if t != "place" or os.path.exists(f_) else []  # no Overture places for Belém: shops from OSM only
def gpoly(g):
    P = [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
    return good(MultiPolygon([Polygon([loc(*c[:2]) for c in r[0]], [[loc(*c[:2]) for c in h] for h in r[1:]]) for r in P]))
def rec(fe):
    for s_ in fe["properties"]["sources"]:
        if s_.get("record_id"): return s_["record_id"].split("@")[0]
    return None
parts = collections.defaultdict(list)
for fe in feats("building_part"):
    p = fe["properties"]
    if p.get("is_underground"): continue
    parts[p["building_id"]].append((gpoly(fe["geometry"]), p, OSMT.get(rec(fe), {})))
B, canopies, lm_area, machine = [], [], [], []
def add(poly, p, t, oid, part=False):
    for g in polys(poly.simplify(.12)):
        if g.area < 5 or not g.representative_point().within(WORLD): continue
        B.append(dict(poly=shapely.geometry.polygon.orient(g, 1), p=p, t=t, id=oid, part=part))
castle = next((wpoly(q) for q in ways if q["id"] == 1382432568), Polygon())
for fe in feats("building"):
    p = fe["properties"]; oid = rec(fe); t = OSMT.get(oid, {})
    g = gpoly(fe["geometry"])
    if oid in LANDMARK: lm_area.append(g); continue
    if oid in cfg.get("gone", []): continue
    if oid in cfg.get("fix", {}): f_ = cfg["fix"][oid]; t = {**t, **f_}; p = {**p, "num_floors": num(f_.get("building:levels")), "height": num(f_.get("height")), "facade_color": None}
    if p.get("is_underground") or (num(p.get("level"), 0) or 0) < 0 and num(t.get("layer"), 0) < 0: continue
    if t.get("building") in ("pillar",) or t.get("man_made") == "bridge": continue
    if t.get("building") == "roof" or p.get("class") == "roof": canopies.append((g, p, t)); continue
    if t.get("barrier") == "city_wall" and castle.buffer(4).contains(g.centroid): continue
    ps = parts.get(fe["id"], [])
    if ps:
        for a, b, c in ps: add(a, {**{k: v for k, v in p.items() if k in ("facade_color", "class")}, **b}, {**t, **c}, oid, True)
        g = g.difference(unary_union([a for a, _, _ in ps]).buffer(.05))
        if g.area < 15: continue
    add(g, p, t, oid)
    if oid is None: machine.append(B[-1] if B else None)
# out go footprints that a landmark model replaces, and shapes that a machine saw on open squares and streets
lm0 = unary_union(lm_area); open_ = STRtree(o_ := [q for q in (wpoly(w_) for w_ in ways if (w_["tags"].get("place") == "square" or (w_.get("isarea") and w_["tags"].get("highway") in ("pedestrian", "footway"))) and len(w_["xy"]) > 3) if not q.is_empty])
def misplaced(b):
    a = b["poly"].area
    if b["poly"].intersection(lm0).area > .5*a: return True
    return any(b is m for m in machine) and any(b["poly"].intersection(o_[i]).area > .3*a for i in open_.query(b["poly"]))
n0 = len(B); B = [b for b in B if not misplaced(b)]; log("misplaced footprints dropped", n0-len(B), "machine-made", len(machine))
# drop footprints that are mostly covered by a bigger one already kept
B.sort(key=lambda b: -b["poly"].area); tree = STRtree([b["poly"] for b in B]); keep = []
gone = set()
for i, b in enumerate(B):
    if b["part"]: continue
    for j in tree.query(b["poly"], predicate="intersects"):
        if j < i and j not in gone and B[j]["poly"].intersection(b["poly"]).area > .6*b["poly"].area: gone.add(i); break
B = [b for i, b in enumerate(B) if i not in gone]
log("buildings", len(B), "dropped overlaps", len(gone), "canopies", len(canopies))

# heights: tag -> floors -> neighbours with known floors
known = [(b["poly"].centroid.x, b["poly"].centroid.y, num(b["p"].get("num_floors") or b["t"].get("building:levels"))) for b in B]
kn = np.array([(x, z, l) for x, z, l in known if l and 1 <= l <= 20]); kt = shapely.STRtree(shapely.points(kn[:, :2]))
from scipy.spatial import cKDTree
kd = cKDTree(kn[:, :2]); stats = collections.Counter()
for b, (cx, cz, l) in zip(B, known):
    a = b["poly"].area; cls = b["t"].get("building", b["p"].get("class") or "yes"); h = num(b["p"].get("height") or b["t"].get("height"))
    rl = num(b["t"].get("roof:levels"), 0) or 0
    if l is None or l < 1:
        if a < 22 or cls in ("shed", "garage", "garages", "kiosk", "hut", "service"): l = 1; stats["small"] += 1
        else:
            d, i = kd.query([cx, cz], k=9); wt = 1/(d+12); l = float((kn[i, 2]*wt).sum()/wt.sum())
            l = max(1, round(l + R.gauss(0, .55) - (1.2 if a < 60 else 0))); stats["guessed"] += 1
    else: stats["floors"] += 1
    if cls in ("church", "cathedral", "chapel") and not h: h = 9 if a < 250 else 15
    b["lv"] = int(l); b["cls"] = cls; b["area"] = a
    b["eave"] = 4.0 + (b["lv"]-1)*3.1 if b["lv"] > 1 else (3.2 if a < 22 else 3.9)
    if h and 2 < h < 120: b["eave"] = max(2.5, h - (0 if a > 900 or h < 6 else 2.2)); stats["height"] += 1
    if b["eave"] > 5: b["eave"] += R.uniform(-.45, .45)
log("heights", dict(stats))

# passages under buildings
for r in hw:
    r["cl"] = None
btree = STRtree([b["poly"] for b in B])
RIDE = lambda r: r["veh"] or r["k"] in ("pedestrian", "cycleway") or (r["k"] in ("path", "footway") and r["t"].get("bicycle") in ("yes", "designated"))
OR_ = 1. if B[0]["poly"].exterior.is_ccw else -1.; log('winding ccw share', np.mean([b_['poly'].exterior.is_ccw for b_ in B]).round(3))
def longer(l, e):  # so that the cut also clears walls met at an angle
    a = np.array(l.coords); u, v = a[0]-a[1], a[-1]-a[-2]; return LineString([a[0]+u/max(np.hypot(*u), .01)*e, *a[1:-1], a[-1]+v/max(np.hypot(*v), .01)*e])
passages = []; carve = collections.defaultdict(list)
for r in hw:
    ride = RIDE(r); arch = r["passage"] and r["k"] != "steps"
    if not (ride or arch): continue
    pw = 2.6 if r["veh"] else 1.7
    for i in btree.query(r["line"].buffer(.9) if ride else r["line"], predicate="intersects"):
        q_ = [q for q in lines(r["line"].intersection(B[i]["poly"].buffer(.3))) if q.length > (1.5 if arch else 3.5)] if B[i]["eave"] >= 5.2 else []
        if q_ and not arch:  # no archway on the map: when the street only clips a corner, the corner goes
            g_ = polys(B[i]["poly"].difference(r["line"].buffer(1.25))); q_ = [] if g_ and max(p_.area for p_ in g_) > .75*B[i]["poly"].area else q_
        if q_ and ride:  # the way in and out of the archway stays clear too
            cut_ = unary_union([longer(q, pw).buffer(pw, cap_style=2, join_style=2) for q in q_]); o__ = r["line"].difference(cut_)
            if not o__.is_empty and o__.distance(B[i]["poly"]) < .9: carve[int(i)].append(o__.buffer(.95).difference(cut_.buffer(.4, join_style=2)))
        if q_: passages += [(longer(q, pw).buffer(pw, cap_style=2, join_style=2), q, pw, int(i)) for q in q_]
        elif ride: carve[int(i)].append(r["line"].buffer(.95))
# room to turn: at crossings and sharp bends in narrow lanes the house corners are rounded off
ends_ = collections.defaultdict(list)
for r in hw:
    if not RIDE(r) or r["passage"]: continue
    c_ = np.array(r["line"].coords)
    for k_ in range(len(c_)):
        for m_ in (k_-1, k_+1):
            if 0 <= m_ < len(c_): v_ = c_[m_]-c_[k_]; ends_[tuple(c_[k_].round(1))].append(v_/max(np.hypot(*v_), .01))
under_ = STRtree([p_[0] for p_ in passages]); n_ = 0
for q_, v_ in ends_.items():
    if len(v_) < 2 or not any(float(a_ @ b_) > -.8 for x_, a_ in enumerate(v_) for b_ in v_[x_+1:]): continue
    pt = Point(q_)
    if len(under_.query(pt.buffer(2.5), predicate="intersects")): continue
    for i in btree.query(pt.buffer(1.75), predicate="intersects"): carve[int(i)].append(pt.buffer(1.8, quad_segs=3)); n_ += 1
log("house corners rounded", n_)
for i, c_ in carve.items():  # a footprint that leans over a ridden line steps back from it
    g = polys(B[i]["poly"].difference(unary_union(c_)))
    if g: B[i]["poly"] = shapely.geometry.polygon.orient(max(g, key=lambda p_: p_.area).simplify(.05), OR_)
log("footprints set back", len(carve))
import sys; sys.path.insert(0, f"{ROOT}/pipeline"); import houses
if PLACE: houses.AREA = [(n_, Polygon(p_)) for n_, p_ in cfg["areas"]]; houses.MIX.update({k_: tuple(v_) for k_, v_ in cfg.get("mix", {}).items()})
corners = houses.corners(B, hw, btree, passages, OR_, ROOT, log)  # cut street corners, for corner shops and corner turrets
pu = unary_union([p[0].intersection(B[p[3]]["poly"]) for p in passages])
lm = unary_union(lm_area)
lm = lm.difference(unary_union([r["line"].buffer(2.7 if r["passage"] else 1.) for r in hw if (RIDE(r) or r["passage"]) and r["line"].intersects(lm)]))  # one rides through the arch
bu_all = unary_union([b["poly"] for b in B] + [lm])
bu = bu_all.difference(pu)
log("passages", len(passages))

# clear width on each street, then carriageway half width
bt = STRtree([b["poly"] for b in B] + polys(lm)); bgeo = [b["poly"] for b in B] + polys(lm)
for r in hw:
    L = r["line"]; k = max(2, int(L.length/5)); pts = [L.interpolate(L.length*(i+.5)/k) for i in range(k)]
    idx = bt.nearest(pts); d = np.array([bgeo[i].distance(p) for i, p in zip(idx, pts)])
    d = d[d > .05]
    r["cl"] = float(np.percentile(d, 22)) if len(d) else .8
    t = r["t"]; wd = num(t.get("width"))
    if r["veh"]:
        ln = num(t.get("lanes")); one = t.get("oneway") in ("yes", "-1"); mx = VEH[r["k"]]
        if ln: mx = min(ln*3.2/2 + (1.1 if r["k"] in ("residential", "tertiary", "unclassified") and not one else .4), 11)
        elif one and r["k"] in ("primary", "secondary", "tertiary"): mx = 3.6
        if wd and 2 < wd < 25: mx = wd/2
        side = 1.5 if r["cl"] > 3.4 else .9 if r["cl"] > 2.2 else .45
        r["hw"] = max(1.35, min(mx, r["cl"]-side))
    elif r["k"] == "pedestrian": r["hw"] = max(1.2, min(r["cl"]-.3, 6))
    elif r["k"] == "steps": r["hw"] = max(.7, min((wd or 3)/2, r["cl"]-.15 if r["cl"] > 1 else .8))
    elif r["k"] == "cycleway": r["hw"] = (wd or 2.4)/2
    else: r["hw"] = max(.7, min((wd or 2.2)/2, 3))
    s_ = t.get("surface", "")
    if r["veh"]: r["sf"] = 1 if s_ in ("asphalt", "concrete", "paved") else 2 if s_ in ("sett", "cobblestone", "unhewn_cobblestone", "paving_stones", "stone") else (1 if r["k"] in ("trunk", "primary", "secondary", "tertiary", "primary_link", "secondary_link", "trunk_link") else 2)
    else: r["sf"] = 5 if s_ in ("fine_gravel", "compacted", "gravel", "unpaved", "ground", "dirt", "sand") else 0

# ------------------------------------------------------------------ ground heights: both models, stairs, spot heights and streets in one fit
import sys, hashlib; sys.path.insert(0, f"{ROOT}/pipeline")
g_ = 5; T_ = Affine(g_, 0, X0-10, 0, g_, Z0-10); shp = ((Z1-Z0)//g_+4, (X1-X0)//g_+4)
blur = lambda a: gaussian_filter(a.astype(float), 20/g_)[2:2+NZ*(GRID//g_):GRID//g_, 2:2+NX*(GRID//g_):GRID//g_]
cov = blur(rasterize([(b["poly"], 1) for b in B] + ([(lm, 1)] if not lm.is_empty else []), out_shape=shp, transform=T_))
bh = blur(rasterize([(b["poly"], b["eave"]+1.5) for b in B], out_shape=shp, transform=T_, dtype="float64"))/np.maximum(cov, .02)
wet = rasterize([(sea.buffer(4), 1)], out_shape=(NZ, NX), transform=Affine(GRID, 0, X0-GRID/2, 0, GRID, Z0-GRID/2)).astype(bool)
import survey; Sv = survey.Survey(f"{ROOT}/data/dem/dgt2m{SFX}", LON0, LAT0, KX, KZ); STEEP = {"steps": .75, "trunk": .12, "primary": .12, "secondary": .14, "tertiary": .18}; sts = []
for r in hw:
    L = r["line"]; n_ = max(1, round(L.length/GRID)); p = np.array([L.interpolate(L.length*i/n_).coords[0] for i in range(n_+1)])
    if ((p[:, 0] > X0) & (p[:, 0] < X1) & (p[:, 1] > Z0) & (p[:, 1] < Z1)).all(): sts.append((p, STEEP.get(r["k"], .25 if r["veh"] else .28), r["hw"]))
key = hashlib.sha1(open(survey.__file__, "rb").read()); [key.update(np.ascontiguousarray(np.asarray(a_, float)).tobytes()) for a_ in (cov, wet, np.concatenate([p for p, _, _ in sts]), [(l, w) for _, l, w in sts], np.nan_to_num(Sv.A))]
hf = f"{OUT}/ground_{key.hexdigest()[:12]}.npy"
if os.path.exists(hf): H = np.load(hf)
else: H = survey.fit_apart(f"{ROOT}/data/dem/dgt2m{SFX}", (LON0, LAT0, KX, KZ), cov, wet, 3.0, sts, X0, Z0, GRID); np.save(hf, H)
if PLACE and lm_area:  # the survey takes walkable roofs (MAAT, CCB) for ground: under every landmark the ground is drawn in from its surroundings
    from scipy.sparse import lil_matrix; from scipy.sparse.linalg import spsolve
    whole_ = [unary_union([g_ for g_ in lm_area if g_.within(box(*b_))]).convex_hull for b_ in cfg.get("flat", [])]  # courts and terraces between the parts of one building
    hole = rasterize([(g_.buffer(5), 1) for g_ in lm_area+[w_ for w_ in whole_ if not w_.is_empty]], out_shape=(NZ, NX), transform=Affine(GRID, 0, X0-GRID/2, 0, GRID, Z0-GRID/2)).astype(bool) & ~wet; idx = -np.ones(H.shape, int); idx[hole] = np.arange(hole.sum()); n_ = int(hole.sum()); A_ = lil_matrix((n_, n_)); b_ = np.zeros(n_); old_ = H.copy()
    for j_, i_ in zip(*np.nonzero(hole)):
        k_ = idx[j_, i_]
        for dj, di in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            u_, v_ = j_+dj, i_+di
            if not (0 <= u_ < NZ and 0 <= v_ < NX): continue
            A_[k_, k_] += 1
            if hole[u_, v_]: A_[k_, idx[u_, v_]] -= 1
            else: b_[k_] += max(H[u_, v_], 3.0)
    H = H.copy(); H[hole] = spsolve(A_.tocsr(), b_); log("ground under landmarks: cells", n_, "largest change", round(float(np.abs(H-old_).max()), 1), "m")
H = np.where(wet, 3.0, np.maximum(H, 3.0)).round(2); H, PLAIN = survey.ease(H, survey.ways(sts, H.shape, X0, Z0, GRID)); 
if PLACE: H = np.where(rasterize([(g_, 1) for g_ in polys(sea.buffer(-12))], out_shape=(NZ, NX), transform=Affine(GRID, 0, X0-GRID/2, 0, GRID, Z0-GRID/2)).astype(bool), 2.99, H)  # 2.99 marks open water, so that low land at 3.00 is not taken for river (src/render/far.js)
log("ground: plain 10 m cells", f"{100*PLAIN.mean():.0f} %")
log("ground: max", H.max().round(1))

# ------------------------------------------------------------------ surface layers
C = dict(CALC=0, ASPH=1, SETT=2, CYC=3, GRASS=4, GRAVEL=5, STEPS=6, YARD=7, WATER=8, RAIL=9, SAND=10, WAVE=11, PLAZA=12, KERB=13, CYCR=14)
def U(gs): return unary_union([g for g in gs if g is not None and not g.is_empty]) if gs else Polygon()
veh = [r for r in hw if r["veh"]]
tracks_ = U([LineString(q["xy"]).buffer(1.4, quad_segs=4) for q in ways if q["tags"].get("railway") in ("tram", "funicular") and not under(q["tags"])])  # a tram never runs over raised pavement: the roadway takes in its tracks
roads = U([r["line"].buffer(r["hw"], quad_segs=6, cap_style=1) for r in veh]).union(tracks_)
roads = roads.buffer(2.2, quad_segs=5).buffer(-2.2, quad_segs=5)         # rounded kerb corners at junctions
roads = roads.union(U([p for q, p in areas(lambda t: t.get("area:highway") or (t.get("highway") in ("service", "residential") and t.get("area") == "yes"))]))
roads = good(roads.difference(bu.buffer(.35, join_style=2)).intersection(land)).buffer(-.25, quad_segs=2).buffer(.25, quad_segs=2).simplify(.07)
asph = U([r["line"].buffer(r["hw"]+1.4, quad_segs=4) for r in veh if r["sf"] == 1])
sett_only = U([r["line"].buffer(r["hw"], quad_segs=4) for r in veh if r["sf"] == 2]).difference(U([r["line"].buffer(r["hw"], quad_segs=4) for r in veh if r["sf"] == 1]))
L_asph = roads.intersection(asph).difference(sett_only); L_sett = roads.difference(L_asph)
NARROW = 1.5 if PLACE else 99  # the promenade at the MAAT is mapped as one cycle path 14 m wide: a lane in it, the rest is stone
cyc = [r["line"].buffer(min(r["hw"], NARROW), cap_style=2) for r in hw if r["k"] == "cycleway" or (r["k"] in ("path", "footway") and r["t"].get("bicycle") == "designated")]
for r in veh:
    t = r["t"]
    for sd, sg in (("left", 1), ("right", -1)):
        v = t.get(f"cycleway:{sd}") or t.get("cycleway:both") or (t.get("cycleway") if sd == "right" else None)
        if v in ("lane", "track") and r["hw"] > 3:
            o = r["line"].parallel_offset(r["hw"]-.95, "right" if sg > 0 else "left") if True else None
            cyc.append(o.buffer(.75, cap_style=2))
L_cyc = U(cyc)
sidewalk = roads.buffer(1.9, quad_segs=4)
L_kerb = roads.buffer(.2, quad_segs=3, join_style=1)
steps = [r for r in hw if r["k"] == "steps"]
L_steps = U([r["line"].buffer(r["hw"], cap_style=2, join_style=2) for r in steps] + [p for q, p in areas(lambda t: t.get("highway") == "steps" and t.get("area") == "yes")])
L_gravel = U([r["line"].buffer(r["hw"]) for r in hw if r["sf"] == 5])
foot = U([r["line"].buffer(r["hw"]) for r in hw if r["k"] in ("footway", "path", "pedestrian", "track") and r["sf"] != 5])
if PLACE: foot = foot.union(U([r["line"].buffer(r["hw"]) for r in hw if r["k"] == "cycleway" and r["hw"] > NARROW+.5]))
ped = U([wpoly(q) for q in ways if q.get("isarea") and q["tags"].get("highway") != "steps" and not under(q["tags"])] + [p for q, p in areas(lambda t: t.get("highway") in ("pedestrian", "footway") and t.get("type") == "multipolygon" and not under(t))] + [p for q, p in areas(lambda t: t.get("place") == "square")])
sq = lambda *names: U([p for q, p in areas(lambda t: (t.get("place") == "square" or t.get("highway") == "pedestrian") and any(x in t.get("name", "") for x in names))])
L_wave = sq("Praça Dom Pedro IV", "Praça dos Restauradores", "Praça Luís de Camões").intersection(ped)
L_plaza = sq(*cfg.get("plaza", ("Praça do Comércio", "Cais das Colunas", "Praça do Município"))).union(piers).intersection(ped.union(piers))
beds = U([p for q, p in areas(lambda t: t.get("landuse") in ("grass", "flowerbed", "village_green", "meadow") or t.get("natural") == "shrubbery")])
green = U([p for q, p in areas(lambda t: t.get("leisure") in ("park", "garden", "common", "dog_park") or t.get("natural") in ("wood", "scrub", "grassland") or t.get("landuse") in ("forest", "orchard", "allotments", "recreation_ground"))])
L_water = U([p for q, p in areas(lambda t: (t.get("natural") == "water" or t.get("leisure") == "swimming_pool" or t.get("amenity") == "fountain") and t.get("natural") != "bay") if q["id"] not in DOCKS and q["id"] not in cfg.get("dry", []) and p.area < 20000])
L_sand = U([p for q, p in areas(lambda t: t.get("leisure") in ("playground", "pitch") or t.get("landuse") in ("construction", "brownfield") or t.get("natural") in ("sand", "bare_rock"))])
rails = [LineString(q["xy"]) for q in ways if q["tags"].get("railway") == "rail" and not under(q["tags"])]
L_rail = U([p for q, p in areas(lambda t: t.get("landuse") == "railway")] + [l.buffer(2.3) for l in rails])
wide = roads.buffer(9).union(ped.buffer(4)).union(foot.buffer(2.5))
order = [("ASPH", L_asph), ("SETT", L_sett), ("KERB", L_kerb), ("CYC", L_cyc), ("STEPS", L_steps), ("WATER", L_water), ("CALC", sidewalk), ("GRASS", beds),
         ("WAVE", L_wave), ("PLAZA", L_plaza), ("GRAVEL", L_gravel), ("CALC", foot), ("RAIL", L_rail), ("SAND", L_sand), ("CALC", ped.difference(green)), ("GRASS", green), ("CALC", wide), ("YARD", WORLD)]
# cycle lanes painted on a carriageway win over the carriageway
order.insert(0, ("CYCR", L_cyc.intersection(roads)))
order = [(k, shapely.set_precision(good(g.simplify(.05 if k == "KERB" else .07)), .005)) for k, g in order]
log("layers ready")
holes = unary_union([b["poly"] for b in B]).difference(pu).simplify(.1).buffer(-.25, join_style=2)
base = land.difference(holes)
P = lambda g: [[[round(c, 2) for c in p] for p in r.coords[:-1]] for r in [g.exterior, *g.interiors]]
tiles = {}
RES = .5; N = int(TILE/RES)
def cells(g, a, b, c, d, out):
    """Cut a polygon to the terrain grid by halving, so every piece lies on one flat triangle: of a 10 m cell where the ground is plain, else of a 5 m cell."""
    g = shapely.clip_by_rect(g, a, b, c, d)
    if g.is_empty: return
    w_, h_ = c-a, d-b
    if w_ <= 2*GRID and h_ <= 2*GRID and w_ > GRID and not PLAIN[int((b-Z0)//(2*GRID)), int((a-X0)//(2*GRID))]:
        for u in (a, a+GRID):
            for v in (b, b+GRID): cells(g, u, v, u+GRID, v+GRID, out)
        return
    if w_ <= 2*GRID and h_ <= 2*GRID:  # and along the diagonal that the terrain folds on
        lo, hi = Polygon([(a, b), (c, b), (a, d)]), Polygon([(c, d), (a, d), (c, b)])
        if not g.is_valid: g = good(g)  # the quick clipping above can leave a ring touching itself
        for h in (lo, hi): out += [q for q in polys(shapely.intersection(g, h)) if q.area > .003]
        return
    if w_ >= h_: m = a+2*GRID*max(1, round(w_/GRID/4)); cells(g, a, b, m, d, out); cells(g, m, b, c, d, out)
    else: m = b+2*GRID*max(1, round(h_/GRID/4)); cells(g, a, b, c, m, out); cells(g, a, m, c, d, out)
def split(ij):
    i, j = ij
    cell = box(i*TILE, j*TILE, (i+1)*TILE, (j+1)*TILE)
    rest = shapely.set_precision(good(base.intersection(cell)), .005); out = []; shp = []; kerb = []
    whole = good(land.intersection(cell))
    for k, g in order:
        if rest.is_empty: break
        g = g.intersection(cell)
        if g.is_empty: continue
        a = good(rest.intersection(g)); a = unary_union([p for p in polys(a) if p.area > .02])
        if a.is_empty: continue
        rest = good(rest.difference(g))
        for p in polys(a):
            shp.append((p, C[k])); bits = []; cells(p, *cell.bounds, bits); out += [[C[k], P(q)] for q in bits]
            if k == "KERB": kerb.append(P(p))
    ras = np.full((N, N), 254, np.uint8)  # 254 sea, 255 building
    tf = Affine(RES, 0, i*TILE, 0, RES, j*TILE)
    if not whole.is_empty: rasterize([(whole, C["YARD"])], out=ras, transform=tf)
    if shp: rasterize(shp, out=ras, transform=tf)
    b_ = good(bu.intersection(cell))
    if not b_.is_empty: rasterize([(b_, 255)], out=ras, transform=tf)
    ras.tofile(f"{OUT}/raster/{i}_{j}.bin"); return f"{i}_{j}", out, kerb
order = [(k, g) for k, g in order if not g.is_empty]
for _, g in order: shapely.prepare(g)
with mp.get_context("fork").Pool(8) as pool:
    for k, out, kerb in pool.imap_unordered(split, [(i, j) for j in range(J0, J1) for i in range(I0, I1)], chunksize=2): tiles[k] = dict(ground=out, kerb=kerb)
log("ground split into tiles", sum(len(t["ground"]) for t in tiles.values()), "polygons")
RAS = np.zeros(((J1-J0)*N, (I1-I0)*N), np.uint8)
for j in range(J0, J1):
    for i in range(I0, I1): RAS[(j-J0)*N:(j-J0+1)*N, (i-I0)*N:(i-I0+1)*N] = np.fromfile(f"{OUT}/raster/{i}_{j}.bin", np.uint8).reshape(N, N)
def cls_at(x, z):
    c, r = int((x-X0)/RES), int((z-Z0)/RES)
    return int(RAS[r, c]) if 0 <= r < RAS.shape[0] and 0 <= c < RAS.shape[1] else 254
def clear(x, z, rad, ok):
    c, r = int((x-X0)/RES), int((z-Z0)/RES); k = max(1, int(rad/RES))
    a = RAS[max(0, r-k):r+k+1, max(0, c-k):c+k+1]
    return a.size > 0 and np.isin(a, ok).all()

# ------------------------------------------------------------------ building walls
pub = [r["line"] for r in hw]; pubt = STRtree(pub)
passt = STRtree([p[0] for p in passages]); pal = ["#f3efe4", "#f3efe4", "#efe3c8", "#efe3c8", "#f0d692", "#eccb7a", "#dcae58", "#eabfae", "#e0a187", "#bcd1dc", "#c5d2b8", "#dc968e", "#dad6cd", "#e9e4da", "#b9604a", "#f1c9a0", "#cfdfe4"]
pomb = ["#f1e3b4", "#f3efe4", "#eed795", "#efe3c8", "#e9d9b0", "#f3efe4", "#ecd0b0", "#d9dcd2"]
old = Polygon([(330, -900), (930, -900), (1000, -120), (180, -170), (180, -480)])
bairro = Polygon([(-900, -850), (-480, -850), (-480, -250), (-900, -250)]); mour = Polygon([(-120, -1500), (420, -1500), (420, -780), (-120, -780)])
baixa = Polygon([(-300, -700), (60, -700), (130, -100), (-260, -100)])
if PLACE: bairro = mour = baixa = Polygon(); old = unary_union([Polygon(p) for p in cfg["zones"].get("old", [])])
CSS = {"white": "#f2f0ea", "yellow": "#eccb6a", "beige": "#e8d9b8", "pink": "#e7b7a4", "grey": "#cfccc4", "gray": "#cfccc4", "red": "#b5573f", "blue": "#9fbdd0", "green": "#b0c4a4", "orange": "#dd9d62", "brown": "#a58162", "black": "#55524e"}
def hexc(v):
    if not v: return None
    v = v.lower().strip()
    return v if v.startswith("#") and len(v) == 7 else CSS.get(v)
walls, builds, ceil, hidden = [], [], [], []
nwall = collections.Counter()
for bi, b in enumerate(B):
    g = b["poly"]; cx, cz = g.representative_point().coords[0]; r_ = random.Random(bi*7919+13); c = Point(cx, cz)
    ring = np.array(g.exterior.coords); gy = ground(ring[:, 0], ring[:, 1])
    rl_ = g.exterior; rp_ = np.array([rl_.interpolate(d_).coords[0] for d_ in np.arange(0, rl_.length, 2.)]); ref = float(np.percentile(ground(rp_[:, 0], rp_[:, 1]), 84)); b["ref"] = ref; b["top"] = ref+b["eave"]
    zone = "baixa" if baixa.contains(c) else "old" if old.contains(c) or mour.contains(c) else "bairro" if bairro.contains(c) else "city"
    comercio = b["area"] > 900 and -190 < cx < 150 and -110 < cz < 40
    col = hexc(b["p"].get("facade_color") or b["t"].get("building:colour")) or r_.choice(pomb if zone == "baixa" else pal)
    style = 0  # 0 plaster, 1 azulejo, 2 modern, 3 stone/monumental, 4 warehouse
    if comercio: col, style = "#ecb949", 3
    elif b["cls"] in ("church", "cathedral", "chapel"): col, style = "#f1ece0", 3
    elif b["cls"] in ("industrial", "warehouse", "train_station", "hangar"): style = 4
    elif b["lv"] >= 8 or (b["area"] > 1500 and b["cls"] in ("office", "commercial", "hotel") and zone == "city"): style, col = 2, r_.choice(["#d9d6cf", "#c9c8c4", "#e6e2d8", "#b9b6ae", "#dccfb8"])
    elif r_.random() < {"baixa": .16, "old": .24, "bairro": .26, "city": .24}[zone]: style = 1
    sh = b["p"].get("roof_shape") or b["t"].get("roof:shape")
    flat = sh == "flat" or style == 2 or (sh is None and (b["area"] > 2600 or (b["area"] > 700 and style == 4) or b["area"] < 14))
    b.update(zone=zone, style=style, col=col, flat=flat, seed=r_.randrange(256)); houses.settle(b, bi, cx, cz, sh, comercio); style, col, flat = b["style"], b["col"], b["flat"]  # which kind of house, see houses.py
    builds.append(dict(poly=P(g), ref=round(ref, 2), eave=round(b["eave"], 2), lv=b["lv"], col=col, style=style, flat=flat, seed=b["seed"], zone=zone, area=round(b["area"]), cls=b["cls"], t=b["t_"], no=b["no"],
                       rc=hexc(b["p"].get("roof_color") or b["t"].get("roof:colour"))))
EPS = .35
for bi, b in enumerate(B):
    for ring in [b["poly"].exterior, *b["poly"].interiors]:
        a = np.array(ring.coords)
        for p, q in zip(a[:-1], a[1:]):
            d = q-p; L = float(np.hypot(*d))
            if L < .12: continue
            # exterior is counter-clockwise in (x,z); outward normal is (dz,-dx)
            nx, nz = d[1]/L, -d[0]/L
            segs = [(0., 1., 0)]
            e_ = LineString([p, q])
            hit = passt.query(e_, predicate="intersects") if len(passages) else []
            if len(hit):
                ov = [g for h in hit if passages[h][3] == bi for g in lines(e_.intersection(passages[h][0])) if g.length > .04]
                if ov:
                    iv = sorted((sorted((e_.project(Point(g.coords[0]))/L, e_.project(Point(g.coords[-1]))/L))) for g in ov); segs = []; t_ = 0.
                    for u, v in iv:
                        if u > t_+.01: segs.append((t_, u, 0))
                        segs.append((max(u, t_), v, 1)); t_ = max(t_, v)
                    if t_ < .99: segs.append((t_, 1., 0))
            for u, v, lint in segs:
                P0, P1 = p+d*u, p+d*v; l = L*(v-u)
                if l < .1: continue
                for P0, P1, bot, hid in houses.pieces(P0, P1, nx, nz, bi, B, btree, EPS):  # cut where a neighbour begins or ends
                    if hid: nwall["hidden"] += 1; hidden.append(dict(b=bi, p=[round(float(x), 2) for x in (*P0, *P1)], k=0, bot=None, lint=lint, shop=0)); continue
                    kind = 0
                    if bot is None:
                        m_ = P0+(P1-P0)*.5+np.array([nx, nz])*.6; mp = Point(*m_); near = pubt.query(mp, predicate="dwithin", distance=15); kind = 2
                        for k in sorted(near, key=lambda k: pub[k].distance(mp))[:4]:
                            o = pub[k].interpolate(pub[k].project(mp)); sg = LineString([m_, (o.x, o.y)])
                            if (o.x-m_[0])*nx+(o.y-m_[1])*nz < .15*sg.length and sg.length > 1: continue
                            if sg.length < .8 or not any(B[j]["poly"].intersection(sg).length > .4 for j in btree.query(sg, predicate="intersects")): kind = 1; break
                    nwall[kind] += 1
                    walls.append(dict(b=bi, p=[round(float(x), 2) for x in (*P0, *P1)], k=kind, bot=None if bot is None else round(bot, 2), lint=lint, shop=0))
for poly, ln, pw, i in passages:
    for g in polys(poly.intersection(B[i]["poly"])): ceil.append(dict(poly=P(g), b=i))
    for sd in ("left", "right"):
        for o in lines(ln.parallel_offset(pw, sd)):
            for o in lines(o.intersection(B[i]["poly"])):
                a = np.array(o.coords); a = a if sd == "right" else a[::-1]
                for p, q in zip(a[:-1], a[1:]):
                    if np.hypot(*(q-p)) > .2: walls.append(dict(b=i, p=[round(float(x), 2) for x in (*p, *q)], k=3, bot=None, lint=2, shop=0))
log("walls", dict(nwall))

# ------------------------------------------------------------------ shops and cafes on street walls
street = [(i, w_) for i, w_ in enumerate(walls) if w_["k"] == 1 and not w_["lint"]]
sg = [LineString([w_["p"][:2], w_["p"][2:]]) for _, w_ in street]; st = STRtree(sg)
CAT = {"restaurant": "rest", "casual_eatery": "rest", "fast_food_restaurant": "rest", "bar": "bar", "dance_club": "bar", "music_venue": "bar", "coffee_shop": "cafe", "cafe": "cafe", "bakery": "cafe", "hotel": "hotel", "lodging": "hotel", "private_lodging": "hotel", "bed_and_breakfast": "hotel",
       "fashion_and_apparel_store": "fash", "shopping": "fash", "second_hand_store": "fash", "personal_or_beauty_service": "hair", "personal_care_and_beauty_store": "hair", "food_and_beverage_store": "food", "hardware_home_and_garden_store": "home", "books_music_and_video_store": "book", "arts_crafts_and_hobby_store": "art",
       "art_gallery": "art", "bank_or_credit_union": "bank", "pharmacy_and_drug_store": "pharm", "flowers_and_gifts_store": "gift", "specialty_store": "gift", "electronics_store": "tech", "travel_service": "tour", "sporting_goods_store": "fash", "laundry_service": "wash", "printing_service": "book"}
used = collections.defaultdict(list); shops = []; houses.corner_shops(corners, street, sg, B, used, shops, log)
places = [(fe["properties"], loc(*fe["geometry"]["coordinates"][:2])) for fe in feats("place") if (fe["properties"].get("confidence") or 0) > .45]
for p, (x, z) in sorted(places, key=lambda q: -q[0]["confidence"]):
    k = CAT.get(p.get("basic_category"))
    if not k: continue
    pt = Point(x, z)
    for i in sorted(st.query(pt, predicate="dwithin", distance=16), key=lambda i: sg[i].distance(pt))[:4]:
        L = sg[i].length
        if L < 3.4 or B[street[i][1]["b"]]["eave"] < 3.5 or B[street[i][1]["b"]]["t_"] == 6: continue
        n_ = max(1, int(L//4.6)); u = sg[i].project(pt); sl = min(range(n_), key=lambda s_: (s_ in used[i], abs((s_+.5)*L/n_-u)))
        if sl in used[i]: continue
        used[i].append(sl); shops.append(dict(w=street[i][0], u=round((sl+.5)*L/n_, 2), k=k)); street[i][1]["shop"] = 1; break
log("shops", len(shops), collections.Counter(s_["k"] for s_ in shops).most_common(6))
def wallpos(w_, u):
    a, b_, c_, d_ = w_["p"]; L = math.hypot(c_-a, d_-b_); dx, dz = (c_-a)/L, (d_-b_)/L
    return a+dx*u, b_+dz*u, dz, -dx
props = collections.defaultdict(list)
occupied = []
def free(x, z, r):
    return all((x-a)**2+(z-b_)**2 > (r+c_)**2 for a, b_, c_ in occupied[-4000:])
WALK = [0, 5, 7, 11, 12]
for s_ in shops:
    x, z, nx, nz = wallpos(walls[s_["w"]], s_["u"])
    if s_["k"] in ("rest", "cafe", "bar") and R.random() < .75:
        for off, u in ((1.3, -1.1), (1.3, 1.1), (3.4, 0)):
            X, Z = x+nx*off-nz*u, z+nz*off+nx*u
            if clear(X, Z, 1.0, WALK) and free(X, Z, .8):
                props["cafe"].append([round(X, 2), round(Z, 2), round(R.uniform(0, 6.28), 2), 0]); occupied.append((X, Z, .8))
for q, g in areas(lambda t: t.get("leisure") == "outdoor_seating"):
    x_, z_, x__, z__ = g.bounds
    for X in np.arange(x_+1.4, x__, 2.9):
        for Z in np.arange(z_+1.4, z__, 2.9):
            if g.contains(Point(X, Z)) and clear(X, Z, 1.2, WALK) and free(X, Z, 1.3): props["cafe"].append([round(float(X), 2), round(float(Z), 2), round(R.uniform(0, 6.28), 2), 1]); occupied.append((X, Z, 1.3))
e_ = STRtree([l_ for l_, (_, w_) in zip(sg, street) if B[w_["b"]]["t_"] == 6]); props["cafe"] = [c for c in props["cafe"] if not len(e_.query(Point(c[0], c[1]), predicate="dwithin", distance=6))]  # no terrace in front of an empty house
log("cafe tables", len(props["cafe"]))

# ------------------------------------------------------------------ decals: lane lines, zebra crossings, tram rails
C_asph, C_roads, C_land = Cells(L_asph), Cells(roads), Cells(land)
dec = []  # [kind, polygon ring]  0 white paint, 1 steel rail
def ribbon(l, w_, k, clip=None):
    g = l.buffer(w_/2, cap_style=2, join_style=2, quad_segs=1)
    if clip is not None: g = clip.clip(g)
    for p in polys(g):
        if p.area > .004: dec.append([k, P(p)])
junction = collections.Counter(n_ for r in veh for n_ in set(r["nodes"]))
jn = U([Point(r["line"].coords[i]).buffer(r["hw"]+3, quad_segs=3) for r in veh for i, n_ in enumerate(r["nodes"]) if junction[n_] > 2 and i < len(r["line"].coords)])
C_jn = Cells(jn)
for r in veh:
    if r["sf"] != 1 or r["k"] == "service" or r["hw"] < 2.8: continue
    l = r["line"].difference(C_jn.near(r["line"])); ln = int(num(r["t"].get("lanes"), 0) or (1 if r["t"].get("oneway") == "yes" else 2)); one = r["t"].get("oneway") == "yes"
    for g in lines(l):
        for i in range(1, ln):
            o = (i/ln-.5)*2*(r["hw"]-.5); c_ = g if abs(o) < .05 else g.parallel_offset(abs(o), "left" if o > 0 else "right")
            solid = not one and ln >= 4 and i == ln//2
            for c__ in lines(c_):
                if solid: ribbon(c__, .13, 0, C_asph); continue
                a = 0.
                while a < c__.length-2: ribbon(shapely.ops.substring(c__, a, a+2.6), .13, 0, C_asph); a += 7
rtree = STRtree([r["line"] for r in veh]); nz_ = 0; crossings = []
for q in nodes:
    t = q["tags"]
    if t.get("highway") != "crossing" or t.get("crossing") in ("unmarked", "no", "informal"): continue
    x, z = q["xy"]; pt = Point(x, z)
    if not WORLD.contains(pt): continue
    c_ = rtree.query(pt, predicate="dwithin", distance=1.2)
    if not len(c_): continue
    r = veh[min(c_, key=lambda i: veh[i]["line"].distance(pt))]; s_ = r["line"].project(pt)
    a, b_ = r["line"].interpolate(max(0, s_-1)), r["line"].interpolate(min(r["line"].length, s_+1)); L = a.distance(b_)
    if L < .1: continue
    dx, dz = (b_.x-a.x)/L, (b_.y-a.y)/L; crossings.append((x, z)); w_ = r["hw"]-.25; o = -w_+.25
    while o < w_-.1:
        c0 = (x-dz*o, z+dx*o); ring = [(c0[0]+dx*u-dz*v, c0[1]+dz*u+dx*v) for u, v in ((-1.6, -.24), (1.6, -.24), (1.6, .24), (-1.6, .24))]
        for p in polys(C_roads.clip(Polygon(ring))): dec.append([0, P(p)])
        o += .98; nz_ += 1
tramw = [LineString(q["xy"]) for q in ways if q["tags"].get("railway") in ("tram", "funicular") and not under(q["tags"])]
for l in tramw:
    for sd in ("left", "right"):
        for o in lines(l.parallel_offset(.45, sd, join_style=2)): ribbon(o, .09, 1, C_land)
for l in rails:
    for sd in ("left", "right"):
        for o in lines(l.parallel_offset(.83, sd, join_style=2)): ribbon(o, .1, 1, C_land)
log("decals", len(dec), "zebra bars", nz_)

# ------------------------------------------------------------------ trees, lamps, furniture, cars
KIND = [("platanus", "plane"), ("celtis", "nettle"), ("jacaranda", "jacaranda"), ("phoenix", "palm"), ("palm", "palm"), ("chamaerops", "palm"), ("washingtonia", "palm"), ("howea", "palm"), ("jubaea", "palm"), ("pinus", "pine"), ("needle", "cypress"), ("cupressus", "cypress"), ("cedrus", "pine"), ("citrus", "orange"), ("olea", "olive"), ("tipuana", "jacaranda"), ("tilia", "nettle"), ("ulmus", "plane"), ("ficus", "plane")]
avenida = LineString([loc(-9.1419, 38.7160), loc(-9.1492, 38.7247)]).buffer(60); trees = []; tset = []
lm_roofs = [p.buffer(1.2) for q, p in areas(lambda t: "building" in t) if ("w" if q["type"] == "way" else "r")+str(q["id"]) in LANDMARK]
def tree_(x, z, t={}, k=None):
    if cls_at(x, z) in (254, 255, 1, 2, 8, 3, 14) or not WORLD.contains(Point(x, z)): return
    if PLACE and any(a_.contains(Point(x, z)) for a_ in lm_roofs): tset.append(1); return  # not through the roof of a landmark
    if k is None:
        s_ = " ".join(str(t.get(a, "")) for a in ("species", "genus", "leaf_type", "species:pt")).lower()
        k = next((v for a, v in KIND if a in s_), None) or ("plane" if avenida.contains(Point(x, z)) else R.choice(["nettle", "nettle", "nettle", "jacaranda", "jacaranda", "plane", "olive", "orange"]))
    trees.append([round(x, 2), round(z, 2), k, round(R.uniform(.78, 1.18), 2), round(R.uniform(0, 6.28), 2)])
for q in nodes:
    if q["tags"].get("natural") == "tree": tree_(*q["xy"], q["tags"])
for q in ways:
    if q["tags"].get("natural") == "tree_row":
        l = LineString(q["xy"]); n_ = max(1, int(l.length/8))
        for i in range(n_+1): p = l.interpolate(l.length*i/n_); tree_(p.x, p.y, q["tags"])
woods = U([p for q, p in areas(lambda t: t.get("natural") == "wood" or t.get("landuse") == "forest")] )
have = cKDTree(np.array([t[:2] for t in trees]))
for g, step, pr in [(p, 7, .75) for p in polys(woods)] + [(p, 13, .4) for p in polys(green.difference(woods))]:
    x_, z_, x__, z__ = g.bounds
    for X in np.arange(x_, x__, step):
        for Z in np.arange(z_, z__, step):
            x, z = X+R.uniform(-3, 3), Z+R.uniform(-3, 3)
            if R.random() < pr and g.contains(Point(x, z)) and cls_at(x, z) == 4 and have.query([x, z])[0] > 6: tree_(x, z, k=R.choice(["nettle", "pine", "olive", "nettle", "cypress", "plane", "jacaranda"]))
log("trees", len(trees), "inside landmarks", len(tset), collections.Counter(t[2] for t in trees))
tk = cKDTree(np.array([t[:2] for t in trees]))
wt = STRtree([LineString([w_["p"][:2], w_["p"][2:]]) for w_ in walls]);
lamps = [q["xy"] for q in nodes if q["tags"].get("highway") == "street_lamp" and WORLD.contains(Point(*q["xy"]))]
def lamp(x, z):
    k = 0 if cls_at(x, z) in WALK+[4, 13] else None
    i = wt.query_nearest(Point(x, z)); w_ = walls[int(i[0])]; ln = LineString([w_["p"][:2], w_["p"][2:]]); d = ln.distance(Point(x, z))
    if (d < 1.1 or k is None) and d < 4 and w_["k"] == 1 and ln.length > .8:
        X, Z, nx, nz = wallpos(w_, min(max(ln.project(Point(x, z)), .3), ln.length-.3)); props["lampwall"].append([round(X, 2), round(Z, 2), round(math.atan2(-nx, -nz), 3)]); return True
    if k == 0: props["lamp"].append([round(x, 2), round(z, 2), round(R.uniform(0, 6.28), 2)]); return True
for l in lamps: lamp(*l)
allk = [l for l in lamps]
for r in hw:
    if r["k"] in ("steps", "footway", "path", "cycleway", "track", "service") and not (r["k"] in ("steps",) and r["line"].length > 12): continue
    L = r["line"].length; s_ = 9.; sd = 1
    while s_ < L-3:
        p, q = r["line"].interpolate(s_), r["line"].interpolate(min(L, s_+.5)); D = math.hypot(q.x-p.x, q.y-p.y) or 1; dx, dz = (q.x-p.x)/D, (q.y-p.y)/D
        x, z = p.x-dz*sd*(r["hw"]+.55), p.y+dx*sd*(r["hw"]+.55)
        if WORLD.contains(Point(x, z)) and all((x-a)**2+(z-b_)**2 > 18**2 for a, b_ in allk[-3000:]) and lamp(x, z): allk.append((x, z)); sd = -sd
        s_ += 13
log("lamps", len(props["lamp"]), "wall", len(props["lampwall"]))
def near_dir(x, z):
    i = int(pubt.query_nearest(Point(x, z))[0]); l = pub[i]; s_ = l.project(Point(x, z)); a, b_ = l.interpolate(max(0, s_-1)), l.interpolate(min(l.length, s_+1)); o = l.interpolate(s_)
    return math.atan2(b_.x-a.x, -(b_.y-a.y)), math.atan2(-(o.x-x), -(o.y-z))  # along-street heading; heading facing the street (model faces -z)
for q in nodes:
    t = q["tags"]; x, z = q["xy"]
    if not WORLD.contains(Point(x, z)): continue
    am = t.get("amenity"); k = {"bench": "bench", "waste_basket": "bin", "post_box": "postbox", "fountain": "fountain", "bicycle_parking": "bikestand"}.get(am) or ("busstop" if t.get("highway") == "bus_stop" and t.get("shelter") != "no" else "bollard" if t.get("barrier") == "bollard" else "signal" if t.get("highway") == "traffic_signals" else None)
    if t.get("shop") == "kiosk" or t.get("building") == "kiosk" or "uiosque" in t.get("name", ""): k = "kiosk"
    if not k: continue
    al, fa = near_dir(x, z)
    if k in ("busstop", "signal", "bikestand", "postbox", "bin") and cls_at(x, z) in (1, 2, 3, 13, 255, 254):
        ok = False
        for rad in (2, 3.2, 4.4, 5.6):
            for a in range(12):
                X, Z = x+rad*math.cos(a*.5236), z+rad*math.sin(a*.5236)
                if clear(X, Z, .8, WALK+[4]): x, z, ok = X, Z, True; break
            if ok: break
        if not ok: continue
        al, fa = near_dir(x, z)
    if cls_at(x, z) in (1, 2, 3, 254, 255): continue
    props[k].append([round(x, 2), round(z, 2), round(fa, 2)])
for q, g in areas(lambda t: t.get("building") == "kiosk"):
    c_ = g.centroid
# GIRA docks
gira = []
for q in nodes:
    t = q["tags"]
    if t.get("amenity") != "bicycle_rental" or not WORLD.contains(Point(*q["xy"])): continue
    if not ("ira" in t.get("name", "") + t.get("network", "") + t.get("operator", "") + t.get("brand", "")): continue
    x, z = q["xy"]; cap = int(num(t.get("capacity"), 14) or 14); al, fa = near_dir(x, z)
    ref = t.get("ref") or "".join(ch for ch in t.get("name", "") if ch.isdigit())
    gira.append(dict(x=round(x, 2), z=round(z, 2), a=round(al, 3), n=min(cap, 24), ref=ref, name=t.get("name", "")))
log("gira", len(gira))
# parked cars
tramu = U([l.buffer(2.4) for l in tramw]); cr = cKDTree(np.array(crossings)); gk = cKDTree(np.array([[g["x"], g["z"]] for g in gira] or [[1e9, 1e9]]))
for r in veh:
    if r["k"] in ("trunk", "primary", "primary_link", "trunk_link", "service", "secondary_link", "tertiary_link") or r["hw"] < 3.1: continue
    L = r["line"].length; sides = (1, -1) if r["hw"] > 3.9 else (1,)
    for sd in sides:
        s_ = 9.
        while s_ < L-9:
            p, q = r["line"].interpolate(s_), r["line"].interpolate(min(L, s_+.5)); D = math.hypot(q.x-p.x, q.y-p.y) or 1; dx, dz = (q.x-p.x)/D, (q.y-p.y)/D
            o = sd*(r["hw"]-1.0); x, z = p.x-dz*o, p.y+dx*o
            if R.random() < .72 and WORLD.contains(Point(x, z)) and clear(x, z, 1.0, [1, 2, 13]) and not jn.contains(Point(x, z)) and not tramu.contains(Point(x, z)) and cr.query([x, z])[0] > 6 and gk.query([x, z])[0] > 12:
                props["car"].append([round(x, 2), round(z, 2), round(math.atan2(dx, -dz) + (math.pi if sd < 0 and R.random() < .8 else 0), 3)])
            s_ += 5.4 + R.uniform(0, .8)
log("parked cars", len(props["car"]))
# laundry and June garlands in the old quarters
for i, w_ in street:
    z_ = B[w_["b"]]["zone"]; L = math.dist(w_["p"][:2], w_["p"][2:])
    if z_ in ("old", "bairro") and L > 4 and B[w_["b"]]["lv"] >= 2 and R.random() < (.34 if z_ == "old" else .13):
        props["laundry"].append([i, round(R.uniform(1.8, L-1.8), 2), R.randrange(1, max(2, B[w_["b"]]["lv"])), R.randrange(6)])
for r in hw:
    m_ = r["line"].interpolate(.5, normalized=True)
    if r["k"] in ("residential", "pedestrian", "footway", "living_street") and (old.contains(m_) or bairro.contains(m_)) and 1.4 < r["cl"] < 4.2:
        L = r["line"].length; s_ = 8
        while s_ < L-4:
            if R.random() < .3:
                p, q = r["line"].interpolate(s_), r["line"].interpolate(min(L, s_+.5)); props["garland"].append([round(p.x, 2), round(p.y, 2), round(math.atan2(q.x-p.x, -(q.y-p.y)), 2), round(r["cl"]*2+.4, 1)])
            s_ += 9
log("laundry", len(props["laundry"]), "garlands", len(props["garland"]))

# ------------------------------------------------------------------ free-standing walls, hedges, quay edge
fountains = [Polygon(q["xy"]).buffer(0) for q in ways if q["tags"].get("amenity") == "fountain" and len(q["xy"]) > 3]
way_u = U([r["line"].buffer(r["hw"]+.35 if r["k"] != "footway" else 1.3) for r in hw]); bars = []
C_way, C_bu = Cells(way_u), Cells(bu_all.buffer(.1)); castle_zone = castle.buffer(5)
for q in ways:
    t = q["tags"]; k = t.get("barrier")
    if k not in ("wall", "retaining_wall", "city_wall", "hedge") or len(q["xy"]) < 2 or "building" in t: continue
    l = LineString(q["xy"])
    if not l.intersects(WORLD) or castle_zone.contains(l.centroid): continue
    h = num(t.get("height")) or {"wall": 1.5, "retaining_wall": 1.0, "city_wall": 5.5, "hedge": 1.0}[k]
    if k == "wall" and not t.get("height") and any(l.distance(f_) < 6 or (l.is_ring and Polygon(q["xy"]).buffer(0).contains(f_)) for f_ in fountains): h = .45  # the rim of a fountain's pool, not a garden wall
    for g in lines((l.intersection(WORLD).difference(C_way.near(l)).difference(C_bu.near(l))).simplify(.1)):
        if g.length > .8: bars.append(dict(l=[[round(c_, 2) for c_ in p] for p in g.coords], h=round(min(h, 9), 2), k={"hedge": 1, "city_wall": 2}.get(k, 0)))
quay = [[[round(c_, 2) for c_ in p] for p in g.coords] for g in lines(sea.boundary.intersection(WORLD.buffer(-.5))) if g.length > .5]
can = [dict(poly=P(p), h=num(pr.get("height") or t.get("height"), 4.2) or 4.2) for g, pr, t in canopies for p in polys(g.simplify(.2)) if WORLD.contains(p.centroid) and p.area > 6 and p.area < 6000]
log("barriers", len(bars), "quay", len(quay))

# ------------------------------------------------------------------ tram routes
routes = []; tm = {q["id"]: LineString(q["xy"]) for q in ways if q["tags"].get("railway") == "tram"}
for q in rels:
    if q.get("tags", {}).get("route") != "tram": continue
    pts = []
    for m_ in q["members"]:
        if m_["type"] != "way" or m_.get("role") not in ("", "forward", "backward", None) or not m_.get("geometry"): continue
        c_ = [loc(p["lon"], p["lat"]) for p in m_["geometry"] if p]
        if len(c_) < 2: continue
        if pts:
            d0, d1 = math.dist(pts[-1], c_[0]), math.dist(pts[-1], c_[-1])
            if d1 < d0: c_ = c_[::-1]
            if min(d0, d1) > 25: routes.append((q["tags"].get("ref"), pts)); pts = []
        elif len(q["members"]) > 1: pass
        pts += c_ if not pts else c_[1:]
    if pts: routes.append((q["tags"].get("ref"), pts))
rt_ = []
for ref, pts in routes:
    if len(pts) < 2: continue
    for g in lines(LineString(pts).intersection(box(X0+6, Z0+6, X1-6, Z1-6))):
        if g.length > 180: rt_.append(dict(ref=ref, p=[[round(x, 2), round(z, 2)] for x, z in g.simplify(.05).coords]))
log("tram routes", [(r["ref"], round(LineString(r["p"]).length)) for r in rt_])

# ------------------------------------------------------------------ nothing solid on a line that is ridden
rl = STRtree([r["line"] for r in hw if RIDE(r)]); gone = collections.Counter()
def off(items, rad, name):
    if not items: return items
    d_ = rl.query_nearest(shapely.points([(i_[0], i_[1]) for i_ in items]), return_distance=True, all_matches=False)[1]
    keep = [i_ for i_, d in zip(items, d_) if d > rad]; gone[name] += len(items)-len(keep); return keep
trees = off(trees, 1.0, "tree")
for k_, rad in dict(lamp=.8, bollard=.8, signal=.8, postbox=1.05, bench=1.35, bin=.8, kiosk=2.4, fountain=2.5, bikestand=1.2, busstop=1.6, cafe=1.4).items(): props[k_] = off(props[k_], rad, k_)
# no cafe table with a lamp, a tree or another post standing in it
posts_ = [(i_[0], i_[1]) for k_ in ("lamp", "bollard", "signal", "postbox", "bin", "bench") for i_ in props[k_]] + [(i_[0], i_[1]) for i_ in trees]
if posts_ and props["cafe"]:
    d_ = STRtree(shapely.points(posts_)).query_nearest(shapely.points([(i_[0], i_[1]) for i_ in props["cafe"]]), return_distance=True, all_matches=False)[1]
    n_ = len(props["cafe"]); props["cafe"] = [c for c, d in zip(props["cafe"], d_) if d > (1.75 if c[3] else 1.4)]; gone["cafe at a post"] = n_-len(props["cafe"])
def carbox(c): sn, cs = math.sin(c[2]), math.cos(c[2]); return Polygon([(c[0]+cs*a+sn*b_, c[1]+sn*a-cs*b_) for a, b_ in ((-.9, -2.05), (.9, -2.05), (.9, 2.05), (-.9, 2.05))])
if props['car']:
    d_ = rl.query_nearest([carbox(c) for c in props['car']], return_distance=True, all_matches=False)[1]; n_ = len(props['car']); props['car'] = [c for c, d in zip(props['car'], d_) if d > .8]; gone['car'] = n_-len(props['car'])
lane = Cells(U([r["line"].buffer(.95) for r in hw if RIDE(r)])); b2 = []
for b_ in bars:
    l = LineString(b_["l"])
    for g in lines(l.difference(lane.near(l))):
        if g.length > .5: b2.append({**b_, "l": [[round(c_, 2) for c_ in p] for p in g.coords]})
bars = b2; log("moved off the ride lines", dict(gone))
import clutter; clutter.fill(globals())  # everything else that stands about, see clutter.py

# ------------------------------------------------------------------ nothing stands on a retaining wall or a bank
def steep(P): # slope of the terrain triangle under each point
    P = np.asarray(P, float); fx, fz = (P[:, 0]-X0)/GRID, (P[:, 1]-Z0)/GRID; i, j = np.clip(fx.astype(int), 0, NX-2), np.clip(fz.astype(int), 0, NZ-2); lo = (fx-i)+(fz-j) <= 1; a, b_, c_, d = H[j, i], H[j, i+1], H[j+1, i], H[j+1, i+1]
    return np.hypot(np.where(lo, b_-a, d-c_), np.where(lo, c_-a, d-b_))/GRID
MOST = dict(cafe=.2, bench=.3, kiosk=.2, fountain=.25, busstop=.3, bikestand=.3, pbike=.3, moto=.34, wheelie=.32, cabinet=.36, eco=.3, bin=.36, carton=.3, pot=.3, car=.36, van=.36, scaffold=.4, lamp=.5, bollard=.4, signal=.4, sign=.45, meter=.4, hydrant=.4, postbox=.4); off_ = {}
for k_, most in MOST.items():
    if not props.get(k_): continue
    r_ = {"cafe": 1., "moto": .7, "car": 1.6, "van": 1.8, "bench": .7, "kiosk": 1.4}.get(k_, .35); v_ = np.array([p[:2] for p in props[k_]], float); s_ = np.max([steep(v_+np.array(o)*r_) for o in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1))], 0)
    off_[k_] = int((s_ > most).sum()); props[k_] = [p for p, s in zip(props[k_], s_) if s <= most]
s_ = steep([t_[:2] for t_ in trees]); off_["tree"] = int((s_ > .95).sum()); trees[:] = [t_ for t_, s in zip(trees, s_) if s <= .95]
log("taken off walls and banks", off_)

# ------------------------------------------------------------------ nothing in the way of a tram, which is 2.4 m wide: posts step aside, the rest goes. Uses no random numbers, so all else stays where it is
tl = STRtree([LineString(r_["p"]) for r_ in rt_]); tramd = lambda xz: tl.query_nearest(shapely.points(xz), return_distance=True, all_matches=False)[1]
def corners(x, z, hx, hz, h): sn, cs = math.sin(h), math.cos(h); return [(x+u*hx*cs-v*hz*sn, z+u*hx*sn+v*hz*cs) for u in (-1, 0, 1) for v in (-1, -.5, 0, .5, 1)]
SHAPE = dict(car=lambda p: corners(p[0], p[1], .9, 2.05, p[2]), van=lambda p: corners(p[0], p[1], .95, 2.2, p[2]), moto=lambda p: corners(p[0], p[1], .32, .95, p[2]), bench=lambda p: corners(p[0], p[1], .88, .32, -p[2]), cabinet=lambda p: corners(p[0], p[1], .5, .2, -p[2]), busstop=lambda p: corners(p[0], p[1], 1.9, .7, -p[2]),
             scaffold=lambda p: corners(p[0]-math.sin(p[2])*.56, p[1]-math.cos(p[2])*.56, p[3]*1.2, .5, -p[2]), pbike=lambda p: (lambda k: corners(p[0]+math.cos(p[2])*k, p[1]-math.sin(p[2])*k, .3, .9, -p[2]))(0 if p[4] == 9 else p[4]*.62))
LEAST = dict(car=1.9, bench=1.9, bikestand=1.9, kiosk=2.9, fountain=3, eco=2, pot=1.65); POSTS = ("lamp", "bollard", "signal", "sign", "meter", "hydrant", "tpole", "postbox"); FLAT = ("span", "plate", "laundry", "garland", "lampwall")
ROOM = dict(car=1.3, van=1.4, cafe=1.2, bench=.8, moto=.6, kiosk=1.7, fountain=1.9, eco=.8, busstop=1.6, bikestand=.8, pot=.55, scaffold=1.2, bin=.45, wheelie=.45, cabinet=.6, pbike=.6)
tram_n = {}; stand = collections.defaultdict(list)
def put_(k, p): stand[int(p[0]//4), int(p[1]//4)].append((p[0], p[1], ROOM.get(k, .3)))
def aside(p):  # the nearest place on the pavement that is far enough from the tram, free, and not on a ridden line
    for d in np.arange(.05, 3.6, .05):
        a_ = np.arange(0, 6.28, max(.12, .1/d)); c = np.c_[p[0]+d*np.cos(a_), p[1]+d*np.sin(a_)]; c = c[tramd(c) > 1.72]
        for x, z in c:
            if all(cls_at(x+u, z+v) in (0, 4, 5, 7, 11, 12, 13) for u, v in ((0, 0), (.18, 0), (-.18, 0), (0, .18), (0, -.18))) and rl.query_nearest(Point(x, z), return_distance=True, all_matches=False)[1][0] > .9 and all((x-a)**2+(z-b)**2 > r*r for i in (-1, 0, 1) for j in (-1, 0, 1) for a, b, r in stand.get((int(x//4)+i, int(z//4)+j), ())): return round(float(x), 2), round(float(z), 2)
bad = {}
for k_, v_ in props.items():
    if k_ in FLAT or not v_: continue
    d_ = tramd([(p[0], p[1]) for p in v_]); low = [2.6 if k_ == "cafe" and p[3] else 2.3 if k_ == "cafe" else 1.95 if k_ == "pot" and p[3] == 0 else LEAST.get(k_, 1.65) for p in v_]
    bad[k_] = {i for i, d in enumerate(d_) if d < low[i] or (k_ in SHAPE and d < 5 and tramd(SHAPE[k_](v_[i])).min() < 1.35)}; tram_n[k_] = [len(bad[k_]), 0, 0]
    for i, p in enumerate(v_): i in bad[k_] or put_(k_, p)
for t_ in trees: put_("tree", t_)
left = []
for k_, b_ in bad.items():
    keep = []
    for i, p in enumerate(props[k_]):
        if i not in b_: keep.append(p); continue
        q_ = aside(p) if k_ in POSTS else None; left.append((k_, p[0], p[1]))
        if k_ == "tpole": # its span wire goes along, or away with it
            for w_ in props["span"]:
                for o_ in (2, 4):
                    if abs(w_[o_]-p[0])+abs(w_[o_+1]-p[1]) < .03: w_[o_:o_+2] = q_ or (None, None)
        if q_: keep.append([*q_, *p[2:]]); put_(k_, q_); tram_n[k_][1] += 1
        else: tram_n[k_][2] += 1
    props[k_] = keep
ends_ = {(p[0], p[1]) for w_ in props["span"] if None in w_ for p in ((w_[2], w_[3]), (w_[4], w_[5]))}; props["span"] = [w_ for w_ in props["span"] if None not in w_]; props["tpole"] = [p for p in props["tpole"] if (p[0], p[1]) not in ends_]
n_ = len(props["pbike"]); props["pbike"] = [p for p in props["pbike"] if not any(k in ("bikestand", "lamp", "sign", "bollard") and (x-p[0])**2+(z-p[1])**2 < (1.2 if k == "bikestand" else .8)**2 for k, x, z in left)]; tram_n["pbike"][2] += n_-len(props["pbike"])  # no bicycle chained to a post that has gone
assert min(tramd([(t_[0], t_[1]) for t_ in trees])) > 1.65
log("out of the trams' way: [too close, stepped aside, taken away]", {k: v for k, v in tram_n.items() if v[0]})

# ------------------------------------------------------------------ road graph
nid, npos, edges = {}, [], []
use = collections.Counter(n_ for r in hw if RIDE(r) for n_ in r["nodes"]);
def node(o, xy):
    if o not in nid: nid[o] = len(npos); npos.append([round(xy[0], 2), round(xy[1], 2)])
    return nid[o]
for r in hw:
    if not RIDE(r): continue
    c_ = list(r["line"].coords); st_ = 0
    for i in range(1, len(c_)):
        if i == len(c_)-1 or use[r["nodes"][i]] > 1:
            seg = c_[st_:i+1]
            if all(X0+4 < x < X1-4 and Z0+4 < z < Z1-4 for x, z in seg):
                a, b_ = node(r["nodes"][st_], seg[0]), node(r["nodes"][i], seg[-1])
                if a != b_ and LineString(seg).intersection(sea).length < 1: edges.append(dict(a=a, b=b_, p=[[round(x, 2), round(z, 2)] for x, z in seg], w=round(r["hw"], 2), k={"pedestrian": 1, "cycleway": 2, "footway": 1, "path": 1}.get(r["k"], 0), n=r["t"].get("name", ""), o=1 if r["t"].get("oneway") == "yes" else 0, s=r["sf"], c=round(r["cl"], 1), m=1 if r["k"] in ("trunk", "primary", "secondary", "tertiary") else 0))
            st_ = i
log("graph nodes", len(npos), "edges", len(edges))
sl = [abs(float(ground(*e_["p"][0])-ground(*e_["p"][-1])))/max(8, LineString(e_["p"]).length) for e_ in edges]
log("edge slope pct: median %.1f p90 %.1f p99 %.1f max %.1f" % tuple(100*np.percentile(sl, q_) for q_ in (50, 90, 99, 100)))

# ------------------------------------------------------------------ names of squares, viewpoints
names = [[q["tags"]["name"], *[round(c_) for c_ in (wpoly(q) or LineString(q["xy"])).centroid.coords[0]]] for q in ways if q["tags"].get("place") == "square" and q["tags"].get("name") and len(q["xy"]) > 1]
view = [[q["tags"]["name"], round(q["xy"][0]), round(q["xy"][1])] for q in nodes if q["tags"].get("tourism") == "viewpoint" and q["tags"].get("name")]

# overview map for the HUD, 2 m a pixel
from PIL import Image
PAL = np.zeros((256, 3), np.uint8); PAL[:] = (226, 221, 209)
for k, c_ in {1: (255, 255, 255), 2: (250, 247, 240), 14: (222, 150, 120), 3: (222, 150, 120), 4: (176, 201, 150), 5: (214, 203, 172), 6: (214, 206, 192), 8: (150, 190, 214), 9: (205, 203, 200), 11: (240, 232, 214), 12: (240, 228, 200), 13: (232, 228, 218), 254: (150, 190, 214), 255: (206, 178, 156)}.items(): PAL[k] = c_
im = PAL[RAS].astype(np.float32); hh, ww = RAS.shape; im = im.reshape(hh//4, 4, ww//4, 4, 3).mean((1, 3)); os.makedirs(f"{ROOT}/public/world{SFX}", exist_ok=True)
Image.fromarray(im.astype(np.uint8)).save(f"{ROOT}/public/world{SFX}/map.webp", quality=84)

# far shore: 120 m grid over about 15 x 14 km
fx0, fx1, fz0, fz1 = cfg.get("far", (-7200, 7200, -6600, 7800))
FX, FZ = np.meshgrid(np.arange(fx0, fx1+1, 120), np.arange(fz0, fz1+1, 120)); F = sample(FX.astype(float), FZ.astype(float), 1)
if fx0 < -8500:  # further west than the first height model reaches: Copernicus GLO-30
    with rasterio.open(f"{ROOT}/data/dem/cop30.tif") as d_:
        c_, r_ = ~d_.transform*(FX/KX+LON0, -FZ/KZ+LAT0); G_ = map_coordinates(gaussian_filter(np.maximum(d_.read(1), 0).astype(float), 1.2), [np.asarray(r_)-.5, np.asarray(c_)-.5], order=1, mode="nearest")
    F = np.where(FX < -8300, G_, F)
far = dict(x0=fx0, z0=fz0, step=120, nx=FX.shape[1], nz=FX.shape[0], h=[round(float(v), 1) for v in F.ravel()])
import famous
if PLACE: famous_ids = []
else: famous.apply(globals())  # the buildings modelled by hand, see famous.py
for w_ in walls:
    if w_.get("fam"): builds[w_["b"]]["t"] = 0
json.dump(dict(famous=famous_ids, plain=PLAIN.ravel().astype(int).tolist(), cfg=dict(tile=TILE, grid=GRID, X0=X0, Z0=Z0, NX=int(NX), NZ=int(NZ), I0=I0, I1=I1, J0=J0, J1=J1), H=[round(float(v), 2) for v in H.ravel()], tiles=tiles, builds=builds, walls=walls, ceil=ceil, shops=shops, decals=dec, trees=trees,
               props=props, gira=gira, bars=bars, quay=quay, canopies=can, graph=dict(nodes=npos, edges=edges), trams=rt_, squares=names, views=view, far=far), open(f"{OUT}/layers.json", "w"), separators=(",", ":"), default=lambda o: o.item())
log("wrote layers.json", round(os.path.getsize(f"{OUT}/layers.json")/1e6, 1), "MB")
