// Turns an aligned face into a short list of numbers that stays close for the same
// person and far for others (SFace). It runs on the Mac: no face goes to Claude.
import { existsSync } from 'node:fs';
import { InferenceSession, Tensor } from 'onnxruntime-node';
import { faceSize } from './company/who';

const area = faceSize * faceSize;

export function createFaceReader(model: string) {
  let session: Promise<InferenceSession> | undefined;

  return {
    available: () => existsSync(model),

    /** The signature of one RGBA face crop, with length 1. */
    async read(pixels: unknown): Promise<number[]> {
      if (!(pixels instanceof Uint8ClampedArray) || pixels.length !== area * 4) throw new Error('Rosto inválido.');
      // Only errors: this model's export makes the runtime warn about every weight.
      const net = await (session ??= InferenceSession.create(model, { intraOpNumThreads: 1, logSeverityLevel: 3 }));
      const input = new Float32Array(area * 3);
      for (let i = 0; i < area; i++) {
        for (let channel = 0; channel < 3; channel++) input[channel * area + i] = pixels[4 * i + channel];
      }
      const outputs = await net.run({ [net.inputNames[0]]: new Tensor('float32', input, [1, 3, faceSize, faceSize]) });
      return unit(Array.from(outputs[net.outputNames[0]].data as Float32Array));
    },
  };
}

/** The same direction with length 1, so a dot product is the similarity. */
export function unit(values: number[]): number[] {
  const length = Math.hypot(...values) || 1;
  return values.map(value => value / length);
}

export const similarity = (a: number[], b: number[]) => a.reduce((sum, value, i) => sum + value * b[i], 0);
