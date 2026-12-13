// macOS speech: transcription through the native helper and synthesis through `say`.
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { maxRecordingSeconds, Pace, paces, sampleRate } from './voice';

const execute = promisify(execFile);
// Built by scripts/build.mjs from src/native/voice.swift.
const helper = join(__dirname, 'anygoshi-voice');
// A 16-bit mono WAV header plus the longest allowed recording, with some slack.
const maxBytes = 44 + maxRecordingSeconds * sampleRate * 2 + 2_048;
const wordsPerMinute: Record<Pace, number> = { lento: 150, natural: 175, animado: 200 };
const voice = 'Luciana';

async function withTempDir<T>(run: (directory: string) => Promise<T>): Promise<T> {
  const directory = await mkdtemp(join(tmpdir(), 'anygoshi-voice-'));
  try {
    return await run(directory);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

export function transcribe(audio: unknown, signal: AbortSignal): Promise<string> {
  if (process.platform !== 'darwin') throw new Error('A voz requer macOS.');
  if (!(audio instanceof ArrayBuffer) || audio.byteLength < 44 || audio.byteLength > maxBytes) {
    throw new Error('Gravação inválida.');
  }
  return withTempDir(async directory => {
    const file = join(directory, 'turn.wav');
    await writeFile(file, Buffer.from(audio), { mode: 0o600 });
    const { stdout } = await execute(helper, [file], { signal, timeout: 240_000 });
    return (JSON.parse(stdout) as { transcript: string }).transcript;
  });
}

/** Renders speech to a WAV so the renderer can play it and move the mouth with it. */
export function synthesize(text: unknown, pace: unknown, signal: AbortSignal): Promise<Buffer> {
  if (process.platform !== 'darwin' || typeof text !== 'string' || !text.trim()) {
    throw new Error('Não foi possível falar a resposta.');
  }
  const rate = wordsPerMinute[paces.includes(pace as Pace) ? pace as Pace : 'natural'];
  return withTempDir(async directory => {
    const file = join(directory, 'reply.wav');
    await new Promise<void>((resolve, reject) => {
      const child = execFile('/usr/bin/say', [
        '-v', voice, '-r', String(rate), '-o', file, '--file-format=WAVE', '--data-format=LEI16@22050',
      ], { signal, timeout: 30_000 }, error => error ? reject(error) : resolve());
      child.stdin?.on('error', reject);
      child.stdin?.end(text.slice(0, 450));
    });
    return readFile(file);
  });
}
