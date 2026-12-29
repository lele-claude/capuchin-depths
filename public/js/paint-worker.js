// Paints animal skins off the main thread.
import { SPECIES } from './species.js?v=ee7fa148a2';
import { paintFish } from './fishgeo.js?v=ee7fa148a2';
onmessage = e => { const i = e.data, o = paintFish(SPECIES[i], i * 13 + 5); postMessage({ i, o }, [o.col.buffer, o.n.buffer]); };
postMessage('up');
