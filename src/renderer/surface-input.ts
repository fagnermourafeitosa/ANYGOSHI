import type { SurfacePoint } from '../triggers';
import type { Pointer } from './particles/presence';

/** Keep the start of a tap even when it ends before the next animation frame. */
export class SurfaceInput {
  private current?: Pointer;
  private pendingPress?: Pointer;

  beginTouch(point: SurfacePoint): void {
    this.pendingPress = this.current = { ...point, pressed: true };
  }

  moveTouch(point: SurfacePoint): void {
    if (this.current?.pressed) this.current = { ...point, pressed: true };
  }

  endTouch(): void { this.current = undefined; }

  aimAt(point: SurfacePoint): void {
    if (!this.current?.pressed) this.current = { ...point, pressed: false };
  }

  clearAim(): void {
    if (!this.current?.pressed) this.current = undefined;
  }

  cancel(): void { this.current = this.pendingPress = undefined; }

  sample(): Pointer | undefined {
    const sample = this.pendingPress ?? this.current;
    this.pendingPress = undefined;
    return sample;
  }
}
