"""Ground heights for the ride.

Every open 30 m elevation model still contains the buildings of dense quarters, and each fails somewhere else: on Rua Augusta, flat in
life, the radar models read 20 m, and on Praça da Figueira 40 m, where the optical one is right. So two of them are combined, whichever
disagrees at a spot is discounted, and both are trusted where the ground is open (squares, parks, wide streets, water's edge) and only loosely between buildings, and
the gaps are filled by what the map knows: counted stairs (a step is about 16.5 cm), spot heights, the river edge, and the fact
that streets run smoothly and are seldom steeper than 1 in 5. One sparse least-squares fit on the 10 m grid, reweighted a few times.
"""
import numpy as np, scipy.sparse as sp
from scipy.sparse.linalg import splu
RISE = .165

def bil(x, z, X0, Z0, G, NX, NZ):
    fx, fz = np.clip((np.asarray(x, float)-X0)/G, 0, NX-1.001), np.clip((np.asarray(z, float)-Z0)/G, 0, NZ-1.001)
    i, j = fx.astype(int), fz.astype(int); u, v = fx-i, fz-j; q = j*NX+i
    return np.stack([q, q+1, q+NX, q+NX+1], 1), np.stack([(1-u)*(1-v), u*(1-v), (1-u)*v, u*v], 1)

def solve(raws, cov, bh, fixed, quay, streets, stairs, spots, X0, Z0, G, it=9, share=.3, trust=.6, pull=(3., .4), log=print):
    """raws: [(model heights, trust, usual offset)]; cov: built share around a node 0..1; bh: mean building height there; fixed: nodes under water;
    streets: [(xy samples every ~10 m, steepest slope)]; stairs: [(x1,z1,x2,z2, rise from 1 to 2, weight)]; spots: [(x,z,y,weight)]"""
    NZ, NX = raws[0][0].shape; n = NX*NZ; rows, rhs, wts, tag = [], [], [], []
    def P(x, z):
        q, w = bil(x, z, X0, Z0, G, NX, NZ); m = len(q); return sp.csr_matrix((w.ravel(), (np.repeat(np.arange(m), 4), q.ravel())), (m, n))
    def add(A, b, w, t): rows.append(A.tocsr()); rhs.append(np.broadcast_to(b, A.shape[0]).astype(float)); wts.append(np.broadcast_to(w, A.shape[0]).astype(float)); tag.append((t, A.shape[0]))
    I = sp.identity(n, format="csr"); fx = fixed.ravel()
    # 1 the elevation model, less the likely building share, trusted by openness
    open_ = np.clip(1-cov*1.55, 0, 1)**2; dry = sp.identity(n, format="csr")[~fx]; ds = [(raw - off - share*cov*bh).ravel()[~fx] for raw, _, off in raws]; d = np.concatenate(ds)
    add(sp.vstack([dry]*len(raws)), d, np.concatenate([tr*(.006+trust*open_).ravel()[~fx] for _, tr, _ in raws]), "dem")
    add(I[fx], quay, 3., "water")
    # 2 smooth ground: second differences both ways
    D = lambda m: sp.diags([1, -2, 1], [0, 1, 2], shape=(m-2, m), dtype=float); D1 = lambda m: sp.diags([-1, 1], [0, 1], shape=(m-1, m), dtype=float)
    add(sp.kron(sp.identity(NZ), D(NX)), 0, .5, "smooth"); add(sp.kron(D(NZ), sp.identity(NX)), 0, .5, "smooth")
    add(sp.kron(D1(NZ), D1(NX)), 0, .5, "smooth")
    # 3 streets: no bumps along them, nearly level across, slope limited
    a, b, c, lim, ax, bx = [], [], [], [], [], []
    for p, L in streets:
        if len(p) < 2: continue
        t = p[1:]-p[:-1]; ln = np.hypot(*t.T); ok = ln > .5; nrm = np.stack([-t[:, 1], t[:, 0]], 1)/np.maximum(ln, .1)[:, None]; mid = (p[1:]+p[:-1])/2
        ax += list((mid+nrm*5)[ok]); bx += list((mid-nrm*5)[ok])
        for k in range(len(p)-1): lim.append((*p[k], *p[k+1], L*ln[k]))
        for k in range(len(p)-2): a.append(p[k]); b.append(p[k+1]); c.append(p[k+2])
    a, b, c, lim, ax, bx = map(np.array, (a, b, c, lim, ax, bx))
    add(P(*a.T)-2*P(*b.T)+P(*c.T), 0, 1.1, "bend"); add(P(*ax.T)-P(*bx.T), 0, .12, "cross")
    S = P(lim[:, 2], lim[:, 3])-P(lim[:, 0], lim[:, 1]); add(S, 0, 0, "steep")
    if len(stairs): s = np.array(stairs); add(P(s[:, 2], s[:, 3])-P(s[:, 0], s[:, 1]), s[:, 4], s[:, 5], "stairs")
    if len(spots): s = np.array(spots); add(P(s[:, 0], s[:, 1]), s[:, 2], s[:, 3], "spots")
    A = sp.vstack(rows).tocsr(); b = np.concatenate(rhs); w0 = np.concatenate(wts); at = {}; o = 0
    for t, m in tag: at.setdefault(t, slice(o, o+m)); o += m
    w = w0.copy(); h = None; sl, dm = at["steep"], at["dem"]; tight = np.tile((1-open_).ravel()[~fx], len(raws)); k_ = len(ds[0])
    for k in range(it):
        W = sp.diags(w*w); h = splu((A.T@W@A + 1e-9*sp.identity(n)).tocsc(), permc_spec="MMD_AT_PLUS_A", options=dict(SymmetricMode=True)).solve(A.T@(w*w*b))
        r = np.tile(h[~fx], len(raws))-d  # buildings only ever lift the model: being above it is held against the fit, being below hardly
        w[dm] = w0[dm]*np.where(r > 0, 1+pull[0]*tight, 1-pull[1]*tight)/(1+(np.abs(r)/4)**2)**.5
        g = S@h; over = np.abs(g) > lim[:, 4]; b[sl] = np.sign(g)*lim[:, 4]*.97; w[sl] = np.where(over, np.minimum(3., w[sl]+.6), w[sl]*.6)
        for t in ("stairs", "spots"):
            if t in at: q = at[t]; e = np.abs(A[q]@h-b[q]); w[q] = w0[q]/np.sqrt(1+(e/2.5)**2)
    log("ground fit: over the slope limit", f"{100*np.mean(np.abs(S@h) > lim[:, 4]*1.08):.1f}%", "of street pieces; lowered by", f"{np.mean((raws[0][0].ravel()-h)[~fx][tight[:k_] > .6]):.1f} m between buildings")
    return h.reshape(NZ, NX)
