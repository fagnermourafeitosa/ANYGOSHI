import type { Game } from '../../habits';
import type { Pointer } from '../particles/presence';
import type { Posture } from '../../voice';
import { arc, envelope } from '../idle/action';
import type { IdleShift } from '../idle/life';
import type { Touch } from '../touch';

// The actual beat intervals live only until the answer. No audio is involved.
export class Play {
  private beats: number[] = [];
  private echo: number[] = [];
  private lastDown = false;
  private lastGift = -Infinity;
  private giftAt = -Infinity;
  private petSide = 1;
  private caughtAt = -Infinity;
  private caughtPress = false;
  private tapStart?: number;
  private lastTap = -Infinity;
  private replaying = false;
  heart = 0;
  bounce = 0;
  flash = false;
  caught = false;
  posture: Partial<Posture> = {};
  learned?: Game;

  get busy(): boolean {
    return this.heart > 0 || this.replaying || this.echo.length > 0 || this.beats.length > 0 || this.caught;
  }

  // Let the user catch the moving light without sending the same press to the body.
  intercept(pointer: Pointer | undefined, spark: IdleShift['spark'], x: number, y: number, time: number, enabled: boolean): boolean {
    const down = Boolean(pointer?.pressed);
    if (!down) this.caughtPress = false;
    if (enabled && pointer && down && !this.lastDown && spark && spark.amount > 0.8 &&
        Math.hypot(pointer.x - x - spark.x, pointer.y - y - spark.y) < 29) {
      this.caughtAt = time;
      this.caughtPress = true;
    }
    this.lastDown = down;
    return this.caughtPress;
  }

  step(time: number, touch: Touch, enabled: boolean): void {
    this.learned = undefined;
    this.flash = false;
    this.posture = {};
    this.bounce = this.heart = 0;
    this.caught = false;
    if (!enabled) {
      this.beats = [];
      this.echo = [];
      this.tapStart = undefined;
      this.giftAt = this.caughtAt = -Infinity;
      this.replaying = false;
      return;
    }
    if (time === this.caughtAt) {
      this.learned = 'firefly';
      this.flash = true;
      this.beats = [];
      this.echo = [];
      this.tapStart = undefined;
    }
    if (touch.contact) {
      this.tapStart = time;
      this.echo = [];
      this.replaying = false;
      this.petSide = touch.startSide;
      this.giftAt = -Infinity;
    }
    if (touch.reward) {
      this.learned = this.petSide < 0 ? 'left' : 'right';
      this.beats = [];
      this.tapStart = undefined;
      if (time - this.lastGift > 9) {
        this.lastGift = time;
        this.giftAt = time + 0.18;
      }
    }
    if (this.tapStart !== undefined && !touch.down) {
      if (time - this.tapStart < 0.32) {
        if (this.tapStart - this.lastTap > 0.78) this.beats = [];
        this.lastTap = this.tapStart;
        this.beats.push(this.tapStart);
        if (this.beats.length > 4) this.beats.shift();
      } else this.beats = [];
      this.tapStart = undefined;
    }
    if (!touch.down && this.beats.length && time - this.lastTap > 0.8) {
      if (this.beats.length > 1) {
        const first = this.beats[0];
        this.echo = this.beats.map(t => time + (t - first));
        this.learned = 'rhythm';
        this.replaying = true;
      }
      this.beats = [];
    }
    const catchAge = time - this.caughtAt;
    this.caught = catchAge < 1.5;
    if (this.caught) {
      this.bounce = arc(catchAge / 0.5);
      this.posture = { eyeSmile: 0.98 * envelope(catchAge / 1.5), eyeOpen: -0.74, glow: 0.35, tilt: 0.14 };
    }
    while (this.echo.length && this.echo[0] <= time) {
      this.caughtAt = -Infinity;
      this.lastTap = this.echo.shift()!;
      this.flash = true;
    }
    if (this.replaying) {
      const age = time - this.lastTap;
      this.bounce = arc(age / 0.27);
      this.posture = { eyeSmile: 0.65, eyeOpen: -0.35, glow: 0.3, stretch: 0.1 * this.bounce };
      if (!this.echo.length && age > 0.65) this.replaying = false;
    }
    const gift = (time - this.giftAt) / 2.95;
    if (gift > 0 && gift < 1) {
      this.heart = envelope(gift, 0.22);
      this.posture = { eyeSmile: 0.78 * this.heart, eyeOpen: -0.67 * this.heart, y: 0.34 * this.heart, glow: 0.22 * this.heart };
    }
  }
}

// Trace the two lobes at even distances so the tip and cleft never clump.
function outline() {
  const points: { x: number; y: number; distance: number }[] = [];
  let distance = 0;
  for (let i = 0; i <= 512; i++) {
    const t = i * Math.PI / 256;
    const x = 18 * Math.sin(t) ** 3;
    const y = -1.1 * (13 * Math.cos(t) - 5 * Math.cos(2*t) - 2 * Math.cos(3*t) - Math.cos(4*t));
    const last = points.at(-1);
    if (last) distance += Math.hypot(x - last.x, y - last.y);
    points.push({ x, y, distance });
  }
  const count = 60;
  return Array.from({ length: count }, (_, i) =>
    points.find(point => point.distance >= i * distance / count)!);
}

export const heart = outline();
