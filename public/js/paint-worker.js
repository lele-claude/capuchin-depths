// Paints animal skins off the main thread.
import { SPECIES } from './species.js?v=7dac30d8f9';
import { paintFish } from './fishgeo.js?v=7dac30d8f9';
onmessage = e => { const i = e.data, o = paintFish(SPECIES[i], i * 13 + 5); postMessage({ i, o }, [o.col.buffer, o.n.buffer]); };
postMessage('up');
