class MicrophoneCapture extends AudioWorkletProcessor {
  frame = new Float32Array(1024);
  offset = 0;

  process(inputs) {
    const samples = inputs[0]?.[0];
    if (!samples) return true;

    let read = 0;
    while (read < samples.length) {
      const length = Math.min(samples.length - read, this.frame.length - this.offset);
      this.frame.set(samples.subarray(read, read + length), this.offset);
      this.offset += length;
      read += length;
      if (this.offset === this.frame.length) {
        this.port.postMessage(this.frame, [this.frame.buffer]);
        this.frame = new Float32Array(1024);
        this.offset = 0;
      }
    }
    return true;
  }
}

registerProcessor('anygoshi-microphone', MicrophoneCapture);
