import type { Point } from './shape';

export interface Pointer extends Point {
  pressed: boolean;
}

export interface Influence extends Point {
  reach: number;
  force: number;
}

export class Presence {
  active = false;
  breath = 0;
  private time = 0;
  private motion = 0;
  private attention = 0;
  private focus: Point = { x: 0, y: 0 };
  private pointer?: Pointer;

  step(dt: number, pointer: Pointer | undefined, reducedMotion: boolean): Influence | undefined {
    const reacting = this.active && !reducedMotion;
    this.time += dt;
    this.motion += ((reacting ? 1 : 0) - this.motion) * (1 - Math.exp(-3 * dt));
    const phase = (this.time + Math.sin(this.time * 0.43) * 0.27) % 5.4;
    const progress = phase < 2 ? phase / 2 : 1 - (phase - 2) / 3.4;
    this.breath = (0.5 - 0.5 * Math.cos(Math.PI * progress)) * this.motion;

    const interested = reacting && !!pointer && !pointer.pressed;
    if (interested && pointer) {
      if (!this.pointer || this.pointer.pressed || this.attention < 0.01) {
        this.focus = { x: pointer.x, y: pointer.y };
      }
      const follow = 1 - Math.exp(-7 * dt);
      this.focus.x += (pointer.x - this.focus.x) * follow;
      this.focus.y += (pointer.y - this.focus.y) * follow;
    }
    this.pointer = pointer;
    this.attention += ((interested ? 1 : 0) - this.attention) * (1 - Math.exp(-4 * dt));
    if (pointer?.pressed) return { x: pointer.x, y: pointer.y, reach: 24, force: 205 };
    if (this.attention < 0.01) return undefined;
    return { ...this.focus, reach: 54, force: -26 * this.attention };
  }
}
