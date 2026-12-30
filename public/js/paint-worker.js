// Paints animal skins off the main thread.
import { SPECIES } from './species.js?v=4b33f8218e';
import { paintFish } from './fishgeo.js?v=4b33f8218e';
onmessage = e => { const i = e.data, o = paintFish(SPECIES[i], i * 13 + 5); postMessage({ i, o }, [o.col.buffer, o.n.buffer]); };
postMessage('up');
