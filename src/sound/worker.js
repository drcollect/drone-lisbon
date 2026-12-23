// Works out all sounds away from the picture, so no frame waits for them.
import { SOUNDS, make, echo, SR } from './synth.js';
onmessage = ({ data: sr }) => { const e = echo(sr); postMessage({ name: 'echo', data: e, sr }, e.map((x) => x.buffer)); for (const name in SOUNDS) { const x = make(name); postMessage({ name, data: [x], sr: SR }, [x.buffer]); } postMessage({ name: null }); };
