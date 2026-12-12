import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { SegmentRequest, SegmentResponse } from './segmentation';

export function createSegmenter(modelPath: string) {
  let worker: Worker | undefined;
  let nextId = 0;
  const pending = new Map<number, {
    resolve: (mask: Uint8ClampedArray) => void;
    reject: (error: Error) => void;
  }>();

  function startWorker(): Worker {
    const instance = new Worker(join(__dirname, 'segment-worker.js'), { workerData: modelPath });
    instance.unref();
    instance.on('message', (response: SegmentResponse) => {
      const request = pending.get(response.id);
      pending.delete(response.id);
      if ('mask' in response) request?.resolve(response.mask);
      else request?.reject(new Error(response.error));
    });
    instance.on('error', error => fail(error));
    instance.on('exit', code => fail(new Error(`O processo de segmentação encerrou (${code}).`)));
    function fail(error: Error): void {
      if (worker !== instance) return;
      worker = undefined;
      for (const request of pending.values()) request.reject(error);
      pending.clear();
    }
    return instance;
  }

  return (pixels: Uint8ClampedArray): Promise<Uint8ClampedArray> => {
    const instance = worker ??= startWorker();
    return new Promise((resolve, reject) => {
      const message: SegmentRequest = { id: nextId++, pixels };
      instance.postMessage(message);
      pending.set(message.id, { resolve, reject });
    });
  };
}
