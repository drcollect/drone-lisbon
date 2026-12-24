// The address of the room server (rooms/worker.js). Empty: there is none, and the game shows nothing of flying together.
const LIVE = 'wss://drone-lisbon-rooms.drcollect.workers.dev', host = globalThis.location?.hostname ?? '';
export const ROOMS = /^(localhost|127\.0\.0\.1)$/.test(host) ? `ws://${host}:5340` : LIVE;
