// What an idle action is. Each action of Anygoshi's own, in the silence, is one
// object: how likely it is in a given mood, how long it lasts, how it moves the
// body and how to tell Claude about it. To add one, write a file in actions/
// and list it in actions/index.ts; nothing else changes.
import type { Mood } from '../../mood';
import type { Posture } from '../../voice';

/** One run of an action: where it is, and the random choices made when it started. */
export interface IdleMoment {
  /** From 0 at the start to 1 at the end. */
  progress: number;
  /** Seconds since it started. */
  elapsed: number;
  /** -1 or 1, picked at the start: which way to go. */
  side: number;
  /** 0.4 to 1 in the direction of `side`, picked at the start: how far to go. */
  reach: number;
  /** -1 to 1, picked at the start: free for the action to use. */
  free: number;
}

/** What an action can do to the body, on top of the posture. */
export interface IdleBody {
  /** Draw a few particles away from the body, relative to the screen center. */
  spark(x: number, y: number, amount: number): void;
  add(key: keyof Posture, value: number): void;
  /** Looks somewhere, -1 to 1 like the gaze. */
  look(x: number, y: number): void;
  /** Throws sparks off the body, once per action: `amount` 0 to 1, `direction` in degrees, 0 up. */
  burst(amount: number, direction?: number): void;
}

export interface IdleAction {
  /** A short id, for logs. */
  readonly name: string;
  /** What it was doing, in English for Claude: "stretching on your own". */
  readonly doing: string;
  /** Shortest and longest duration, in seconds. */
  readonly duration: readonly [number, number];
  /** How likely it is now, relative to the others; 0 never. `drowsy` goes from 0 to 1. */
  weight(mood: Mood, drowsy: number): number;
  /** Moves the body for this frame. */
  play(moment: IdleMoment, body: IdleBody): void;
}

export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));

/** Rises and falls over an action: 0 at both ends, 1 in the middle; `rise` is the share spent rising. */
export function envelope(progress: number, rise = 0.25): number {
  const x = Math.min(clamp(progress / rise), clamp((1 - progress) / rise));
  return x * x * (3 - 2 * x);
}

/** Up and back down once over the action. */
export const arc = (progress: number) => Math.sin(Math.PI * clamp(progress));
