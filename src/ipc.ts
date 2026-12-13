// Contract between the main process and the renderer. The preload script exposes
// `AnygoshiBridge` as `window.anygoshi`; the main process handles each channel.
import type { PortraitFrameId } from './portrait-frames';
import type { VoiceReply, VoiceTurn } from './voice';

export const channels = {
  sceneReady: 'scene:ready',
  segment: 'segment:foreground',
  portraitFrame: 'portrait:frame',
  microphone: 'voice:microphone',
  camera: 'presence:camera',
  turn: 'voice:turn',
  synthesize: 'voice:synthesize',
  reset: 'voice:reset',
  image: 'image:fetch',
} as const;

export interface AnygoshiBridge {
  /** Tells the main process the first frame is painted, so the window can appear. */
  sceneReady(): void;
  /** Runs U²-Net on a 320×320 RGBA image and resolves with one alpha byte per pixel. */
  segmentForeground(pixels: Uint8ClampedArray): Promise<Uint8ClampedArray>;
  /** Reads a portrait PNG from `<userData>/portraits`, or undefined when it does not exist. */
  loadPortraitFrame(id: PortraitFrameId): Promise<Uint8Array<ArrayBuffer> | undefined>;
  requestMicrophone(): Promise<boolean>;
  /** Asks macOS for the camera, used only to find where the person's face is. */
  requestCamera(): Promise<boolean>;
  /** Transcribes a 16 kHz mono WAV and asks Claude for a reply. */
  converse(wav: ArrayBuffer): Promise<VoiceTurn>;
  /** Renders the reply's speech as WAV bytes. */
  synthesize(reply: VoiceReply): Promise<Uint8Array<ArrayBuffer>>;
  /** Downloads an image (direct URL or Wikipedia article), or undefined if not usable. */
  fetchImage(url: string): Promise<Uint8Array<ArrayBuffer> | undefined>;
  /** Starts a new conversation: Claude forgets everything said so far. */
  resetConversation(): Promise<void>;
}
