// Local metric frame around Praça do Comércio. The Python pipeline uses the same constants.
export const ORIGIN = [-9.13655, 38.70755];
const f = (ORIGIN[1] * Math.PI) / 180;
export const KX = 111412.84 * Math.cos(f) - 93.5 * Math.cos(3 * f);
export const KZ = 111132.954 - 559.822 * Math.cos(2 * f) + 1.175 * Math.cos(4 * f);
/** lon/lat to local metres: x east, z south. */
export const toLocal = (lon, lat) => ({ x: (lon - ORIGIN[0]) * KX, z: -(lat - ORIGIN[1]) * KZ });
export const toLonLat = (x, z) => [x / KX + ORIGIN[0], -z / KZ + ORIGIN[1]];
