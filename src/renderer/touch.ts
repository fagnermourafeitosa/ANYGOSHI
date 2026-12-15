// The eyes notice first. A tap gets a startled bounce, a slow rub earns trust.
// All distances are in body radii, independent of window zoom.
import type { Pointer } from './particles/presence';
import type { Posture } from '../voice';
import { clamp } from './idle/action';

export class Touch {
  private last?: Pointer;
  private changed = -Infinity;
  private touched = -Infinity;
  private released = -Infinity;
  private rubbing = 0;
  private movedAt = 0;
  private warmth = 0;
  private holding = false;
  private side = 1;
  private affection = 0;
  private lastPet = -Infinity;
  get down(): boolean { return this.holding; }
  get startSide(): number { return this.side; }
  gaze?: Pointer;
  posture: Partial<Posture> = {};
  contact = false;
  reward = false;

  step(dt: number, time: number, pointer: Pointer | undefined, x: number, y: number, radius: number, enabled: boolean, close: number): void {
    const distance = pointer && this.last ? Math.hypot(pointer.x - this.last.x, pointer.y - this.last.y) / radius : 0;
    if (pointer && (!this.last || distance > 0.006 || pointer.pressed !== this.last.pressed)) this.changed = time;
    const near = pointer && Math.hypot(pointer.x - x, pointer.y - y) < radius * 1.15;
    const down = Boolean(enabled && near && pointer?.pressed);
    this.contact = down && !this.holding;
    this.reward = false;
    if (this.contact) {
      this.touched = time;
      this.side = pointer!.x < x ? -1 : 1;
      this.rubbing = 0;
      this.movedAt = time;
    } else if (down) {
      // Input arrives less often than physics substeps, especially on slow displays.
      if (distance > 0) {
        this.rubbing += Math.min(distance, 0.22, (time - this.movedAt) * 3);
        this.movedAt = time;
      }
      if (this.rubbing > 0.65 && this.lastPet < this.touched) {
        this.reward = time - this.lastPet > 2;
        this.lastPet = time;
        this.affection = Math.min(1, this.affection + 0.35);
      }
    }
    if (!down && this.holding) this.released = time;
    this.holding = down;
    this.last = pointer;
    this.gaze = down || time - this.changed < 1.55 ? pointer : undefined;
    this.affection *= Math.exp(-dt / 24);
    const target = down ? clamp((time - this.touched - 0.15) * 0.65 + this.rubbing * 0.68) : 0;
    this.warmth += (target - this.warmth) * (1 - Math.exp(-dt / (down ? 0.16 : 0.62)));
    this.posture = {};
    if (!enabled) {
      this.warmth = 0;
      this.touched = this.released = -Infinity;
      return;
    }
    const age = time - this.touched;
    const tap = Math.sin(Math.PI * clamp(age / 0.36));
    const bounce = Math.sin(Math.PI * clamp((age - 0.18) / 0.53));
    const linger = Math.exp(-Math.max(0, time - this.released) / 1.8);
    const smile = this.warmth * (0.88 + 0.12 * close);
    const lean = pointer && down ? clamp((pointer.x - x) / radius, -1, 1) : this.side * 0.25;
    const curious = this.gaze && !down ? Math.sin(Math.PI * clamp((time - this.changed - 0.26) / 1.25)) : 0;
    this.posture = {
      eyeOpen: 0.38 * tap - 0.82 * smile,
      eyeSmile: 0.88 * smile + 0.35 * this.affection * linger,
      eyeSize: 0.15 * tap + 0.09 * curious,
      asymmetry: this.side * 0.64 * curious,
      stretch: -0.18 * tap + 0.13 * bounce - 0.06 * smile,
      tilt: -0.1 * this.side * tap + lean * 0.24 * smile + 0.13 * curious * (pointer && pointer.x < x ? -1 : 1),
      x: 0.34 * lean * smile, y: 0.15 * tap - 0.26 * bounce - 0.16 * smile,
      glow: 0.24 * smile + 0.08 * this.affection, pulses: 6 * smile,
      spin: -0.18 * smile, energy: -0.13 * smile,
    };
  }
}
