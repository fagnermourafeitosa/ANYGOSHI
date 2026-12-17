// Life in the silence. With nobody talking, Anygoshi does small things of its
// own, decided here, with no call to Claude: the actions in actions/, each one
// an IdleAction (action.ts). Mostly it does nothing: the actions are rare and
// irregular, because a creature that never keeps still is tiring. After a long
// quiet it grows drowsy and dozes off. The mood sets the pace: excited, it moves
// more and stays awake; low, it barely moves.
//
// When the owner speaks in the middle of one of these, it reacts first: a
// dozing body wakes up groggy, and an interrupted one shows a small annoyance,
// less when it is fond of the owner. What it was doing goes to Claude with the
// turn, so the reply can carry it too.
import type { Mood } from '../../mood';
import type { Posture } from '../../voice';
import { clamp, type IdleAction } from './action';
import { favorite, period, readHabits, type Habits } from '../../habits';
import { invitation } from './actions/invitation';
import { idleActions } from './actions';

/** An action under way, with the random choices made when it started. */
interface Running {
  action: IdleAction;
  invitation?: boolean;
  start: number;
  duration: number;
  side: number;
  reach: number;
  free: number;
  burst?: boolean;
}

/** What the silence does to the body this frame, on top of the posture. */
export interface IdleShift {
  posture: Partial<Posture>;
  spark?: { x: number; y: number; amount: number };
  /** Where to look, when an action looks somewhere; -1 to 1 like the gaze. */
  look?: [number, number];
  /** Sparks to throw off the body this frame: amount and direction (degrees, 0 up). */
  burst?: [number, number];
}

// Seconds between chances to do something, before the mood changes them.
const gapShortest = 9;
const gapLongest = 30;
// At each chance, how often it chooses to do nothing at all.
const nothingChance = 0.45;
// Quiet this long (seconds) and it starts to doze; it takes this long to fall asleep.
const drowsyAfter = 150;
const fallAsleepIn = 90;
// Waking takes a moment: the drowsiness goes in about this long.
const wakeIn = 1.6;
// A small annoyance shows for this long.
const annoyedFor = 1.4;

export class IdleLife {
  /** `actions`: what it may pick from; every action in actions/ by default. */
  constructor(private readonly actions: readonly IdleAction[] = idleActions) {}

  private quietFor = 0;
  private drowsy = 0;
  private waking = false;
  private action?: Running;
  private previous?: IdleAction;
  habits: Habits = readHabits(undefined);
  private invited = -1;
  private invitationDelay = 9;
  private checkHour = 0;
  private hour = new Date().getHours();

  get playingWithLight(): boolean {
    return this.action?.action.name === 'firefly';
  }
  private untilNext = gapShortest + Math.random() * (gapLongest - gapShortest);
  private annoyedAt = -10;
  private annoyance = 0;

  /**
   * Advances the silence. `free`: nobody is talking, Anygoshi is not speaking
   * or thinking, and no gesture of Claude's is playing.
   */
  step(dt: number, time: number, free: boolean, mood: Mood, still: boolean): IdleShift {
    const { excited } = mood;
    if (!free) this.quietFor = 0;
    else this.quietFor += dt;

    // Drowsiness: long quiet brings it on; excitement keeps it away.
    const sleepyAfter = drowsyAfter * (1 + 0.8 * Math.max(0, excited));
    if (this.waking) {
      this.drowsy = Math.max(0, this.drowsy - dt / wakeIn);
      if (this.drowsy === 0) this.waking = false;
    } else if (free && this.quietFor > sleepyAfter) {
      this.drowsy = Math.min(1, this.drowsy + dt / fallAsleepIn);
    } else if (!free) {
      this.drowsy = Math.max(0, this.drowsy - dt / wakeIn);
    }

    // One invitation per time period, after a quiet stretch. Never wake up for it.
    if (time >= this.checkHour) {
      this.hour = new Date().getHours();
      this.checkHour = time + 30;
    }
    const slot = period(this.hour);
    if (!free || still || this.drowsy > 0) this.invitationDelay = 9;
    else if (!this.action && this.invited !== slot && (this.invitationDelay -= dt) <= 0) {
      const game = favorite(this.habits, this.hour);
      this.action = { ...this.start(invitation(game, this.hour), time), invitation: true };
      this.invited = slot;
      this.untilNext = gapShortest + Math.random() * (gapLongest - gapShortest);
    }

    // Now and then, a small action of its own.
    if (free && !still && !this.action && (this.untilNext -= dt) <= 0) {
      const pace = (1 - 0.35 * excited) * (1 + 1.5 * this.drowsy);
      this.untilNext = (gapShortest + Math.random() * (gapLongest - gapShortest)) * pace;
      // Dozing, it mostly keeps still; awake and excited, it acts more often.
      const nothing = nothingChance + 0.4 * this.drowsy - 0.15 * Math.max(0, excited);
      if (Math.random() >= nothing) this.action = this.choose(time, mood);
    }
    if (this.action && (still || !free || time - this.action.start >= this.action.duration)) this.action = undefined;

    const posture: Partial<Posture> = {};
    const add = (key: keyof Posture, value: number) => { posture[key] = (posture[key] ?? 0) + value; };
    let spark: IdleShift['spark'];
    let look: [number, number] | undefined;
    let burst: IdleShift['burst'];

    const running = this.action;
    if (running) {
      const elapsed = time - running.start;
      running.action.play(
        { progress: elapsed / running.duration, elapsed, side: running.side, reach: running.reach, free: running.free },
        {
          add,
          spark: (x, y, amount) => { spark = { x, y, amount }; },
          look: (x, y) => { look = [clamp(x, -1, 1), clamp(y, -1, 1)]; },
          burst: (amount, direction = 0) => {
            if (running.burst) return;
            running.burst = true;
            burst = [amount, direction];
          },
        },
      );
    }

    // Dozing: eyes heavy, stirring less, light low, looking down.
    if (this.drowsy > 0) {
      const d = this.drowsy;
      add('eyeOpen', -0.95 * d);
      add('energy', -0.18 * d);
      add('pulses', -2.5 * d);
      add('spin', -0.15 * d);
      add('glow', -0.25 * d);
      add('size', -0.03 * d);
      if (!look && d > 0.3) look = [0, 0.35 * d];
    }

    // Interrupted: a brief frown and a huff, fading.
    const since = time - this.annoyedAt;
    if (since < annoyedFor && this.annoyance > 0) {
      const amount = this.annoyance * Math.sin(Math.PI * clamp(since / annoyedFor));
      add('eyeSlant', 0.45 * amount);
      add('eyeOpen', -0.25 * amount);
      add('size', 0.04 * amount);
      add('eyeSmile', -0.3 * amount);
    }
    return { posture, look, spark, burst };
  }

