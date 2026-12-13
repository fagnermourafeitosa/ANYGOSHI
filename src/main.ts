import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { app, BrowserWindow, systemPreferences } from 'electron';
import { channels } from './ipc';
import { speakNative, transcribeTurn } from './native-voice';
import { portraitFiles, PortraitFrameId } from './portrait-frames';
import { createSegmenter } from './segmenter';
import { inputSize } from './segmentation';

const segment = createSegmenter(join(app.getAppPath(), 'assets', 'models', 'u2netp.onnx'));

async function readPortraitFrame(id: unknown): Promise<Buffer | undefined> {
  if (typeof id !== 'string' || !Object.hasOwn(portraitFiles, id)) return undefined;
  const file = join(app.getPath('userData'), 'portraits', portraitFiles[id as PortraitFrameId]);
  try {
    return await readFile(file);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
}

function segmentPixels(pixels: unknown): Promise<Uint8ClampedArray> {
  if (!(pixels instanceof Uint8ClampedArray) || pixels.length !== inputSize * inputSize * 4) {
    throw new Error('Dados de imagem inválidos.');
  }
  return segment(pixels);
}

function openDisplay(): void {
  const window = new BrowserWindow({
    width: 320,
    height: 320,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    fullscreenable: false,
    show: false,
    webPreferences: { preload: join(__dirname, 'preload.js') },
  });

  // Cancels transcription and speech still running when the window goes away.
  const voice = new AbortController();
  window.on('closed', () => voice.abort());

  const { ipc } = window.webContents;
  ipc.once(channels.sceneReady, () => window.show());
  ipc.handle(channels.segment, (_, pixels) => segmentPixels(pixels));
  ipc.handle(channels.portraitFrame, (_, id) => readPortraitFrame(id));
  ipc.handle(channels.microphone, () =>
    process.platform !== 'darwin' || systemPreferences.askForMediaAccess('microphone'));
  ipc.handle(channels.transcribe, (_, audio, elapsed) => transcribeTurn(audio, elapsed, voice.signal));
  ipc.handle(channels.speak, (_, text, pace) => speakNative(text, pace, voice.signal));

  window.loadFile(join(__dirname, 'renderer', 'index.html')).catch((error: unknown) => {
    console.error('Falha ao carregar a tela.', error);
    app.exit(1);
  });
}

void app.whenReady().then(() => {
  openDisplay();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) openDisplay();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
