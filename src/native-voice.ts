// macOS speech: transcription through the native helper, and `say` as the fallback voice.
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { maxRecordingSeconds, Pace, sampleRate } from './voice';

import { existsSync } from 'node:fs';
import { hasSpeech } from './vad';
import { meter } from './usage';

const whisper = join(__dirname, '../vendor/whisper');
const cli = join(whisper, 'build/bin/whisper-cli');
// large-v3-turbo understands Brazilian Portuguese and technical names far better
// than base; base stays usable where only the old script ran.
const model = [join(whisper, 'turbo.bin'), join(whisper, 'base.bin')].find(existsSync) ?? join(whisper, 'turbo.bin');
export const whisperAvailable = () => existsSync(cli) && existsSync(model);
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
    if (!await hasSpeech(audio)) return '';
    await writeFile(file, Buffer.from(audio), { mode: 0o600 });
    if (meter.settings().recognition === 'whisper' && whisperAvailable()) {
      try {
        const { stdout } = await execute(cli, ['-m', model, '-l', 'pt', '-nt', '-np', '-t', '4', '-f', file], { signal, timeout: 30000 });
        const text = stdout.trim();
        if (text && !/^\[.*\]$/.test(text)) return text;
      } catch (error) {
        if (signal.aborted) throw error;
        console.warn('Whisper indisponível, usando a transcrição do Mac.');
      }
    }
    const { stdout } = await execute(helper, [file], { signal, timeout: 240_000 });
    return (JSON.parse(stdout) as { transcript: string }).transcript;
  });
}

/** Renders speech with the system voice, as WAV. */
export function sayToWav(text: string, pace: Pace, signal: AbortSignal): Promise<Buffer> {
  if (process.platform !== 'darwin') throw new Error('Não foi possível falar a resposta.');
  const rate = wordsPerMinute[pace];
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
