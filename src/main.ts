import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import Anthropic from '@anthropic-ai/sdk';
import { app, BrowserWindow, systemPreferences } from 'electron';
import { fetchImage } from './image-fetch';
import { channels } from './ipc';
import { transcribe } from './native-voice';
import { portraitFiles, PortraitFrameId } from './portrait-frames';
import { createConversation, MissingKeyError } from './reply';
import { createSegmenter } from './segmenter';
import { stopVoice, synthesize, warmUpVoice } from './tts';
import { inputSize } from './segmentation';
import type { VoiceTurn } from './voice';

// Chromium's FaceDetector (backed by macOS Vision) lets the being look at the person.
app.commandLine.appendSwitch('enable-blink-features', 'FaceDetector');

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

function noticeFor(error: unknown): string {
  if (error instanceof Anthropic.AuthenticationError) return 'Chave do Claude inválida.';
  if (error instanceof Anthropic.RateLimitError) return 'Claude ocupado. Tente daqui a pouco.';
  if (error instanceof Anthropic.APIConnectionError) return 'Sem conexão com o Claude.';
  if (error instanceof MissingKeyError) return 'Guarde a chave do Claude no Keychain (veja o README).';
  return 'O Claude não conseguiu responder agora.';
}

function openDisplay(): void {
  const window = new BrowserWindow({
    width: 320,
    height: 346,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    fullscreenable: false,
    show: false,
    webPreferences: { preload: join(__dirname, 'preload.js') },
  });

  // Cancels transcription, replies and speech still running when the window goes away.
  const voice = new AbortController();
  window.on('closed', () => voice.abort());
  const conversation = createConversation();

  // For tuning the prompt without speaking: ANYGOSHI_TEST_QUESTIONS="first|second" answers
  // these, in order, instead of what the microphone heard.
  const testQuestions = process.env.ANYGOSHI_TEST_QUESTIONS?.split('|') ?? [];

  async function converse(audio: unknown): Promise<VoiceTurn> {
    const transcript = testQuestions.shift() ?? await transcribe(audio, voice.signal);
    if (!transcript) return { transcript, notice: 'Não entendi a fala. Tente de novo.' };
    try {
      const started = Date.now();
      const reply = await conversation.reply(transcript, voice.signal);
      // For tuning the prompt: ANYGOSHI_LOG_REPLIES=1 prints every reply with its time.
      if (process.env.ANYGOSHI_LOG_REPLIES) console.log(JSON.stringify({ transcript, ms: Date.now() - started, reply }, null, 1));
      return { transcript, reply };
    } catch (error) {
      console.error('Falha ao gerar a resposta.', error);
      return { transcript, notice: noticeFor(error) };
    }
  }

  const { ipc } = window.webContents;
  ipc.once(channels.sceneReady, () => window.show());
  ipc.handle(channels.segment, (_, pixels) => segmentPixels(pixels));
  ipc.handle(channels.portraitFrame, (_, id) => readPortraitFrame(id));
  ipc.handle(channels.microphone, () =>
    process.platform !== 'darwin' || systemPreferences.askForMediaAccess('microphone'));
  ipc.handle(channels.camera, () =>
    process.platform !== 'darwin' || systemPreferences.askForMediaAccess('camera'));
  ipc.handle(channels.turn, (_, audio) => converse(audio));
  ipc.handle(channels.image, (_, url) => fetchImage(url, voice.signal));
  ipc.handle(channels.reset, () => conversation.reset());
  ipc.handle(channels.synthesize, (_, text) => synthesize(text, 'natural', voice.signal));

  window.loadFile(join(__dirname, 'renderer', 'index.html')).catch((error: unknown) => {
    console.error('Falha ao carregar a tela.', error);
    app.exit(1);
  });
}

void app.whenReady().then(() => {
  warmUpVoice();
  openDisplay();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) openDisplay();
  });
});

app.on('will-quit', stopVoice);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
