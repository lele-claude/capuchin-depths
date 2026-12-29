// Paints animal skins off the main thread.
import { SPECIES } from './species.js?v=1a0b5d5c42';
import { paintFish } from './fishgeo.js?v=1a0b5d5c42';
onmessage = e => { const i = e.data, o = paintFish(SPECIES[i], i * 13 + 5); postMessage({ i, o }, [o.col.buffer, o.n.buffer]); };
postMessage('up');
