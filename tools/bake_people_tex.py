"""One sheet a person (body, head and hair cards side by side), a small atlas of everybody for the distance, and numbers about the colours.
Called by bake_people.mjs:  bake_people_tex.py out.json far.webp person0.json person1.json …
Alpha of body and head: 0.08 = what may take on another colour (main cloth of a zone, hair), 0.5 = stays as it is (buttons, prints, eyes, a second garment), 1 = skin. Hair cards: coverage.
Colours of recolourable parts are stored brighter by a gain a zone, so that dark cloth keeps its folds in 8 bits."""
import sys, json, glob, os
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
MAIN, KEEP, SKIN = .08, .5, 1.
def lin(c): c = c / 255.; return np.where(c > .04045, ((c + .055) / 1.055) ** 2.4, c / 12.92)
def srgb(c): c = np.clip(c, 0, 1); return 255 * np.where(c > .0031308, 1.055 * c ** (1 / 2.4) - .055, c * 12.92)
def lab(rgb):
    m = np.array([[.4124, .3576, .1805], [.2126, .7152, .0722], [.0193, .1192, .9505]]); x = lin(rgb) @ m.T / np.array([.9505, 1, 1.089]); f = np.where(x > .008856, np.cbrt(np.maximum(x, 1e-9)), 7.787 * x + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)
def lum(l): return l @ np.array([.2126, .7152, .0722])
def load(d, k):
    f = glob.glob(f"{d}/*_{k}_color.tga") or (glob.glob(f"{d}/*_color.tga") if k == "body" else []); return Image.open(f[0]) if f else None
def big(mask, least): # drop specks
    lb, n = nd.label(mask); return mask if not n else np.isin(lb, 1 + np.flatnonzero(nd.sum(mask, lb, range(1, n + 1)) > least))
def places(T, W, H): # where on the body each texel sits
    P = np.full((H, W, 3), np.nan, np.float32)
    for t in T:
        u = np.array([[t[3] * W, t[4] * H], [t[5] * W, t[6] * H], [t[7] * W, t[8] * H]]); q = np.array(t[9:18]).reshape(3, 3); x0, y0 = np.maximum(np.floor(u.min(0)).astype(int) - 1, 0); x1, y1 = np.minimum(np.ceil(u.max(0)).astype(int) + 2, (W, H)); d = (u[1, 1] - u[2, 1]) * (u[0, 0] - u[2, 0]) + (u[2, 0] - u[1, 0]) * (u[0, 1] - u[2, 1])
        if x1 <= x0 or y1 <= y0 or abs(d) < 1e-9: continue
        X, Y = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5); a = ((u[1, 1] - u[2, 1]) * (X - u[2, 0]) + (u[2, 0] - u[1, 0]) * (Y - u[2, 1])) / d; b = ((u[2, 1] - u[0, 1]) * (X - u[2, 0]) + (u[0, 0] - u[2, 0]) * (Y - u[2, 1])) / d; c = 1 - a - b; e = .6 / max(1., np.sqrt(abs(d))) * 2; m = (a > -e) & (b > -e) & (c > -e); P[y0:y1, x0:x1][m] = (a[..., None] * q[0] + b[..., None] * q[1] + c[..., None] * q[2])[m]
    return P
def cover(rgb, r): # words and marks: the cloth beside them is laid over
    x, y, w, h, dx, dy = r; a = np.zeros(rgb.shape[:2], np.float32); a[y:y + h, x:x + w] = 1; a = nd.gaussian_filter(a, 5)[..., None]; s = np.roll(rgb, (-dy, -dx), (0, 1)); lo = lambda z: np.stack([nd.gaussian_filter(z[..., i], 26) for i in range(3)], -1); y0, y1, x0, x1 = max(0, y - 90), y + h + 90, max(0, x - 90), x + w + 90; q = (slice(y0, y1), slice(x0, x1)); S = s[q]; R = rgb.copy(); hole = np.zeros(rgb.shape[:2], bool); hole[y - 6:y + h + 6, x - 6:x + w + 6] = True; ix = nd.distance_transform_edt(hole[q], return_distances=False, return_indices=True); base = lo(R[q][ix[0], ix[1]]); R[q] = R[q] * (1 - a[q]) + np.clip(S - lo(S) + base, 0, 255) * a[q]; return R
