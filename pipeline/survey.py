"""Ground heights from the national laser survey (DGT, MDT 2 m, 2024, CC BY 4.0): bare earth, measured, on a 2 m grid.

The world's ground is a 10 m grid, so a lane beside a retaining wall and the garden above it can share grid points. The fit gives
streets the say: they get their measured height, blocks of houses and gardens take what is left over.
"""
import glob, math, numpy as np, rasterio, scipy.sparse as sp
from pyproj import Transformer
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.sparse.linalg import cg
from terrain import bil

class Survey:
    def __init__(self, folder, LON0, LAT0, KX, KZ, soft=1.5):
        self.o = (LON0, LAT0, KX, KZ); self.T = Transformer.from_crs("EPSG:4326", "EPSG:3763", always_xy=True); F = []
        for f in sorted(glob.glob(folder+"/*.tif")):
            with rasterio.open(f) as d: F.append((d.bounds, np.where(d.read(1) == d.nodata, np.nan, d.read(1)).astype(float)))
        assert F, f"no survey files in {folder}"; self.l, self.t = min(b.left for b, _ in F), max(b.top for b, _ in F); r, bo = max(b.right for b, _ in F), min(b.bottom for b, _ in F)
        A = np.full((round((self.t-bo)/2), round((r-self.l)/2)), np.nan)
        for b, a in F: j, i = round((self.t-b.top)/2), round((b.left-self.l)/2); q = A[j:j+a.shape[0], i:i+a.shape[1]]; np.copyto(q, a, where=~np.isnan(a))
        self.has = ~np.isnan(A); k = self.has.astype(float); w = gaussian_filter(k, soft/2); self.A = np.where(w > .05, gaussian_filter(np.nan_to_num(A), soft/2)/np.maximum(w, 1e-6), np.nan); self.n = len(F)
    def at(self, x, z):
        L, B, KX, KZ = self.o; E, N = self.T.transform(np.asarray(x, float)/KX+L, -np.asarray(z, float)/KZ+B); return map_coordinates(self.A, [(self.t-N)/2-.5, (E-self.l)/2-.5], order=1, mode="nearest")

def fit(S, cov, fixed, quay, streets, X0, Z0, G, it=12, yields=.3, shelf=2., level=.6, soft=.5, hard=8., bend=1.1, log=print):
    """streets: [(xy samples every ~10 m, steepest slope, half width)]"""
    NZ, NX = cov.shape; n = NX*NZ; gx, gz = np.meshgrid(np.arange(NX)*G+X0, np.arange(NZ)*G+Z0); d = S.at(gx, gz); fx = fixed.ravel(); d = np.where(np.isnan(d), quay, d); R, b, w, tag = [], [], [], []
    def P(x, z): q, u = bil(x, z, X0, Z0, G, NX, NZ); m = len(q); return sp.csr_matrix((u.ravel(), (np.repeat(np.arange(m), 4), q.ravel())), (m, n))
    def add(A, y, k, t): R.append(A.tocsr()); b.append(np.broadcast_to(y, A.shape[0]).astype(float)); w.append(np.broadcast_to(k, A.shape[0]).astype(float)); tag.append((t, A.shape[0]))
    I = sp.identity(n, format="csr"); open_ = np.clip(1-cov*1.3, 0, 1); add(I[~fx], d.ravel()[~fx], (.12+.5*open_).ravel()[~fx], "ground"); add(I[fx], quay, 3., "water")
    D = lambda m: sp.diags([1, -2, 1], [0, 1, 2], shape=(m-2, m), dtype=float); D1 = lambda m: sp.diags([-1, 1], [0, 1], shape=(m-1, m), dtype=float)
    for A in (sp.kron(sp.identity(NZ), D(NX)), sp.kron(D(NZ), sp.identity(NX)), sp.kron(D1(NZ), D1(NX))): add(A, 0, .05, "smooth")
    p1, p2, p3, seg, l, r, mid, mm, wide = [], [], [], [], [], [], [], [], []
    for p, lim, hw in streets:
        if len(p) < 2: continue
        t = p[1:]-p[:-1]; ln = np.maximum(np.hypot(*t.T), .1); nr = np.stack([-t[:, 1], t[:, 0]], 1)/ln[:, None]; m = (p[1:]+p[:-1])/2; mid += list(p)+list(m) if G > 5 else list(p); l += list(m+nr*(hw+shelf)); r += list(m-nr*(hw+shelf)); mm += list(m); wide += [hw+shelf]*len(m)
        for k in range(len(p)-1): seg.append((*p[k], *p[k+1], lim*ln[k]))
        for k in range(len(p)-2): p1.append(p[k]); p2.append(p[k+1]); p3.append(p[k+2])
    mm, wide = np.array(mm), np.array(wide); p1, p2, p3, seg, l, r, mid = map(np.array, (p1, p2, p3, seg, l, r, mid)); y = S.at(*mid.T); ok = ~np.isnan(y); add(P(*mid[ok].T), y[ok], 1., "street")
    add(P(*p1.T)-2*P(*p2.T)+P(*p3.T), 0, bend, "bend"); add(P(*l.T)-P(*mm.T), 0, level, "cross"); add(P(*r.T)-P(*mm.T), 0, level, "cross2"); sl = P(seg[:, 2], seg[:, 3])-P(seg[:, 0], seg[:, 1]); add(sl, 0, 0, "steep")
    A = sp.vstack(R).tocsr(); b = np.concatenate(b); w0 = np.concatenate(w); at = {}; o = 0
    for t, m in tag: at.setdefault(t, slice(o, o+m)); o += m
    h = None; w = w0.copy(); q, s = at["street"], at["steep"]
    give, soften = np.ones(int((~fx).sum())), np.ones(q.stop-q.start)
    for _ in range(it):
        M = (A.T@sp.diags(w*w)@A+1e-9*sp.identity(n)).tocsr(); y = A.T@(w*w*b); D_ = 1/M.diagonal(); h, bad = cg(M, y, x0=d.ravel() if h is None else h, rtol=2e-7, maxiter=1500, M=sp.diags(D_))  # every node has its own measured height, so this settles quickly
        if bad: log("ground fit: solver stopped early")
        e = np.abs(A[q]@h-b[q]); w[q] = w0[q]/(1+(e/soft)**2); g = sl@h; over = np.abs(g) > seg[:, 4]; b[s] = np.sign(g)*seg[:, 4]*.97; w[s] = np.where(over, np.minimum(hard, w[s]+1.2), w[s]*.6)
        # where a street would be steeper than any street is, it runs beside a wall, a tunnel mouth or over a bridge: there the ground around it gives way
        bad_ = abs(sl).T@over.astype(float)
        for t in ('cross', 'cross2'): bad_ = bad_+abs(A[at[t]]).T@(np.abs(A[at[t]]@h) > .16*wide).astype(float)  # the same where it would tip sideways
        hit = bad_[~fx] > .02; give[hit] *= yields; w[at["ground"]] = w0[at["ground"]]*give; low = abs(A[q])@np.r_[(abs(sl).T@over.astype(float)) > .3].astype(float) > .3; soften[low] *= yields**.5; w[q] *= soften
    e = A[q]@h-b[q]; log("ground from the survey:", S.n, "sheets; streets off by", f"{np.median(np.abs(e)):.2f} m (median), {np.percentile(np.abs(e), 95):.2f} m (95 %)")
    return h.reshape(NZ, NX)

