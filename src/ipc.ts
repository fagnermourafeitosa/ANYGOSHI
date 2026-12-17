// Contract between the main process and the renderer. The preload script exposes
// `AnygoshiBridge` as `window.anygoshi`; the main process handles each channel.
import type { PortraitFrameId } from './portrait-frames';
import type { Game, Habits } from './habits';
import type { Mood } from './mood';

/** What the addons show: whether one holds the conversation, and each one's state. */
export interface AddonView {
  holding: boolean;
  addons: Record<string, unknown>;
}
import type { EarlyReply, KnownAnimation, VoiceTurn } from './voice';

import type { Settings, createMeter } from './usage';
import type { Fact } from './memory/store';
export type Preferences = { kokoro: boolean; whisper: boolean; settings: Settings; stats: ReturnType<ReturnType<typeof createMeter>['totals']>; facts: Fact[] };
export const channels = {
  habits: 'company:habits',
  play: 'company:play',
  preferences: 'app:preferences',
  saveSettings: 'app:save-settings',
  editFact: 'memory:edit-fact',
  sceneReady: 'scene:ready',
  segment: 'segment:foreground',
  portraitFrame: 'portrait:frame',
  microphone: 'voice:microphone',
  camera: 'presence:camera',
  turn: 'voice:turn',
  synthesize: 'voice:synthesize',
  reset: 'voice:reset',
  image: 'image:fetch',
  debug: 'app:debug',
  devProgress: 'dev:progress',
  devJob: 'dev:job',
  announce: 'voice:announce',
  early: 'voice:early',
  asking: 'voice:asking',
  searching: 'voice:searching',
  remembered: 'memory:remembered',
  greet: 'company:greet',
  look: 'company:look',
  ownerHere: 'company:owner-here',
  longing: 'company:longing',
  addonSay: 'addons:say',
  addonView: 'addons:view',
  addonInput: 'addons:input',
} as const;

export interface AnygoshiBridge {
  habits(): Promise<Habits>;
  play(game: Game): Promise<Habits>;
  preferences(): Promise<Preferences>;
  saveSettings(settings: Settings): Promise<Preferences>;
  editFact(id: number, text: string | null): Promise<Preferences>;
  /** Tells the main process the first frame is painted, so the window can appear. */
  sceneReady(): void;
  /** Runs U²-Net on a 320×320 RGBA image and resolves with one alpha byte per pixel. */
  segmentForeground(pixels: Uint8ClampedArray): Promise<Uint8ClampedArray>;
  /** Reads a portrait PNG from `<userData>/portraits`, or undefined when it does not exist. */
  loadPortraitFrame(id: PortraitFrameId): Promise<Uint8Array<ArrayBuffer> | undefined>;
  requestMicrophone(): Promise<boolean>;
  /** Asks macOS for the camera, used only to find where the person's face is. */
  requestCamera(): Promise<boolean>;
  /** Transcribes a 16 kHz mono WAV and asks Claude for a reply, in dev mode when `dev`. */
  /** `before`: what Anygoshi was doing on its own when the owner started talking. */
  converse(wav: ArrayBuffer, dev: boolean, before?: string): Promise<VoiceTurn>;
  /** Called when a spec handed to Claude Code is done, with a note for Anygoshi. */
  onDevJob(listener: (note: string) => void): void;
  /** Has Anygoshi answer a note from the app (in dev mode), to be spoken. */
  announce(note: string): Promise<VoiceTurn>;
  /** Called on each tool dev mode uses while it prepares a reply. */
  onDevProgress(listener: (tool: string, detail: string) => void): void;
  /** Called when a turn goes to Claude, as opposed to one answered locally. */
  onAsking(listener: () => void): void;
  /** Called when a reply needs a web search first, as the search starts. */
  onSearching(listener: () => void): void;
  /** Called while a reply is still being written, once its speech and picture are known. */
  onEarly(listener: (early: EarlyReply) => void): void;
  /** Renders a piece of speech as WAV bytes; one already started for this turn is reused. */
  synthesize(text: string): Promise<Uint8Array<ArrayBuffer>>;
  /** Downloads the picture for a URL (image, Wikipedia article or any page) or, failing that, for a search; undefined if nothing usable. */
  fetchImage(url: string, search: string): Promise<{ bytes: Uint8Array<ArrayBuffer>; source: string } | undefined>;
  /** Whether the app was started with DEBUG=1, to show the debug panel. */
  debugMode(): Promise<boolean>;
  /** Starts a new conversation; the one before goes into the long memory. Resolves with the resting mood. */
  resetConversation(): Promise<Mood>;
  greet(): Promise<VoiceTurn>;
  /** The owner asked for a photo: Anygoshi sees the camera photo (JPEG) with their `words`. */
  look(photo: Uint8Array, words: string): Promise<VoiceTurn>;
  /** The camera sees the owner. Resolves with how much it missed them when this is a reunion. */
  ownerHere(): Promise<{ longing: number } | undefined>;
  /** How much it misses the owner, 0 to 1, sent now and then. */
  onLonging(listener: (level: number) => void): void;
  /** A line an addon says on its own (a timer rang), to speak when the moment is free. */
  onAddonSay(listener: (text: string) => void): void;
  /** What the addons show, now and whenever it changes. */
  addonView(): Promise<AddonView>;
  onAddonView(listener: (view: AddonView) => void): void;
  /** Hands an addon something from the screen (a picture pasted in). */
  addonInput(name: string, input: unknown): Promise<void>;
  /** What the body keeps from earlier conversations: its resting mood and the animations it made. */
  remembered(): Promise<{ baseline: Mood; animations: KnownAnimation[] }>;
}
