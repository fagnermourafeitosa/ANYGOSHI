// Optional, entirely local Brazilian Portuguese synthesis. Phonemes come from
// eSpeak NG, while the voice and prosody come from the Kokoro model.
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { InferenceSession, Tensor } from 'onnxruntime-node';

const run = promisify(execFile);
const base = join(__dirname, '../vendor/kokoro');
const model = join(base, 'model_quantized.onnx');
const tokenizer = join(base, 'tokenizer.json');
const espeak = ['/opt/homebrew/bin/espeak-ng', '/usr/local/bin/espeak-ng'].find(path => existsSync(path));
export const styles = { dora: 'pf_dora', alex: 'pm_alex', santa: 'pm_santa' } as const;
type Style = keyof typeof styles;
const file = (style: Style) => join(base, styles[style] + '.bin');
export const available = () => !!espeak && [model, tokenizer, ...Object.keys(styles).map(k => file(k as Style))].every(path => existsSync(path));
let engine: Promise<InferenceSession> | undefined;

function encodeWav(pcm: Float32Array): Buffer {
  const wav = Buffer.alloc(44 + pcm.length * 2);
  wav.write('RIFF');
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(24000, 24);
  wav.writeUInt32LE(48000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(wav.length - 44, 40);
  for (let i = 0; i < pcm.length; i++) wav.writeInt16LE(Math.round(32767 * Math.max(-1, Math.min(1, pcm[i]))), 44 + 2 * i);
  return wav;
}

export async function kokoro(text: string, style: Style, signal: AbortSignal): Promise<Buffer> {
  if (!espeak || !Object.hasOwn(styles, style)) throw Error('Voz indisponível.');
  const phrases = text.replace(/\bAnygoshi\b/gi, 'Anigóshi').split(/([,;:.!?…]+)\s*/u);
  const phones: string[] = [];
  for (const part of phrases) {
    if (!part.trim()) continue;
    if (/^[,;:.!?…]+$/.test(part)) { phones.push(part + ' '); continue; }
    const { stdout } = await run(espeak, ['-q', '-v', 'pt-br', '--ipa', '--', part.trim()], { signal, timeout: 3000 });
    phones.push(stdout.trim().replace(/\s+/g, ' '));
  }
  const vocab: Record<string, number> = JSON.parse(await readFile(tokenizer, 'utf8')).model.vocab;
  const ids = Array.from(phones.join('').trim(), c => vocab[c]).filter(Number.isInteger);
  if (!ids.length || ids.length > 510) throw Error('Trecho incompatível com a voz.');
  const data = await readFile(file(style));
  const vector = new Float32Array(data.buffer, data.byteOffset + (ids.length - 1) * 1024, 256);
  const session = await (engine ??= InferenceSession.create(model, { intraOpNumThreads: 3 }));
  signal.throwIfAborted();
  const result = await session.run({
    input_ids: new Tensor('int64', BigInt64Array.from([0, ...ids, 0], BigInt), [1, ids.length + 2]),
    style: new Tensor('float32', vector, [1, 256]),
    speed: new Tensor('float32', Float32Array.of(1), [1]),
  });
  signal.throwIfAborted();
  return encodeWav(result.waveform.data as Float32Array);
}
