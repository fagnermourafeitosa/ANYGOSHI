import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import Anthropic from '@anthropic-ai/sdk';
import { app, BrowserWindow, screen, systemPreferences } from 'electron';
import { fetchImage } from './image-fetch';
import { channels } from './ipc';
import { transcribe } from './native-voice';
import { portraitFiles, PortraitFrameId } from './portrait-frames';
import { createDevJobs } from './dev-jobs';
import { createDevTools } from './dev-tools';
import { createConversation, createSelf, MissingKeyError } from './reply';
import { createSegmenter } from './segmenter';
import { stopVoice, synthesize, warmUpVoice } from './tts';
import { createPrefetch } from './prefetch';
import { inputSize } from './segmentation';
import type { VoiceTurn } from './voice';
import { describeMood, moodNames } from './mood';
import { createLife, type Life } from './memory/life';
import { createAddons } from './addons';

const signed = (value: number) => `${value > 0 ? '+' : ''}${value.toFixed(2)}`;
const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

// DEBUG=1 shows a panel under the device with the mood and each turn's details,
// and prints one short line per turn here.
const debug = process.env.DEBUG === '1';
const debugPanelHeight = 92;
// In debug the whole app is drawn five times bigger, as far as the screen allows,
// so the panel and the body can be read up close.
const debugZoom = 5;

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
  if (error instanceof MissingKeyError) return 'Guarde a chave do Claude no Keychain, como diz o README.';
  return 'O Claude não conseguiu responder agora.';
}

