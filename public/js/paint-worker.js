// Paints animal skins off the main thread.
import { SPECIES } from './species.js?v=7ce0ea55ec';
import { paintFish } from './fishgeo.js?v=7ce0ea55ec';
onmessage = e => { const i = e.data, o = paintFish(SPECIES[i], i * 13 + 5); postMessage({ i, o }, [o.col.buffer, o.n.buffer]); };
postMessage('up');
