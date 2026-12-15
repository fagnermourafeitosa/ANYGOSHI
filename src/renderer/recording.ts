import { maxRecordingSeconds, sampleRate } from '../voice';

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

// How the listener cuts what the person says into separate utterances.
const chunkSeconds = 1024 / sampleRate;
// Voice must last this long to count, so clicks and coughs are ignored.
const voiceToStart = 0.09;
// Audio kept from just before the voice started, so the first syllable is not cut.
const preRollSeconds = 0.4;
// A pause this long ends the utterance. A short command ends fast; once the
// person has spoken for a while, a hesitation mid-sentence must not split the
// request into two turns (two Claude calls, the first on half a sentence).
const pauseToEnd = 0.85;
const longPauseToEnd = 1.4;
const longSpeechSeconds = 1.2;
// Silence kept after the last word.
const tailSeconds = 0.45;
// Shorter than this in total voice and it was not speech.
const minVoiceSeconds = 0.15;

type ListenerEvents = {
  /** Someone started speaking: an utterance is being recorded. */
  onSpeechStart(): void;
  /** Loudness of each chunk while an utterance is being recorded. */
  onLevel(level: number): void;
  /** An utterance ended with a pause: a 16 kHz mono WAV. */
  onUtterance(wav: ArrayBuffer): void;
  /** Speech was too short to send. */
  onDiscard(): void;
};

/**
 * Listens to the microphone all the time and cuts it into utterances: recording
 * starts when the person speaks and ends after a brief pause. While held,
 * it hears nothing, so a turn never overlaps the next one and Anygoshi never
 * hears its own voice.
 */
export class VoiceListener {
  private stream?: MediaStream;
  private context?: AudioContext;
  private held = false;
  private generation = 0;
  private noise = 0.003;
  private voiceRun = 0;
  private preRoll: Float32Array[] = [];
  private recording?: { chunks: Float32Array[]; elapsed: number; lastVoice: number; voiced: number };

  constructor(private readonly events: ListenerEvents) {}

  get running(): boolean {
    return this.stream !== undefined;
  }

  /** Opens the microphone. Rejects when it cannot be opened. */
  async start(): Promise<void> {
    if (this.stream) return;
    const generation = ++this.generation;
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
    });
    const context = new AudioContext({ sampleRate });
    try {
      await context.audioWorklet.addModule(new URL('./mic-worklet.js', document.baseURI));
      const capture = new AudioWorkletNode(context, 'anygoshi-microphone');
      context.createMediaStreamSource(stream).connect(capture);
      capture.connect(context.destination);
      capture.port.onmessage = ({ data }: MessageEvent<Float32Array>) => { if (generation === this.generation) this.add(data); };
      await context.resume();
    } catch (error) {
      for (const track of stream.getTracks()) track.stop();
      await context.close();
      throw error;
    }
    if (generation !== this.generation) {
      for (const track of stream.getTracks()) track.stop();
      await context.close();
      return;
    }
    this.stream = stream;
    this.context = context;
    this.reset();
  }

  /** Closes the microphone, dropping anything half recorded. */
  async stop(): Promise<void> {
    this.generation++;
    const { stream, context } = this;
    this.stream = undefined;
    this.context = undefined;
    this.reset();
    for (const track of stream?.getTracks() ?? []) track.stop();
    await context?.close();
  }

  /** Stops hearing until `release`, dropping anything half recorded. */
  hold(): void {
    this.held = true;
    this.reset();
  }

  release(): void {
    this.held = false;
    this.reset();
  }

  private reset(): void {
    this.voiceRun = 0;
    this.preRoll = [];
    this.recording = undefined;
  }

  private add(samples: Float32Array): void {
    if (this.held) return;
    let energy = 0;
    for (const sample of samples) energy += sample * sample;
    const level = Math.sqrt(energy / samples.length);
    const voiced = level > Math.max(0.006, this.noise * 2.6);
    if (!voiced) this.noise += (Math.min(level, 0.008) - this.noise) * 0.05;

    const recording = this.recording;
    if (!recording) {
      this.preRoll.push(samples);
      if (this.preRoll.length > Math.ceil(preRollSeconds / chunkSeconds)) this.preRoll.shift();
      this.voiceRun = voiced ? this.voiceRun + chunkSeconds : 0;
      if (this.voiceRun >= voiceToStart) {
        const chunks = this.preRoll;
        const elapsed = chunks.length * chunkSeconds;
        this.recording = { chunks, elapsed, lastVoice: elapsed, voiced: this.voiceRun };
        this.preRoll = [];
        this.events.onSpeechStart();
      }
      return;
    }

    recording.chunks.push(samples);
    recording.elapsed += chunkSeconds;
    if (voiced) {
      recording.lastVoice = recording.elapsed;
      recording.voiced += chunkSeconds;
    }
    this.events.onLevel(level);
    const pause = recording.voiced < longSpeechSeconds ? pauseToEnd : longPauseToEnd;
    const paused = recording.elapsed - recording.lastVoice >= pause;
    if (!paused && recording.elapsed < maxRecordingSeconds) return;

    this.reset();
    if (recording.voiced < minVoiceSeconds) {
      this.events.onDiscard();
      return;
    }
    // Keep only a short silence after the last word.
    const keep = Math.ceil((recording.lastVoice + tailSeconds) / chunkSeconds);
    this.events.onUtterance(toWav(recording.chunks.slice(0, keep)));
  }
}
