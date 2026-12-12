import type { Point } from './shape';

interface Body extends Point {
  pushX: number;
  pushY: number;
}

// Cells have a one-cell margin so a neighborhood always fits, even at the edges.
export class SeparationGrid {
  private readonly heads: Int32Array;
  private readonly links: Int32Array;
  private readonly columns: number;

  constructor(width: number, height: number, count: number, private cellSize: number) {
    this.columns = Math.ceil(width / cellSize) + 2;
    this.heads = new Int32Array(this.columns * (Math.ceil(height / cellSize) + 2));
    this.links = new Int32Array(count);
  }

  apply(particles: Body[], radius: number): void {
    this.heads.fill(-1);
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.pushX = 0;
      p.pushY = 0;
      const column = 1 + Math.floor(p.x / this.cellSize);
      const row = 1 + Math.floor(p.y / this.cellSize);
      const cell = row * this.columns + column;
      for (let y = row - 1; y <= row + 1; y++) {
        for (let x = column - 1; x <= column + 1; x++) {
          for (let j = this.heads[y * this.columns + x]; j !== -1; j = this.links[j]) {
            const other = particles[j];
            const dx = p.x - other.x;
            const dy = p.y - other.y;
            const squared = dx * dx + dy * dy;
            if (squared >= radius * radius) continue;
            const distance = Math.sqrt(squared) || 0.001;
            const force = 46 * (1 - distance / radius) / distance;
            p.pushX += dx * force;
            p.pushY += dy * force;
            other.pushX -= dx * force;
            other.pushY -= dy * force;
          }
        }
      }
      this.links[i] = this.heads[cell];
      this.heads[cell] = i;
    }
  }
}
