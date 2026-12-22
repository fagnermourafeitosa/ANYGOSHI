import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import Anthropic from '@anthropic-ai/sdk';
import { app, BrowserWindow, screen, systemPreferences } from 'electron';
import { fetchImage } from './image-fetch';
import { configureMeter, LimitError, meter, validate, afterWake } from './usage';
import { available as hasKokoro } from './kokoro';
import { games, readHabits, reinforce } from './habits';
import { channels } from './ipc';
import { transcribe, whisperAvailable } from './native-voice';
import { portraitFiles, PortraitFrameId } from './portrait-frames';
import { createDevJobs } from './dev-jobs';
import { createDevTools } from './dev-tools';
import { createConversation, createSelf, MissingKeyError } from './reply';
import { createSegmenter } from './segmenter';
import { stopVoice, synthesize, warmUpVoice } from './tts';
import { createPrefetch } from './prefetch';
import { inputSize } from './segmentation';
import type { VoiceTurn } from './voice';
import { describeMood, type MoodChange, moodNames } from './mood';
import { createLife, type Life } from './memory/life';
import { createAddons } from './addons';
import { createLocator, macPlace } from './location';
import { serveRemote } from './remote';
import { createFaceReader } from './face';
import { createFaceFinder } from './face-finder';
import { asksToLook, asksToSee, createOwner, type Owner } from './company/owner';
import { type Arrival, arrivals, sights } from './company/who';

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

