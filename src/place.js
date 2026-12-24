// The places one can fly over. All share one frame of coordinates (geo.js); each has its own world files, start, names and river traffic.
// In the browser ?place=belem picks one, in the test tools PLACE=belem does.
import { startAt } from './at.js';
const CENTRE = {
  id: '', box: [-1960, -2460, 1460, 710], name: 'Central Lisbon', about: 'Take off from Praça do Comércio and see the real roofs, hills and tram lines of the old city from the air.', dir: 'world/', key: '', start: [-24, 34, 2], intro: { at: [18, 22], r: 62, look: [-14, 15.5, -92] },
  hello: ['Praça do Comércio', 'Fly through the arch into the Baixa'], all: 'All of central Lisbon is yours', edge: 'The rest of Lisbon is still to come', 
  areas: [['Baixa', -110, -330, 230], ['Rossio', -245, -690, 170], ['Praça do Comércio', 0, 0, 150], ['Chiado', -480, -390, 200], ['Bairro Alto', -720, -480, 240], ['Cais do Sodré', -700, 120, 280], ['Santos', -1500, 100, 480], ['Alfama', 640, -420, 330], ['Castelo', 250, -700, 190], ['Mouraria', 100, -1000, 260], ['Graça', 480, -1000, 260], ['São Vicente', 760, -800, 230], ['Santa Apolónia', 1200, -760, 400], ['Avenida da Liberdade', -760, -1400, 420], ['Marquês de Pombal', -1172, -1967, 330], ['Príncipe Real', -1020, -920, 280], ['Estrela', -1700, -700, 420], ['Intendente', 110, -1560, 330], ['Anjos', 330, -2100, 420], ['Sé', 290, -250, 170]],
  tour: ['pedro', 'se', 'svf', 'panteao', 'arco', 'carmo', 'obelisco', 'marques'],
  boats: [{ a: [-1010, 330], b: [-1500, 2050], t: .2, v: 6 }, { a: [330, 230], b: [2900, 2600], t: .05, v: 8 }, { a: [-1040, 330], b: [-1450, 2060], t: .72, v: 6 }],
  yachts: { x: [-1700, 1900], z: [520, 1670], lim: [-2600, 2600, 480, 1750] }, gulls: [-1500, 1200, 150],
  towers: [[286, -251, 1], [730, -806, .84], [430, -1016, 1.12], [-178, -816, 1.19], [-604, -672, 1.06], [-709, -28, .94]], fado: [[640, -420, 330], [100, -1000, 260]],
};
const BELEM = {
  id: 'belem', box: [-7460, 40, -4790, 1960], name: 'Belém', about: 'Monastery, tower and riverside in the west of the city, from the air.', dir: 'world_belem/', key: '_belem', start: [-6074, 1200, 28], intro: { at: [-6045, 1262], r: 58, look: [-6045, 14, 1110] },
  hello: ['Praça do Império', 'The monastery is straight ahead, the river is behind you'], all: 'All of Belém is yours', edge: 'The rest of Lisbon is still to come', 
  areas: [['Belém', -5760, 1130, 230], ['Jerónimos', -6090, 1080, 200], ['Praça do Império', -6045, 1290, 130], ['Padrão', -6020, 1520, 170], ['Doca de Belém', -5650, 1450, 230], ['Torre de Belém', -6880, 1690, 300], ['Bom Sucesso', -6520, 1450, 220], ['Restelo', -6750, 520, 620], ['Pedrouços', -7300, 1300, 330], ['Ajuda', -5250, 380, 480], ['Memória', -5690, 500, 230], ['Junqueira', -4980, 1130, 230], ['Central Tejo', -5080, 1330, 160]],
  tour: ['torre', 'padrao', 'jeronimos', 'maat', 'afonso', 'ccb'],
  boats: [{ a: [-5405, 1450], b: [-8250, 3650], t: .1, v: 6 }, { a: [-9600, 2500], b: [-2600, 2250], t: .3, v: 7 }, { a: [-5380, 1450], b: [-8230, 3700], t: .62, v: 6 }],
  yachts: { x: [-8200, -4400], z: [1980, 3000], lim: [-8800, -4000, 1900, 3200] }, gulls: [-7400, -4850, 1700],
  towers: [[-6036, 1086, .9], [-5690, 506, 1.1]], fado: [],
};
export const PLACES = [CENTRE, BELEM];
const arg = new URLSearchParams(globalThis.location?.search ?? ''), want = globalThis.process?.env?.PLACE ?? arg.get('place') ?? '';
/** Where the link lets the flight begin (at.js), null if it does not say. It also picks the place: ?at=Torre de Belém needs no ?place=belem. */
export const AT = await startAt(arg, Object.fromEntries(PLACES.map((p) => [p.id, p.box])), want, () => import('./streets.js'));
export const PL = PLACES.find((p) => p.id === (AT?.place ?? want)) ?? CENTRE;
