// Paints animal skins off the main thread.
import { SPECIES } from './species.js?v=f0027f158d';
import { paintFish } from './fishgeo.js?v=f0027f158d';
onmessage = e => { const i = e.data, o = paintFish(SPECIES[i], i * 13 + 5); postMessage({ i, o }, [o.col.buffer, o.n.buffer]); };
postMessage('up');
