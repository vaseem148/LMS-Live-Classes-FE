// Takes the sound of the microphone in pieces of twenty milliseconds, and says when each of them ended.
const LONG = 960;

class Ear extends AudioWorkletProcessor {
  #piece = new Float32Array(LONG);
  #full = 0;

  process([input]) {
    const sound = input[0];
    if (!sound) return true;
    for (let from = 0; from < sound.length;) {
      const part = sound.subarray(from, from + LONG - this.#full);
      this.#piece.set(part, this.#full);
      this.#full += part.length;
      from += part.length;
      if (this.#full === LONG) {
        this.port.postMessage({ sound: this.#piece, at: currentTime + from / sampleRate }, [this.#piece.buffer]);
        this.#piece = new Float32Array(LONG);
        this.#full = 0;
      }
    }
    return true;
  }
}
registerProcessor('ear', Ear);
