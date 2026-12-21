import { inputSize } from '../../segmentation';

export interface Foreground {
  mask: HTMLCanvasElement;
  bounds: { x: number; y: number; width: number; height: number };
  aspectRatio: number;
}

export async function prepareForeground(image: ImageBitmap): Promise<Foreground | undefined> {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = inputSize;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(image, 0, 0, inputSize, inputSize);
  const pixels = ctx.getImageData(0, 0, inputSize, inputSize);

  // Existing cutouts are already masks. For opaque photos, infer foreground locally.
  const area = inputSize * inputSize;
  const hasTransparency = pixels.data.some((value, index) => index % 4 === 3 && value < 128);
  if (!hasTransparency) {
    const alpha = await window.anygoshi.segmentForeground(pixels.data);
    for (let i = 0; i < area; i++) {
      pixels.data[i * 4 + 3] = alpha[i];
    }
    ctx.putImageData(pixels, 0, 0);
  }

  return bounded(canvas, image.width / image.height);
}

/**
 * Draws one emoji as a cut-out, so the swarm forms its silhouette and its
 * colors become light. Undefined when nothing visible was drawn.
 */
export function emojiForeground(emoji: string): Foreground | undefined {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = inputSize;
  const ctx = canvas.getContext('2d')!;
  ctx.font = `${inputSize * 0.8}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, inputSize / 2, inputSize * 0.54);
  return bounded(canvas, 1);
}

/** Finds the opaque area of a square mask drawn from an image of the given aspect. */
export function bounded(canvas: HTMLCanvasElement, imageAspect: number): Foreground | undefined {
  const { data } = canvas.getContext('2d')!.getImageData(0, 0, inputSize, inputSize);
  let left = inputSize;
  let top = inputSize;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < inputSize; y++) {
    for (let x = 0; x < inputSize; x++) {
      if (data[(y * inputSize + x) * 4 + 3] < 128) continue;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < left) return undefined;

  const width = right - left + 1;
  const height = bottom - top + 1;
  return {
    mask: canvas,
    bounds: { x: left, y: top, width, height },
    aspectRatio: width / height * imageAspect,
  };
}
