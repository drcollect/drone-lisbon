// Belém, the buildings along the river, all made in code from the OSM footprints (data/osm_belem/raw.json), written out as numbers.
// Same rules as ../landmarks.js: models are baked into world orientation (yaw is 0), y = 0 is the ground at `at`, colliders are boxes { x, z, hx, hz, yaw, h } around `at`.
import { torre, TORRE_AT, TORRE_COL } from './river_torre.js';
import { padrao, PADRAO_AT, PADRAO_COL } from './river_padrao.js';
import { maat, tejo, MAAT_AT, MAAT_COL, TEJO_AT, TEJO_COL } from './river_maat.js';
import { farol, luz, combatentes, cordoaria, FAROL_AT, FAROL_COL, LUZ_AT, LUZ_COL, COMB_AT, COMB_COL, CORD_AT, CORD_COL } from './river_rest.js';
import { champalimaud, artepop, CHAMP_AT, CHAMP_COL, ARTE_AT, ARTE_COL } from './river_west.js';
export { torre, padrao, maat, tejo, farol, luz, combatentes, cordoaria, champalimaud, artepop };

const P = (id, name, osm, also, make, at, colliders, say) => ({ id, name, osm, also, make, at, yaw: 0, colliders, far: false, say });
export const RIVER = [
  P('torre', 'Torre de Belém', 'w24341353', ['w118490305', 'w1386962088', 'w1386962089', 'w1386969006', 'w1386969007', 'w1386969008', 'w1466504958', 'w1466520766', 'w1466520767', 'w1466520768', 'r19133567', 'r20078664', 'r20078782', 'r20078783', 'r20078925'], torre, TORRE_AT, TORRE_COL, 'Built around 1515 to guard the river, now it mostly guards the queue'),
  P('padrao', 'Padrão dos Descobrimentos', 'w152327819', ['w259346570'], padrao, PADRAO_AT, PADRAO_COL, 'Built for a fair in 1940, then again in stone in 1960'),
  P('maat', 'MAAT', 'r11381632', ['w834043732'], maat, MAAT_AT, MAAT_COL, 'A museum you can walk over, open since 2016'),
  P('tejo', 'Central Tejo', 'w522306708', ['w245064561', 'w245064562', 'w245064565', 'w245064568', 'w245064569'], tejo, TEJO_AT, TEJO_COL, 'This coal power station once kept the lights of Lisbon on'),
  P('farol', 'Farol de Belém', 'w1143951922', [], farol, FAROL_AT, FAROL_COL, 'A small lighthouse that prefers dry land'),
  P('luz', 'Torre da Estação Fluvial', 'w1454137072', [], luz, LUZ_AT, LUZ_COL, 'Boats across the river leave from the station beside this white tower'),
  P('ultramar', 'Aos Combatentes do Ultramar', 'w664143166', ['w1410434473', 'w1410434474'], combatentes, COMB_AT, COMB_COL, 'For the soldiers of the overseas wars, opened in 1994'),
  P('cordoaria', 'Cordoaria Nacional', 'r3258277', ['w1334311197'], cordoaria, CORD_AT, CORD_COL, 'Ropes need room: this factory from the 1770s is almost 400 m long'),
  P('champalimaud', 'Fundação Champalimaud', 'w155331041', ['r13053122'], champalimaud, CHAMP_AT, CHAMP_COL, 'A research centre by Charles Correa, opened in 2010'),
  P('artepop', 'Museu de Arte Popular', 'r18302021', [], artepop, ARTE_AT, ARTE_COL, 'A pavilion of the 1940 fair that stayed on as a museum in 1948'),
];
