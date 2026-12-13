// The page's side of the animation worker. The body posts its points every
// frame and reads back the latest answer, one frame late, so a slow animation
// never stalls drawing. A worker that stops answering is replaced.
import type { Animation } from '../voice';
import { type BodyMotion, type FromWorker, restingMotion, type ToWorker } from './animation-protocol';

const unresponsiveMs = 400;

export class AnimationHost {
  private worker!: Worker;
  private waitingSince?: number;
  private clock = 0;
  private started = 0;
  /** True while any animation runs, so the body can skip the round trip when idle. */
  active = false;
  /** True while a gesture runs: an animation that is not held. */
  gesturing = false;
  offsets?: Float32Array;
  body: BodyMotion = { ...restingMotion };
  /** Sparks asked for since the last read: [amount, direction]. */
  readonly sparks: [number, number][] = [];

  constructor() {
    this.spawn();
  }

  /** Starts an animation now. Several run at once and add up. */
  start(animation: Animation): void {
    this.active = true;
    if (!animation.hold) this.gesturing = true;
    this.started++;
    this.post({ type: 'start', animation, time: this.clock });
  }

  /** Lets go of held animations by name; "*" means all. */
  release(names: string[]): void {
    if (names.length && this.active) this.post({ type: 'release', names, time: this.clock });
  }

  stop(): void {
    this.post({ type: 'stop' });
    this.settle();
  }

  /** Forgets the animations Claude named, back to the prompt's examples. */
  reset(): void {
    this.post({ type: 'reset' });
    this.settle();
  }

  /** Sends this frame's points, unless the worker is still on the previous one. */
  frame(time: number, points: Float32Array): void {
    this.clock = time;
    if (!this.active) return;
    const now = performance.now();
    if (this.waitingSince !== undefined) {
      if (now - this.waitingSince > unresponsiveMs) {
        console.warn('Animação travou; reiniciando o worker.');
        this.worker.terminate();
        this.settle();
        this.spawn();
      }
      return;
    }
    this.waitingSince = now;
    this.post({ type: 'frame', time, points }, [points.buffer]);
  }

  private settle(): void {
    this.active = false;
    this.gesturing = false;
    this.waitingSince = undefined;
    this.offsets = undefined;
    this.body = { ...restingMotion };
  }

  private spawn(): void {
    this.started = 0;
    this.worker = new Worker('animation-worker.js');
    this.worker.onmessage = (event: MessageEvent<FromWorker>) => {
      const message = event.data;
      if (message.type === 'error') {
        console.warn(`Animação "${message.name}" descartada: ${message.message}`);
        return;
      }
      this.waitingSince = undefined;
      if (!this.active) return;
      this.offsets = message.offsets;
      this.body = message.body;
      this.sparks.push(...message.sparks);
      this.gesturing = message.gestures > 0;
      if (!message.active && message.started === this.started) this.settle();
    };
    this.worker.onerror = event => console.warn('Falha no worker de animação.', event.message);
  }

  private post(message: ToWorker, transfer: Transferable[] = []): void {
    this.worker.postMessage(message, transfer);
  }
}
