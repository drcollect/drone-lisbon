# Conventions

Units are metres. Axes: **x = east, y = up, z = south** (north is -z). Origin: Praça do Comércio.
three.js r188, WebGLRenderer, ES modules, no other runtime dependencies.

Model factories live in `src/models/*.js`.

- Everything is made in code. No downloads, no external assets, no brand names or logos.
- A model faces **-z** (its front looks north) and stands on y = 0, centred on x/z, unless stated otherwise.
- Return **merged `BufferGeometry`** with attributes `position`, `normal`, `color` (vertex colours in linear space,
  use `new THREE.Color('#rrggbb')`) and nothing else unless stated. Non-indexed or indexed, but be consistent within
  a file. One geometry = one draw call, so it can be instanced.
- Colour belongs in the vertices. Materials are made by the caller.
- Deterministic: use the seeded `rng(seed)` from `src/util.js`, never `Math.random()`.
- Keep to the triangle budgets given. Spend triangles on the silhouette.

`src/models/kit.js` has the shared helpers: `box, cyl, cone, sphere, tube, lathe, extrude, merge, tint, place`.

Look at your work: `node tools/shot.mjs "dev/model.html?m=/src/models/FILE.js&f=FACTORY&dist=12&yaw=35&pitch=20" shots/NAME.png`
renders `FACTORY()` on a grey ground with sun and shadow (needs `npx vite --port 5310` running; it already is).
