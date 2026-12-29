// Paints animal skins off the main thread.
import { SPECIES } from './species.js?v=f11b4e5206';
import { paintFish } from './fishgeo.js?v=f11b4e5206';
onmessage = e => { const i = e.data, o = paintFish(SPECIES[i], i * 13 + 5); postMessage({ i, o }, [o.col.buffer, o.n.buffer]); };
postMessage('up');
