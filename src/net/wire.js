// What travels between the games and the room server (rooms/worker.js). Both sides use this file.
// Rare things are JSON: { k: kind, … }. A position is 30 bytes, sent ten times a second while the drone moves.
export const VERSION = 1, MAX = 8, NAME = 12, POSE = 30, ID = /^[a-z2-9]{10}$/;
/** One hour of the day goes by in two minutes, for everybody in a room alike. */
export const RATE = 1 / 120;
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789';
/** A room that nobody can guess: 10 letters, 31 to choose from each time. */
export const newRoom = () => { let s = ''; while (s.length < 10) for (const b of crypto.getRandomValues(new Uint8Array(16))) if (b < 248 && s.length < 10) s += LETTERS[b % 31]; return s; };
/** A name as others may see it: letters, numbers and signs, nothing invisible, nothing that turns the text round. Empty if nothing is left. */
export const cleanName = (s) => { const t = [...String(s ?? '').normalize('NFC').replace(/\p{M}{3,}/gu, '').replace(/[\p{C}\p{Z}\s]+/gu, ' ').trim()].slice(0, NAME).join('').trim(); return /[\p{L}\p{N}]/u.test(t) ? t : ''; };
export const FLAG = { landed: 1, crash: 2, away: 4, ride: 8 };
const A8 = 127 / Math.PI, A16 = 32767 / Math.PI, turn = (a) => Math.atan2(Math.sin(a), Math.cos(a)), short = (v) => Math.max(-32767, Math.min(32767, Math.round(v)));
/** p: { t (ms of the sender's own clock), x, y, z, yaw, pitch, roll, vx, vy, vz, flags, cut }. cut counts jumps: between two of them nothing is drawn in between. */
export function pack(p) {
  const v = new DataView(new ArrayBuffer(POSE)); v.setUint8(0, 1); v.setUint8(1, p.flags); v.setUint8(2, p.cut & 255); v.setInt8(3, Math.round(turn(p.pitch) * A8)); v.setInt8(4, Math.round(turn(p.roll) * A8)); v.setUint8(5, 0); v.setInt16(6, Math.round(turn(p.yaw) * A16)); v.setUint32(8, p.t >>> 0);
  v.setInt32(12, Math.round(p.x * 1000)); v.setInt32(16, Math.round(p.y * 1000)); v.setInt32(20, Math.round(p.z * 1000)); v.setInt16(24, short(p.vx * 100)); v.setInt16(26, short(p.vy * 100)); v.setInt16(28, short(p.vz * 100)); return v.buffer;
}
/** The first byte says whose it is: 16 and the number of the player. */
export function unpack(b) {
  const v = new DataView(b); return { n: v.getUint8(0) - 16, flags: v.getUint8(1), cut: v.getUint8(2), pitch: v.getInt8(3) / A8, roll: v.getInt8(4) / A8, yaw: v.getInt16(6) / A16, t: v.getUint32(8), x: v.getInt32(12) / 1000, y: v.getInt32(16) / 1000, z: v.getInt32(20) / 1000, vx: v.getInt16(24) / 100, vy: v.getInt16(26) / 100, vz: v.getInt16(28) / 100 };
}
