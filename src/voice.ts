// Shared by the renderer and the main process.
export const sampleRate = 16_000;
export const maxRecordingSeconds = 35;

export const paces = ['lento', 'natural', 'animado'] as const;
export type Pace = typeof paces[number];

/** Portrait expressions a reply can ask for. Each must exist in portrait-frames.ts. */
export const moods = ['neutro', 'alegria', 'curiosidade', 'surpresa', 'desconfianca', 'concentracao'] as const;
export type Mood = typeof moods[number];

/**
 * The body's posture, as numbers Claude composes (see the prompt). Ranges are
 * advisory: the renderer clamps every value to them.
 */
export const postureRanges = {
  size: [0.8, 1.25],
  energy: [0, 1],
  stretch: [0.8, 1.25],
  glow: [0, 1],
  spin: [-1.5, 1.5],
  pulses: [0, 25],
  bounce: [0, 1],
  tilt: [-0.35, 0.35],
  eyeOpen: [0, 1.4],
  eyeSize: [0.7, 1.4],
  eyeSmile: [0, 1],
  eyeSlant: [-1, 1],
  asymmetry: [-1, 1],
} as const;
export type Posture = Record<keyof typeof postureRanges, number>;

/** Where the eyes go. "you" is the person (the camera, when it is on). */
export const gazes = ['you', 'up', 'down', 'left', 'right', 'up_left', 'up_right', 'vacant'] as const;
export type Gaze = typeof gazes[number];

/** What the particles form: the body, the reply's emoji, or the reply's picture. */
export const forms = ['body', 'emoji', 'image'] as const;
export type Form = typeof forms[number];

/**
 * An animation Claude writes for the body: JavaScript run every frame in an
 * isolated worker (see animation-worker.ts and the prompt). Empty code reuses an
 * animation by name.
 */
export interface Animation {
  name: string;
  /** -1 to 1. */
  strength: number;
  /** Degrees on the screen: 0 up, 90 right. */
  direction: number;
  /** Seconds. */
  duration: number;
  /** Body of `(p, c, noise)`, run per node and eye center. */
  point: string;
  /** Body of `(b, c, noise)`, run once per frame. */
  body: string;
}

/** A keyframe of the performance, starting at a word of the speech. */
export interface Moment {
  /** What the character feels here and how it would show it physically, written before the motion. */
  intent: string;
  /** Index of the word in `speech` (split on spaces, from 0) where this starts. */
  at_word: number;
  posture: Posture;
  gaze: Gaze;
  form: Form;
  animations: Animation[];
}

export interface VoiceReply {
  /** What Anygoshi says, in Brazilian Portuguese. */
  speech: string;
  /** The performance while speaking, in order; the first starts at word 0. */
  moments: Moment[];
  /** The posture held after speaking, until the next turn. */
  after: Posture;
  /** The emoji for "emoji" moments, or the fallback when the picture fails. May be empty. */
  emoji: string;
  /** A direct image URL or a Wikipedia article URL, for "image" moments. May be empty. */
  image_url: string;
}

export interface VoiceTurn {
  transcript: string;
  reply?: VoiceReply;
  notice?: string;
}
