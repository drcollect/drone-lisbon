"""Fetches the free models, skies and wear textures into data/assets (about 900 MB, once). Used by tools/bake.
Poly Haven (CC0), ambientCG (CC0), Microsoft Rocketbox (MIT)."""
import json, os, sys, hashlib, urllib.request as u, urllib.parse
from concurrent.futures import ThreadPoolExecutor
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data/assets"); UA = {"User-Agent": "asset-fetch/1.0"}
MODELS = "jacaranda_tree planter_box_01 planter_box_02 planter_pot_clay potted_plant_01 potted_plant_02 potted_plant_04 outdoor_table_chair_set_01 gallinera_chair gallinera_table painted_wooden_chair_01 standing_chalkboard_01 trashbag metal_trash_can street_lamp_01 street_lamp_02 plastic_crate_01 pachira_aquatica_01 flower_empodium wine_bottles_01".split()
SKIES = {"qwantani_late_afternoon_puresky": "2k", "qwantani_noon_puresky": "2k", "qwantani_sunset_puresky": "2k"}
WEAR = "AsphaltDamageSet001 AsphaltDamageSet002 ManholeCover009 Leaking009 Leaking004 Leaking015A LeafSet024 Door001 Door002 GraffitiSet001".split()
PEOPLE = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "people.json"))) if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), "people.json")) else {"people": [], "moves": []}
RB = "https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/"
get = lambda url: u.urlopen(u.Request(url, headers=UA), timeout=120)
def save(url, path, size=None, md5=None):
    p = f"{OUT}/{path}"; assert os.path.abspath(p).startswith(os.path.abspath(OUT) + os.sep), path
    if os.path.exists(p): return 0
    os.makedirs(os.path.dirname(p), exist_ok=True); h = hashlib.md5(); n = 0
    with get(url) as r, open(p + ".part", "wb") as f:
        while b := r.read(1 << 20): f.write(b); h.update(b); n += len(b)
    if (size and n != size) or (md5 and h.hexdigest() != md5): os.remove(p + ".part"); raise SystemExit(f"{path}: wrong size or checksum")
    os.replace(p + ".part", p); return n
def poly(i):
    q = json.load(get(f"https://api.polyhaven.com/files/{i}")); jobs = []
    if i in SKIES: g = q["hdri"][SKIES[i]]["hdr"]; return [(g["url"], f"sky/{i}.hdr", g["size"], g["md5"])]
    g = q["gltf"]["1k"]["gltf"]; jobs.append((g["url"], f"models/{i}/{i}.gltf", g["size"], g["md5"])); return jobs + [(v["url"], f"models/{i}/{k}", v["size"], v["md5"]) for k, v in g["include"].items()]
def main(what):
    jobs = []
    with ThreadPoolExecutor(8) as ex:
        if "cc0" in what:
            for j in ex.map(poly, [*MODELS, *SKIES]): jobs += j
            jobs += [(f"https://ambientcg.com/get?file={i}_1K-PNG.zip", f"wear/{i}.zip", None, None) for i in WEAR]
        if "people" in what:
            tree = json.load(get("https://api.github.com/repos/microsoft/Microsoft-Rocketbox/git/trees/master?recursive=1"))["tree"]; size = {t["path"]: t.get("size") for t in tree}
            for a in PEOPLE["people"]:
                d = f"Assets/{a}/"; name = a.split("/")[-1]
                jobs += [(RB + urllib.parse.quote(p), f"people/{name}/{os.path.basename(p)}", s, None) for p, s in size.items() if p.startswith(d) and (p.endswith(f"Export/{name}.fbx") or p.endswith("_color.tga"))]
            jobs += [(RB + urllib.parse.quote(p), f"people/moves/{os.path.basename(p)}", size[p], None) for p in PEOPLE["moves"]]
        print(len(jobs), "files", round(sum(j[2] or 4e6 for j in jobs) / 1e6), "MB"); done = sum(ex.map(lambda j: save(*j), jobs)); print("fetched", round(done / 1e6), "MB")
if __name__ == "__main__": main(sys.argv[1:] or ["cc0", "people"])
