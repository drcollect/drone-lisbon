// Belém, the town side: models that stand for the big buildings north of the railway. One file per group; positions and outlines come from OSM and are written out as numbers.
// Frame as everywhere: x east, y up, z south, metres. y = 0 is the ground at `at`; walls run 3 to 4 m below it. Colliders are boxes relative to `at`, yaw as in object.rotation.y.
import { jeronimos, jerPortal, JER_AT, JER_COL } from './town_jeronimos.js';
import { ccb, CCB_AT, CCB_COL } from './town_ccb.js';
import { coches, COCHES_AT, COCHES_COL, picadeiro, PICADEIRO_AT, PICADEIRO_COL, palacio, PALACIO_AT, PALACIO_COL, albuquerque, ALBUQUERQUE_AT, ALBUQUERQUE_COL, fonte, FONTE_AT, FONTE_COL, memoria, MEMORIA_AT, MEMORIA_COL, planetario, PLANETARIO_AT, PLANETARIO_COL } from './town_square.js';
import { muro, MURO_AT, MURO_COL, pasteis, PASTEIS_AT, PASTEIS_COL } from './town_street.js';
export { muro, pasteis, jeronimos, jerPortal, ccb, coches, picadeiro, palacio, albuquerque, fonte, memoria, planetario };

const CCB_PARTS = ['r11329139', 'r11329248', 'r11329391', 'w729679590', 'w729679591', 'w828315728', 'w828315729', 'w828315730', 'w828315731', 'w828315732', 'w828317589', 'w828317591', 'w828329091', 'w828329092', 'w828329093', 'w828329094', 'w828357704', 'w828357706', 'w828357707', 'w828357708', 'w828357709', 'w828357710', 'w828361889', 'w828361890'];
export const TOWN = [
  { id: 'jeronimos', name: 'Mosteiro dos Jerónimos', osm: 'r3258300', also: ['r11318401', 'r11318402', 'r11318514', 'r11317880', 'r23113942', 'w974618750'], make: jeronimos, at: JER_AT, yaw: 0, colliders: JER_COL, far: false, say: 'Vasco da Gama lies inside, and the queue is about as long as his voyage' },
  { id: 'ccb', name: 'Centro Cultural de Belém', osm: 'r10093261', also: CCB_PARTS, make: ccb, at: CCB_AT, yaw: 0, colliders: CCB_COL, far: false, say: 'Built for the Portuguese EU presidency of 1992, now for concerts and art' },
  { id: 'fonte', name: 'Fonte Monumental de Belém', osm: 'w664144608', also: [], make: fonte, at: FONTE_AT, yaw: 0, colliders: FONTE_COL, far: false, say: 'Left over from the Portuguese World Exhibition of 1940, and still splashing' },
  { id: 'coches', name: 'Museu Nacional dos Coches', osm: 'r5363219', also: ['w137247024', 'w140729452', 'w1053294275'], make: coches, at: COCHES_AT, yaw: 0, colliders: COCHES_COL, far: false, say: 'Royal coaches live upstairs; you may ride underneath' },
  { id: 'picadeiro', name: 'Picadeiro Real', osm: 'r15475185', also: [], make: picadeiro, at: PICADEIRO_AT, yaw: 0, colliders: PICADEIRO_COL, far: false, say: 'The royal riding school became the first coach museum in 1905' },
  { id: 'palacio', name: 'Palácio Nacional de Belém', osm: 'r15475183', also: ['r15475182'], make: palacio, at: PALACIO_AT, yaw: 0, colliders: PALACIO_COL, far: false, say: 'The president works here; the green flag is up when the head of state is in' },
  { id: 'muro', name: 'Jardim do Palácio de Belém', osm: 'r15475186', also: ['r15475184'], make: muro, at: MURO_AT, yaw: 0, colliders: MURO_COL, far: false, say: 'The garden wall of the palace, with a fountain for thirsty passers-by' },
  { id: 'albuquerque', name: 'Afonso de Albuquerque', osm: 'n1087174563', also: [], make: albuquerque, at: ALBUQUERQUE_AT, yaw: 0, colliders: ALBUQUERQUE_COL, far: false, say: 'The second governor of Portuguese India keeps an eye on the river' },
  { id: 'memoria', name: 'Igreja da Memória', osm: 'w375312003', also: [], make: memoria, at: MEMORIA_AT, yaw: 0, colliders: MEMORIA_COL, far: false, say: 'King José survived an attempt on his life here in 1758; the Marquês de Pombal is buried inside' },
  { id: 'planetario', name: 'Planetário de Marinha', osm: 'w156207910', also: ['w661321335'], make: planetario, at: PLANETARIO_AT, yaw: 0, colliders: PLANETARIO_COL, far: false, say: 'Night falls several times a day in here, since 1965' },
  { id: 'pasteis', name: 'Pastéis de Belém', osm: 'w1053909986', also: ['w1053909987'], make: pasteis, at: PASTEIS_AT, yaw: 0, colliders: PASTEIS_COL, far: false, say: 'Custard tarts from a secret recipe since 1837; cinnamon is free' },
];
