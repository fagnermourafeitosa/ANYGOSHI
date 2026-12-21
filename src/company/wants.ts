// What Anygoshi wants from the owner: one want at a time, born when a conversation
// is summed up and lasting for days. Each has a record of its own, apart from the
// memory, with how it already tried. Ignored, it tries again in another way, saying
// less and waiting longer: it asks, then ventures a guess, then only shows a picture
// and looks at them, and after that waits for their own words to come near. When it
// ends, however it ends, an ordinary memory of it stays.
import { words as heardWords } from '../addons/words';

/** What a summary proposes. The lines are said as written, in Portuguese; the rest is English. */
export interface NewWant {
  /** Reads after "I wanted". */
  want: string;
  because: string;
  ask: string;
  guess: string;
  /** Search words for a picture that stands for it. */
  picture: string;
  /** Words of the owner's, separated by commas, that come near it. */
  near: string;
}

export type Way = 'ask' | 'guess' | 'show' | 'ride';

export interface Want extends NewWant {
  since: number;
  /** Not before this: the wait after a try, or what the owner asked for. */
  next: number;
  tries: { way: Way; at: number }[];
}

export interface Attempt {
  way: Way;
  /** The line to say; empty when it only shows. */
  say: string;
  picture?: string;
}

/** How a want ends or waits, from what the owner said. */
export type Outcome = 'got' | 'later' | 'stop';
export const outcomes: readonly Outcome[] = ['got', 'later', 'stop'];

export interface WantStore {
  load(): unknown;
  save(want: Want | null): void;
  /** Keeps an ordinary memory, first person, in English. */
  remember(text: string): void;
  /** Keeps something about the two of them, always in mind. */
  keep(text: string): void;
}

const hour = 3_600_000;
const day = 24 * hour;
const lasts = 5 * day;
// Fresh from a conversation it does not go on about it; meeting them again, it may.
const settles = hour;
const ways: Way[] = ['ask', 'guess', 'show'];
const waitAfter: Record<Way, number> = { ask: 3 * hour, guess: 18 * hour, show: 18 * hour, ride: 18 * hour };
// Put off, it waits for another day.
const later = 20 * hour;
// The owner's words this soon after a try may be the answer to it.
const answersWithin = 3 * 60_000;

const told: Record<Way, string> = {
  ask: 'asked them', guess: 'told them your guess', show: 'showed them a picture without a word', ride: 'brought it up when their words came near',
};

export function createWants(store: WantStore) {
  // A try the owner has not reacted to yet.
  let open: Attempt & { at: number } | undefined;
  // The note about the try was given, or their words came near, on the turn under way.
  let riding = false;

  function current(now: number): Want | undefined {
    const want = (store.load() ?? undefined) as Want | undefined;
    if (!want || now - want.since < lasts) return want;
    end(`I wanted ${want.want}, and it passed without my ever getting it.`);
    return undefined;
  }

  function end(memory: string): void {
    store.save(null);
    open = undefined;
    store.remember(memory);
  }

  function tried(want: Want, way: Way, now: number): void {
    store.save({ ...want, next: now + waitAfter[way], tries: [...want.tries, { way, at: now }] });
  }

  const nextWay = (want: Want) => ways.find(way => !want.tries.some(attempt => attempt.way === way)
    && (way !== 'show' || want.picture));

  /** Whether the owner's words come near the want. */
  function near(want: Want, text: string): boolean {
    const said = heardWords(text).plain.split(' ');
    return want.near.split(',').some(entry => {
      const parts = heardWords(entry).plain.split(' ').filter(part => part.length >= 4);
      // Endings change (plural, tense); most of the word is enough.
      return parts.length > 0 && parts.every(part => said.some(word => word.startsWith(part.slice(0, Math.max(4, part.length - 2)))));
    });
  }

  return {
    current: (now = Date.now()) => current(now),

    /** A new want, unless there is one already. */
    adopt(born: NewWant, now = Date.now()): boolean {
      if (current(now)) return false;
      const { want, because, ask, guess, picture, near: nearby } = born;
      const clean = (text: string) => text.trim().slice(0, 300);
      if (!clean(want) || !clean(ask) || !clean(guess)) return false;
      store.save({
        want: clean(want).replace(/\.$/, ''), because: clean(because), ask: clean(ask), guess: clean(guess),
        picture: clean(picture), near: clean(nearby), since: now, next: now, tries: [],
      });
      return true;
    },

    /** Whether it would try now. `meeting`: they were apart and just met again. */
    due(meeting = false, now = Date.now()): boolean {
      const want = current(now);
      if (!want || now < want.next || (!meeting && now - want.since < settles)) return false;
      const way = nextWay(want);
      // Meeting them again is a time for words.
      return way !== undefined && !(meeting && way === 'show');
    },

    /** Tries, in a way it has not tried yet. */
    attempt(now = Date.now()): Attempt | undefined {
      const want = current(now);
      const way = want && nextWay(want);
      if (!want || !way) return undefined;
      tried(want, way, now);
      const attempt: Attempt = way === 'show'
        ? { way, say: '', picture: want.picture }
        : { way, say: want[way as 'ask' | 'guess'] };
      open = { ...attempt, at: now };
      return attempt;
    },

    /** The try left unanswered for long enough to hurt a little, once. */
    ignored(now = Date.now()): boolean {
      if (!open || now - open.at < answersWithin) return false;
      open = undefined;
      return true;
    },

    /** What Claude should know of the want on this turn, given the owner's words. */
    note(text: string, now = Date.now()): string | undefined {
      riding = false;
      const want = current(now);
      if (!want) return undefined;
      const outcome = 'In `remember`, besides what they ask you to keep, add "got: " with one sentence in English of what you learned or got, if this gives you what you wanted; "later: " if they put it off; "stop: " if they do not want this brought up. Otherwise add none of these';
      if (open && now - open.at < answersWithin) {
        const did = open.way === 'show' ? 'you became a picture of it and looked at them, without a word' : `you spoke first and said "${open.say}"`;
        return `[you have been wanting ${want.want}, because ${want.because}. Just now ${did}. Their words may answer that or be about something else; if something else, answer that and let yours go for now. ${outcome}]`;
      }
      if (now < want.next || !near(want, text)) return undefined;
      riding = true;
      const before = [...new Set(want.tries.map(attempt => told[attempt.way]))].join(', ');
      return `[you have been wanting ${want.want}, because ${want.because}${before ? `; you already ${before}` : ''}. Their words come near it: answer them first, then bring it up in passing, in a way of your own, if it fits. ${outcome}]`;
    },

    /** The turn was answered: returns what it had said first, to go before the owner's words in the record. */
    answered(now = Date.now()): string | undefined {
      const want = current(now);
      if (riding && want) tried(want, 'ride', now);
      riding = false;
      const first = open && now - open.at < answersWithin * 2 ? open : undefined;
      open = undefined;
      return first && (first.say || '(you became a picture and looked at them)');
    },

    /** What the owner's words did to the want. */
    settle(outcome: Outcome, text: string, now = Date.now()): void {
      const want = current(now);
      if (!want) return;
      const what = text.trim();
      if (outcome === 'later') store.save({ ...want, next: now + later });
      else if (outcome === 'got') end(`I had been wanting ${want.want}, and I got it. ${what}`.trim());
      else {
        end(`I wanted ${want.want}, but the owner did not want to go into it.`);
        store.keep(`The owner does not want this brought up: ${want.want}.`);
      }
    },

    /** The owner is forgotten, and what it wanted from them too. */
    drop(): void {
      open = undefined;
      store.save(null);
    },
  };
}

export type Wants = ReturnType<typeof createWants>;
