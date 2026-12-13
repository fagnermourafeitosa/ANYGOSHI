// Messages between the page and the animation worker.
import type { Animation } from '../voice';

/** What Claude's body code did to the body as a whole this frame. */
export interface BodyMotion {
  /** Offset in pixels. */
  x: number;
  y: number;
  /** Turn around the vertical axis and sideways tilt, in radians. */
  yaw: number;
  roll: number;
  scale: number;
  glow: number;
  /** Openness of each eye, 0–1. */
  eyeLeft: number;
  eyeRight: number;
  /** How much of the links orbit as a ring, 0–1, and its tilt in degrees. */
  ring: number;
  ringTilt: number;
}

export const restingMotion: BodyMotion = {
  x: 0, y: 0, yaw: 0, roll: 0, scale: 1, glow: 1, eyeLeft: 1, eyeRight: 1, ring: 0, ringTilt: 15,
};

export type ToWorker =
  | { type: 'start'; animation: Animation; time: number }
  /** Lets go of held animations by name; "*" means all. */
  | { type: 'release'; names: string[]; time: number }
  | { type: 'stop' }
  | { type: 'reset' }
  /** Animations from earlier conversations, to know by name. */
  | { type: 'learn'; animations: { name: string; point: string; body: string }[] }
  /** Four numbers per point: x, y, z in body units, then the node index (-1 for an eye). */
  | { type: 'frame'; time: number; points: Float32Array };

export type FromWorker =
  /** Three numbers per point: x and y offsets, then a glow multiplier. */
  | { type: 'frame'; offsets: Float32Array; body: BodyMotion; sparks: [number, number][]; active: number; gestures: number; started: number; join?: 'start' | 'end' }
  | { type: 'error'; name: string; message: string };
