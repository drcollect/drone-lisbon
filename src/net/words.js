// Small helpers for what friends.js and games.js write on the screen.
export const touch = matchMedia('(pointer: coarse)').matches;
export const el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
export const far = (m) => (m > 950 ? `${(m / 1000).toFixed(1)} km` : `${Math.max(10, Math.round(m / 10) * 10)} m`);
export const names = (l) => (l.length < 3 ? l.join(' and ') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`);
export const nth = (n) => `${n}${['th', 'st', 'nd', 'rd'][n < 4 ? n : 0]}`;
