// Runs the animation code Claude writes for the body, away from the page. The
// code only gets numbers in and gives numbers back: this worker has no DOM, and
// the network APIs are removed before any of it is compiled. Code that throws or
// runs too long is dropped; the page restarts the worker if it stops answering.
//
// An animation with `hold` does not end: it rises, then stays at full strength
// with its progress frozen at the end pose, until a moment releases it, a new
// one takes its name, a third one is held, or the body changes form or resets.
import { createNoise3D } from 'simplex-noise';
import { exampleAnimations } from '../animations';
import type { Animation } from '../voice';
import type { BodyMotion, FromWorker, ToWorker } from './animation-protocol';

const send = self.postMessage.bind(self) as (message: FromWorker, transfer?: Transferable[]) => void;
for (const name of ['fetch', 'XMLHttpRequest', 'WebSocket', 'WebTransport', 'EventSource', 'importScripts',
  'indexedDB', 'caches', 'BroadcastChannel', 'Worker', 'SharedWorker', 'navigator', 'RTCPeerConnection']) {
  try {
    Object.defineProperty(self, name, { value: undefined, configurable: false, writable: false });
  } catch {
    // Already absent in this context.
  }
}

const noise = createNoise3D();
const maxCode = 1500;
// Over budget this many frames in a row and the animation is dropped.
const frameBudgetMs = 6;
const strikesAllowed = 3;
const nodeRandom = Float32Array.from({ length: 512 }, () => Math.random());
// Names shadowed inside the compiled code, as a second fence around the globals above.
const shadowed = ['self', 'globalThis', 'postMessage', 'onmessage', 'close', 'Function'];

type PointFn = (p: Point, c: Context, n: typeof noise) => void;
type BodyFn = (b: BodyMotion & { sparks: (amount: number, direction: number) => void }, c: Context, n: typeof noise) => void;
interface Compiled { point?: PointFn; body?: BodyFn }
interface Point { x: number; y: number; z: number; glow: number }
interface Context {
  t: number; k: number; env: number; strength: number; dx: number; dy: number;
  node: number; isEye: boolean; rand: number; first: boolean;
}
interface Running extends Compiled {
  name: string; strength: number; dx: number; dy: number; duration: number; start: number; strikes: number; first: boolean;
  hold: boolean;
  /** When a held animation was let go; it fades out from there. */
  releasedAt?: number;
}

// At most this many held at once; holding another lets go of the oldest.
const maxHeld = 2;
// A released animation fades out in this long.
const releaseSeconds = 0.5;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const smoothstep = (low: number, high: number, value: number) => {
  const t = clamp((value - low) / (high - low), 0, 1);
  return t * t * (3 - 2 * t);
};
function envelope(elapsed: number, duration: number): number {
  const attack = Math.min(0.3, duration * 0.3);
  const release = Math.min(0.5, duration * 0.35);
  return smoothstep(0, attack, elapsed) * (1 - smoothstep(duration - release, duration, elapsed));
}

/** A held animation: rises like any other, stays at 1, and falls once released. */
function heldEnvelope(animation: Running, time: number): number {
  const elapsed = time - animation.start;
  const rise = smoothstep(0, Math.min(0.3, animation.duration * 0.3), elapsed);
  if (animation.releasedAt === undefined) return rise;
  return rise * (1 - smoothstep(0, releaseSeconds, time - animation.releasedAt));
}

/** Lets go of held animations by name; "*" lets go of all of them. */
function release(names: string[], time: number): void {
  const all = names.includes('*');
  for (const animation of running) {
    if (animation.hold && animation.releasedAt === undefined && (all || names.includes(animation.name))) animation.releasedAt = time;
  }
}

function compilePart<T>(code: string, first: string): T | undefined {
  if (!code.trim()) return undefined;
  if (code.length > maxCode) throw new Error(`código com mais de ${maxCode} caracteres`);
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  const fn = new Function(first, 'c', 'noise', ...shadowed, `"use strict";\n${code}`);
  return ((a: unknown, c: unknown, n: unknown) => fn(a, c, n)) as T;
}

function compile(point: string, body: string): Compiled {
  return { point: compilePart<PointFn>(point, 'p'), body: compilePart<BodyFn>(body, 'b') };
}

const library = new Map<string, Compiled>();
function seed(): void {
  library.clear();
  for (const example of exampleAnimations()) {
    try {
      library.set(example.name, compile(example.point, example.body));
    } catch (error) {
      send({ type: 'error', name: example.name, message: String(error) });
    }
  }
}
seed();

let running: Running[] = [];
// How the set of animations changed since the last frame, for the page to smooth the join.
let join: 'start' | 'end' | undefined;
// How many start messages arrived, so the page can tell a stale "nothing running".
let started = 0;

