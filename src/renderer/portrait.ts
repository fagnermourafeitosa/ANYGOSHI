import type { PortraitFrameId } from '../portrait-frames';
import { moods, type Mood } from '../voice';
import type { Foreground } from './particles/foreground';

type Region = 'face' | 'mouth' | 'eyes';

// Normalized ellipses (center and radii) over the portrait where each frame applies.
const regions: Record<Region, { x: number; y: number; rx: number; ry: number }> = {
  face: { x: 0.51, y: 0.58, rx: 0.33, ry: 0.42 },
  mouth: { x: 0.51, y: 0.74, rx: 0.23, ry: 0.19 },
  eyes: { x: 0.51, y: 0.46, rx: 0.26, ry: 0.11 },
};

/** Frames layered over a mood: two mouth shapes for speech and closed eyes for blinking. */
export const overlays = [
  { id: 'boca-o', region: 'mouth' },
  { id: 'boca-a', region: 'mouth' },
  { id: 'olhos-fechados', region: 'eyes' },
] as const;
export type Overlay = typeof overlays[number]['id'];

export async function loadFrame(id: PortraitFrameId): Promise<ImageBitmap | undefined> {
  const bytes = await window.anygoshi.loadPortraitFrame(id);
  return bytes && createImageBitmap(new Blob([bytes], { type: 'image/png' }));
}

/**
 * Blends a frame into `base` inside one region, with a feathered edge, keeping
 * the base silhouette. Frames must share the neutral portrait's framing.
 */
export function registerFrame(base: Foreground, image: ImageBitmap, region: Region): Foreground {
  const { width, height } = base.mask;
  const patch = document.createElement('canvas');
  patch.width = width;
  patch.height = height;
  const patchContext = patch.getContext('2d')!;
  patchContext.drawImage(image, 0, 0, width, height);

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
  context.drawImage(base.mask, 0, 0);
  context.globalCompositeOperation = 'source-atop';
  context.drawImage(patch, 0, 0);
  return { ...base, mask };
}

/** Light per pixel for one face. `undefined` means the neutral portrait's own tone. */
export type Tone = Float32Array | undefined;
export type FaceTones = Map<string, Tone>;
export const toneKey = (mood: Mood, overlay?: Overlay) => overlay ? `${mood}+${overlay}` : mood;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (value: number) => value * value * (3 - 2 * value);
const blinkDuration = 0.17;

/**
 * Drives the portrait continuously. The light is the current mood plus the
 * difference each overlay makes, weighted:
 *   - the mouth opens with an envelope of the speech's loudness (fast attack,
 *     slower release), passing through "o" on its way to "a";
 *   - the eyes close and open on a curve every few seconds, sometimes twice;
 *   - a new mood fades in over the previous one.
 * Mouth and eye regions do not overlap, so their differences add up cleanly.
 */
export class Face {
  private mood: Mood = 'neutro';
  private from?: Float32Array;
  private fade = 1;
  private level?: number;
  private loudest = 0.05;
  private openness = 0;
  private untilBlink = 1.5 + Math.random() * 2;
  private blinkTime = -1;
  private blinkAgain = false;
  private readonly mixed: Float32Array;
  private readonly light: Float32Array;
  private idle = false;

  constructor(
    private readonly tones: FaceTones,
    private readonly base: Float32Array,
    private readonly output: (light: Float32Array) => void,
    private readonly announce: (label: string) => void,
  ) {
    this.mixed = Float32Array.from(base);
    this.light = Float32Array.from(base);
    this.output(this.light);
    this.announce(this.mood);
  }

  setMood(mood: string): void {
    if (!this.tones.has(mood) || mood === this.mood) return;
    this.from = Float32Array.from(this.mixed);
    this.mood = mood as Mood;
    this.fade = 0;
    this.idle = false;
    this.announce(mood);
  }

  /** Steps through the available moods (preview). */
  nextMood(): void {
    const available = moods.filter(mood => this.tones.has(mood));
    this.setMood(available[(available.indexOf(this.mood) + 1) % available.length]);
  }

  /** Speech loudness (RMS) right now, or undefined when silent. */
  setSpeech(level: number | undefined): void {
    this.level = level;
    // Adapt to the voice's own range so quiet and loud voices both articulate.
    if (level !== undefined) this.loudest = Math.max(level, this.loudest * 0.997, 0.02);
    this.idle = false;
  }

  step(dt: number): void {
    // Only the louder part of each syllable opens the mouth wide; the rest stays near "o".
    const target = this.level === undefined ? 0 : clamp01((this.level / this.loudest - 0.3) / 0.7) ** 1.4;
    const time = target > this.openness ? 0.03 : 0.07;
    this.openness += (target - this.openness) * (1 - Math.exp(-dt / time));
    this.fade = Math.min(1, this.fade + dt / 0.35);

    if (this.blinkTime >= 0) {
      this.blinkTime += dt;
      if (this.blinkTime >= blinkDuration) {
        this.blinkTime = -1;
        this.untilBlink = this.blinkAgain ? 0.1 : 2 + Math.random() * 4.5;
        this.blinkAgain = false;
      }
    } else if ((this.untilBlink -= dt) <= 0) {
      this.blinkTime = 0;
      this.blinkAgain = Math.random() < 0.15;
    }

    const moving = this.fade < 1 || this.openness > 0.002 || this.blinkTime >= 0 || this.level !== undefined;
    if (moving || !this.idle) this.render();
    this.idle = !moving;
  }

  private tone(key: string): Float32Array | undefined {
    return this.tones.has(key) ? this.tones.get(key) ?? this.base : undefined;
  }

  private render(): void {
    const current = this.tone(this.mood)!;
    const from = this.fade < 1 ? this.from : undefined;
    const fade = smooth(this.fade);
    const o = this.openness;
    const towardO = o < 0.5 ? o * 2 : 2 - o * 2;
    const towardA = Math.max(0, o * 2 - 1);
    const closed = this.blinkTime >= 0 ? Math.sin(Math.PI * this.blinkTime / blinkDuration) ** 0.7 : 0;
    const mouthO = towardO > 0.001 ? this.tone(toneKey(this.mood, 'boca-o')) : undefined;
    const mouthA = towardA > 0.001 ? this.tone(toneKey(this.mood, 'boca-a')) : undefined;
    const eyes = closed > 0.001 ? this.tone(toneKey(this.mood, 'olhos-fechados')) : undefined;

    for (let i = 0; i < current.length; i++) {
      const base = current[i];
      const mood = from ? from[i] + (base - from[i]) * fade : base;
      this.mixed[i] = mood;
      let light = mood;
      if (mouthO) light += (mouthO[i] - base) * towardO;
      if (mouthA) light += (mouthA[i] - base) * towardA;
      if (eyes) light += (eyes[i] - base) * closed;
      this.light[i] = light;
    }
    this.output(this.light);
  }
}
