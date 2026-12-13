import type { PortraitFrameId } from '../portrait-frames';
import type { Foreground } from './particles/foreground';

const regions = {
  face: { x: 0.51, y: 0.58, rx: 0.33, ry: 0.42 },
  mouth: { x: 0.51, y: 0.74, rx: 0.23, ry: 0.19 },
  eyes: { x: 0.51, y: 0.46, rx: 0.26, ry: 0.11 },
};

export const expressions = [
  { id: 'boca-a', label: 'boca A', region: 'mouth', hold: 0.85 },
  { id: 'boca-o', label: 'boca O', region: 'mouth', hold: 0.85 },
  { id: 'alegria', label: 'alegria', region: 'face', hold: 2.1 },
  { id: 'curiosidade', label: 'curiosidade', region: 'face', hold: 1.9 },
  { id: 'olhos-fechados', label: 'olhos fechados', region: 'eyes', hold: 0.27 },
  { id: 'surpresa', label: 'surpresa', region: 'face', hold: 1.7 },
  { id: 'desconfianca', label: 'desconfiança', region: 'face', hold: 1.9 },
  { id: 'concentracao', label: 'concentração', region: 'face', hold: 2.0 },
] as const;

export async function loadFrame(id: PortraitFrameId): Promise<ImageBitmap | undefined> {
  const bytes = await window.anygoshi.loadPortraitFrame(id);
  return bytes && createImageBitmap(new Blob([bytes], { type: 'image/png' }));
}

export function registerFrame(
  neutral: Foreground,
  image: ImageBitmap,
  region: keyof typeof regions,
): Foreground {
  const { width, height } = neutral.mask;
  const patch = document.createElement('canvas');
  patch.width = width;
  patch.height = height;
  const patchContext = patch.getContext('2d')!;
  patchContext.drawImage(image, 0, 0, width, height);

  // Feather the expression into the original, preserving the silhouette and the room cutout.
  const { x, y, rx, ry } = regions[region];
  patchContext.globalCompositeOperation = 'destination-in';
  patchContext.translate(x * width, y * height);
  patchContext.scale(rx * width, ry * height);
  const feather = patchContext.createRadialGradient(0, 0, 0.58, 0, 0, 1);
  feather.addColorStop(0, '#fff');
  feather.addColorStop(1, '#fff0');
  patchContext.fillStyle = feather;
  patchContext.fillRect(-x / rx, -y / ry, 1 / rx, 1 / ry);

  const mask = document.createElement('canvas');
  mask.width = width;
  mask.height = height;
  const context = mask.getContext('2d')!;
  context.drawImage(neutral.mask, 0, 0);
  context.globalCompositeOperation = 'source-atop';
  context.drawImage(patch, 0, 0);
  return { ...neutral, mask };
}

export interface PortraitPose {
  label: string;
  hold: number;
  tone?: Float32Array;
}

export class PortraitPlayback {
  private readonly poses: PortraitPose[];
  private index = 0;
  private elapsed = 0;

  constructor(expressions: PortraitPose[], private show: (pose: PortraitPose) => void) {
    const neutral = { label: 'neutro', hold: 1.4 };
    this.poses = expressions.flatMap(pose => [neutral, pose]);
  }

  advance(): void {
    this.index = (this.index + 1) % this.poses.length;
    this.elapsed = 0;
    this.show(this.poses[this.index]);
  }

  select(label: string): void {
    const index = this.poses.findIndex(pose => pose.label === label);
    if (index < 0) return;
    this.index = index;
    this.elapsed = 0;
    this.show(this.poses[index]);
  }

  step(dt: number): void {
    this.elapsed += dt;
    if (this.elapsed >= this.poses[this.index].hold) this.advance();
  }
}
