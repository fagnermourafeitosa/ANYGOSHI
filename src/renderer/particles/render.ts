import type { Swarm } from './swarm';

type Rgb = [number, number, number];

// The original gold, with its own hand-picked shades. Any other color the owner
// asks for gets shades mixed from it: a little darker and up to much lighter.
const gold: Rgb[] = ['#dfa310', '#ffc20a', '#ffd310', '#ffe034', '#fff175'].map(hex);
const goldBase = gold[2];
const shades = [-0.18, -0.07, 0, 0.2, 0.45];
// Seconds a color change takes.
const colorChange = 1.2;

function hex(value: string): Rgb {
  const number = parseInt(value.slice(1), 16);
  return [number >> 16, (number >> 8) & 255, number & 255];
}

function mix(a: Rgb, b: Rgb, amount: number): Rgb {
  return [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * amount) as Rgb;
}

function shadesOf(base: Rgb): Rgb[] {
  if (base.every((value, i) => value === goldBase[i])) return gold;
  return shades.map(shade => mix(base, shade < 0 ? [0, 0, 0] : [255, 255, 255], Math.abs(shade)));
}

let from = gold;
let to = gold;
let changedAt = -Infinity;
let palette = gold.map(css);
// Whether the palette already shows the end of the last change.
let settled = true;

function css([r, g, b]: Rgb): string {
  return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
}

/** Changes the color of every particle, fading from the current one. Expects #rrggbb. */
export function setParticleColor(color: string, seconds: number): void {
  const current = blend(seconds);
  from = current;
  to = shadesOf(hex(color));
  changedAt = seconds;
  settled = false;
}

function blend(seconds: number): Rgb[] {
  const progress = Math.min(1, Math.max(0, (seconds - changedAt) / colorChange));
  return progress >= 1 ? to : to.map((shade, i) => mix(from[i], shade, progress));
}

/** The particles' current shades, darkest to lightest (five). */
export function particleShades(): readonly string[] {
  return palette;
}

/** Paints the swarm in its own logical coordinates; the caller sets the scale. */
export function drawSwarm(context: CanvasRenderingContext2D, swarm: Swarm, breath: number, seconds: number): void {
  context.clearRect(0, 0, swarm.width, swarm.height);
  // Until the change has fully shown. Not by elapsed time alone: a frame can come
  // late (a picture being cut out blocks drawing), and the end must not be missed.
  if (!settled) {
    palette = blend(seconds).map(css);
    settled = seconds - changedAt >= colorChange;
  }
  const radius = Math.min(1.1, Math.max(0.68, swarm.spacing * 0.32));
  const center = swarm.width / 2;
  for (const particle of swarm.particles) {
    const twinkle = Math.sin(seconds * particle.speed * 1.2 + particle.phase);
    // Breathing lifts the figure and widens the lower half more than the top.
    const lower = Math.max(0, (particle.y - swarm.height * 0.36) / swarm.height);
    const x = particle.x + (particle.x - center) * lower * breath * 0.085;
    const y = particle.y - breath * (1 + lower * 5);
    context.fillStyle = palette[Math.round(2 + twinkle * 1.8)];
    context.globalAlpha = particle.intensity;
    context.beginPath();
    context.arc(x, y, radius * particle.size * particle.radiusScale, 0, Math.PI * 2);
    context.fill();
  }
}
