// Landmarks of Lisbon, all made in code. Positions, axes and sizes were read from the OSM footprints
// (data/osm/raw.json) and are written out here as numbers, so nothing is loaded at run time.
//
// Every model is built in its own frame (x = long axis or facade width, y up) and then baked into world
// orientation with rotateY(a), so the caller only has to translate it to `at` (yaw is 0 everywhere).
// Colliders are boxes in that same baked frame: { x, z, hx, hz, yaw, h }, with yaw as in object.rotation.y.
import { arco, jose, justa, pedro, marques, obelisco, ARCO_COL, JOSE_COL, JUSTA_COL, PEDRO_COL, MARQ_COL, REST_COL } from './centre/monuments.js';
import { se, castelo, panteao, svf, carmo, chafariz, ponte, cristo, SE_COL, CASTELO_COL, PANT_COL, SVF_COL, CARMO_COL, CHAF_COL, CX, CZ, PONTE_AT, CRISTO_AT } from './centre/big.js';

const L = [
  { id: 'arco', name: 'Arco da Rua Augusta', osm: 'w41683195', make: arco, at: { x: -23, z: -99.4 }, yaw: 0, colliders: ARCO_COL, far: false },
  { id: 'jose', name: 'Estátua de D. José I', osm: 'w663318739', make: jose, at: { x: 7.9, z: 3.2 }, yaw: 0, colliders: JOSE_COL, far: false },
  { id: 'justa', name: 'Elevador de Santa Justa', osm: 'w115238861', make: justa, at: { x: -245.75, z: -507 }, yaw: 0, colliders: JUSTA_COL, far: false },
  { id: 'se', name: 'Sé de Lisboa', osm: 'r19372558', make: se, at: { x: 285.9, z: -251.5 }, yaw: 0, colliders: SE_COL, far: false },
  { id: 'castelo', name: 'Castelo de São Jorge', osm: 'w1382432568', make: castelo, at: { x: CX, z: CZ }, yaw: 0, colliders: CASTELO_COL, far: false },
  { id: 'panteao', name: 'Panteão Nacional', osm: 'w9253917', make: panteao, at: { x: 1032.2, z: -824.6 }, yaw: 0, colliders: PANT_COL, far: false },
  { id: 'svf', name: 'Igreja de São Vicente de Fora', osm: 'r3310877', make: svf, at: { x: 730.3, z: -806.2 }, yaw: 0, colliders: SVF_COL, far: false },
  { id: 'carmo', name: 'Convento do Carmo', osm: 'w96301719', make: carmo, at: { x: -355.6, z: -493.4 }, yaw: 0, colliders: CARMO_COL, far: false },
  { id: 'chafariz', name: 'Chafariz do Carmo', osm: 'w663319284', make: chafariz, at: { x: -372.1, z: -485.2 }, yaw: 0, colliders: CHAF_COL, far: false },
  { id: 'pedro', name: 'Coluna de D. Pedro IV', osm: 'w663311597', make: pedro, at: { x: -245.2, z: -693.4 }, yaw: 0, colliders: PEDRO_COL, far: false },
  { id: 'marques', name: 'Marquês de Pombal', osm: 'w822816252', make: marques, at: { x: -1172, z: -1967 }, yaw: 0, colliders: MARQ_COL, far: false },
  { id: 'obelisco', name: 'Monumento aos Restauradores', osm: 'w663347630', make: obelisco, at: { x: -447.7, z: -910.9 }, yaw: 0, colliders: REST_COL, far: false },
  { id: 'ponte', name: 'Ponte 25 de Abril', osm: null, make: ponte, at: { x: PONTE_AT[0], z: PONTE_AT[1] }, yaw: 0, colliders: [], far: true },
  { id: 'cristo', name: 'Cristo Rei', osm: null, make: cristo, at: { x: CRISTO_AT[0], z: CRISTO_AT[1] }, yaw: 0, colliders: [], far: true },
];
import { FAMOUS } from './famous.js';
export const LANDMARKS = [...L, ...FAMOUS]; // the second list has no make(): src/render/famous.js draws those
/** One landmark's geometry by id (for the model viewer). */
export const one = (id) => LANDMARKS.find((l) => l.id === id).make();
