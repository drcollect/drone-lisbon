"""Skies, wear and leaf sheets from data/assets -> public/tex. Run with -I from any folder."""
import os, io, sys, zipfile, numpy as np
from PIL import Image, ImageFilter
from scipy.ndimage import gaussian_filter, map_coordinates
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); A = R + "/data/assets"; OUT = R + "/public/tex"
def hdr(p):
    b = open(p, "rb").read(); i = b.index(b"\n\n") + 2; j = b.index(b"\n", i); d = b[i:j].split(); h, w = int(d[1]), int(d[3]); k = j + 1; out = np.zeros((h, w, 4), np.uint8); a = np.frombuffer(b, np.uint8)
    for y in range(h):
        assert a[k] == 2 and a[k+1] == 2; k += 4
        for c in range(4):
            x = 0
            while x < w:
                n = int(a[k]); k += 1
                if n > 128: out[y, x:x+n-128, c] = a[k]; k += 1; x += n-128
                else: out[y, x:x+n, c] = a[k:k+n]; k += n; x += n
    return out[..., :3].astype(np.float32) * np.ldexp(1., out[..., 3].astype(int) - 136)[..., None]
def sky():
    rows = []
    for n in ("qwantani_sunset_puresky", "qwantani_late_afternoon_puresky", "qwantani_noon_puresky"):
        a = hdr(f"{A}/sky/{n}.hdr"); h, w = a.shape[:2]; L = a.mean(2); s = gaussian_filter(np.minimum(L, 5e4), 3, mode=("nearest", "wrap")); y, x = np.unravel_index(s.argmax(), s.shape); el = 90 - (y+.5)/h*180
        a = np.roll(a, w//2 - x, 1); top = a[:h//2]; med = np.median(top.mean(2)); top = top / med * .5  # sun in the middle, medium brightness .5
        # the sun itself is drawn by the game: cap it and fill its place from around
        yy, xx = np.mgrid[:h//2, :w]; r = np.hypot((yy - y), (xx - w//2) * np.cos(np.radians(el))); hot = np.clip(1.6 - r/ (h*.030), 0, 1); cap = np.minimum(top, 3.2); ring = gaussian_filter(cap, (h*.03, h*.03, 0), mode="nearest"); ring = np.minimum(ring, 1.7); top = cap*(1-hot[..., None]) + ring*hot[..., None]
        top = np.asarray([np.asarray(Image.fromarray(top[..., c]).resize((2048, 512), Image.LANCZOS)) for c in range(3)]).transpose(1, 2, 0).clip(0); print(n, a.shape, "sun height", round(el, 1), "median", round(float(med), 3), "zenith", top[0:20].mean((0, 1)).round(2), "horizon", top[-20:].mean((0, 1)).round(2)); rows.append(top)
    a = np.concatenate(rows); e = a / (a + 1); Image.fromarray((np.clip(e, 0, 1)**(1/2.2)*255 + .5).astype(np.uint8)).save(f"{OUT}/sky.webp", quality=95, method=6)
def z(n, s, mode="RGB"):
    f = zipfile.ZipFile(f"{A}/wear/{n}.zip"); k = next(k for k in f.namelist() if k.endswith(s)); return Image.open(io.BytesIO(f.read(k))).convert(mode)
def bleed(rgb, a, n=6):
    c = rgb.astype(np.float32); w = a.astype(np.float32) / 255; o, ow = c*w[..., None], w.copy()
    for s in (2, 6, 18, 60): b = gaussian_filter(c*w[..., None], (s, s, 0)); bw = gaussian_filter(w, s); m = (ow < .04) & (bw > 1e-4); o[m] = b[m]/bw[m][:, None]; ow[m] = 1
    k = (w > .04); o[k] = c[k]; return o.clip(0, 255).astype(np.uint8)
def wear():
    """2048 x 2048 sheet, 4 x 4 cells of 512: 0-3 road damage strips, 4-7 broken patches, 8 cover, 9 grate, 10 leaves, 11 petals, 12 leak hanging, 13 damp rising, 14-15 graffiti"""
    S = Image.new("RGBA", (2048, 2048)); rng = np.random.default_rng(3)
    def put(i, c, a): c = c.convert("RGB").resize((512, 512), Image.LANCZOS); a = a.convert("L").resize((512, 512), Image.LANCZOS); q = np.asarray(a).copy(); q[[0, 1, -1, -2]] = 0; q[:, [0, 1, -1, -2]] = 0; S.paste(Image.merge("RGBA", (*Image.fromarray(bleed(np.asarray(c), q)).split(), Image.fromarray(q))), ((i % 4)*512, (i//4)*512))
    c, a = z("AsphaltDamageSet001", "_Color.png"), z("AsphaltDamageSet001", "_Opacity.png", "L")
    for i, (y0, y1) in enumerate(((0, 256), (256, 500), (500, 740), (740, 1024))): put(i, c.crop((0, y0, 1024, y1)), a.crop((0, y0, 1024, y1)))
    c, a = z("AsphaltDamageSet002", "_Color.png"), z("AsphaltDamageSet002", "_Opacity.png", "L")
    for i in range(4): b = ((i % 2)*512, (i//2)*512, (i % 2)*512+512, (i//2)*512+512); put(4+i, c.crop(b), a.crop(b))
    c, a = z("ManholeCover009", "_Color.png"), z("ManholeCover009", "_Opacity.png", "L"); n = np.asarray(c).copy(); n[380:600, 640:770] = np.asarray(c)[520:740, 380:510][::-1]; put(8, Image.fromarray(n), a)  # maker's mark covered
    g = np.zeros((512, 512, 3), np.uint8) + np.array([74, 72, 68], np.uint8); ga = np.zeros((512, 512), np.uint8); ga[130:382, 30:482] = 255; g[150:362, 50:462] = (14, 14, 14)
    for k in range(13): g[150:362, 58+k*31:58+k*31+15] = (92, 88, 82)
    g[250:262, 50:462] = (92, 88, 82); g = np.clip(g*(.8+.4*gaussian_filter(rng.random((512, 512)), 2)[..., None]*1.2), 0, 255).astype(np.uint8); put(9, Image.fromarray(g), Image.fromarray(ga))
    lc, la = z("LeafSet024", "_Color.png"), z("LeafSet024", "_Opacity.png", "L"); leaf = [Image.merge("RGBA", (*lc.crop(b).split(), la.crop(b))) for b in [((i % 3)*341, (i//3)*341, (i % 3)*341+341, (i//3)*341+341) for i in range(9)]]
    L = Image.new("RGBA", (512, 512))
    for k in range(26): f = leaf[k % 9].resize((62, 62), Image.LANCZOS).rotate(rng.random()*360, expand=True); q = np.asarray(f).astype(float); t = rng.random(); q[..., :3] = q[..., :3]*np.array([1.7, .95, .5])*(.7+.5*t) if k % 4 else q[..., :3]*.8; f = Image.fromarray(q.clip(0, 255).astype(np.uint8)); L.alpha_composite(f, (int(rng.random()*420), int(rng.random()*420)))
    put(10, L.convert("RGB"), L.getchannel("A")); P = Image.new("RGBA", (1024, 1024))
    from PIL import ImageDraw; d = ImageDraw.Draw(P)
    for k in range(420):  # fallen jacaranda flowers
        x, y = rng.normal(512, 190, 2); a_ = rng.random()*6.28; s = 9+rng.random()*9; c_ = (int(118+rng.random()*50), int(92+rng.random()*40), int(178+rng.random()*50), 255); v = np.array([np.cos(a_), np.sin(a_)]); n_ = np.array([-v[1], v[0]]); p0 = np.array([x, y]); d.polygon([tuple(p0-v*s), tuple(p0+n_*s*.42), tuple(p0+v*s+n_*s*.5), tuple(p0+v*s*1.25), tuple(p0+v*s-n_*s*.5), tuple(p0-n_*s*.42)], fill=c_); d.line([tuple(p0-v*s), tuple(p0+v*s)], fill=(max(0, c_[0]-45), max(0, c_[1]-40), c_[2]-40, 255), width=2)
    put(11, P.convert("RGB"), P.getchannel("A"))
    put(12, z("Leaking004", "_Color.png"), z("Leaking004", "_Opacity.png", "L")); put(13, z("Leaking009", "_Color.png"), z("Leaking009", "_Opacity.png", "L"))
    c, a = z("GraffitiSet001", "_Color.png"), z("GraffitiSet001", "_Opacity.png", "L"); put(14, c.crop((0, 0, 1024, 512)), a.crop((0, 0, 1024, 512))); put(15, c.crop((0, 512, 1024, 1024)), a.crop((0, 512, 1024, 1024)))
    S.save(f"{OUT}/wear.webp", quality=86, method=6, alpha_quality=90); bg = Image.new("RGBA", S.size, "#8f8d86"); bg.alpha_composite(S); bg.convert("RGB").resize((1024, 1024)).save(R + "/shots/wear.png")
for w in sys.argv[1:] or ["sky", "wear"]: globals()[w]()
