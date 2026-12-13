// Smooths the joins between animations, the way game characters blend between
// clips (inertialization). Between joins, the animations pass through exactly as
// written, so fast motion stays fast. At a join (an animation starts, ends, is
// dropped or let go, or everything stops), the body does not jump to the new
// pose: the gap between where it was and where it should be becomes a residue
// that carries the body's speed and dies out on a damped spring. So a new
// motion starts from the last pose, a cut decelerates instead of stopping dead,
// and the body settles with a small overshoot, like a thing that has weight.

// The spring: about 2.4 oscillations a second, damped enough to overshoot only a little.
const frequency = 2.4;
const dampingRatio = 0.62;
// Below this the residue is gone and the body is exactly where the animations say.
const restEpsilon = 1e-4;
// Integrated in steps no longer than this, so a slow frame cannot blow the spring up.
const maxStep = 1 / 120;

export class Blend {
  /** What the body shows: the target plus the dying residue. */
  readonly output: Float32Array;
  private readonly target: Float32Array;
  private readonly previous: Float32Array;
  private readonly velocity: Float32Array;
  private readonly residue: Float32Array;
  private readonly residueVelocity: Float32Array;
  private settling = false;
  private lastDt = 1 / 60;

  /** `rest` is the value of every channel with no animation at all. */
  constructor(private readonly rest: Float32Array) {
    const size = rest.length;
    this.output = Float32Array.from(rest);
    this.target = Float32Array.from(rest);
    this.previous = Float32Array.from(rest);
    this.velocity = new Float32Array(size);
    this.residue = new Float32Array(size);
    this.residueVelocity = new Float32Array(size);
  }

  /** True while a join is still being smoothed out. */
  get moving(): boolean {
    return this.settling;
  }

  /**
   * Advances one frame toward `next` (undefined: the resting values). `join`
   * says the set of animations changed since the last frame, so `next` may
   * jump: the body keeps its pose and speed, and the jump fades out. 'start':
   * only animations were added, which rise from nothing while the others go
   * on. 'end': some ended or were dropped, and their speed carries on and dies.
   */
  step(next: ArrayLike<number> | undefined, join: 'start' | 'end' | undefined, dt: number): void {
    const source = next ?? this.rest;
    const size = this.target.length;
    if (dt <= 0) return;
    if (join) {
      for (let i = 0; i < size; i++) {
        const value = finite(source[i], this.rest[i]);
        // The residue keeps what the body showed and how fast it was moving.
        this.residue[i] = this.output[i] - value;
        // On a start, the animations that go on keep their speed in the
        // target. On an end, what stopped keeps its speed in the residue.
        const going = join === 'start' ? (this.target[i] - this.previous[i]) / this.lastDt : 0;
        this.residueVelocity[i] = this.velocity[i] - going;
      }
      this.settling = true;
    }
    for (let i = 0; i < size; i++) {
      this.previous[i] = this.target[i];
      this.target[i] = finite(source[i], this.rest[i]);
    }
    this.lastDt = dt;
    if (this.settling) this.spring(dt);

    let biggest = 0;
    for (let i = 0; i < size; i++) {
      const shown = this.target[i] + this.residue[i];
      this.velocity[i] = (shown - this.output[i]) / dt;
      this.output[i] = shown;
      biggest = Math.max(biggest, Math.abs(this.residue[i]), Math.abs(this.residueVelocity[i]) * 0.05);
    }
    if (this.settling && biggest < restEpsilon) {
      this.residue.fill(0);
      this.residueVelocity.fill(0);
      this.settling = false;
    }
  }

  private spring(dt: number): void {
    const omega = 2 * Math.PI * frequency;
    const stiffness = omega * omega;
    const damping = 2 * dampingRatio * omega;
    const steps = Math.ceil(dt / maxStep);
    const h = dt / steps;
    for (let s = 0; s < steps; s++) {
      for (let i = 0; i < this.residue.length; i++) {
        const v = this.residueVelocity[i] + (-stiffness * this.residue[i] - damping * this.residueVelocity[i]) * h;
        this.residueVelocity[i] = v;
        this.residue[i] += v * h;
      }
    }
  }
}

function finite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}
