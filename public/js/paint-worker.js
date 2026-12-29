// Paints animal skins off the main thread.
import { SPECIES } from './species.js?v=3517b3ef5c';
import { paintFish } from './fishgeo.js?v=3517b3ef5c';
onmessage = e => { const i = e.data, o = paintFish(SPECIES[i], i * 13 + 5); postMessage({ i, o }, [o.col.buffer, o.n.buffer]); };
postMessage('up');
