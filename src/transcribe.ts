// What the owner said: Whisper (whisper.cpp), running locally on a recording that
// is deleted as soon as it was read.
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { hasSpeech } from './vad';
import { maxRecordingSeconds, sampleRate } from './voice';

// Installed by scripts/whisper.sh; kept out of git.
const whisper = join(__dirname, '../vendor/whisper');
const cli = join(whisper, 'build/bin/whisper-cli');
// large-v3-turbo understands Brazilian Portuguese and technical names far better
// than base; base stays usable where only the old script ran.
const model = [join(whisper, 'turbo.bin'), join(whisper, 'base.bin')].find(existsSync) ?? join(whisper, 'turbo.bin');
export const whisperAvailable = () => existsSync(cli) && existsSync(model);
const execute = promisify(execFile);
// A 16-bit mono WAV header plus the longest allowed recording, with some slack.
const maxBytes = 44 + maxRecordingSeconds * sampleRate * 2 + 2_048;

/** The words in a recording, or an empty string when there are none. */
export async function transcribe(audio: unknown, signal: AbortSignal): Promise<string> {
  if (!(audio instanceof ArrayBuffer) || audio.byteLength < 44 || audio.byteLength > maxBytes) {
    throw new Error('Gravação inválida.');
  }
  if (!await hasSpeech(audio)) return '';
  const directory = await mkdtemp(join(tmpdir(), 'anygoshi-voice-'));
  try {
    const file = join(directory, 'turn.wav');
    await writeFile(file, Buffer.from(audio), { mode: 0o600 });
    const { stdout } = await execute(cli, ['-m', model, '-l', 'pt', '-nt', '-np', '-t', '4', '-f', file], { signal, timeout: 30_000 });
    const text = stdout.trim();
    // A sound it names instead of words, such as "[Música]".
    return /^\[.*\]$/.test(text) ? '' : text;
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
