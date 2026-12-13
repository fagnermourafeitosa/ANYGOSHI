// What an addon shows on screen. Each addon with something to show has one
// view, listed in index.ts. A view can write a line in the strip at the bottom
// of the screen, paint on the screen itself in the particles' own style, and
// ask the body to make room by shrinking to the middle.

export interface AddonViewPart {
  /** The addon's name, as in src/addons/. */
  readonly name: string;
  /** Writes the addon's line in the strip, at `now` (ms since the epoch). */
  line?(element: HTMLElement, state: unknown, now: number): void;
  /** Paints on the screen, in its logical coordinates (`size` square), every frame. */
  paint?(context: CanvasRenderingContext2D, state: unknown, now: number, size: number): void;
  /** True when the body should shrink to the middle to make room. */
  compact?(state: unknown): boolean;
}

/** Time left, as m:ss or h:mm:ss. */
export function clock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, '0');
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`;
}
