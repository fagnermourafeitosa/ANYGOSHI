// Plays synthesized speech and reports its loudness every frame, for lip sync.

/**
 * Resolves when playback ends. Every frame, `onFrame` gets the loudness (RMS)
 * and how much has played (0–1); at the end, undefined and 1.
 */
export async function playSpeech(
  wav: Uint8Array<ArrayBuffer>,
  onFrame: (level: number | undefined, progress: number) => void,
): Promise<void> {
  const context = new AudioContext();
  try {
    const audio = await context.decodeAudioData(wav.buffer.slice(wav.byteOffset, wav.byteOffset + wav.byteLength));
    const source = context.createBufferSource();
    source.buffer = audio;
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    source.connect(analyser);
    analyser.connect(context.destination);

    const samples = new Float32Array(analyser.fftSize);
    let playing = true;
    let startedAt = 0;
    function measure(): void {
      if (!playing) return;
      analyser.getFloatTimeDomainData(samples);
      let energy = 0;
      for (const sample of samples) energy += sample * sample;
      const progress = Math.min(1, (context.currentTime - startedAt) / audio.duration);
      onFrame(Math.sqrt(energy / samples.length), progress);
      requestAnimationFrame(measure);
    }

    await new Promise<void>(resolve => {
      source.onended = () => resolve();
      source.start();
      startedAt = context.currentTime;
      measure();
    });
    playing = false;
  } finally {
    onFrame(undefined, 1);
    await context.close();
  }
}
