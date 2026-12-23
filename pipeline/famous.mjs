// What the world builder has to know about the hand-made buildings (src/models/famous.js), as JSON on stdout. Called by pipeline/famous.py.
import { GEN, FAMOUS, FREE, BARE, BLANK } from '../src/models/famous.js';
console.log(JSON.stringify({ gen: GEN, ids: FAMOUS.map((f) => f.id), free: FREE, bare: BARE, blank: BLANK }));
