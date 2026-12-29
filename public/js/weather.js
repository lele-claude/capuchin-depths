// Time of day and storms. Everything comes from the clock, so every player sees the same sky without being told.
import { smooth } from './util.js?v=3517b3ef5c';
const DAY = 16 * 60e3, SLOT = 7 * 60e3, h = n => { let x = Math.imul(n ^ n >>> 15, 0x2c1b3c6d); x = Math.imul(x ^ x >>> 12, 0x297a2d39); return ((x ^ x >>> 15) >>> 0) / 4294967296; };
export const force = { day: null, storm: null, tsu: null }; // for testing
export function weather(now = Date.now()) {
  const s = Math.sin(now / DAY * 6.28319), k = Math.floor(now / SLOT), x = now % SLOT / SLOT; let storm = h(k) < .34 ? smooth(.03, .2, x) * smooth(.97, .8, x) : 0, day = smooth(-.2, .22, s), dusk = Math.exp(-(((s - .02) / .17) ** 2));
  if (force.day !== null) { day = force.day; dusk = 0; } if (force.storm !== null) storm = force.storm;
  // once in a long while, the sea draws back: roughly one 9-minute stretch in 40
  const q = Math.floor(now / 54e4), ts = force.tsu !== null ? (now - force.tsu) / 1000 : h(q + 4242) < .025 ? now % 54e4 / 1000 - 60 - h(q + 17) * 300 : -1, tsu = ts >= 0 && ts < 66 ? { t: ts, id: force.tsu ?? q } : null; if (tsu) storm = Math.max(storm, .55 * smooth(3, 14, ts) * smooth(66, 54, ts));
  const c = Math.floor(now / 8000), at = h(c + 77) * 6500, dt = (now % 8000 - at) / 1000, bolt = storm > .45 && h(c + 991) < .75, flash = bolt && dt > 0 ? Math.max(Math.exp(-dt * 11), dt > .16 ? .8 * Math.exp(-(dt - .16) * 7) : 0) : 0;
  return { day, dusk, storm, flash, bolt: bolt && dt > 0 ? c : 0, far: h(c + 5), night: 1 - day, tsu };
}