def jersey(rgb, P, J, k): # cycling clothes painted on a bare body: jersey, shorts, socks, shoes; returns colours and what each texel is (1 main cloth, 2 stays, 0 skin)
    x, y, z = P[..., 0], P[..., 1], P[..., 2]; N = J["neck"]; ax = np.abs(x); r = np.random.default_rng(3); what = np.zeros(x.shape, np.int8); col = rgb.copy(); g = lum(lin(rgb)); g = g / np.nanmedian(g[~np.isnan(x)])
    knit = 1 + .05 * np.sin(y * 2600) * np.sin((x + z) * 2600) + r.normal(0, .025, x.shape); set_ = lambda m, c, w: (col.__setitem__(m, np.clip(np.array(c, np.float32) * knit[m][:, None], 0, 255)), what.__setitem__(m, w))
    neck = N[1] - .012 - .045 * np.clip((z - N[2]) / .1, -.25, 1); sleeve = J["sleeve"]; body = (y < neck) & (ax < sleeve) & (y > J["waist"] - .03); arm = (ax > .2) & (y > J["waist"] - .2)
    rr = np.hypot(x, z - N[2] - .012); body |= (rr > .074) & (y < N[1] + .05) & (ax < sleeve) & (y > J["waist"] - .03); rim = body & (y > neck - .05) & (rr < .092)
    set_(body, (150, 150, 150), 1); set_(rim & ((y > neck - .02) | (rr > .074) & (rr < .086)), (30, 32, 36), 2); set_(body & (ax > sleeve - .028), (30, 32, 36), 2)
    side = body & ~arm & (np.abs(z - J["mid"]) < .035) & (y < N[1] - .2); set_(side, (34, 36, 41), 2); band = body & ~arm & (np.abs(y - (N[1] - .215)) < .034); set_(band & ~side, (226, 226, 222), 2); zip_ = body & (ax < .0028) & (z > J["mid"]); set_(zip_, (24, 24, 26), 2); pocket = body & (z < J["mid"]) & (np.abs(y - (J["waist"] + .16)) < .0025) & (ax < .13); set_(pocket, (60, 60, 60), 2)
    shorts = (y <= J["waist"] - .03) & (y > J["knee"] + .085) & ~arm; set_(shorts, (30, 31, 35), 2); set_(shorts & (y < J["knee"] + .11), (24, 25, 28), 2); sock = (y < J["ankle"] + .075) & (y >= J["ankle"] - .028) & ~arm; set_(sock, (224, 224, 220), 2); shoe = (y < J["ankle"] - .028) & ~arm; set_(shoe, (150, 150, 150), 1); set_(shoe & (y < J["sole"] + .014), (212, 211, 206), 2); set_(shoe & (y > J["sole"] + .045) & (np.abs(ax - .1) < .02) & (np.sin(z * 380) > .3) & (z > J["toe"] - .15), (216, 215, 210), 2)
    return col, what
