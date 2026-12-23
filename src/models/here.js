// The landmarks of the place one is in. Belém's models are only loaded there. The bridge and Cristo Rei are seen from both.
import { PL } from '../place.js'; import { LANDMARKS as CENTRE } from './landmarks.js'; import { SAY as SAID } from './famous.js'; import TIGHT from './tight.js';
const B = PL.id === 'belem' ? (await import('./belem/index.js')).BELEM : null;
// Models with make() turn their boxes like object.rotation.y, the physics (World.box) and src/models/famous.js the other way round: clockwise seen from above. From here on it is clockwise.
const turn = (l) => (l.make ? { ...l, colliders: l.colliders.map((b) => ({ ...b, yaw: b.yaw ? -b.yaw : 0 })) } : l);
/** Before trimming; tools/ghost.mjs reads these. */
export const RAW = (B ? [...B, ...CENTRE.filter((l) => l.far)] : CENTRE).map(turn);
/** With collision boxes that end where the walls end. */
export const LANDMARKS = RAW.map((l) => { const t = TIGHT[PL.id]?.[l.id]; return t ? { ...l, colliders: t } : l; });
/** The line that appears when a landmark is found. */
export const SAY = B ? Object.fromEntries(B.filter((l) => l.say).map((l) => [l.id, l.say])) : SAID;
