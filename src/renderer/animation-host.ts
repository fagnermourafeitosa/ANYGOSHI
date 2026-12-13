// The page's side of the animation worker. The body posts its points every
// frame and reads back the latest answer, one frame late, so a slow animation
// never stalls drawing. A worker that stops answering is replaced. What the
// body shows goes through a blend that smooths every join (animation-blend.ts).
import type { Animation, KnownAnimation } from '../voice';
import { Blend } from './animation-blend';
import { type BodyMotion, type FromWorker, restingMotion, type ToWorker } from './animation-protocol';

const unresponsiveMs = 400;
const motionKeys = Object.keys(restingMotion) as (keyof BodyMotion)[];

export class AnimationHost {
  private worker!: Worker;
  private waitingSince?: number;
  private clock = 0;
  private started = 0;
  /** True while any animation runs, so the body can skip the round trip when idle. */
  active = false;
  /** True while a gesture runs: an animation that is not held. */
  gesturing = false;
  /** Per point: x and y offsets and a glow multiplier, smoothed; undefined when all is at rest. */
  offsets?: Float32Array;
  body: BodyMotion = { ...restingMotion };
  // The worker's latest answer, before smoothing, and how its animations changed since.
  private raw?: Float32Array;
  private rawBody: BodyMotion = { ...restingMotion };
  private join?: 'start' | 'end';
  private offsetBlend?: Blend;
  private readonly bodyBlend = new Blend(Float32Array.from(motionKeys, key => restingMotion[key]));
  private bodyValues = new Float32Array(motionKeys.length);
  /** Sparks asked for since the last read: [amount, direction]. */
  readonly sparks: [number, number][] = [];

  // Animations from earlier conversations: taught again after a reset or a new worker.
  private known: KnownAnimation[] = [];

  constructor() {
    this.spawn();
  }

  /** Teaches the worker animations from earlier conversations, to reuse by name. */
  learn(animations: KnownAnimation[]): void {
    this.known = animations;
    this.post({ type: 'learn', animations });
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
    if (this.known.length) this.post({ type: 'learn', animations: this.known });
    this.settle();
  }

  /** Smooths what the body shows, then sends this frame's points unless the worker is still on the previous one. */
  frame(time: number, points: Float32Array): void {
    const dt = Math.min(0.1, time - this.clock);
    this.clock = time;
    this.blend(dt, points.length / 4);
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
    // The body does not snap back: the blend carries it to rest.
    this.raw = undefined;
    this.rawBody = { ...restingMotion };
    this.join = 'end';
  }

  /** Moves what the body shows toward the worker's answer, smoothing any join. */
  private blend(dt: number, count: number): void {
    if (dt <= 0) return;
    const size = count * 3;
    if (this.offsetBlend?.output.length !== size) {
      this.offsetBlend = new Blend(Float32Array.from({ length: size }, (_, i) => (i % 3 === 2 ? 1 : 0)));
    }
    const join = this.join;
    this.join = undefined;
    const idle = !this.active && !this.offsetBlend.moving && !this.bodyBlend.moving && !join;
    if (idle) {
      this.offsets = undefined;
      this.body = { ...restingMotion };
      return;
    }
    this.offsetBlend.step(this.raw?.length === size ? this.raw : undefined, join, dt);
    motionKeys.forEach((key, i) => { this.bodyValues[i] = this.rawBody[key]; });
    this.bodyBlend.step(this.bodyValues, join, dt);
    this.offsets = this.offsetBlend.output;
    const body = { ...restingMotion };
    motionKeys.forEach((key, i) => { body[key] = this.bodyBlend.output[i]; });
    this.body = body;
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
      this.raw = message.offsets;
      this.rawBody = message.body;
      if (message.join) this.join = this.join === 'end' || message.join === 'end' ? 'end' : 'start';
      this.sparks.push(...message.sparks);
      this.gesturing = message.gestures > 0;
      if (!message.active && message.started === this.started) this.settle();
    };
    this.worker.onerror = event => console.warn('Falha no worker de animação.', event.message);
    if (this.known?.length) this.post({ type: 'learn', animations: this.known });
  }

  private post(message: ToWorker, transfer: Transferable[] = []): void {
    this.worker.postMessage(message, transfer);
  }
}
