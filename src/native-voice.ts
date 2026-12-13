import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { maxRecordingSeconds, Pace, paces, sampleRate, VoiceTurn } from './voice';

const execute = promisify(execFile);
// Native helper built by scripts/build.mjs from src/native/voice.swift.
const helper = join(__dirname, 'anygoshi-voice');
// A 16-bit mono WAV header plus the longest allowed recording, with some slack.
const maxBytes = 44 + maxRecordingSeconds * sampleRate * 2 + 2_048;
const wordsPerMinute: Record<Pace, number> = { lento: 145, natural: 170, animado: 195 };

export async function transcribeTurn(audio: unknown, elapsed: unknown, signal: AbortSignal): Promise<VoiceTurn> {
  if (process.platform !== 'darwin') throw new Error('A voz nativa requer macOS.');
  if (!(audio instanceof ArrayBuffer) || audio.byteLength < 44 || audio.byteLength > maxBytes
    || typeof elapsed !== 'number' || !Number.isFinite(elapsed) || elapsed <= 0 || elapsed > maxRecordingSeconds + 1) {
    throw new Error('Gravação inválida.');
  }
  const directory = await mkdtemp(join(tmpdir(), 'anygoshi-voice-'));
  try {
    const file = join(directory, 'turn.wav');
    await writeFile(file, Buffer.from(audio), { mode: 0o600 });
    const { stdout } = await execute(helper, [file, String(elapsed)], {
      signal, timeout: 240_000,
    });
    return JSON.parse(stdout) as VoiceTurn;
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

export function speakNative(text: unknown, pace: unknown, signal: AbortSignal): Promise<void> {
  if (process.platform !== 'darwin' || typeof text !== 'string' || !text.trim()) {
    return Promise.reject(new Error('Não foi possível falar a resposta.'));
  }
  const rate = wordsPerMinute[paces.includes(pace as Pace) ? pace as Pace : 'natural'];
  return new Promise((resolve, reject) => {
    const child = execFile('/usr/bin/say', ['-v', 'Luciana', '-r', String(rate)], {
      signal, timeout: 35_000,
    }, error => error ? reject(error) : resolve());
    child.stdin?.on('error', reject);
    child.stdin?.end(text.slice(0, 450));
  });
}
