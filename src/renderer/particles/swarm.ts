import { createNoise3D } from 'simplex-noise';
import { compose, Content, EdgeVisibility } from './composition';
import type { Foreground } from './foreground';
import { photoTone } from './photo-tone';
import type { Influence } from './presence';
import { SeparationGrid } from './separation';
import { matchTargets, Point, Shape } from './shape';

const noise = createNoise3D();
const clamp = (value: number) => Math.min(1, Math.max(0, value));
const flightDuration = 1.65;
const driftDuration = 2.2;

export class Particle implements Point {
  vx = 0;
  vy = 0;
  pushX = 0;
  pushY = 0;
  intensity = 0.52;
  radiusScale = 1;
  readonly phase = Math.random() * Math.PI * 2;
  readonly size = 0.48 + Math.random() ** 1.22 * 0.79;
  readonly speed = 0.65 + Math.random() * 0.7;
  readonly period = 10 + Math.random() * 7;
  cycle = Math.random() * this.period;
  target?: Point;
  flight = 0;

  constructor(public x: number, public y: number) {}

  steerTo(point: Point): void {
    this.target = point;
    this.flight = -0.065 * this.phase;
  }
}

export class Swarm {
  readonly particles: Particle[];
  private readonly grid: SeparationGrid;
  private shape?: Shape;
  private tone?: Float32Array;
  private edges?: EdgeVisibility;
  private time = 0;
  spacing = 3;

  constructor(readonly width: number, readonly height: number, count: number) {
    this.particles = Array.from({ length: count }, () =>
      new Particle(Math.random() * width, Math.random() * height));
    this.grid = new SeparationGrid(width, height, count, 6);
  }

  show(content: Content): boolean {
    const { image, edges } = compose(this.width, this.height, content);
    const next = new Shape(image, typeof content === 'object');
    if (!next.pixels.length) return false;
    this.shape = next;
    this.tone = next.tone;
    this.edges = edges;
    const joining = this.particles.filter(p => p.cycle >= driftDuration);
    const targets = matchTargets(joining, next.sample(joining.length));
    joining.forEach((particle, i) => particle.steerTo(targets[i]));
    return true;
  }

  /**
   * Light for another frame of the current photo, keeping the current silhouette.
   * `contrast` exaggerates how it differs from `base` (the photo's own tone by default).
   */
  prepareTone(frame: Foreground, contrast = 1, base = this.shape?.tone): Float32Array | undefined {
    if (!this.shape || !base) return undefined;
    const { image } = compose(this.width, this.height, frame);
    const tone = photoTone(image, this.shape.pixels);
    if (tone && contrast !== 1) {
      for (const index of this.shape.pixels) {
        tone[index] = clamp(base[index] + (tone[index] - base[index]) * contrast);
      }
    }
    return tone;
  }

  /** The current photo's own light, before any expression. */
  get photoTone(): Float32Array | undefined {
    return this.shape?.tone;
  }

  /**
   * Replaces the light the particles follow (they ease toward it on their own).
   * The array is read every step, so the caller may keep writing into it.
   */
  setTone(tone?: Float32Array): void {
    this.tone = tone ?? this.shape?.tone;
  }

  step(dt: number, pointer?: Influence): void {
    const shape = this.shape;
    if (!shape) return;
    this.time += dt * 0.8;
    const spacing = Math.sqrt(shape.pixels.length / (0.78 * this.particles.length));
    this.spacing += (Math.min(5, spacing) - this.spacing) * (1 - Math.exp(-4 * dt));
    const photographic = !!this.tone;
    const edges = this.edges;
    this.grid.apply(this.particles, Math.min(6, this.spacing * (photographic ? 1.43 : 1.15)));
    const response = 1 - Math.exp(-14 * dt);
    const lightResponse = photographic ? 1 - Math.exp(-40 * dt) : response;

    for (const p of this.particles) {
      // Everyone takes turns leaving the silhouette and rejoining in a different region.
      const previous = p.cycle;
      p.cycle = (p.cycle + dt) % p.period;
      if (p.cycle < previous) p.target = undefined;
      if (previous < driftDuration && p.cycle >= driftDuration) p.steerTo(shape.point());

      const index = Math.floor(p.y) * this.width + Math.floor(p.x);
      const depth = shape.distance[index];
      const nx = shape.normalX[index];
      const ny = shape.normalY[index];
      const phase = this.time * p.speed + p.phase;
      const flow = noise(p.x / 54, p.y / 54, this.time * 0.24);
      const speed = (13 + flow * 8) * p.speed;
      const inward = Math.min(85, Math.max(0, 0.6 - depth) * 12);
      // Rotate the inward normal to follow each contour, including the edges of holes.
      let vx = nx * inward - ny * speed + Math.cos(phase) * 5;
      let vy = ny * inward + nx * speed + Math.sin(phase) * 5;

      if (p.cycle < driftDuration || p.flight < 0) {
        const angle = flow * 3.5 + this.time * 0.45;
        vx = Math.cos(angle) * 43 + Math.sin(phase) * 12;
        vy = Math.sin(angle) * 43 + Math.cos(phase) * 12;
        vx += Math.max(0, 31 - p.x) * 4 - Math.max(0, p.x + 31 - this.width) * 4;
        vy += Math.max(0, 24 - p.y) * 4 - Math.max(0, p.y + 24 - this.height) * 4;
      }

      if (p.target) {
        p.flight += dt;
        const pull = clamp(p.flight * 3.5);
        const release = clamp((p.flight - 1) / (flightDuration - 1));
        const dx = p.target.x - p.x;
        const dy = p.target.y - p.y;
        const curve = Math.sin(p.phase) * 1.9;
        const blend = pull * (1 - release);
        vx += (dx * 3.6 - dy * curve - vx) * blend;
        vy += (dy * 3.6 + dx * curve - vy) * blend;
        if (p.flight >= flightDuration) p.target = undefined;
      }
      if (pointer) {
        const dx = p.x - pointer.x;
        const dy = p.y - pointer.y;
        const range = Math.sqrt(dx * dx + dy * dy);
        const push = Math.max(0, 1 - range / pointer.reach) * pointer.force / Math.max(1, range);
        vx += (dx - dy * 0.4) * push;
        vy += (dy + dx * 0.4) * push;
      }

      p.vx += (vx + p.pushX - p.vx) * response;
      p.vy += (vy + p.pushY - p.vy) * response;
      p.x = Math.max(0, Math.min(this.width - 0.001, p.x + p.vx * dt));
      p.y = Math.max(0, Math.min(this.height - 0.001, p.y + p.vy * dt));
      const displayX = Math.floor(p.x);
      const displayY = Math.floor(p.y);
      const displayIndex = displayY * this.width + displayX;
      const coverage = clamp(1 + shape.distance[displayIndex] / 22);
      const shade = this.tone?.[displayIndex];
      const brightness = shade === undefined
        ? 0.4 + 0.6 * coverage
        : 0.18 + 0.82 * coverage * shade ** 0.9;
      const visibility = edges ? edges.columns[displayX] * edges.rows[displayY] : 1;
      const radiusScale = shade === undefined ? 1 : 0.86 + 0.24 * shade;
      p.intensity += (brightness * visibility - p.intensity) * lightResponse;
      p.radiusScale += (radiusScale - p.radiusScale) * response;
    }
  }
}
