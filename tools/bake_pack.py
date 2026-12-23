"""Raw pictures from dev/bake_props.html -> webp sheets in public/props. Fills the colour under transparent texels, so that smaller mip levels keep clean edges."""
import sys, os, re, json, numpy as np
from PIL import Image
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); B = R + '/data/assets/baked/'; O = R + '/public/props/'; os.makedirs(O, exist_ok=True)
def raw(n): j = json.load(open(B + n + '.json')); return np.fromfile(B + n + '.raw', np.uint8).reshape(j['h'], j['w'], 4).astype(np.float32)
def half(a): return (a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2]) / 4
def fill(c, w):
    """push-pull: colours c spread into places where the weight w is 0"""
    if min(c.shape[:2]) <= 1 or c.shape[0] % 2 or c.shape[1] % 2: return np.where(w[..., None] > 0, c / np.maximum(w, 1e-6)[..., None], c.sum((0, 1)) / max(w.sum(), 1e-6))
    lo = fill(half(c), half(w)); up = np.repeat(np.repeat(lo, 2, 0), 2, 1); k = np.minimum(w, 1)[..., None]; return np.where(k > 0, c / np.maximum(w, 1e-6)[..., None], up) * k + up * (1 - k)
def put(name, a, q=82, aq=88):
    im = Image.fromarray(np.clip(a + .5, 0, 255).astype(np.uint8), 'RGBA' if a.shape[2] == 4 else 'RGB'); im.save(O + name, 'WEBP', quality=q, method=6, **({'exact': True, 'alpha_quality': aq} if a.shape[2] == 4 else {})); print(name, im.size, os.path.getsize(O + name) // 1024, 'KB')
def shrink(c, w, k):
    for _ in range(k): c, w = half(c), half(w)
    return c, w
what = sys.argv[1:] or ['cells', 'props', 'far']
if 'cells' in what:
    S = 512; C = np.zeros((3072, 2048, 4), np.float32); N = np.zeros((1536, 1024, 3), np.float32); N[..., :2] = 128
    for i in range(24):
        if not os.path.exists(B + f'cell{i}_c.raw'): continue
        c, n = raw(f'cell{i}_c'), raw(f'cell{i}_n'); y, x = (i // 4) * S, (i % 4) * S; e = 3; m = np.zeros((S, S), np.float32); m[e:-e, e:-e] = 1; m = np.ones((S, S), np.float32) if i in (20, 21) else m; w = c[..., 3] / 255 * m; C[y:y+S, x:x+S, :3] = fill(c[..., :3] * w[..., None], w); C[y:y+S, x:x+S, 3] = w * 255; print(i, 'coverage %.2f' % (w > .5).mean(), 'mean', (c[..., :3] * w[..., None]).sum((0, 1)) / w.sum())
        cn, wn = shrink(n[..., :3] * w[..., None], w, 1); N[y//2:y//2+S//2, x//2:x//2+S//2] = fill(cn, wn)
    put('leaves.webp', C, 84); put('leavesn.webp', N, 80)
if 'props' in what:
    sys.path.insert(0, R + '/tools'); c, a, n = raw('props_c'), raw('props_a')[..., 0] / 255, raw('props_n')[..., :3]
    for k in ('ger_red', 'ger_pink'):
        x, y, s = map(int, re.search(k + r': \[(\d+), (\d+), (\d+)\]', open(R + '/tools/bake_layout.mjs').read()).groups()); g, gn = raw(k + '_c'), raw(k + '_n'); w = g[..., 3] / 255; w[:3] = w[-3:] = 0; w[:, :3] = w[:, -3:] = 0; c[y:y+s, x:x+s, :3] = g[..., :3]; a[y:y+s, x:x+s] = w; n[y:y+s, x:x+s, :2] = gn[..., :2]; n[y:y+s, x:x+s, 2] = 190
    q = c[0:0]; x, y, s = map(int, re.search(r'chair_teak: \[(\d+), (\d+), (\d+)\]', open(R + '/tools/bake_layout.mjs').read()).groups()); q = c[y:y+s, x:x+s, :3]; k = np.clip((q.max(2) - q.min(2) - 22) / 26, 0, 1)[..., None]; c[y:y+s, x:x+s, :3] = q * (.34 + .66 * k) # the steel frame painted dark, so that it stands out from pale paving
    out = c.copy()
    for y in range(0, 2048, 256):
        for x in range(0, 2048, 256):
            w = a[y:y+256, x:x+256]
            if w.min() < .5 and w.max() > 0: out[y:y+256, x:x+256, :3] = fill(c[y:y+256, x:x+256, :3] * w[..., None], w)
    out[..., 3] = a * 255; put('props.webp', out, 82); put('propsn.webp', half(n), 78)
    b = np.concatenate([raw('bark_plane'), raw('bark_rough')])[..., :3]; r = b[512:]; g = r.mean(2, keepdims=True); m = b[:512].mean((0, 1)); b[:512] = m + (b[:512] - m) * .62; b[512:] = np.clip((g + (r - g) * .3) * 1.75 + 8, 0, 255); put('bark.webp', b, 80)
if 'far' in what:
    c, n = raw('far_c'), raw('far_n'); w = c[..., 3] / 255; put('far.webp', np.dstack([fill(c[..., :3] * w[..., None], w), c[..., 3]]), 82, 90); put('farn.webp', np.dstack([fill(n[..., :3] * w[..., None], w), np.where(n[..., 3] > 127, 255, 0)]), 80, 100)