function start(animation: Animation, time: number): void {
  started++;
  const name = String(animation.name || 'sem_nome').slice(0, 60);
  let code: Compiled | undefined;
  try {
    if (animation.point?.trim() || animation.body?.trim()) {
      code = compile(animation.point ?? '', animation.body ?? '');
      library.set(name, code);
    } else {
      code = library.get(name);
      if (!code) throw new Error('animação desconhecida');
    }
  } catch (error) {
    send({ type: 'error', name, message: String(error) });
    return;
  }
  const angle = (Number(animation.direction) || 0) * Math.PI / 180;
  const hold = animation.hold === true;
  join ??= 'start';
  if (hold) {
    // A held name is unique, and only the newest two stay held.
    release([name], time);
    const held = running.filter(other => other.hold && other.releasedAt === undefined);
    if (held.length >= maxHeld) held[0].releasedAt = time;
  }
  running.push({
    hold,
    ...code,
    name,
    strength: clamp(Number(animation.strength) || 0, -1, 1),
    duration: clamp(Number(animation.duration) || 1, 0.2, 8),
    dx: Math.sin(angle),
    dy: -Math.cos(angle),
    start: time,
    strikes: 0,
    first: true,
  });
}

function frame(time: number, points: Float32Array): void {
  const count = points.length / 4;
  const offsets = new Float32Array(count * 3);
  const sparks: [number, number][] = [];
  const motion: BodyMotion = { x: 0, y: 0, yaw: 0, roll: 0, scale: 1, glow: 1, eyeLeft: 1, eyeRight: 1, ring: 0, ringTilt: 15 };
  const b = Object.assign(motion, { sparks: (amount: number, direction: number) => {
    if (sparks.length < 4) sparks.push([clamp(Number(amount) || 0, 0, 1), Number(direction) || 0]);
  } });
  for (let i = 0; i < count; i++) offsets[i * 3 + 2] = 1;
  const point: Point = { x: 0, y: 0, z: 0, glow: 1 };

  const before = running.length;
  running = running.filter(animation => {
    const elapsed = time - animation.start;
    if (animation.hold ? animation.releasedAt !== undefined && time - animation.releasedAt >= releaseSeconds : elapsed >= animation.duration) return false;
    const c: Context = {
      t: elapsed,
      k: Math.min(1, elapsed / animation.duration),
      env: animation.hold ? heldEnvelope(animation, time) : envelope(elapsed, animation.duration),
      strength: animation.strength, dx: animation.dx, dy: animation.dy,
      node: -1, isEye: false, rand: 0, first: animation.first,
    };
    animation.first = false;
    const began = performance.now();
    try {
      animation.body?.(b, c, noise);
      if (animation.point) {
        for (let i = 0; i < count; i++) {
          const node = points[i * 4 + 3];
          const x = points[i * 4] + offsets[i * 3];
          const y = points[i * 4 + 1] + offsets[i * 3 + 1];
          point.x = x;
          point.y = y;
          point.z = points[i * 4 + 2];
          point.glow = 1;
          c.node = node;
          c.isEye = node < 0;
          c.rand = node < 0 ? 0.5 : nodeRandom[node % nodeRandom.length];
          animation.point(point, c, noise);
          if (Number.isFinite(point.x) && Number.isFinite(point.y)) {
            offsets[i * 3] += clamp(point.x, -3, 3) - x;
            offsets[i * 3 + 1] += clamp(point.y, -3, 3) - y;
          }
          if (Number.isFinite(point.glow)) offsets[i * 3 + 2] *= clamp(point.glow, 0, 3);
        }
      }
    } catch (error) {
      send({ type: 'error', name: animation.name, message: String(error) });
      return false;
    }
    animation.strikes = performance.now() - began > frameBudgetMs ? animation.strikes + 1 : 0;
    if (animation.strikes >= strikesAllowed) {
      send({ type: 'error', name: animation.name, message: 'lenta demais' });
      return false;
    }
    return true;
  });

  if (running.length < before) join = 'end';

  // Keep the motion sane whatever the code wrote.
  const sane = (value: number, low: number, high: number, fallback: number) =>
    Number.isFinite(value) ? clamp(value, low, high) : fallback;
  const body: BodyMotion = {
    x: sane(motion.x, -150, 150, 0), y: sane(motion.y, -150, 150, 0),
    yaw: sane(motion.yaw, -60, 60, 0), roll: sane(motion.roll, -3.2, 3.2, 0),
    scale: sane(motion.scale, 0.2, 2.5, 1), glow: sane(motion.glow, 0, 3, 1),
    eyeLeft: sane(motion.eyeLeft, 0, 1, 1), eyeRight: sane(motion.eyeRight, 0, 1, 1),
    ring: sane(motion.ring, 0, 1, 0), ringTilt: sane(motion.ringTilt, -360, 360, 15),
  };
  const gestures = running.filter(animation => !animation.hold).length;
  send({ type: 'frame', offsets, body, sparks, active: running.length, gestures, started, join }, [offsets.buffer]);
  join = undefined;
}

self.onmessage = (event: MessageEvent<ToWorker>) => {
  const message = event.data;
  if (message.type === 'start') start(message.animation, message.time);
  else if (message.type === 'release') release(message.names, message.time);
  else if (message.type === 'stop') {
    running = [];
    join = 'end';
  } else if (message.type === 'reset') {
    running = [];
    join = 'end';
    seed();
  } else if (message.type === 'learn') {
    for (const known of message.animations) {
      try {
        library.set(String(known.name).slice(0, 60), compile(known.point ?? '', known.body ?? ''));
      } catch (error) {
        send({ type: 'error', name: known.name, message: String(error) });
      }
    }
  } else if (message.type === 'frame') frame(message.time, message.points);
};
