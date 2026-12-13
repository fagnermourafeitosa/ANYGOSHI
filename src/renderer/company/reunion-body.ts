// How missing the owner and seeing them again show in the body. Apart for a
// long time, it droops a little: less light, less energy, heavier eyes. When
// the owner comes back, it lights up: eyes wide and smiling, a glow, a small
// swell, more the more it missed them, then it settles.
import type { Posture } from '../../voice';

// How long the lighting up lasts, in seconds.
const lightUpFor = 2.2;

export class ReunionBody {
  private longing = 0;
  private metAt = -Infinity;
  private strength = 0;

  /** How much it misses the owner now, 0 to 1. */
  setLonging(level: number): void {
    this.longing = Math.max(0, Math.min(1, level));
  }

  /** The owner is back: lights up, by `longing`, the longing it had. */
  meet(time: number, longing: number): void {
    this.metAt = time;
    this.strength = 0.45 + 0.55 * Math.max(0, Math.min(1, longing));
    this.longing = 0;
  }

  /** True for the moment right after meeting the owner again. */
  meeting(time: number): boolean {
    return time - this.metAt < lightUpFor;
  }

  /** What it adds to the posture now. */
  step(time: number): Partial<Posture> {
    const posture: Partial<Posture> = {};
    const add = (key: keyof Posture, value: number) => { posture[key] = (posture[key] ?? 0) + value; };
    // Missing them: a quiet droop that deepens with the time apart.
    const l = this.longing;
    if (l > 0.05) {
      add('energy', -0.12 * l);
      add('glow', -0.15 * l);
      add('eyeOpen', -0.15 * l);
      add('size', -0.025 * l);
    }
    // Seeing them again: a quick rise, then a slow settle.
    const since = time - this.metAt;
    if (since >= 0 && since < lightUpFor) {
      const t = since / lightUpFor;
      const amount = this.strength * Math.min(1, t * 6) * (1 - t) ** 1.5;
      add('eyeOpen', 0.35 * amount);
      add('eyeSmile', 0.45 * amount);
      add('glow', 0.35 * amount);
      add('energy', 0.25 * amount);
      add('size', 0.05 * amount);
    }
    return posture;
  }
}