function openDisplay(life: Life): void {
  const width = 320;
  const height = 346 + (debug ? debugPanelHeight : 0);
  // The tallest screen fits the biggest zoom; the window opens there.
  const tallest = screen.getAllDisplays().reduce((best, display) => display.workArea.height > best.workArea.height ? display : best);
  const area = tallest.workArea;
  const zoom = debug ? Math.min(debugZoom, area.width / width, area.height / height) : 1;
  const window = new BrowserWindow({
    ...(debug ? { x: area.x + Math.floor((area.width - width * zoom) / 2), y: area.y } : {}),
    width: Math.floor(width * zoom),
    height: Math.floor(height * zoom),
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
  // Two separate conversations of the same creature: normal mode has no tools;
  // dev mode has the local tools to read its own code and propose specs.
  const self = createSelf();
  life.attach(self.mood);
  // Normal mode remembers: the long memory comes into each conversation.
  const conversation = createConversation(self, undefined, life.remembering);
  life.onEnd(() => conversation.reset());
  // When a spec handed to Claude Code is done, Anygoshi is told and tells the owner.
  const jobs = createDevJobs(app.getAppPath(), result => {
    if (debug) console.log(`[dev] ${result.ok ? 'implementado' : 'falhou'} ${result.spec} → ${result.branch} (${result.worktree})`);
    const note = result.ok
      ? `The Claude Code session finished implementing ${result.spec}. It is committed on branch ${result.branch}, in the folder ${result.worktree}, for the developer to review. Its summary: ${result.summary}`
      : `The Claude Code session implementing ${result.spec} did not finish. Branch ${result.branch}, folder ${result.worktree}. What happened: ${result.summary}`;
    if (!window.isDestroyed()) window.webContents.send(channels.devJob, note);
  });
  const runTool = createDevTools(app.getAppPath(), jobs);
  const devConversation = createConversation(self, {
    runTool,
    onTool(name, input) {
      const { path, pattern } = (input ?? {}) as { path?: unknown; pattern?: unknown };
      const detail = typeof pattern === 'string' ? pattern : typeof path === 'string' ? path : '';
      if (debug) console.log(`[dev] ${name} ${detail}`);
      if (!window.isDestroyed()) window.webContents.send(channels.devProgress, name, detail);
    },
  });

  // The addons the owner asked for (src/addons/): some words are answered locally.
  const addons = createAddons({
    say: text => { if (!window.isDestroyed()) window.webContents.send(channels.addonSay, text); },
    show: view => { if (!window.isDestroyed()) window.webContents.send(channels.addonView, view); },
    load: key => life.value(key),
    save: (key, value) => life.setValue(key, value),
    folder: name => join(app.getPath('userData'), 'addons', name),
  });

  // For tuning the prompt without speaking: ANYGOSHI_TEST_QUESTIONS="first|second" answers
  // these, in order, instead of what the microphone heard.
  const testQuestions = process.env.ANYGOSHI_TEST_QUESTIONS?.split('|') ?? [];

  // The voice and picture of the reply being written, started before it is done.
  const prefetch = createPrefetch(
    text => synthesize(text, 'natural', voice.signal),
    (url, search) => fetchImage(url, search, voice.signal),
  );

  async function converse(audio: unknown, dev: unknown, before: unknown): Promise<VoiceTurn> {
    prefetch.clear();
    const heard = Date.now();
    const transcript = testQuestions.shift() ?? await transcribe(audio, voice.signal);
    const hearMs = Date.now() - heard;
    // Noise the transcriber made nothing of: no answer, not even a notice.
    if (!transcript) return { transcript, said: '' };
    const doing = typeof before === 'string' && before ? before.slice(0, 200) : undefined;
    if (dev !== true) life.heard();
    // An addon may answer on its own, with no call to Claude.
    const local = addons.hear(transcript);
    if (local) {
      if (debug) console.log(`[addon] ouvi "${transcript}" → ${local.look ? '(foto)' : local.say || '(silêncio)'}`);
      if (local.look) return { transcript, look: true, timing: { hearMs, thinkMs: 0 } };
      return { transcript, said: local.say, form: local.form, timing: { hearMs, thinkMs: 0 } };
    }
    return answer(transcript, dev === true, doing, hearMs);
  }

  // Anygoshi speaks first: the owner came back into view after a while.
  const greeting = '[the owner has said nothing: they just came into view of your camera. You speak first: greet them as yourself, briefly, from what you remember and how you feel; then wait for them]';
  const greetingHeard = '(the owner came back into view; you spoke first)';
  // The first time it sees the owner after opening, it greets them looking at a camera photo.
  const firstSight = '[the owner has said nothing: you were just switched on and this is the first time you see them, through your camera; the photo is attached. You speak first: greet them naturally, as yourself, from what you remember and how you feel. If something in the photo, their face or what is around them, gives you a light joke, make it, kindly. Never say what mood or emotion they seem to be in. Then wait for them]';
  const firstSightHeard = '(you were switched on and saw the owner for the first time; you spoke first)';
  function greet(before: unknown, photo: unknown): Promise<VoiceTurn> {
    prefetch.clear();
    const doing = typeof before === 'string' && before ? before.slice(0, 200) : undefined;
    const bytes = jpeg(photo);
    if (bytes) return answer(firstSight, false, doing, 0, firstSightHeard, bytes);
    return answer(greeting, false, doing, 0, greetingHeard);
  }

  /** A JPEG from the camera, never anything bigger than a photo. */
  function jpeg(photo: unknown): Uint8Array | undefined {
    const bytes = photo instanceof Uint8Array ? photo : undefined;
    return bytes && bytes.byteLength <= 5_000_000 && bytes[0] === 0xff && bytes[1] === 0xd8 ? bytes : undefined;
  }

  // The owner asked for a photo: Claude sees it with their words.
  const lookAsked = '[the owner asked you to look: the photo from your camera is attached. Answer what they asked about it, as yourself, with a light, kind joke about them or what is around them when the photo gives you one. Never say what mood or emotion they seem to be in]';
  function look(photo: unknown, words: unknown): Promise<VoiceTurn> {
    prefetch.clear();
    const bytes = jpeg(photo);
    const asked = typeof words === 'string' ? words.trim() : '';
    if (!bytes || !asked) return Promise.resolve({ transcript: asked, notice: 'Não consegui tirar a foto.' });
    return answer(`${asked}\n${lookAsked}`, false, undefined, 0, asked, bytes);
  }

  /** Claude's reply to `transcript`, with its voice and picture started early. */
  async function answer(transcript: string, dev: boolean, doing: string | undefined, hearMs: number, heardAs = transcript, photo?: Uint8Array): Promise<VoiceTurn> {
    try {
      const started = Date.now();
      if (!window.isDestroyed()) window.webContents.send(channels.asking);
      if (dev !== true) life.beforeTurn();
      let earlyMs: number | undefined;
      const { reply, mood } = await (dev === true ? devConversation : conversation).reply(transcript, voice.signal, doing, early => {
        earlyMs = Date.now() - started;
        prefetch.startSpeech(early.speech);
        if (early.image_url || early.image_search) prefetch.startPicture(early.image_url, early.image_search);
        if (!window.isDestroyed()) window.webContents.send(channels.early, early);
      }, photo);
      const thinkMs = Date.now() - started;
      if (dev !== true) life.record(heardAs, reply);
      void addons.act(reply.addons);
      // For tuning the prompt: ANYGOSHI_LOG_REPLIES=1 prints every reply with its time.
      if (process.env.ANYGOSHI_LOG_REPLIES) console.log(JSON.stringify({ transcript, ms: thinkMs, reply }, null, 1));
      if (debug) {
        const change = moodNames.filter(name => reply.mood[name]).map(name => `${name} ${signed(reply.mood[name])}`).join(' ');
        console.log(`[turno] ouvi "${heardAs}" · transcrição ${seconds(hearMs)} · fala pronta ${earlyMs === undefined ? '—' : seconds(earlyMs)} · claude ${seconds(thinkMs)}`);
        console.log(`        humor Δ ${change || 'nenhum'}${reply.mood.why ? ` (${reply.mood.why})` : ''} → agora: ${describeMood(mood)}`);
        console.log(`        formas ${reply.moments.map(moment => moment.form).join(',')}${reply.keep_form ? ' (fica)' : ''}${reply.moments.some(moment => moment.animations.some(a => a.hold)) ? ' · forma presa' : ''}${reply.color ? ` · cor ${reply.color}` : ''}${reply.image_url || reply.image_search ? ` · imagem "${reply.image_search}" ${reply.image_url}` : ''}`);
      }
      return { transcript: heardAs, reply, mood, baseline: self.mood.baseline, timing: { hearMs, thinkMs } };
    } catch (error) {
      console.error('Falha ao gerar a resposta.', error);
      return { transcript: heardAs, notice: noticeFor(error) };
    }
  }

  const { ipc } = window.webContents;
  ipc.once(channels.sceneReady, () => window.show());
  // Always set: Chromium remembers a page's zoom, so a debug run would leave it 5x bigger.
  window.webContents.on('did-finish-load', () => window.webContents.setZoomFactor(zoom));
  ipc.handle(channels.segment, (_, pixels) => segmentPixels(pixels));
  ipc.handle(channels.portraitFrame, (_, id) => readPortraitFrame(id));
  ipc.handle(channels.microphone, () =>
    process.platform !== 'darwin' || systemPreferences.askForMediaAccess('microphone'));
  ipc.handle(channels.camera, () =>
    process.platform !== 'darwin' || systemPreferences.askForMediaAccess('camera'));
  ipc.handle(channels.turn, (_, audio, dev, before) => converse(audio, dev, before));
  ipc.handle(channels.greet, (_, before, photo) => greet(before, photo));
  ipc.handle(channels.look, (_, photo, words) => look(photo, words));
  ipc.handle(channels.addonInput, (_, name, input) => { if (typeof name === 'string') addons.receive(name, input); });
  // The camera sees the owner: a reunion, after a real absence, lets Anygoshi speak first.
  ipc.handle(channels.ownerHere, () => {
    const reunion = life.seen();
    // Focusing, it does not speak first.
    if (addons.holding()) return undefined;
    if (reunion && debug) console.log(`[companhia] reencontro · saudade ${reunion.longing.toFixed(2)}`);
    return reunion;
  });
  // While apart, how much it misses the owner, for the body to show.
  const sendLonging = () => { if (!window.isDestroyed()) window.webContents.send(channels.longing, life.longing()); };
  const longingTimer = setInterval(sendLonging, 60_000);
  window.webContents.on('did-finish-load', sendLonging);
  window.on('closed', () => clearInterval(longingTimer));
  // A note from the app itself (a finished job), answered in dev mode and spoken.
  ipc.handle(channels.announce, async (_, note): Promise<VoiceTurn> => {
    const transcript = `[note from the app, not the owner's words] ${String(note)}\nTell the owner in a few words, then wait for them.`;
    try {
      if (!window.isDestroyed()) window.webContents.send(channels.asking);
      const { reply, mood } = await devConversation.reply(transcript, voice.signal);
      return { transcript: '', reply, mood };
    } catch (error) {
      console.error('Falha ao avisar o fim do trabalho.', error);
      return { transcript: '', notice: 'Terminei de implementar. Veja a branch.' };
    }
  });
  ipc.handle(channels.image, async (_, url, search) => {
    const picture = await prefetch.picture(String(url ?? ''), String(search ?? ''));
    if (debug) console.log(`[imagem] ${picture ? `de ${picture.source}` : 'nenhuma achada'}`);
    return picture;
  });
  ipc.handle(channels.debug, () => debug);
  ipc.handle(channels.reset, () => {
    life.close();
    conversation.reset();
    devConversation.reset();
    self.mood.reset();
    return self.mood.baseline;
  });
  ipc.handle(channels.addonView, () => addons.view());
  ipc.handle(channels.remembered, () => ({ baseline: self.mood.baseline, animations: life.repertoire() }));
  // Closing the window ends the conversation.
  window.on('closed', () => life.close());
  ipc.handle(channels.synthesize, (_, text) => prefetch.speech(String(text ?? '')));

  window.loadFile(join(__dirname, 'renderer', 'index.html')).catch((error: unknown) => {
    console.error('Falha ao carregar a tela.', error);
    app.exit(1);
  });
}

void app.whenReady().then(() => {
  warmUpVoice();
  // The long memory, in one SQLite file in the app's data folder.
  const life = createLife(join(app.getPath('userData'), 'memory.sqlite'), line => { if (debug) console.log(line); });
  void life.start();
  openDisplay(life);
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) openDisplay(life);
  });
  // Before quitting, the conversation under way is summed up (for a few seconds at most).
  let kept = false;
  app.on('before-quit', event => {
    if (kept) return;
    event.preventDefault();
    void life.flush(10_000).finally(() => {
      kept = true;
      app.quit();
    });
  });
});

app.on('will-quit', stopVoice);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
