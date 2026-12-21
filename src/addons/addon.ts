// What an addon is: a small skill of Anygoshi's that the owner asked for, kept
// apart from the creature itself. An addon may:
// - understand some of the owner's words on its own, with no call to Claude
//   (fixed commands, parsed locally), and answer them with a short local line;
// - hold the conversation, so nothing else is answered while it is on;
// - add a field to Claude's reply, when only Claude can understand the request,
//   and act on it once the reply is written;
// - speak on its own when something it keeps track of happens;
// - show its state on screen (see renderer/addons/).
// To add one, write a folder here and list it in index.ts; nothing else changes.
import type { z } from 'zod';
import type { Place } from '../location';
import type { ClockChange, SavedForm, Sky } from '../voice';

/** What an addon answers to words it understood. */
export interface Heard {
  /** A short line to say out loud, locally; empty to stay silent. */
  say: string;
  /** The owner wants Anygoshi to look: a camera photo goes to Claude with their words. */
  look?: true;
  /** A saved picture to turn into. */
  form?: SavedForm;
  /** The body turns into the clock, or back. */
  clock?: ClockChange;
  /** The sky to become while `say` is said. */
  sky?: Sky;
  /** The answer takes a moment to find: this is it, in place of the rest. */
  later?: Promise<Heard>;
  /** `say` is the answer itself, so it is said even when Claude passed the request on. */
  tells?: true;
  /** Understood, but it could not be done; `say` tells why. */
  missed?: true;
}

/** What the app gives an addon. */
export interface AddonHost {
  /** Says a line out loud, locally, as soon as the moment is free. */
  say(text: string): void;
  /** Whether a screen is there to say it now; without one a line is lost. */
  present(): boolean;
  /** Where Anygoshi is, or undefined when it may not know. */
  locate(): Promise<Place | undefined>;
  /** False when the owner wants nothing to leave the Mac. */
  online(): boolean;
  /** The addon's state changed: the screen is redrawn. */
  changed(): void;
  /** A small value kept across runs, in the long memory. */
  load<T>(key: string): T | undefined;
  save(key: string, value: unknown): void;
  /** A folder of its own for files, created on first use. */
  readonly folder: string;
}

/** An addon as listed in index.ts: what Claude must know about it, and how to start it. */
export interface AddonModule {
  /** A short id, also the key of its state on screen and of its reply field. */
  readonly name: string;
  /** A field of Claude's reply, and how to fill it, in English for Claude. */
  readonly reply?: { field: z.ZodType; instructions: string };
  /** What it does and the wording it understands, in English for Claude, who words misheard requests again and tells the owner what they can ask. */
  readonly can?: string;
  create(host: AddonHost): Addon;
}

export interface Addon {
  /** Understands the owner's words on its own, or returns undefined to let them pass. */
  hear?(words: Words): Heard | undefined;
  /** True while it holds the conversation: words it does not understand are not answered. */
  holding?(): boolean;
  /** Acts on its field of a reply. Resolves with a line to say when it failed. */
  onReply?(value: unknown): Promise<string | undefined>;
  /** What Claude should know of its state this turn, in one line. */
  note?(): string | undefined;
  /** Its state for the screen, or undefined when there is nothing to show. */
  state?(): unknown;
  /** Something the screen hands it (a picture pasted in). */
  receive?(input: unknown): void;
}

/** The owner's words, as heard and in a form easy to match. */
export interface Words {
  /** As transcribed. */
  text: string;
  /** Lower case, without accents or punctuation, single spaces. */
  plain: string;
  /** Claude worded this, so it is surely a request and names can be matched loosely. */
  mended?: true;
}
