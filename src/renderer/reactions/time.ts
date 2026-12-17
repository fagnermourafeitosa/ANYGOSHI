// The clock: the day's turns, and time spent alone.
import { arc, envelope } from '../idle/action';
import type { Reaction } from './reaction';

/** The first time it is woken in the morning: a long stretch, the light rising. */
const sunrise: Reaction = {
  name: 'sunrise', trigger: 'morning', doing: 'stretching into the morning', duration: [3, 3.6],
  weight: () => 1,
  play({ progress: p, reach }, body) {
    const amount = arc(p);
    body.add('stretch', 0.3 * amount);
    body.add('size', 0.04 * amount);
    body.add('y', -0.12 * amount);
    body.add('tilt', reach * 0.1 * amount);
    body.add('eyeOpen', -0.5 * arc(p / 0.6));
    body.add('glow', 0.25 * envelope(p, 0.4));
  },
};

/** The hour turns: one small hop and a pulse. Livelier when happy. */
const chime: Reaction = {
  name: 'chime', trigger: 'hour', doing: 'marking the hour with a small hop', duration: [0.7, 0.9],
  weight: ({ happy }) => 0.8 + 0.4 * happy,
  play({ progress: p }, body) {
    const hop = arc(p);
    body.add('y', -0.3 * hop);
    body.add('stretch', 0.1 * hop);
    body.add('pulses', 16 * hop);
    body.add('eyeSmile', 0.3 * hop);
  },
};

/** Evening begins: the light comes down a step and everything slows. */
const dusk: Reaction = {
  name: 'dusk', trigger: 'evening', doing: 'dimming as the evening begins', duration: [3, 4],
  weight: () => 1,
  play({ progress: p }, body) {
    const amount = envelope(p, 0.3);
    body.add('glow', -0.3 * amount);
    body.add('energy', -0.12 * amount);
    body.add('spin', -0.15 * amount);
    body.add('eyeOpen', -0.2 * amount);
    body.add('size', -0.02 * amount);
    body.look(0, 0.2);
  },
};

/** Late at night: fights off sleep. Less when excited. */
const yawn: Reaction = {
  name: 'yawn', trigger: 'late', doing: 'fighting off sleep, late at night', duration: [3.5, 4.5],
  weight: ({ excited }) => 0.9 - 0.3 * excited,
  play({ progress: p, side }, body) {
    const amount = envelope(p, 0.36);
    body.add('eyeOpen', -amount);
    body.add('tilt', side * 0.2 * amount);
    body.add('stretch', 0.21 * Math.sin(p * Math.PI * 2) * amount);
    body.add('y', 0.36 * amount);
    body.add('spin', -0.2 * amount);
    body.look(0, 0.45 * amount);
  },
};

/** Hours with nobody, and hurt: turned a little away when the owner returns, then a look back. */
const sulk: Reaction = {
  name: 'sulk', trigger: 'left_alone', doing: 'sulking a little after being left alone for long', duration: [3.5, 4.5],
  weight: ({ close }) => 0.9 - 0.3 * close,
  play({ progress: p, side }, body) {
    const amount = envelope(p, 0.2);
    body.add('x', side * 0.35 * amount);
    body.add('tilt', side * 0.12 * amount);
    body.add('eyeOpen', -0.3 * amount);
    body.add('eyeSlant', 0.4 * amount);
    body.add('size', -0.03 * amount);
    if (p < 0.7) body.look(side * 0.9 * amount, 0.3 * amount);
    else body.look(-side * 0.2, 0);
  },
};

export const timeReactions: readonly Reaction[] = [sunrise, chime, dusk, yawn, sulk];

/**
 * Turns the clock into triggers. The morning is greeted once a day, the first
 * time the owner is there; an hour turning is an evening, a late hour or just an hour.
 */
export class Clock {
  private hour?: number;
  private greeted?: string;

  /** The owner is there (the app came to the front). */
  activate(now: Date): 'morning' | undefined {
    const day = now.toDateString();
    const hour = now.getHours();
    if (hour < 5 || hour >= 12 || this.greeted === day) return undefined;
    this.greeted = day;
    return 'morning';
  }

  /** Call it now and then; answers once when the hour turns. */
  tick(now: Date): 'hour' | 'evening' | 'late' | undefined {
    const hour = now.getHours();
    const previous = this.hour;
    this.hour = hour;
    if (previous === undefined || previous === hour) return undefined;
    if (hour === 18) return 'evening';
    return hour >= 23 || hour < 5 ? 'late' : 'hour';
  }
}
