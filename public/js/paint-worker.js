// Paints animal skins off the main thread.
import { SPECIES } from './species.js?v=0334a2ba81';
import { paintFish } from './fishgeo.js?v=0334a2ba81';
onmessage = e => { const i = e.data, o = paintFish(SPECIES[i], i * 13 + 5); postMessage({ i, o }, [o.col.buffer, o.n.buffer]); };
postMessage('up');
