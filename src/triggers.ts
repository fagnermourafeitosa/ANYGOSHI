export interface SurfacePoint {
  /** Coordinates in the logical display surface, independent of window size or sensor units. */
  x: number;
  y: number;
}

/** Input contract shared by desktop adapters and device adapters. */
export interface AnygoshiTriggers {
  activate(): void;
  deactivate(): void;
  beginTouch(point: SurfacePoint): void;
  moveTouch(point: SurfacePoint): void;
  endTouch(): void;
  aimAt(point: SurfacePoint): void;
  clearAim(): void;
}
