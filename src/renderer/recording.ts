import { maxRecordingSeconds, sampleRate } from '../voice';

export class SpeechPause {
  private elapsed = 0;
  private voiceRun = 0;
  private firstVoice = 0;
  private lastVoice = 0;
  private noise = 0.003;
  heardVoice = false;

  get speakingDuration(): number {
    return this.lastVoice - this.firstVoice;
  }

  add(samples: Float32Array): boolean {
    const dt = samples.length / sampleRate;
    this.elapsed += dt;
    let energy = 0;
    for (const sample of samples) energy += sample * sample;
    const level = Math.sqrt(energy / samples.length);
    if (level > Math.max(0.01, this.noise * 3)) {
      this.voiceRun += dt;
      if (!this.heardVoice && this.voiceRun >= 0.12) {
        this.heardVoice = true;
        this.firstVoice = this.elapsed - this.voiceRun;
      }
      if (this.heardVoice) this.lastVoice = this.elapsed;
    } else {
      this.voiceRun = 0;
      this.noise += (Math.min(level, 0.008) - this.noise) * 0.05;
    }

    if (this.elapsed >= maxRecordingSeconds) return true;
    return this.heardVoice ? this.elapsed - this.lastVoice >= 1.1 : this.elapsed >= 8;
  }
}

function toWav(chunks: Float32Array[]): ArrayBuffer {
  const samples = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const data = new ArrayBuffer(44 + samples * 2);
  const view = new DataView(data);
  for (const [offset, marker] of [[0, 'RIFF'], [8, 'WAVEfmt '], [36, 'data']] as const) {
    for (let i = 0; i < marker.length; i++) view.setUint8(offset + i, marker.charCodeAt(i));
  }
  view.setUint32(4, data.byteLength - 8, true);
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  view.setUint32(40, samples * 2, true);
  let offset = 44;
  for (const chunk of chunks) {
    for (const sample of chunk) {
      view.setInt16(offset, Math.max(-1, Math.min(1, sample)) * 32767, true);
      offset += 2;
    }
  }
  return data;
}

export async function listenUntilPause(onListening: () => void): Promise<{ wav: ArrayBuffer; elapsed: number } | undefined> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
  });
  let context: AudioContext | undefined;
  try {
    context = new AudioContext({ sampleRate });
    await context.audioWorklet.addModule(new URL('./mic-worklet.js', document.baseURI));
    const capture = new AudioWorkletNode(context, 'anygoshi-microphone');
    const microphone = context.createMediaStreamSource(stream);
    microphone.connect(capture);
    capture.connect(context.destination);
    await context.resume();

    const pause = new SpeechPause();
    const chunks: Float32Array[] = [];
    onListening();
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => finish(), (maxRecordingSeconds + 1) * 1000);
      function finish(error?: Error): void {
        window.clearTimeout(timeout);
        capture.port.onmessage = null;
        if (error) reject(error);
        else resolve();
      }
      for (const track of stream.getTracks()) {
        track.addEventListener('ended', () => finish(new Error('O microfone desconectou.')), { once: true });
      }
      capture.onprocessorerror = () => finish(new Error('Falha na captura de voz.'));
      capture.port.onmessage = ({ data }: MessageEvent<Float32Array>) => {
        chunks.push(data);
        if (pause.add(data)) finish();
      };
    });
    if (!pause.heardVoice) return undefined;
    return { wav: toWav(chunks), elapsed: pause.speakingDuration };
  } finally {
    for (const track of stream.getTracks()) track.stop();
    await context?.close();
  }
}
