// Belém's landmarks: the monastery and the town (town.js), the tower and the riverside (river.js). pipeline/1_layers.py reads osm and also from here and leaves those houses out.
import { TOWN } from './town.js'; import { RIVER } from './river.js';
export const BELEM = [...TOWN, ...RIVER];
