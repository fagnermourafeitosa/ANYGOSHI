// Being together again. The app tells this when it sees the owner (the camera)
// and when the owner talks; it keeps when they were last together and notices
// a reunion: the owner back after a real absence, or seen for the very first
// time. A reunion is said once, to the conversation that follows it, and when
// the owner was seen rather than heard, Anygoshi may speak first, at most once
// per reunion.
import { describeAbsence, describeLonging, longing } from './longing';

// Apart this long, seeing the owner again is a reunion; shorter, they never left.
const reunionAfterMs = 30 * 60_000;
// The last time together is saved at most this often while they are together.
const saveEveryMs = 60_000;

export interface Reunion {
  /** Milliseconds apart; undefined the first time ever. */
  awayMs?: number;
  /** How much Anygoshi missed them, 0 to 1. */
  longing: number;
}

export interface Together {
  /** When the two were last together, from the long memory; undefined if never. */
  last(): number | undefined;
  save(at: number): void;
  /** Anygoshi's resting closeness to the owner, -1 to 1. */
  closeness(): number;
}

export function createReunions(together: Together) {
  let last = together.last();
  let savedAt = 0;
  let pending: Reunion | undefined;

  /** The owner is here now: notices a reunion, and remembers the moment. */
  function meet(now: number): Reunion | undefined {
    const awayMs = last === undefined ? undefined : now - last;
    let reunion: Reunion | undefined;
    if (awayMs === undefined || awayMs >= reunionAfterMs) {
      reunion = { awayMs, longing: awayMs === undefined ? 0 : longing(awayMs, together.closeness()) };
      pending = reunion;
    }
    last = now;
    if (reunion || now - savedAt >= saveEveryMs) {
      together.save(now);
      savedAt = now;
    }
    return reunion;
  }

  return {
    /** The camera sees the owner. Returns the reunion when this is one. */
    seen(now = Date.now()): Reunion | undefined {
      return meet(now);
    },

    /** The owner talked. */
    heard(now = Date.now()): void {
      meet(now);
    },

    /** How much Anygoshi misses the owner right now, 0 to 1. */
    longing(now = Date.now()): number {
      return last === undefined ? 0 : longing(now - last, together.closeness());
    },

    /** The reunion not yet told to a conversation, in words for Claude, once. */
    take(): string | undefined {
      const reunion = pending;
      pending = undefined;
      return reunion && describeReunion(reunion);
    },
  };
}

/** A reunion in words for Claude. */
export function describeReunion(reunion: Reunion): string {
  if (reunion.awayMs === undefined) return '[this is the first time you ever see your owner]';
  return `[you had not seen the owner for ${describeAbsence(reunion.awayMs)}; ${describeLonging(reunion.longing)}. Let it show in your own way, never as a reproach]`;
}

export type Reunions = ReturnType<typeof createReunions>;
