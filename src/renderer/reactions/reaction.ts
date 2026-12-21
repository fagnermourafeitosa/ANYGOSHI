// Reactions: small movements that answer something that happened. A trigger
// names what happened, never a movement; the catalog picks, by mood, which
// reaction answers, so the same event does not always get the same gesture.
// All local, no call to Claude. To add one, write it in its category's file and
// list it in index.ts; nothing else changes.
import type { Mood } from '../../mood';
import type { Posture } from '../../voice';
import { clamp, type IdleBody, type IdleMoment } from '../idle/action';
import type { IdleShift } from '../idle/life';

/** What happened, by category; a higher category cuts a lower one short. */
export const triggerCategories = {
  // The conversation.
  called: 'turn', waiting: 'turn', searching: 'turn', unheard: 'turn', failed: 'turn', interrupted: 'turn',
  // The mood just moved, one way or the other.
  happier: 'feeling', sadder: 'feeling', livelier: 'feeling', calmer: 'feeling',
  closer: 'feeling', hurt: 'feeling', prouder: 'feeling', humbler: 'feeling',
  // The owner in view of the camera.
  face_near: 'presence', face_gone: 'presence', stared_at: 'presence', stranger_seen: 'presence', nobody_here: 'presence',
  // The clock.
  morning: 'time', hour: 'time', evening: 'time', late: 'time', left_alone: 'time',
} as const;
export type Trigger = keyof typeof triggerCategories;
export type Category = typeof triggerCategories[Trigger];

// A feeling ranks with the turn: it arrives in the middle of one and must not wait behind it.
const rank: Record<Category, number> = { turn: 2, feeling: 2, presence: 1, time: 0 };

export interface TriggerDetail {
  /** -1 left, 1 right: the side it happened on, when it has one. */
  side?: number;
}

export interface Reaction {
  /** A short id, for logs. */
  readonly name: string;
  readonly trigger: Trigger;
  /** What it was doing, in English for Claude. */
  readonly doing: string;
  /** Shortest and longest duration, in seconds. */
  readonly duration: readonly [number, number];
  /**
   * How much this mood calls for it. Among several reactions to one trigger it
   * decides which is picked; it also sets how strongly the one picked plays.
   */
  weight(mood: Mood): number;
  /** Moves the body for this frame. */
  play(moment: IdleMoment, body: IdleBody): void;
}

interface Running {
  reaction: Reaction;
  start: number;
  duration: number;
  strength: number;
  side: number;
  reach: number;
  free: number;
  burst: boolean;
}

// The same reaction again within this many seconds plays weaker each time.
const habituation = 90;

export class Reactions {
  constructor(private readonly catalog: readonly Reaction[]) {}

  private running?: Running;
  private readonly lastFor = new Map<Trigger, Reaction>();
  private readonly plays = new Map<Reaction, number[]>();
  private note?: { doing: string; at: number };

  /** Something happened. Returns the reaction that answers, or undefined when a stronger one is playing. */
  react(trigger: Trigger, time: number, mood: Mood, detail: TriggerDetail = {}): Reaction | undefined {
    const category = triggerCategories[trigger];
    if (this.running && rank[triggerCategories[this.running.reaction.trigger]] > rank[category]) return undefined;
    const candidates = this.catalog.filter(reaction => reaction.trigger === trigger);
    if (!candidates.length) return undefined;
    // Not the same one twice in a row, when there is another.
    const previous = this.lastFor.get(trigger);
    const weights = candidates.map(reaction =>
      reaction === previous && candidates.length > 1 ? 0 : Math.max(0.05, reaction.weight(mood) || 0));
    let pick = Math.random() * weights.reduce((sum, weight) => sum + weight, 0);
    const reaction = candidates[weights.findIndex(weight => (pick -= weight) < 0)] ?? candidates[0];
    this.lastFor.set(trigger, reaction);

    const recent = (this.plays.get(reaction) ?? []).filter(at => time - at < habituation);
    this.plays.set(reaction, [...recent, time]);
    const [shortest, longest] = reaction.duration;
    const side = detail.side ? Math.sign(detail.side) : Math.random() < 0.5 ? -1 : 1;
    this.running = {
      reaction,
      start: time,
      duration: Math.max(0.2, shortest + Math.random() * (longest - shortest)),
      strength: clamp(reaction.weight(mood) || 0, 0.55, 1.2) * Math.max(0.4, 1 - 0.25 * recent.length),
      side,
      reach: side * (0.4 + Math.random() * 0.6),
      free: Math.random() * 2 - 1,
      burst: false,
    };
    // What the body did on its own is worth telling Claude; what the turn itself caused is not.
    if (category === 'presence' || category === 'time') this.note = { doing: reaction.doing, at: time };
    return reaction;
  }

  /** What the reaction playing now does to the body this frame, or undefined when none is. */
  step(time: number): IdleShift | undefined {
    const running = this.running;
    if (!running) return undefined;
    const elapsed = time - running.start;
    if (elapsed >= running.duration) {
      this.running = undefined;
      return undefined;
    }
    const shift: IdleShift = { posture: {} };
    const { strength } = running;
    running.reaction.play(
      { progress: elapsed / running.duration, elapsed, side: running.side, reach: running.reach, free: running.free },
      {
        add: (key: keyof Posture, value: number) => { shift.posture[key] = (shift.posture[key] ?? 0) + value * strength; },
        look: (x, y) => { shift.look = [clamp(x, -1, 1), clamp(y, -1, 1)]; },
        spark: (x, y, amount) => { shift.spark = { x, y, amount }; },
        burst: (amount, direction = 0) => {
          if (running.burst) return;
          running.burst = true;
          shift.burst = [amount * strength, direction];
        },
      },
    );
    return shift;
  }

  /** Stops whatever is playing. */
  stop(): void {
    this.running = undefined;
  }

  get playing(): Reaction | undefined {
    return this.running?.reaction;
  }

  /** What it did on its own in the last couple of minutes, for Claude; once. */
  takeNote(time: number): string | undefined {
    const note = this.note;
    this.note = undefined;
    return note && time - note.at < 120 ? note.doing : undefined;
  }
}
