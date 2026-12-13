// Contract between the main process and the renderer. The preload script exposes
// `AnygoshiBridge` as `window.anygoshi`; the main process handles each channel.
import type { PortraitFrameId } from './portrait-frames';
import type { VoiceReply, VoiceTurn } from './voice';

export const channels = {
  sceneReady: 'scene:ready',
  segment: 'segment:foreground',
  portraitFrame: 'portrait:frame',
  microphone: 'voice:microphone',
  transcribe: 'voice:turn',
  speak: 'voice:speak',
} as const;

export interface AnygoshiBridge {
  /** Tells the main process the first frame is painted, so the window can appear. */
  sceneReady(): void;
  /** Runs U²-Net on a 320×320 RGBA image and resolves with one alpha byte per pixel. */
  segmentForeground(pixels: Uint8ClampedArray): Promise<Uint8ClampedArray>;
  /** Reads a portrait PNG from `<userData>/portraits`, or undefined when it does not exist. */
  loadPortraitFrame(id: PortraitFrameId): Promise<Uint8Array<ArrayBuffer> | undefined>;
  requestMicrophone(): Promise<boolean>;
  transcribe(wav: ArrayBuffer, elapsed: number): Promise<VoiceTurn>;
  speak(reply: VoiceReply): Promise<void>;
}
