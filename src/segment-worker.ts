import { parentPort, workerData } from 'node:worker_threads';
import { InferenceSession, Tensor } from 'onnxruntime-node';
import { inputSize, SegmentRequest, SegmentResponse } from './segmentation';

const port = parentPort!;
const area = inputSize * inputSize;
const mean = [0.485, 0.456, 0.406];
const deviation = [0.229, 0.224, 0.225];
let model: InferenceSession | undefined;

async function segment(pixels: Uint8ClampedArray): Promise<Uint8ClampedArray> {
  model ??= await InferenceSession.create(workerData, { intraOpNumThreads: 2 });
  const input = new Float32Array(area * 3);
  let brightest = 1;
  for (let i = 0; i < pixels.length; i += 4) {
    brightest = Math.max(brightest, pixels[i], pixels[i + 1], pixels[i + 2]);
  }
  for (let channel = 0; channel < 3; channel++) {
    for (let i = 0; i < area; i++) {
      input[channel * area + i] = (pixels[4 * i + channel] / brightest - mean[channel]) / deviation[channel];
    }
  }

  const outputName = model.outputNames[0];
  const tensor = new Tensor('float32', input, [1, 3, inputSize, inputSize]);
  const outputs = await model.run({ [model.inputNames[0]]: tensor }, [outputName]);
  const output = outputs[outputName].data as Float32Array;
  let min = Infinity;
  let max = -Infinity;
  for (const probability of output) {
    min = Math.min(min, probability);
    max = Math.max(max, probability);
  }
  if (max < 0.5 || max - min < 0.1) throw new Error('O modelo não encontrou um primeiro plano definido.');

  return Uint8ClampedArray.from(output, probability => {
    const confidence = (probability - min) / (max - min);
    return ((confidence - 0.4) / 0.2) * 255;
  });
}

let queue = Promise.resolve();
port.on('message', ({ id, pixels }: SegmentRequest) => {
  queue = queue.then(async () => {
    let response: SegmentResponse;
    try {
      response = { id, mask: await segment(pixels) };
    } catch (error) {
      response = { id, error: error instanceof Error ? error.message : String(error) };
    }
    port.postMessage(response);
  });
});
