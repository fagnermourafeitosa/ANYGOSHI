import type { Swarm } from './swarm';

const palette = ['#dfa310', '#ffc20a', '#ffd310', '#ffe034', '#fff175'];

/** Paints the swarm in its own logical coordinates; the caller sets the scale. */
export function drawSwarm(context: CanvasRenderingContext2D, swarm: Swarm, breath: number, seconds: number): void {
  context.clearRect(0, 0, swarm.width, swarm.height);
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
