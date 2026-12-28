// Reading time of Korean on a phone: one glance plus about 11 characters a second (spaces not counted).
const plain = (s) => String(s || '').replaceAll('**', '').replace(/\s+/g, '');
export const chars = (s) => plain(s).length;
export const read = (s, { min = 1.15, base = 0.55, cps = 11 } = {}) => Math.max(min, base + chars(s) / cps);
export const r2 = (x) => Math.round(x * 30) / 30; // times sit on frames
