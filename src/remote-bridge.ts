// The bridge for a page served by src/remote.ts: the same `window.anygoshi` the
// preload script gives the Electron window, carried over HTTP to the Mac.
import { type AnygoshiBridge, channels } from './ipc';
import { decode, encode, remoteVisible } from './wire';

// The device is drawn 320 × 346 px. The layout viewport is widened in landscape so
// the whole device fits the height too; the browser scales it to the screen.
function fit(): void {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (!meta) return;
  // The page area's shape, unchanged by the viewport width (the browser's bars are left out).
  const aspect = innerWidth / innerHeight;
  meta.content = `width=${Math.ceil(Math.max(320, 352 * aspect))}`;
}
fit();
addEventListener('resize', fit);

const id = crypto.randomUUID();

async function invoke<T>(channel: string, ...args: unknown[]): Promise<T> {
  const response = await fetch('/invoke', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-anygoshi': '1' },
    body: JSON.stringify({ channel, args: encode(args) }),
  });
  const body = await response.json().catch(() => ({})) as { value?: unknown; error?: string };
  if (!response.ok) throw new Error(body.error ?? `Falha em ${channel} (${response.status}).`);
  return decode(body.value) as T;
}

const listeners = new Map<string, ((...args: any[]) => void)[]>();
function on(channel: string, listener: (...args: any[]) => void): void {
  listeners.set(channel, [...listeners.get(channel) ?? [], listener]);
}

// Tells the Mac whether this page is on screen, the condition for its camera.
const reportVisible = () => void invoke(remoteVisible, id, document.visibilityState === 'visible').catch(() => {});
document.addEventListener('visibilitychange', reportVisible);

const events = new EventSource(`/events?id=${id}`);
events.onopen = reportVisible;
// The Mac came back with another build: this page would not know what it now sends.
let version: string | undefined;
events.addEventListener('version', event => {
  const current = (event as MessageEvent<string>).data;
  if (version && version !== current) location.reload();
  version = current;
});
events.onmessage = event => {
  const [channel, ...args] = decode(JSON.parse(event.data as string)) as [string, ...unknown[]];
  for (const listener of listeners.get(channel) ?? []) listener(...args);
};

const bridge: AnygoshiBridge = {
  habits: () => invoke(channels.habits),
  play: game => invoke(channels.play, game),
  preferences: () => invoke(channels.preferences),
  saveSettings: settings => invoke(channels.saveSettings, settings),
  editFact: (id, text) => invoke(channels.editFact, id, text),
  sceneReady: () => void invoke(channels.sceneReady).catch(() => {}),
  segmentForeground: pixels => invoke(channels.segment, pixels),
  loadPortraitFrame: id => invoke(channels.portraitFrame, id),
  requestMicrophone: () => invoke(channels.microphone),
  requestCamera: () => invoke(channels.camera),
  converse: (wav, dev, before) => invoke(channels.turn, wav, dev, before),
  onDevJob: listener => on(channels.devJob, listener),
  announce: note => invoke(channels.announce, note),
  onDevProgress: listener => on(channels.devProgress, listener),
  fetchImage: (url, search) => invoke(channels.image, url, search),
  resetConversation: () => invoke(channels.reset),
  remembered: () => invoke(channels.remembered),
  onAddonSay: listener => on(channels.addonSay, listener),
  onLocate: listener => on(channels.locate, listener),
  located: answer => invoke(channels.located, answer),
  addonView: () => invoke(channels.addonView),
  addonInput: (name, input) => invoke(channels.addonInput, name, input),
  onAddonView: listener => on(channels.addonView, listener),
  greet: arrival => invoke(channels.greet, arrival),
  knownOwner: () => invoke(channels.knownOwner),
  findFaces: (pixels, width) => invoke(channels.findFaces, pixels, width),
  identifyFace: crop => invoke(channels.identifyFace, crop),
  rememberFace: crops => invoke(channels.rememberFace, crops),
  forgetOwner: () => invoke(channels.forgetOwner),
  sight: sight => invoke(channels.sight, sight),
  look: (photo, words) => invoke(channels.look, photo, words),
  ownerHere: () => invoke(channels.ownerHere),
  wantsNow: () => invoke(channels.wantsNow),
  pursue: () => invoke(channels.pursue),
  onLonging: listener => on(channels.longing, listener),
  debugMode: () => invoke(channels.debug),
  onAsking: listener => on(channels.asking, listener),
  onSearching: listener => on(channels.searching, listener),
  onEarly: listener => on(channels.early, listener),
  synthesize: text => invoke(channels.synthesize, text),
};

window.anygoshi = bridge;
