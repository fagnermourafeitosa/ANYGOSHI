// Plays synthesized speech and reports its loudness every frame, for lip sync.

/**
 * Resolves when playback ends. Every frame, `onFrame` gets the loudness (RMS)
 * and how much has played (0–1); at the end, undefined and 1.
 */
export async function playSpeech(
  wav: Uint8Array<ArrayBuffer>,
  signal: AbortSignal,
  rate: number,
  onFrame: (level: number | undefined, progress: number) => void,
): Promise<void> {
  const context = new AudioContext();
  try {
    const audio = await context.decodeAudioData(wav.buffer.slice(wav.byteOffset, wav.byteOffset + wav.byteLength));
    if (signal.aborted) return;
    // Track voiced time rather than wall time so a breath does not advance a gesture.
    const pcm = audio.getChannelData(0);
    const step = Math.round(audio.sampleRate * 0.02);
    const timeline = [0];
    for (let start = 0; start < pcm.length; start += step) {
      let peak = 0;
      for (let i = start; i < Math.min(start + step, pcm.length); i++) peak = Math.max(peak, Math.abs(pcm[i]));
      timeline.push(timeline.at(-1)! + (peak > 0.012 ? 1 : 0.08));
    }
    const source = context.createBufferSource();
    source.buffer = audio;
    source.playbackRate.value = rate;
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
      const progress = Math.min(1, (context.currentTime - startedAt) * rate / audio.duration);
      onFrame(Math.sqrt(energy / samples.length), timeline[Math.floor(progress * (timeline.length - 1))] / timeline.at(-1)!);
      requestAnimationFrame(measure);
    }

    await new Promise<void>(resolve => {
      const stop = () => source.stop();
      signal.addEventListener('abort', stop, { once: true });
      source.onended = () => { signal.removeEventListener('abort', stop); resolve(); };
      source.start();
      startedAt = context.currentTime;
      measure();
    });
    playing = false;
  } finally {
    if (!signal.aborted) onFrame(undefined, 1);
    await context.close();
  }
}
