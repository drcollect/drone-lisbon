"""Pontoons and moored boats in Belém's two docks, from the floating piers in the map: PLACE=belem .venv/bin/python pipeline/moored.py -> src/models/belem/moored.js"""
import json, math, random, pathlib, numpy as np
from shapely.geometry import LineString, Point
R = pathlib.Path(__file__).resolve().parents[1]; q_ = random.Random(5)
LON0, LAT0 = -9.13655, 38.70755; f = math.radians(LAT0); KX = 111412.84*math.cos(f)-93.5*math.cos(3*f); KZ = 111132.954-559.822*math.cos(2*f)+1.175*math.cos(4*f)
ras = {}
def cls(x, z):
    i, j = math.floor(x/250), math.floor(z/250); k = f"{i}_{j}"
    if k not in ras: p = R/f"data/build_belem/raster/{k}.bin"; ras[k] = np.fromfile(p, np.uint8).reshape(500, 500) if p.exists() else None
    return 254 if ras[k] is None else int(ras[k][min(499, int((z-j*250)*2)), min(499, int((x-i*250)*2))])
decks = []
for q in json.load(open(R/"data/osm_belem/raw.json"))["elements"]:
    t = q.get("tags", {})
    if q["type"] != "way" or t.get("man_made") != "pier" or t.get("floating") != "yes" or t.get("area") == "yes": continue
    c = [((p["lon"]-LON0)*KX, -(p["lat"]-LAT0)*KZ) for p in q["geometry"]]; decks += [(a, b) for a, b in zip(c, c[1:]) if math.dist(a, b) > 1]
L = [LineString(d) for d in decks]; boats = []
for (a, b), l in zip(decks, L):
    n = l.length
    if n < 14: continue
    ux, uz = (b[0]-a[0])/n, (b[1]-a[1])/n
    for sd in (1, -1):
        s = 3.
        while s < n-2.5:
            k = q_.choice([.82, .95, 1.05, 1.2]); o = 1.2+3.7*k; x, z = a[0]+ux*s-uz*sd*o, a[1]+uz*s+ux*sd*o; e = [(x-uz*w*3.9*k+ux*v, z+ux*w*3.9*k+uz*v) for w in (-1, 0, 1) for v in (-1.2, 1.2)]
            if q_.random() < .82 and all(cls(*p) == 254 for p in e) and all(m is l or m.distance(LineString([e[0], e[4]])) > 2 for m in L) and all(math.dist((x, z), p[:2]) > 3.1*k+.4 for p in boats):
                bow = 1 if q_.random() < .7 else -1; boats.append([round(x, 1), round(z, 1), round(math.atan2(-uz*sd*bow, -(ux*sd*bow)), 2), k])
            s += 3.4*k+.6
(R/"src/models/belem/moored.js").write_text("// Made by pipeline/moored.py from the floating piers in OpenStreetMap. Do not edit.\nexport default "+json.dumps(dict(decks=[[round(v, 1) for p in d for v in p] for d in decks], boats=boats), separators=(",", ":"))+";\n"); print(len(decks), "pontoons", len(boats), "boats")