def ways(streets, shape, X0, Z0, G):
    """The nodes under and beside everything people ride or walk on."""
    from affine import Affine; from rasterio.features import rasterize; from scipy.ndimage import binary_dilation; from shapely.geometry import LineString
    return binary_dilation(rasterize([(LineString(p).buffer(w+1), 1) for p, _, w in streets if len(p) > 1], out_shape=shape, transform=Affine(G, 0, X0-G/2, 0, G, Z0-G/2), all_touched=True).astype(bool))

def ease(H, way=None, tol=.12, tight=.015):
    """On a fine grid, nodes that lie within `tol` (`tight` where `way` says people ride) of the coarse triangle around them move onto it. Returns the heights and, per coarse cell, whether it is one plain fold.
    Such a cell needs no finer cutting, and since a shared edge is judged once, no cracks open between fine and coarse cells."""
    H = H.copy(); c = H[::2, ::2]; tl = np.full(H.shape, tol) if way is None else np.where(way, tight, tol); snap = np.ones(H.shape, bool)
    for t, sl in (((c[:, :-1]+c[:, 1:])/2, (slice(0, None, 2), slice(1, None, 2))), ((c[:-1]+c[1:])/2, (slice(1, None, 2), slice(0, None, 2))), ((c[:-1, 1:]+c[1:, :-1])/2, (slice(1, None, 2), slice(1, None, 2)))):
        near = np.abs(H[sl]-t) < tl[sl]; H[sl] = np.where(near, t, H[sl]); snap[sl] = near
    plain = snap[:-1:2, 1::2] & snap[2::2, 1::2] & snap[1::2, :-1:2] & snap[1::2, 2::2] & snap[1::2, 1::2]; return H, plain

def fit_apart(folder, geo, *a):
    """The same fit in a process of its own: on macOS its maths library must not run before the pipeline forks its workers."""
    import os, pickle, subprocess, sys, tempfile
    with tempfile.TemporaryDirectory() as t:
        pickle.dump((folder, geo, a), open(t+"/in", "wb")); subprocess.run([sys.executable, os.path.abspath(__file__), t], check=True); return np.load(t+"/out.npy")

if __name__ == "__main__":
    import pickle, sys
    t = sys.argv[1]; folder, geo, a = pickle.load(open(t+"/in", "rb")); np.save(t+"/out.npy", fit(Survey(folder, *geo), *a))
