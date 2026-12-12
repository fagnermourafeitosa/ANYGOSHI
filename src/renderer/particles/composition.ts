import type { Foreground } from './foreground';

export const font = '740 150px Nunito, sans-serif';

type Painter = (context: CanvasRenderingContext2D) => void;
export type Content = string | number | Foreground | Painter;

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

function paintForeground(ctx: CanvasRenderingContext2D, foreground: Foreground): void {
  const { width, height } = ctx.canvas;
  const { mask, bounds, aspectRatio } = foreground;
  const fittedHeight = Math.min(height * 0.84, width * 0.74 / aspectRatio);
  const fittedWidth = fittedHeight * aspectRatio;
  ctx.drawImage(
    mask, bounds.x, bounds.y, bounds.width, bounds.height,
    (width - fittedWidth) / 2, (height - fittedHeight) / 2, fittedWidth, fittedHeight,
  );
}

export function compose(width: number, height: number, content: Content): ImageData {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  if (typeof content === 'function') content(ctx);
  else if (typeof content === 'object') paintForeground(ctx, content);
  else paintText(ctx, String(content).trim());
  return ctx.getImageData(0, 0, width, height);
}