const faces = createFaceReader(join(app.getAppPath(), 'vendor', 'sface', 'sface.onnx'));
const finder = createFaceFinder(join(app.getAppPath(), 'vendor', 'yunet', 'yunet.onnx'));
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
  if (error instanceof LimitError) return error.message;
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
  // ANYGOSHI_REMOTE=<port> serves the screen to a browser instead (a tablet over
  // `adb reverse`), reaching the same handlers. The Mac then has no screen of its
  // own: the window is never loaded, so it neither shows nor opens a microphone.
  const remotePort = Number(process.env.ANYGOSHI_REMOTE) || undefined;
  const remote = remotePort ? serveRemote(join(__dirname, 'renderer'), remotePort) : undefined;
  window.on('closed', () => remote?.close());
  const send = (channel: string, ...args: unknown[]) => {
    if (!window.isDestroyed()) window.webContents.send(channel, ...args);
    remote?.send(channel, ...args);
  };
  // Two separate conversations of the same creature: normal mode has no tools;
  // dev mode has the local tools to read its own code and propose specs.
  const self = createSelf();
  life.attach(self.mood);
  // Normal mode remembers: the long memory comes into each conversation.
  const owner = createOwner({
    load: () => life.value('company:owner'),
    save: (value: Owner | null) => life.setValue('company:owner', value),
    keepName: (name, before) => life.keepName(name, before),
    spellName: name => life.spellName(name),
  });
  const conversation = createConversation(self, undefined, {
    ...life.remembering,
    wanting: words => owner.withStranger ? undefined : life.remembering.wanting(words),
    news: () => [owner.note(), addons.notes(), life.remembering.news()].filter(Boolean).join('\n') || undefined,
  });
  life.onEnd(() => {
    conversation.reset();
    owner.startOver();
  });
  // When a spec handed to Claude Code is done, Anygoshi is told and tells the owner.
  const jobs = createDevJobs(app.getAppPath(), result => {
    if (debug) console.log(`[dev] ${result.ok ? 'implementado' : 'falhou'} ${result.spec} → ${result.branch} (${result.worktree})`);
    const note = result.ok
      ? `The Claude Code session finished implementing ${result.spec}. It is committed on branch ${result.branch}, in the folder ${result.worktree}, for the developer to review. Its summary: ${result.summary}`
      : `The Claude Code session implementing ${result.spec} did not finish. Branch ${result.branch}, folder ${result.worktree}. What happened: ${result.summary}`;
    send(channels.devJob, note);
  });
  const runTool = createDevTools(app.getAppPath(), jobs);
  const devConversation = createConversation(self, {
    runTool,
    onTool(name, input) {
      const { path, pattern } = (input ?? {}) as { path?: unknown; pattern?: unknown };
      const detail = typeof pattern === 'string' ? pattern : typeof path === 'string' ? path : '';
      if (debug) console.log(`[dev] ${name} ${detail}`);
      send(channels.devProgress, name, detail);
    },
  });

  // Where it is: the tablet knows when it is the body; else, or failing that, the Mac.
  const locator = createLocator({
    askScreen: remote && (() => {
      if (!remote.visible()) return false;
      send(channels.locate);
      return true;
    }),
    mac: () => macPlace(join(__dirname, 'anygoshi-where.app')),
  });
  // A line said with no screen to say it is lost.
  let screenReady = false;
  // The addons the owner asked for (src/addons/): some words are answered locally.
  const addons = createAddons({
    say: (text, sky) => {
      if (debug) console.log(`[addon] diz: ${text}`);
      send(channels.addonSay, text, sky);
    },
    present: () => remote ? remote.visible() : screenReady && !window.isDestroyed(),
    locate: () => locator.locate(),
    online: () => !meter.settings().offline,
    show: view => { send(channels.addonView, view); },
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
    (url, search) => meter.settings().offline ? Promise.resolve(undefined) : fetchImage(url, search, voice.signal),
  );

  const cameraActive = () => (!window.isDestroyed() && window.isFocused() && window.isVisible() && !window.isMinimized()) || Boolean(remote?.visible());
  const inactiveCamera = 'Ative a janela do Anygoshi para tirar uma foto.';

  // When the owner last talked: what it wants waits for a quiet stretch.
  let lastHeard = 0;
  const quietMs = 3 * 60_000;

  async function converse(audio: unknown, dev: unknown, before: unknown): Promise<VoiceTurn> {
    prefetch.clear();
    const heard = Date.now();
    const raw = testQuestions.shift() ?? await transcribe(audio, voice.signal);
    // An answer to its own question needs no wake word.
    const transcript = owner.asking ? afterWake(raw, '') : afterWake(raw, meter.settings().wake);
    if (transcript === undefined) return { transcript: '', said: '' };
    if (raw && !transcript) return { transcript, said: 'Estou ouvindo.' };
    const hearMs = Date.now() - heard;
    // Noise the transcriber made nothing of: no answer, not even a notice.
    if (!transcript) return { transcript, said: '', unheard: true };
    const doing = typeof before === 'string' && before ? before.slice(0, 200) : undefined;
    lastHeard = Date.now();
    if (dev !== true && !owner.withStranger) life.heard();
    // An addon may answer on its own, with no call to Claude. While it wants to know
    // who the person is, a name comes before the addons, and they before a bare word.
    let local: ReturnType<typeof addons.hear>;
    const introduced = addons.holding() ? undefined : owner.hear(transcript, () => Boolean(local = addons.hear(transcript)));
    if (introduced) {
      if (debug) console.log(`[dono] ouvi "${transcript}" → ${introduced.say}`);
      return { transcript, said: introduced.say, meet: introduced.meet, timing: { hearMs, thinkMs: 0 } };
    }
    if (!local && !addons.holding() && asksToLook(transcript)) {
      if (!meter.settings().camera) return { transcript, notice: 'A câmera está desligada nos ajustes.' };
      const kept = owner.owner();
      if (kept?.faces.length || !faces.available()) return { transcript, said: '', watch: true, timing: { hearMs, thinkMs: 0 } };
      return { transcript, said: owner.greeting('introduce'), timing: { hearMs, thinkMs: 0 } };
    }
    local ??= addons.hear(transcript);
    if (local?.later) local = await local.later;
    if (local) {
      if (debug) console.log(`[addon] ouvi "${transcript}" → ${local.look ? '(foto)' : local.say || '(silêncio)'}`);
      if (local.look) {
        if (!cameraActive()) return { transcript, notice: inactiveCamera };
        if (!meter.settings().camera) return { transcript, notice: 'A câmera está desligada nos ajustes.' };
        try { meter.check(); } catch (error) { return { transcript, notice: noticeFor(error) }; }
        return { transcript, look: true, timing: { hearMs, thinkMs: 0 } };
      }

      return { transcript, said: local.say, form: local.form, clock: local.clock, sky: local.sky, timing: { hearMs, thinkMs: 0 } };
    }
    if (meter.settings().offline) return { transcript, said: 'Estou no modo local. Posso ajudar com os lembretes, o pomodoro e a galeria.' };
    return answer(transcript, dev === true, doing, hearMs);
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
    if (!cameraActive()) return Promise.resolve({ transcript: asked, notice: inactiveCamera });
    if (!meter.settings().camera) return Promise.resolve({ transcript: asked, notice: 'A câmera está desligada nos ajustes.' });
    if (!bytes || !asked) return Promise.resolve({ transcript: asked, notice: 'Não consegui tirar a foto.' });
    return answer(`${asked}\n${lookAsked}`, false, undefined, 0, asked, bytes);
  }

  /** Claude's reply to `transcript`, with its voice and picture started early. */
  async function answer(transcript: string, dev: boolean, doing: string | undefined, hearMs: number, heardAs = transcript, photo?: Uint8Array): Promise<VoiceTurn> {
    try {
      const started = Date.now();
      meter.check();
      send(channels.asking);
      if (dev !== true) life.beforeTurn();
      let earlyMs: number | undefined;
      const { reply, mood } = await (dev === true ? devConversation : conversation).reply(transcript, voice.signal, doing, early => {
        earlyMs = Date.now() - started;
        prefetch.startSpeech(early.speech);
        if (early.image_url || early.image_search) prefetch.startPicture(early.image_url, early.image_search);
        send(channels.early, early);
      }, photo, text => prefetch.startSpeech(text), () => send(channels.searching));
      const thinkMs = Date.now() - started;
      // Someone else's words never become what it keeps about the owner.
      if (dev !== true) {
        if (owner.withStranger) life.record(`(said by someone who is not the owner) ${heardAs}`, { ...reply, remember: [] });
        else life.record(heardAs, reply);
      }
      void addons.act(reply.addons);
      // They asked to see it and the reply is nothing but its picture: it stays, so they can look.
      const pictured = !photo && Boolean(reply.image_url || reply.image_search) && reply.moments.length > 0
        && reply.moments.every(moment => moment.form === 'image') && asksToSee(heardAs);
      if (pictured) reply.keep_form = true;
      const shown = reply.command?.trim() ? addons.run(reply.command, pictured) : undefined;
      // For tuning the prompt: ANYGOSHI_LOG_REPLIES=1 prints every reply with its time.
      if (process.env.ANYGOSHI_LOG_REPLIES) console.log(JSON.stringify({ transcript, ms: thinkMs, reply }, null, 1));
      if (debug) {
        const change = moodNames.filter(name => reply.mood[name]).map(name => `${name} ${signed(reply.mood[name])}`).join(' ');
        console.log(`[turno] ouvi "${heardAs}" · transcrição ${seconds(hearMs)}${reply.command ? ` · comando "${reply.command}"` : ''} · fala pronta ${earlyMs === undefined ? '—' : seconds(earlyMs)} · claude ${seconds(thinkMs)}`);
        console.log(`        humor Δ ${change || 'nenhum'}${reply.mood.why ? ` (${reply.mood.why})` : ''} → agora: ${describeMood(mood)}`);
        console.log(`        formas ${reply.moments.map(moment => moment.form).join(',')}${reply.keep_form ? ' (fica)' : ''}${reply.moments.some(moment => moment.animations.some(a => a.hold)) ? ' · forma presa' : ''}${reply.color ? ` · cor ${reply.color}` : ''}${reply.image_url || reply.image_search ? ` · imagem "${reply.image_search}" ${reply.image_url}` : ''}`);
      }
      return { transcript: heardAs, reply, ...shown, mood, baseline: self.mood.baseline, timing: { hearMs, thinkMs } };
    } catch (error) {
      console.error('Falha ao gerar a resposta.', error);
      return { transcript: heardAs, notice: noticeFor(error) };
    }
  }

  const { ipc } = window.webContents;
  function handle(channel: string, handler: (...args: any[]) => unknown): void {
    ipc.handle(channel, (_, ...args) => handler(...args));
    remote?.handle(channel, handler);
  }
  ipc.once(channels.sceneReady, () => window.show());
  // Always set: Chromium remembers a page's zoom, so a debug run would leave it 5x bigger.
  window.webContents.on('did-finish-load', () => window.webContents.setZoomFactor(zoom));
  handle(channels.segment, pixels => segmentPixels(pixels));
  handle(channels.portraitFrame, id => readPortraitFrame(id));
  handle(channels.microphone, () =>
    process.platform !== 'darwin' || systemPreferences.askForMediaAccess('microphone'));
  handle(channels.camera, () =>
    cameraActive() && meter.settings().camera && (process.platform !== 'darwin' || systemPreferences.askForMediaAccess('camera')));
  handle(channels.turn, async (audio, dev, before) => ({ ...await converse(audio, dev, before), waiting: owner.asking }));
  // Seeing the owner warms its mood; a face it does not know makes it a little wary.
  const stirred: Partial<Record<Arrival, MoodChange>> = {
    owner: { happy: 0.3, excited: 0.15, close: 0.3, confident: 0, why: 'you saw your owner' },
    stranger: { happy: 0, excited: 0.1, close: 0, confident: -0.25, why: 'you saw a face you do not know' },
    nobody: { happy: -0.2, excited: 0, close: 0, confident: 0, why: 'you opened your eyes and nobody was there' },
  };
  // How much it missed the owner, until the greeting says it.
  let missed = 0;
  handle(channels.greet, (arrival): VoiceTurn => {
    if (!arrivals.includes(arrival)) throw new Error('Chegada desconhecida.');
    if (addons.holding()) return { transcript: '', said: '' };
    let said = owner.greeting(arrival, missed);
    // Together again, what it wants may come right after the hello.
    const wish = arrival === 'owner' && life.wants.due(true) ? life.wants.attempt() : undefined;
    if (wish) said = `${said} ${wish.say}`;
    if (debug) console.log(`[dono] ao abrir (${arrival}): ${said}`);
    missed = 0;
    const change = stirred[arrival as Arrival];
    return { transcript: '', said, waiting: owner.asking || wish !== undefined, mood: change && self.mood.apply(change) };
  });
  const known = () => owner.known(faces.available());
  handle(channels.knownOwner, known);
  handle(channels.findFaces, (pixels, width) => finder.find(pixels, width));
  handle(channels.identifyFace, async crop => {
    const score = owner.score(await faces.read(crop));
    // For calibrating the limits in company/who.ts with a real face and camera.
    if (debug) console.log(`[dono] semelhança ${score?.toFixed(2) ?? '—'}`);
    return score;
  });
  handle(channels.rememberFace, async crops => {
    if (!Array.isArray(crops) || crops.length > 12) throw new Error('Rostos inválidos.');
    const looks: number[][] = [];
    if (faces.available()) for (const crop of crops) looks.push(await faces.read(crop));
    const said = owner.remember(looks);
    if (debug) console.log(`[dono] ${looks.length} olhares · ${owner.owner()?.faces.length ?? 0} rosto(s) guardado(s)`);
    return { said, known: known() };
  });
  handle(channels.forgetOwner, () => {
    owner.forget();
    life.wants.drop();
    return known();
  });
  handle(channels.sight, sight => {
    if (!sights.includes(sight)) throw new Error('Presença desconhecida.');
    if (debug) console.log(`[dono] vejo: ${sight}`);
    owner.see(sight);
  });
  handle(channels.look, (photo, words) => look(photo, words));
  handle(channels.addonInput, (name, input) => { if (typeof name === 'string') addons.receive(name, input); });
  // The camera sees the owner: a reunion, after a real absence, lets Anygoshi speak first.
  handle(channels.ownerHere, () => {
    const reunion = life.seen();
    // Focusing, it does not speak first.
    if (addons.holding()) return undefined;
    if (reunion) missed = reunion.longing;
    if (reunion && debug) console.log(`[companhia] reencontro · saudade ${reunion.longing.toFixed(2)}`);
    return reunion;
  });
  // What it wants from the owner: only with their face in view and after a quiet stretch.
  const quiet = () => owner.withOwner && !addons.holding() && Date.now() - lastHeard > quietMs;
  handle(channels.wantsNow, () => {
    if (life.wants.ignored()) self.mood.apply({ happy: -0.12, excited: 0, close: -0.05, confident: -0.05, why: 'they let what you want pass' });
    return quiet() && life.wants.due();
  });
  handle(channels.pursue, async (): Promise<VoiceTurn> => {
    const wish = quiet() && life.wants.due() ? life.wants.attempt() : undefined;
    if (!wish) return { transcript: '', said: '' };
    if (debug) console.log(`[vontade] ${wish.way}: ${wish.say || wish.picture}`);
    return { transcript: '', said: wish.say, glimpse: wish.picture, waiting: true };
  });
  // While apart, how much it misses the owner, for the body to show.
  const sendLonging = () => { send(channels.longing, life.longing()); };
  const longingTimer = setInterval(sendLonging, 60_000);
  window.webContents.on('did-finish-load', sendLonging);
  window.on('closed', () => clearInterval(longingTimer));
  // A note from the app itself (a finished job), answered in dev mode and spoken.
  handle(channels.announce, async (note): Promise<VoiceTurn> => {
    const transcript = `[note from the app, not the owner's words] ${String(note)}\nTell the owner in a few words, then wait for them.`;
    try {
      meter.check();
      send(channels.asking);
      const { reply, mood } = await devConversation.reply(transcript, voice.signal);
      return { transcript: '', reply, mood };
    } catch (error) {
      console.error('Falha ao avisar o fim do trabalho.', error);
      return { transcript: '', notice: 'Terminei de implementar. Veja a branch.' };
    }
  });
  handle(channels.image, async (url, search) => {
    if (meter.settings().offline) return;
    const picture = await prefetch.picture(String(url ?? ''), String(search ?? ''));
    if (debug) console.log(`[imagem] ${picture ? `de ${picture.source}` : 'nenhuma achada'}`);
    return picture;
  });
  const ownerSummary = () => {
    const kept = owner.owner();
    return kept && { name: kept.name, since: kept.since, face: kept.faces.length > 0 };
  };
  const preferences = () => ({ owner: ownerSummary(), kokoro: hasKokoro(), whisper: whisperAvailable(), settings: meter.settings(), stats: meter.totals(), facts: life.facts() });
  const habits = () => readHabits(life.value('company:habits'));
  handle(channels.habits, habits);
  handle(channels.play, game => {
    if (!games.includes(game)) throw Error('Brincadeira desconhecida.');
    const current = habits();
    reinforce(current, game, new Date().getHours());
    life.setValue('company:habits', current);
    return current;
  });
  handle(channels.preferences, () => preferences());
  handle(channels.saveSettings, value => {
    life.setValue('preferences', validate(value));
    prefetch.clear();
    if (meter.settings().offline || meter.settings().voice !== 'pocket') stopVoice();
    return preferences();
  });
  handle(channels.editFact, (id, text) => {
    life.editFact(id, text);
    return preferences();
  });
  handle(channels.debug, () => debug);
  handle(channels.reset, () => {
    life.close();
    conversation.reset();
    owner.startOver();
    devConversation.reset();
    self.mood.reset();
    return self.mood.baseline;
  });
  handle(channels.addonView, () => {
    screenReady = true;
    return addons.view();
  });
  handle(channels.located, answer => locator.answer(answer));
  handle(channels.remembered, () => ({ baseline: self.mood.baseline, animations: life.repertoire() }));
  // Closing the window ends the conversation.
  window.on('closed', () => life.close());
  handle(channels.synthesize, text => prefetch.speech(String(text ?? '')));
  // The tablet's browser asks for its own microphone and camera; the Mac's permissions do not apply.
  remote?.handle(channels.sceneReady, () => undefined);
  remote?.handle(channels.microphone, () => true);
  remote?.handle(channels.camera, () => Boolean(remote?.visible()) && meter.settings().camera);

  if (remote) return;
  window.loadFile(join(__dirname, 'renderer', 'index.html')).catch((error: unknown) => {
    console.error('Falha ao carregar a tela.', error);
    app.exit(1);
  });
}

void app.whenReady().then(() => {

  // The long memory, in one SQLite file in the app's data folder.
  const life = createLife(join(app.getPath('userData'), 'memory.sqlite'), line => { if (debug) console.log(line); });
  configureMeter(life, hasKokoro() ? 'alex' : 'pocket');
  if (!meter.settings().offline && meter.settings().voice === 'pocket') warmUpVoice();
  if (!meter.settings().offline) void life.start();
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
      // With nothing to sum up this comes within the quit just prevented, which would swallow it.
      setImmediate(() => app.quit());
    });
  });
});

app.on('will-quit', stopVoice);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
