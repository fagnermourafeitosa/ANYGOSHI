// Shared by the renderer and the main process.
import type { Mood as Feelings, MoodChange } from './mood';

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
  // Where the body stands on the screen: -1 left or top edge, 1 right or bottom edge.
  x: [-1, 1],
  y: [-1, 1],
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
  /** Stays at its end pose after `duration`, until released: for a shape the owner asked to keep. */
  hold?: boolean;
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
  /** Held animations to let go at this moment, by name; "*" lets go of all. */
  release?: string[];
  animations: Animation[];
}

/** The body's many colors, when the owner never asked for a single one. */
export const defaultColor = 'original';

export interface VoiceReply {
  /** How this exchange moved Anygoshi's mood, decided before the speech. */
  mood: MoodChange;
  /** What Anygoshi says, in Brazilian Portuguese. */
  speech: string;
  /** The performance while speaking, in order; the first starts at word 0. */
  moments: Moment[];
  /** The posture held after speaking, until the next turn. */
  after: Posture;
  /** Stay as the emoji or image after speaking, until a later reply goes back to the body. */
  keep_form?: boolean;
  /** The emoji for "emoji" moments, or the fallback when the picture fails. May be empty. */
  emoji: string;
  /** A page or image URL showing the subject, for "image" moments. May be empty. */
  image_url: string;
  /** Search words naming the subject, used when the URL is empty or gives nothing. */
  image_search: string;
  /** A new body color as #rrggbb (or "original"), when the owner asked for one; empty keeps the current color. */
  color: string;
  /** What the owner asked, this turn, to be remembered at once. */
  remember?: string[];
  /** A request the addons missed, worded again so they understand it. */
  command?: string;
  /** The addons' fields (see src/addons/). */
  addons?: Record<string, unknown>;
}

/** An animation Anygoshi wrote in an earlier conversation, to reuse by name. */
export interface KnownAnimation {
  name: string;
  point: string;
  body: string;
}

/** The part of a reply written before the moments: enough to start the voice and the picture. */
export interface EarlyReply {
  speech: string;
  emoji: string;
  image_url: string;
  image_search: string;
  color: string;
  /** How the exchange moved the mood, feeling by feeling: known first, so the body can show it before the words. */
  feeling?: Partial<Feelings>;
}

// A sentence shorter than this many words joins the next one, so each piece
// of speech has room for its intonation.
const shortestSentence = 4;

/**
 * The speech cut into sentences, to synthesize one by one: the first can play
 * while the rest is still being made. Joined with spaces, they give the speech back.
 */
export function sentences(speech: string): string[] {
  const pieces = speech.trim().split(/(?<=[.!?…])\s+/).filter(Boolean);
  const joined: string[] = [];
  for (const piece of pieces) {
    const last = joined.length - 1;
    if (last >= 0 && joined[last].split(/\s+/).length < shortestSentence) joined[last] += ` ${piece}`;
    else joined.push(piece);
  }
  return joined;
}

/** A #rrggbb color or "original", lowercase, or undefined when the value is neither. */
export function parseColor(value: unknown): string | undefined {
  return typeof value === 'string' && /^(?:#[0-9a-f]{6}|original)$/i.test(value.trim()) ? value.trim().toLowerCase() : undefined;
}

/** A picture already turned into a cut-out, kept to form again at once (see the gallery addon). */
export interface SavedForm {
  /** What it is, as the owner named it. */
  label: string;
  /** The cut-out: a square PNG whose transparency is the silhouette. */
  png: Uint8Array;
  /** Where the silhouette is in it, and its proportions on screen. */
  bounds: { x: number; y: number; width: number; height: number };
  aspectRatio: number;
}

/** What the sky looks like, for the body to become. */
export type Sky = 'sun' | 'moon' | 'cloud' | 'rain' | 'storm' | 'snow' | 'fog';

/** The clock on screen: shown for a moment, kept until asked to leave, or gone. */
export type ClockChange = 'glance' | 'keep' | 'leave';

export interface VoiceTurn {
  transcript: string;
  reply?: VoiceReply;
  /** Anygoshi's mood right after the reply, for the reflexes to show. */
  mood?: Feelings;
  /** Its resting mood, where the feelings settle; it drifts over many conversations. */
  baseline?: Feelings;
  /** Answered locally by an addon, with no reply from Claude: the line to say, empty for silence. */
  said?: string;
  /** The owner asked Anygoshi to look: take a photo and send it with `look`. */
  look?: true;
  /** The person said who they are: once the line is spoken, learn their face. */
  meet?: boolean;
  /** The owner asked to be looked at: see who is there and greet them. */
  watch?: true;
  /** It asked who they are and waits for the answer, so the microphone stays open longer. */
  waiting?: boolean;
  /** A saved picture to turn into: at once when answered locally, after the speech in a reply. */
  form?: SavedForm;
  /** The body turns into the clock, or back. */
  clock?: ClockChange;
  /** The sky to become while the weather is told. */
  sky?: Sky;
  /** Search words for a picture to become for a moment, looking at the owner, without a word. */
  glimpse?: string;
  /** How long transcribing and replying took, in milliseconds. */
  timing?: { hearMs: number; thinkMs: number };
  notice?: string;
  /** There was a voice, and nothing could be made of it. */
  unheard?: true;
}
