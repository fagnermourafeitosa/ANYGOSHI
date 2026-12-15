// Anygoshi's voice: Kyutai Pocket TTS with its Portuguese voice "rafael", running
// locally. The official binary runs as a small HTTP server on localhost so the
// model stays loaded between replies. Falls back to macOS `say` when the binary
// is missing or the server fails.
import { ChildProcess, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { app } from 'electron';
import { kokoro, available as hasKokoro } from './kokoro';
import { meter } from './usage';
import { sayToWav } from './native-voice';
import { Pace, paces } from './voice';

// Downloaded by scripts/build.mjs; kept out of git.
const binary = join(app.getAppPath(), 'vendor', 'pocket-tts', 'pocket-tts-3.3.0-aarch64-apple-darwin', 'pocket-tts');
const startupMs = 120_000;
const speechTimeoutMs = 30_000;

let server: Promise<string> | undefined;
let child: ChildProcess | undefined;

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address() as { port: number };
      probe.close(() => resolve(port));
    });
  });
}

async function waitUntilUp(url: string, process: ChildProcess): Promise<void> {
  const deadline = Date.now() + startupMs;
  while (Date.now() < deadline) {
    if (process.exitCode !== null) throw new Error(`Pocket TTS saiu com código ${process.exitCode}.`);
    try {
      if ((await fetch(url, { signal: AbortSignal.timeout(1_000) })).ok) return;
    } catch {
      // Not listening yet.
    }
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  throw new Error('Pocket TTS não respondeu a tempo.');
}

/**
 * Starts the server once (the first run downloads the model weights into the
 * Hugging Face cache). A server that dies is started again on the next reply.
 */
function startServer(): Promise<string> {
  server ??= (async () => {
    const port = await freePort();
    const url = `http://127.0.0.1:${port}`;
    const process = spawn(binary, ['serve', '--language', 'portuguese', '--host', '127.0.0.1', '--port', String(port)], {
      stdio: ['ignore', 'ignore', 'pipe'],
    });
    child = process;
    process.stderr?.on('data', chunk => {
      const line = String(chunk).trim();
      if (/error|panic/i.test(line)) console.warn('Pocket TTS:', line);
    });
    process.once('exit', () => {
      if (child === process) {
        child = undefined;
        server = undefined;
      }
    });
    try {
      await waitUntilUp(url, process);
      return url;
    } catch (error) {
      process.kill();
      throw error;
    }
  })();
  return server;
}

export function voiceAvailable(): boolean {
  return process.platform === 'darwin' && process.arch === 'arm64' && existsSync(binary);
}

/** Loads the voice in the background so the first reply does not wait for it. */
export function warmUpVoice(): void {
  if (voiceAvailable()) startServer().catch(error => console.warn('Pocket TTS não iniciou.', error));
}

export function stopVoice(): void {
  child?.kill();
}

/** The server streams its WAV with placeholder sizes: fill in the real ones. */
function sealWav(wav: Buffer): Buffer {
  if (wav.length < 44 || wav.toString('ascii', 0, 4) !== 'RIFF' || wav.toString('ascii', 36, 40) !== 'data') {
    throw new Error('Áudio inesperado do Pocket TTS.');
  }
  // Skip the silence the model puts before the first word, keeping 50 ms of it.
  let first = 44;
  while (first + 1 < wav.length && Math.abs(wav.readInt16LE(first)) < 300) first += 2;
  const start = Math.max(44, first - 2_400);
  const sealed = Buffer.concat([wav.subarray(0, 44), wav.subarray(start)]);
  sealed.writeUInt32LE(sealed.length - 8, 4);
  sealed.writeUInt32LE(sealed.length - 44, 40);
  return sealed;
}

async function pocketToWav(text: string, signal: AbortSignal): Promise<Buffer> {
  const url = await startServer();
  const form = new FormData();
  form.append('text', text);
  const response = await fetch(`${url}/tts`, {
    method: 'POST',
    body: form,
    signal: AbortSignal.any([signal, AbortSignal.timeout(speechTimeoutMs)]),
  });
  if (!response.ok) throw new Error(`Pocket TTS respondeu ${response.status}.`);
  return sealWav(Buffer.from(await response.arrayBuffer()));
}

/**
 * Renders the reply's speech as WAV bytes for the renderer to play. Pocket TTS
 * has no speed control, so the pace only applies to the fallback voice.
 */
export async function synthesize(text: unknown, pace: unknown, signal: AbortSignal): Promise<Buffer> {
  if (typeof text !== 'string' || !text.trim()) throw new Error('Não foi possível falar a resposta.');
  const speech = text.trim().slice(0, 600);
  const settings = meter.settings();
  if (settings.voice !== 'pocket' && settings.voice !== 'system' && hasKokoro()) {
    try {
      return await kokoro(speech, settings.voice, signal);
    } catch {
      signal.throwIfAborted();
      console.warn('Kokoro indisponível. Usando a voz do sistema.');
    }
  }
  if (voiceAvailable() && settings.voice === 'pocket' && !settings.offline) {
    try {
      return await pocketToWav(speech, signal);
    } catch (error) {
      if (signal.aborted) throw error;
      console.warn('Pocket TTS falhou; usando a voz do sistema.', error);
    }
  }
  return sayToWav(speech, paces.includes(pace as Pace) ? pace as Pace : 'natural', signal);
}
