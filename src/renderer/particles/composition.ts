import type { Foreground } from './foreground';

export const font = '740 150px Nunito, sans-serif';

/** Draws a silhouette in any opaque color on a canvas the size of the swarm. */
export type Painter = (context: CanvasRenderingContext2D) => void;
/** Text, a cut-out photo or a custom drawing. Its alpha channel becomes the shape. */
export type Content = string | Foreground | Painter;

/** Per-column and per-row light multipliers that fade a photo cropped by its frame. */
export interface EdgeVisibility {
  columns: Float32Array;
  rows: Float32Array;
}

interface Composition {
  image: ImageData;
  edges?: EdgeVisibility;
}

function paintText(ctx: CanvasRenderingContext2D, text: string): void {
  const { width, height } = ctx.canvas;
  ctx.font = font;
  const metrics = ctx.measureText(text);
  const w = metrics.actualBoundingBoxRight + metrics.actualBoundingBoxLeft;
  const h = metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent;
  if (!w || !h) return;
  const scale = Math.min(width * 0.73 / w, height * 0.53 / h);
  ctx.translate(width / 2, height / 2);
  ctx.scale(scale, scale);
  ctx.fillText(text, metrics.actualBoundingBoxLeft - w / 2, metrics.actualBoundingBoxAscent - h / 2);
}

function fadeAxis(
  length: number, start: number, end: number, fadeStart: number, fadeEnd: number,
): Float32Array {
  const ease = (value: number): number => {
    const fraction = Math.max(0, Math.min(1, value));
    return fraction * fraction * (3 - 2 * fraction);
  };
  return Float32Array.from({ length }, (_, pixel) => {
    const position = pixel + 0.5;
    const leading = fadeStart ? ease((position - start) / fadeStart) : 1;
    const trailing = fadeEnd ? ease((end - position) / fadeEnd) : 1;
    return leading * trailing;
  });
}

function paintForeground(ctx: CanvasRenderingContext2D, foreground: Foreground): EdgeVisibility | undefined {
  const { width, height } = ctx.canvas;
  const { mask, bounds, aspectRatio } = foreground;
  const cropped = {
    top: bounds.y <= 1,
    right: bounds.x + bounds.width >= mask.width - 1,
    bottom: bounds.y + bounds.height >= mask.height - 1,
    left: bounds.x <= 1,
  };
  const croppedVertically = cropped.top || cropped.bottom;
  const heightLimit = height * (croppedVertically ? 0.99 : 0.84);
  const widthLimit = width * (croppedVertically ? 0.99 : 0.74);
  const fittedHeight = Math.min(heightLimit, widthLimit / aspectRatio);
  const fittedWidth = fittedHeight * aspectRatio;
  const x = (width - fittedWidth) / 2;
  const y = (height - fittedHeight) / 2;
  ctx.drawImage(
    mask, bounds.x, bounds.y, bounds.width, bounds.height,
    x, y, fittedWidth, fittedHeight,
  );
  if (!Object.values(cropped).some(Boolean)) return undefined;

  // Fade light separately from the mask so the silhouette can still guide particle motion.
  return {
    columns: fadeAxis(width, x, x + fittedWidth,
      cropped.left ? fittedWidth * 0.08 : 0, cropped.right ? fittedWidth * 0.08 : 0),
    rows: fadeAxis(height, y, y + fittedHeight,
      cropped.top ? fittedHeight * 0.07 : 0, cropped.bottom ? fittedHeight * 0.14 : 0),
  };
}

export function compose(width: number, height: number, content: Content): Composition {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  let edges: EdgeVisibility | undefined;
  if (typeof content === 'function') content(ctx);
  else if (typeof content === 'object') edges = paintForeground(ctx, content);
  else paintText(ctx, content.trim());
  return { image: ctx.getImageData(0, 0, width, height), edges };
}
