// Turns the microphone into 50 ms pieces of 16 kHz sound.
class Mic extends AudioWorkletProcessor {
  constructor() { super(); this.step = sampleRate / 16000; this.sum = 0; this.n = 0; this.pos = 0; this.out = new Float32Array(800); this.i = 0; }
  process(inputs) { const x = inputs[0]?.[0]; if (x) for (let k = 0; k < x.length; k++) { this.sum += x[k]; this.n++; if (++this.pos >= this.step) { this.pos -= this.step; this.out[this.i++] = this.sum / this.n; this.sum = this.n = 0; if (this.i === 800) { this.port.postMessage(this.out.slice()); this.i = 0; } } } return true; }
}
registerProcessor('mic', Mic);
