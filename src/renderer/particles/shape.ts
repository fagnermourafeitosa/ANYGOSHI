import sdf from 'bitmap-sdf';
import { pictureColors } from './color';
import { photoTone } from './photo-tone';

export interface Point {
  x: number;
  y: number;
}

// The alpha channel defines the silhouette, including holes and disconnected islands.
export class Shape {
  private readonly width: number;
  readonly distance: Float32Array;
  readonly normalX: Float32Array;
  readonly normalY: Float32Array;
  readonly pixels: number[] = [];
  readonly tone?: Float32Array;
  /** A picture's colors, three bytes a pixel. */
  readonly colors?: Uint8Array;
  private readonly distribution?: Float32Array;

  constructor(image: ImageData, preserveTone: boolean) {
    const { width, height } = image;
    const radius = 2 * Math.hypot(width, height);
    this.distance = sdf(image, { channel: 3, cutoff: 0.5, radius });
    for (let i = 0; i < this.distance.length; i++) {
      // Positive values are distances inside the shape in logical pixels.
      this.distance[i] = (this.distance[i] - 0.5) * radius;
      if (this.distance[i] > 0) this.pixels.push(i);
    }
    this.normalX = new Float32Array(width * height);
    this.normalY = new Float32Array(width * height);
    for (let i = 0; i < this.distance.length; i++) {
      const x = i % width;
      const y = Math.floor(i / width);
      const gx = this.distance[y * width + Math.min(width - 1, x + 2)]
        - this.distance[y * width + Math.max(0, x - 2)];
      const gy = this.distance[Math.min(height - 1, y + 2) * width + x]
        - this.distance[Math.max(0, y - 2) * width + x];
      const norm = Math.max(2, Math.sqrt(gx * gx + gy * gy));
      this.normalX[i] = gx / norm;
      this.normalY[i] = gy / norm;
    }
    this.width = width;
    this.tone = preserveTone ? photoTone(image, this.pixels) : undefined;
    this.colors = preserveTone ? pictureColors(image, this.pixels) : undefined;
    const tone = this.tone;
    if (tone) {
      let total = 0;
      this.distribution = Float32Array.from(this.pixels, index => {
        total += 0.8 + tone[index] * 0.4;
        return total;
      });
    }
  }

  private pixelAt(fraction: number): number {
    if (!this.distribution) return this.pixels[Math.floor(fraction * this.pixels.length)];
    const target = fraction * this.distribution[this.distribution.length - 1];
    let left = 0;
    let right = this.distribution.length - 1;
    while (left < right) {
      const middle = Math.floor((left + right) / 2);
      if (target < this.distribution[middle]) right = middle;
      else left = middle + 1;
    }
    return this.pixels[left];
  }

  point(fraction = Math.random()): Point {
    const pixel = this.pixelAt(fraction);
    return {
      x: pixel % this.width + Math.random(),
      y: Math.floor(pixel / this.width) + Math.random(),
    };
  }

  sample(count: number): Point[] {
    return Array.from({ length: count }, (_, i) => this.point((i + Math.random()) / count));
  }
}

// Pair nearby regions recursively. Only destinations change order, never particle identities.
export function matchTargets(points: Point[], targets: Point[]): Point[] {
  const result = new Array<Point>(points.length);
  function split(indices: number[], destinations: Point[], axis: keyof Point): void {
    if (indices.length === 1) {
      result[indices[0]] = destinations[0];
      return;
    }
    indices.sort((a, b) => points[a][axis] - points[b][axis]);
    destinations.sort((a, b) => a[axis] - b[axis]);
    const middle = Math.floor(indices.length / 2);
    const next = axis === 'y' ? 'x' : 'y';
    split(indices.slice(0, middle), destinations.slice(0, middle), next);
    split(indices.slice(middle), destinations.slice(middle), next);
  }
  if (points.length) split(points.map((_, i) => i), targets, 'x');
  return result;
}
