import { InferenceSession, Tensor } from 'onnxruntime-node';
import { join } from 'node:path';

let model: Promise<InferenceSession> | undefined;
// Confirm actual speech after the renderer's inexpensive volume check.
export async function hasSpeech(audio: ArrayBuffer): Promise<boolean> {
  const pcm = new Int16Array(audio, 44);
  const session = await (model ??= InferenceSession.create(join(__dirname, '../assets/models/silero-v5.onnx'), { intraOpNumThreads: 1 }));
  const sr = new Tensor('int64', BigInt64Array.of(16000n), []);
  let state: Tensor = new Tensor('float32', new Float32Array(256), [2, 1, 128]);
  let consecutive = 0;
  for (let offset = 0; offset < pcm.length; offset += 512) {
    // Silero v5 uses 64 samples of context before each 32 ms frame.
    const frame = new Float32Array(576);
    for (let i = 0; i < frame.length; i++) frame[i] = (pcm[offset + i - 64] ?? 0) / 32768;
    const { output, stateN } = await session.run({ input: new Tensor('float32', frame, [1, 576]), state, sr });
    state = stateN;
    consecutive = Number(output.data[0]) >= 0.45 ? consecutive + 1 : 0;
    if (consecutive >= 2) return true;
  }
  return false;
}