def one(path):
    J = json.load(open(path)); N = J["size"]; sheet = np.zeros((N, N, 4), np.float32); plain = np.zeros((N, N, 4), np.float32); F = {"gain": [1, 1, 1, 1], "Y": [.2, .2, .2, .2], "rgb": [[.2] * 3] * 4, "cover": [0] * 4}; note = []; hairY = None
    for k, name in enumerate(("body", "head", "opacity")):
        if not J["box"][k]: continue
        im = load(J["dir"], name); W, H = im.size; x0, y0, x1, y1 = J["box"][k]; rx, ry, rw, rh = J["rect"][k]; pad = J["pad"]; tw, th = rw - 2 * pad, rh - 2 * pad; T = [t for t in J["t"] if t[0] == k]
        cov = Image.new("L", (W, H)); d = ImageDraw.Draw(cov); hand = Image.new("L", (W, H)); dh = ImageDraw.Draw(hand); zone = Image.new("L", (W, H)); dz = ImageDraw.Draw(zone)
        for t in T:
            p = [(t[3] * W, t[4] * H), (t[5] * W, t[6] * H), (t[7] * W, t[8] * H)]; d.polygon(p, fill=255, outline=255); dz.polygon(p, fill=t[2], outline=t[2])
            if t[1]: dh.polygon(p, fill=255)
        a = np.asarray(im.convert("RGBA")).astype(np.float32); c = np.asarray(cov) > 0; Z = np.asarray(zone); rgb = a[..., :3].copy(); main = np.zeros(c.shape, np.float32); skin = np.zeros(c.shape, np.float32); al = None
        for r in J["cover"] if k == 0 else []: rgb = cover(rgb, r)
        if k < 2:
            small = 1024; P = places(T, small, small); up = lambda q: np.asarray(Image.fromarray(q.astype(np.float32)).resize((W, H), Image.BILINEAR)); sm = lambda q: np.asarray(Image.fromarray(q.astype(np.uint8)).resize((small, small), Image.BOX)).astype(np.float32)
        if k == 0: # skin: the colours of this person's own hands, found on the body sheet
            L = lab(rgb); h = (np.asarray(hand) > 0)
            if h.sum() > 500 and not J.get("noskin"):
                s = L[h]; m = np.median(s, 0); sd = np.maximum(1.48 * np.median(np.abs(s - m), 0), (9, 2.6, 3.2)); far = np.abs(L - m) / sd; sk = (far[..., 1] < 3.4) & (far[..., 2] < 3.6) & (far[..., 0] < 4.6) & (np.abs(np.degrees(np.arctan2(L[..., 2], L[..., 1]) - np.arctan2(m[2], m[1]))) < 19) & c; sk = nd.median_filter(sk.astype(np.uint8), 9) > 0; sk = nd.binary_closing(sk, iterations=8) & c; keep = big(sk, 9000); full_ = nd.binary_fill_holes(keep) & c & ~keep; lb, n = nd.label(full_); sz = nd.sum(full_, lb, range(1, n + 1)); keep |= np.isin(lb, 1 + np.flatnonzero(sz < 5000)); keep |= nd.binary_closing(h & (L[..., 1] > .45 * m[1]) & (L[..., 2] > .3 * m[2]), iterations=6) & h; skin = keep.astype(np.float32); F["hand"] = np.median(lin(rgb[h]), 0).tolist(); note.append(f"skin {skin.sum() / c.sum():.2f}")
        if k == 1:
            s = sm(rgb.clip(0, 255)) if False else np.asarray(Image.fromarray(rgb.astype(np.uint8)).resize((small, small), Image.BOX)).astype(np.float32); L = lab(s); E = J["eye"]; x, y, z = P[..., 0], P[..., 1] - E[1], P[..., 2] - E[2]; ok = ~np.isnan(x); cheek = ok & (np.abs(x) > .015) & (np.abs(x) < .045) & (y > -.06) & (y < -.022) & (z > -.025); ref = np.median(L[cheek], 0); D = np.sqrt((np.maximum(ref[0] - L[..., 0], (L[..., 0] - ref[0]) * .8) / 13) ** 2 + ((L[..., 1] - ref[1]) / 6.5) ** 2 + ((L[..., 2] - ref[2]) / 9.5) ** 2); F["face"] = np.median(lin(s[cheek]), 0).tolist(); nk = ok & (y < -.12) & (y > -.2) & (D < 2); F["neck"] = (np.median(lin(s[nk]), 0) if nk.sum() > 300 else np.array(F["face"])).tolist()
            face = (np.abs(x) < .052) & (y < .03) & (y > -.16) & (z > -.035); eyeball = P[..., 0] * 0 + 0 == 1; uv = np.mgrid[0:small, 0:small] / small; eyeball = (uv[1] > .17) & (uv[1] < .37) & (uv[0] > .82)
            hair = ok & ~face & ~eyeball & (D > np.where(y < -.05, 2.1, 1.45)) & ~((y < -.13) & (D < 3.2)); hair = nd.binary_closing(nd.median_filter(hair.astype(np.uint8), 5) > 0, iterations=3) & ok & ~face; hair = big(hair, 700)
            if J["hair"] == "none": hair[:] = False
            if J["hair"] == "all": hair = ok & ~face & (D > 1.3)
            main = np.clip(up(nd.gaussian_filter(hair.astype(np.float32), 1.6)), 0, 1); eyes = ok & (((np.abs(np.abs(x) - E[0]) < .017) & (np.abs(y) < .011) & (z > -.03)) | eyeball); skin = np.clip(1 - main - up(nd.gaussian_filter(eyes.astype(np.float32), 1.2)), 0, 1)
        what = None
        if J.get("paint") and k < 2: # bare people get cycling clothes
            P2 = np.stack([up(np.where(np.isnan(P[..., i]), 0, P[..., i])) for i in range(3)], -1); P2[~c] = np.nan; none = np.isnan(P[..., 0]); ix = nd.distance_transform_edt(none, return_distances=False, return_indices=True); P3 = P[ix[0], ix[1]]; P2 = np.where(c[..., None], np.stack([up(P3[..., i]) for i in range(3)], -1), np.nan); strap = P2[..., 1] < J["eye"][1] - .1; dl = lab(rgb); md = np.median(dl[strap & c], 0) if (strap & c).any() else 0; odd = strap & c & (np.abs(dl - md)[..., 1:].max(-1) > 15); odd = nd.binary_dilation(odd, iterations=7) & c; ix = nd.distance_transform_edt(odd | ~c, return_distances=False, return_indices=True); rgb = np.where(odd[..., None], rgb[ix[0], ix[1]], rgb); main = np.where(odd, 0, main); skin = np.where(odd, 1, skin); rgb, what = jersey(rgb, P2, J["paint"], k); hm = main if k else 0; main = np.where(what == 1, 1., np.where(what == 2, 0., hm)).astype(np.float32); skin = np.where(what > 0, 0., skin if k else c * 1.).astype(np.float32)
        elif k == 0: # the main cloth of each zone; other pieces of clothing in it stay as they are
            sg = 9; w = (c & (skin < .5)).astype(np.float32); bl = np.stack([nd.gaussian_filter(L[..., i] * w, sg) for i in range(3)], -1) / np.maximum(nd.gaussian_filter(w, sg), .02)[..., None]
            for zn in (1, 2, 3):
                q = (Z == zn) & (w > 0)
                if q.sum() < 2000: continue
                S = bl[q][::37]; best = max((S[i] for i in range(0, len(S), max(1, len(S) // 160))), key=lambda e: (np.sqrt((((S - e) / (17, 8, 9)) ** 2).sum(1)) < 1).sum()); m = np.median(S[np.sqrt((((S - best) / (20, 9, 10)) ** 2).sum(1)) < 1], 0); t = np.sqrt((((bl - m) / ((34, 11, 14) if zn < 3 else (30, 14, 18))) ** 2).sum(-1)); main = np.where(q, np.clip((1.25 - t) / .4, 0, 1), main)
            for r in J["keep"]: main[r[1]:r[1] + r[3], r[0]:r[0] + r[2]] = 0
        l = lin(rgb); y_ = lum(l); al = a[..., 3].copy() if k == 2 else 255 * np.where(main > 0, SKIN * np.clip(skin / np.maximum(1 - main, .01), 0, 1) * (1 - main) + KEEP * np.clip(1 - skin / np.maximum(1 - main, .01), 0, 1) * (1 - main) + MAIN * main, KEEP + (SKIN - KEEP) * np.clip(skin, 0, 1)); seen = np.clip((.42 - al / 255) / .27, 0, 1); seen = seen * seen * (3 - 2 * seen)
        if k == 2: main = np.ones(c.shape, np.float32)
        G = np.ones(c.shape, np.float32); zones = [0] if k == 1 else [0] if k == 2 else [1, 2, 3]
        for zn in zones if J.get("paint") is None or k else [1, 2, 3]:
            q = (main > .7) & c & ((Z == zn) if k == 0 else True)
            if k == 2: q = q & (a[..., 3] > 128)
            if what is not None and k == 1: q = q & (what == 0)
            if q.sum() < 300: continue
            my = float(y_[q].mean()); p = float(np.percentile(l[q].max(1), 99)); g = float(np.clip(min(.34 / my, .93 / p), .7, 9))
            if k == 2 and hairY: g = min(hairY / my, 1.2 / p); 
            elif zn == 0 and k == 1: hairY = my * g; g_h = g
            if k != 2 or not hairY: F["gain"][zn] = g; F["Y"][zn] = my; F["rgb"][zn] = l[q].mean(0).tolist(); F["cover"][zn] = float(q.sum() / max(1, ((Z == zn) & c).sum()))
            G = np.where((Z == zn) if k == 0 else (what == 0 if what is not None else True), 1 + (g - 1) * (1 if k == 2 else seen), G)
        if J.get("paint") and k == 1 and what is not None: G = np.where(what == 1, 1 + (F["gain"][1] - 1) * seen, G)
        bright = srgb(l * G[..., None])
        if k == 2: c = c & (a[..., 3] > 40); bright2 = srgb(l * (F["gain"][0] and G[..., None] / F["gain"][0])); 
        # shrink colour weighted by what is used, then let the edge colours run outwards so that nothing dark bleeds in
        bx = (max(0, x0 * W), max(0, y0 * H), min(W, x1 * W), min(H, y1 * H)); w = c.astype(np.float32); rs = lambda z: np.asarray(Image.fromarray(z.astype(np.float32)).resize((tw, th), Image.LANCZOS if k != 2 else Image.BOX, box=bx)); cw = np.maximum(rs(w), 0); ok = cw > .35; alp = rs(al)
        for dst, src in ((sheet, bright), (plain, rgb if k < 2 else bright2)):
            col = np.stack([rs(src[..., i] * w) for i in range(3)], -1); col = np.where(ok[..., None], col / np.maximum(cw, .01)[..., None], 0)
            full = np.zeros((rh, rw, 3), np.float32); fo = np.zeros((rh, rw), bool); fa = np.zeros((rh, rw), np.float32); full[pad:pad + th, pad:pad + tw] = col; fo[pad:pad + th, pad:pad + tw] = ok; fa[pad:pad + th, pad:pad + tw] = alp
            ix = nd.distance_transform_edt(~fo, return_distances=False, return_indices=True); full = full[ix[0], ix[1]]; fa = fa[ix[0], ix[1]] if k != 2 else fa; dst[ry:ry + rh, rx:rx + rw, :3] = full; dst[ry:ry + rh, rx:rx + rw, 3] = fa
    img = lambda s: Image.fromarray(np.clip(s + .5, 0, 255).astype(np.uint8), "RGBA"); im = img(sheet); im.save(J["out"], "WEBP", quality=J["quality"], method=6, alpha_quality=70, exact=True); ch = [Image.fromarray(np.clip(plain[..., i], 0, 255).astype(np.float32)).resize((J["tile"], J["tile"]), Image.BOX) for i in range(4)]; t = np.stack([np.asarray(q) for q in ch], -1)
    if os.environ.get("MASKS"): m = np.asarray(im)[..., 3]; Image.fromarray(np.dstack([np.asarray(im)[..., :3] // 2 + np.stack([(m < 90) * 120, (m > 200) * 90, ((m >= 90) & (m <= 200)) * 110], -1).astype(np.uint8)])).save(f"{os.environ['MASKS']}/{os.path.basename(J['dir'])}.png")
    print(f"{os.path.basename(J['out'])} {os.path.basename(J['dir'])} {os.path.getsize(J['out']) / 1e3:.0f} KB {' '.join(note)} gain {[round(g, 2) for g in F['gain']]} main {[round(g, 2) for g in F['cover']]}", flush=True); return J["name"], F, t
if __name__ == "__main__":
    out, far, *jobs = sys.argv[1:]; res = {}
    with ProcessPoolExecutor(5) as ex: L = list(ex.map(one, jobs))
    if L:
        T = L[0][2].shape[0]; A = np.zeros((T * 4, T * 8, 4), np.uint8)
        for i, (n, F, t) in enumerate(L): res[n] = F; A[(i >> 3) * T:(i >> 3) * T + T, (i & 7) * T:(i & 7) * T + T] = np.clip(t + .5, 0, 255).astype(np.uint8)
        Image.fromarray(A, "RGBA").save(far, "WEBP", quality=86, method=6, alpha_quality=80, exact=True); print("far", os.path.getsize(far) / 1e3, "KB")
    json.dump(res, open(out, "w"))
