// Paints animal skins off the main thread.
import { SPECIES } from './species.js?v=31a7ab33c5';
import { paintFish } from './fishgeo.js?v=31a7ab33c5';
onmessage = e => { const i = e.data, o = paintFish(SPECIES[i], i * 13 + 5); postMessage({ i, o }, [o.col.buffer, o.n.buffer]); };
postMessage('up');
