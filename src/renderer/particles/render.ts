import { fieldColor, type Rgb, shade } from './color';
import type { Swarm } from './swarm';

// How fast a particle takes a new color, per second.
const colorRate = 3.5;
let drawnAt = 0;
const goal: Rgb = [0, 0, 0];

/** Paints the swarm in its own logical coordinates; the caller sets the scale. */
export function drawSwarm(context: CanvasRenderingContext2D, swarm: Swarm, breath: number, seconds: number): void {
  context.clearRect(0, 0, swarm.width, swarm.height);
  const easing = 1 - Math.exp(-colorRate * Math.min(0.1, Math.max(0, seconds - drawnAt)));
  drawnAt = seconds;
  const radius = Math.min(1.1, Math.max(0.68, swarm.spacing * 0.32));
  const center = swarm.width / 2;
  for (const particle of swarm.particles) {
    const twinkle = Math.sin(seconds * particle.speed * 1.2 + particle.phase);
    // Breathing lifts the figure and widens the lower half more than the top.
    const lower = Math.max(0, (particle.y - swarm.height * 0.36) / swarm.height);
    const x = particle.x + (particle.x - center) * lower * breath * 0.085;
    const y = particle.y - breath * (1 + lower * 5);
    const { color, own } = particle;
    const wanted = own ?? fieldColor(particle.x, particle.y, swarm.width, seconds, particle.eye, goal);
    for (let channel = 0; channel < 3; channel++) color[channel] += (wanted[channel] - color[channel]) * easing;
    context.fillStyle = shade(color, Math.round(2 + twinkle * 1.8), own !== undefined);
    // Colors other than gold give less light: the faint ones are lifted.
    context.globalAlpha = Math.min(1, particle.eye ? particle.intensity : particle.intensity ** 0.72);
    context.beginPath();
    context.arc(x, y, radius * particle.size * particle.radiusScale, 0, Math.PI * 2);
    context.fill();
  }
}
