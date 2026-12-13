// Anygoshi's mood: a few feelings that outlast a reply. Claude says how much each
// exchange moved them; the app adds that up, lets it fade back to the baseline
// over a few minutes and tells Claude, at the next turn, how it feels now. The
// mood tints the reflexes (blinks, glances, resting posture); it never chooses
// what Anygoshi says or does. Shared by the main process and the renderer.

export const moodNames = ['happy', 'excited', 'close', 'confident'] as const;
export type MoodName = typeof moodNames[number];
/** Each from -1 to 1. */
export type Mood = Record<MoodName, number>;

/**
 * Where each feeling settles when nothing happens, at first: a little happy and
 * fond of the owner. Over many conversations Anygoshi's own resting mood drifts
 * from here (see memory/consolidate.ts).
 */
export const moodBaseline: Mood = { happy: 0.2, excited: 0, close: 0.3, confident: 0.1 };

// How fast a feeling fades: after about 2.5 minutes little is left.
const fadeSeconds = 60;
// The same kind of event, repeated, moves the mood less each time.
const fatigueSeconds = 120;
// No single exchange can swing a feeling more than this.
const maxChange = 0.6;

const clamp = (value: number) => Math.max(-1, Math.min(1, value));

/** The mood `seconds` later, faded toward the resting mood. */
export function fade(mood: Mood, seconds: number, baseline: Mood = moodBaseline): Mood {
  const keep = Math.exp(-Math.max(0, seconds) / fadeSeconds);
  const faded = { ...mood };
  for (const name of moodNames) faded[name] = baseline[name] + (mood[name] - baseline[name]) * keep;
  return faded;
}

/** How the mood sits: the feelings that are clearly away from the resting mood, in words. */
export function describeMood(mood: Mood, baseline: Mood = moodBaseline): string {
  const words: Record<MoodName, [string, string]> = {
    happy: ['sad', 'happy'],
    excited: ['bored', 'excited'],
    close: ['hurt by the owner', 'close to the owner'],
    confident: ['embarrassed', 'proud'],
  };
  const parts: string[] = [];
  for (const name of moodNames) {
    // Measured from the baseline: a little less happy than usual reads as a little sad.
    const offset = mood[name] - baseline[name];
    const away = Math.abs(offset);
    if (away < 0.15) continue;
    const degree = away > 0.65 ? 'very ' : away > 0.35 ? '' : 'a little ';
    parts.push(degree + words[name][offset > 0 ? 1 : 0]);
  }
  return parts.length ? parts.join(', ') : 'calm, at ease';
}

export interface MoodChange extends Mood {
  /** Why the exchange moved the mood, in a few words. */
  why: string;
}

/** The mood of one conversation, kept in the main process. */
export class MoodState {
  /** Where the feelings settle: Anygoshi's own resting mood. */
  baseline: Mood = { ...moodBaseline };
  private mood: Mood = { ...moodBaseline };
  private at = Date.now();
  // Recent change in each direction of each feeling, fading over two minutes.
  private fatigue = new Map<string, number>();
  private reason = '';

  /** The mood now. */
  now(): Mood {
    return fade(this.mood, (Date.now() - this.at) / 1000, this.baseline);
  }

  /** Adds Claude's change, damped when the same feeling keeps moving the same way. */
  apply(change: MoodChange): Mood {
    const now = Date.now();
    const elapsed = (now - this.at) / 1000;
    const mood = this.now();
    // Older changes tire the mood less as time passes.
    for (const [key, value] of this.fatigue) this.fatigue.set(key, value * Math.exp(-elapsed / fatigueSeconds));
    let largest = 0;
    for (const name of moodNames) {
      const delta = Math.max(-maxChange, Math.min(maxChange, Number(change[name]) || 0));
      if (!delta) continue;
      const key = `${name}${delta > 0 ? '+' : '-'}`;
      const tired = this.fatigue.get(key) ?? 0;
      const applied = delta / (1 + 2 * tired);
      mood[name] = clamp(mood[name] + applied);
      this.fatigue.set(key, tired + Math.abs(delta));
      largest = Math.max(largest, Math.abs(applied));
    }
    if (largest >= 0.1 && change.why) this.reason = change.why;
    this.mood = mood;
    this.at = now;
    return mood;
  }

  /** The mood in words, with the last reason while the mood is still away from calm. */
  describe(): string {
    const mood = this.now();
    const description = describeMood(mood, this.baseline);
    const settled = moodNames.every(name => Math.abs(mood[name] - this.baseline[name]) < 0.15);
    return settled || !this.reason ? description : `${description} (because: ${this.reason})`;
  }

  /** A new resting mood; the feelings fade toward it from now on. */
  setBaseline(baseline: Mood): void {
    this.mood = this.now();
    this.at = Date.now();
    this.baseline = { ...baseline };
  }

  reset(): void {
    this.mood = { ...this.baseline };
    this.at = Date.now();
    this.fatigue.clear();
    this.reason = '';
  }
}
