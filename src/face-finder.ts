// Finds faces in a small picture (YuNet), for a body whose browser cannot: Chrome on
// Android has no FaceDetector. The picture is read here on the Mac and dropped.
import { existsSync } from 'node:fs';
import { InferenceSession, Tensor } from 'onnxruntime-node';
import { finderSide, type FoundFace } from './company/who';

// The model reads a square of this side, and answers on grids of these steps.
const side = 640;
const steps = [8, 16, 32];
const sure = 0.7;
const overlapping = 0.3;
const most = 3;

export function createFaceFinder(model: string) {
  let session: Promise<InferenceSession> | undefined;

  return {
    available: () => existsSync(model),

    /** Up to three faces in an RGBA picture, the surest first, in its own pixels. */
    async find(pixels: unknown, width: unknown): Promise<FoundFace[]> {
      if (!(pixels instanceof Uint8ClampedArray) || !Number.isInteger(width)) throw new Error('Imagem inválida.');
      const w = width as number;
      const h = pixels.length / 4 / w;
      if (w < 1 || w > finderSide || !Number.isInteger(h) || h < 1 || h > finderSide) throw new Error('Imagem inválida.');
      const net = await (session ??= InferenceSession.create(model, { intraOpNumThreads: 2, logSeverityLevel: 3 }));
      // Blue, green, red, as it was trained; the rest of the square stays black.
      const area = side * side;
      const input = new Float32Array(area * 3);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const from = 4 * (y * w + x), to = y * side + x;
          input[to] = pixels[from + 2];
          input[area + to] = pixels[from + 1];
          input[2 * area + to] = pixels[from];
        }
      }
      const out = await net.run({ [net.inputNames[0]]: new Tensor('float32', input, [1, 3, side, side]) });
      const read = (name: string, step: number) => out[`${name}_${step}`].data as Float32Array;
      const found: (FoundFace & { score: number })[] = [];
      for (const step of steps) {
        const cls = read('cls', step), obj = read('obj', step), box = read('bbox', step), marks = read('kps', step);
        const columns = side / step;
        for (let i = 0; i < cls.length; i++) {
          const score = Math.sqrt(Math.max(0, cls[i]) * Math.max(0, obj[i]));
          if (score < sure) continue;
          const column = i % columns, row = Math.floor(i / columns);
          const wide = Math.exp(box[4 * i + 2]) * step, tall = Math.exp(box[4 * i + 3]) * step;
          // Eye, eye, nose, and the two corners of the mouth.
          const spot = (n: number) => ({ x: (marks[10 * i + 2 * n] + column) * step, y: (marks[10 * i + 2 * n + 1] + row) * step });
          found.push({
            score,
            boundingBox: { x: (column + box[4 * i]) * step - wide / 2, y: (row + box[4 * i + 1]) * step - tall / 2, width: wide, height: tall },
            landmarks: [
              { type: 'eye', locations: [spot(0)] },
              { type: 'eye', locations: [spot(1)] },
              { type: 'nose', locations: [spot(2)] },
              { type: 'mouth', locations: [spot(3), spot(4)] },
            ],
          });
        }
      }
      // The same face answers from many cells: only the surest of each stays.
      const kept: FoundFace[] = [];
      for (const { score: _, ...face } of found.sort((a, b) => b.score - a.score)) {
        if (kept.length < most && kept.every(other => overlap(other.boundingBox, face.boundingBox) < overlapping)) kept.push(face);
      }
      return kept;
    },
  };
}

type Box = FoundFace['boundingBox'];

function overlap(a: Box, b: Box): number {
  const wide = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const tall = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  if (wide <= 0 || tall <= 0) return 0;
  return wide * tall / (a.width * a.height + b.width * b.height - wide * tall);
}
