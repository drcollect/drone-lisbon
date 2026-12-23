"""Fetches the ALOS World 3D 30 m window around the area, (c) JAXA, from the public Planetary Computer mirror → data/dem/alos-dem.npz"""
import json, os, urllib.request as u, numpy as np, rasterio
from rasterio.windows import from_bounds
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../data/dem/alos-dem.npz"); API = "https://planetarycomputer.microsoft.com/api"; BOX = [-9.17, 38.695, -9.11, 38.735]
def get(url, body=None): return json.load(u.urlopen(u.Request(url, data=json.dumps(body).encode() if body else None, headers={"User-Agent": "data-fetch/1.0", "Content-Type": "application/json"}), timeout=30))
if not os.path.exists(OUT):
    f = get(f"{API}/stac/v1/search", {"collections": ["alos-dem"], "bbox": BOX, "limit": 1})["features"][0]; tok = get(f"{API}/sas/v1/token/alos-dem")["token"]
    with rasterio.open("/vsicurl/" + f["assets"]["data"]["href"] + "?" + tok) as d:
        w = from_bounds(*BOX, d.transform).round_offsets().round_lengths(); np.savez(OUT, a=d.read(1, window=w).astype(float), t=np.array(d.window_transform(w))[:6])