  /**
   * The owner started talking. Wakes it, cuts any action short, and shows a
   * small annoyance when it was busy with something of its own. Returns what
   * it was doing, in a few words for Claude, or undefined when nothing.
   */
  interrupt(time: number, mood: Mood): string | undefined {
    const { happy, close } = mood;
    const parts: string[] = [];
    const quietMinutes = Math.floor(this.quietFor / 60);
    if (this.drowsy > 0.35) {
      parts.push(`you were ${this.drowsy > 0.85 ? 'asleep' : 'dozing off'} after ${quietMinutes} minutes of quiet, and the owner's voice woke you`);
    } else if (quietMinutes >= 2) {
      parts.push(`it had been quiet for ${quietMinutes} minutes`);
    }
    if (this.action && !this.action.invitation) parts.push(`you were ${this.action.action.doing} when the owner spoke`);

    const busy = (this.action !== undefined && !this.action.invitation) || this.drowsy > 0.35;
    if (busy) {
      // Fond of the owner, it barely minds; low, it minds more. Never much.
      this.annoyance = clamp((0.5 + 0.3 * Math.max(0, -happy)) * (1 - 0.6 * Math.max(0, close)) * (1 - 0.4 * Math.max(0, happy)), 0.1, 0.8);
      this.annoyedAt = time;
    }
    if (this.drowsy > 0) this.waking = true;
    this.action = undefined;
    this.quietFor = 0;
    this.untilNext = gapShortest + Math.random() * (gapLongest - gapShortest);
    return parts.length ? `${parts.join('; ')}.` : undefined;
  }

  /**
   * Something woke it with no annoyance (the owner came back into view): the
   * drowsiness goes and any action of its own stops.
   */
  wake(): void {
    if (this.drowsy > 0) this.waking = true;
    this.action = undefined;
    this.quietFor = 0;
  }

  /** Seconds since anyone last spoke. */
  get quiet(): number {
    return this.quietFor;
  }

  /** True while dozing or asleep, so blinks can slow down. */
  get dozing(): boolean {
    return this.drowsy > 0.35;
  }

  /** Picks an action by weight; the mood and the drowsiness set the weights. */
  private choose(time: number, mood: Mood): Running | undefined {
    const weights = this.actions.map(action => action === this.previous && this.actions.length > 1 ? 0 : Math.max(0, action.weight(mood, this.drowsy) || 0));
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    if (total <= 0) return undefined;
    let pick = Math.random() * total;
    const action = this.actions[weights.findIndex(weight => (pick -= weight) < 0)] ?? this.actions[0];
    return this.start(action, time);
  }

  private start(action: IdleAction, time: number): Running {
    this.previous = action;
    const [shortest, longest] = action.duration;
    const side = Math.random() < 0.5 ? -1 : 1;
    return {
      action,
      start: time,
      duration: Math.max(0.2, shortest + Math.random() * (longest - shortest)),
      side,
      reach: side * (0.4 + Math.random() * 0.6),
      free: Math.random() * 2 - 1,
    };
  }
}
