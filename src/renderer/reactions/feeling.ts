// The mood just moved: one reaction for each feeling rising or falling. The
// change comes first in Claude's reply, so the body shows it before the words.
import { arc, envelope } from '../idle/action';
import type { Reaction } from './reaction';

const always = () => 1;

/** Happier: a quick swell, a small jump and a ring of sparks. */
const burst: Reaction = {
  name: 'burst', trigger: 'happier', doing: 'bursting with joy', duration: [1.2, 1.6], weight: always,
  play({ progress: p }, body) {
    const amount = envelope(p, 0.2);
    const swell = arc(p / 0.5);
    body.burst(0.12);
    body.add('size', 0.1 * swell);
    body.add('y', -0.2 * arc(p / 0.4));
    body.add('eyeSmile', 0.7 * amount);
    body.add('glow', 0.3 * amount);
    body.add('pulses', 14 * amount);
  },
};

/** Sadder: loses height and light, the eyes fall. */
const deflate: Reaction = {
  name: 'deflate', trigger: 'sadder', doing: 'deflating', duration: [2, 2.6], weight: always,
  play({ progress: p }, body) {
    const amount = envelope(p, 0.25);
    body.add('y', 0.22 * amount);
    body.add('size', -0.07 * amount);
    body.add('stretch', -0.08 * amount);
    body.add('glow', -0.25 * amount);
    body.add('eyeOpen', -0.25 * amount);
    body.add('eyeSlant', -0.35 * amount);
    body.look(0, 0.5);
  },
};

/** Livelier: a fast shiver, signals everywhere. */
const buzz: Reaction = {
  name: 'buzz', trigger: 'livelier', doing: 'buzzing with excitement', duration: [1.1, 1.5], weight: always,
  play({ progress: p, elapsed }, body) {
    const amount = envelope(p, 0.2);
    body.add('tilt', 0.1 * Math.sin(elapsed * 26) * amount);
    body.add('x', 0.05 * Math.sin(elapsed * 31) * amount);
    body.add('pulses', 20 * amount);
    body.add('energy', 0.4 * amount);
    body.add('spin', 0.6 * amount);
    body.add('eyeOpen', 0.2 * amount);
    body.add('eyeSize', 0.1 * amount);
  },
};

/** Calmer: one long breath out, and it sits lower. */
const exhale: Reaction = {
  name: 'exhale', trigger: 'calmer', doing: 'letting out a long breath', duration: [2.4, 3], weight: always,
  play({ progress: p }, body) {
    const swell = arc(p / 0.35);
    const sink = p > 0.35 ? envelope(p, 0.3) : 0;
    body.add('size', 0.06 * swell - 0.04 * sink);
    body.add('energy', -0.2 * sink);
    body.add('pulses', -2 * sink);
    body.add('spin', -0.15 * sink);
    body.add('y', 0.12 * sink);
    body.add('eyeOpen', -0.35 * sink);
  },
};

/** Closer: comes nearer, leaning, eyes smiling. */
const nestle: Reaction = {
  name: 'nestle', trigger: 'closer', doing: 'nestling closer to the owner', duration: [2, 2.6], weight: always,
  play({ progress: p, side }, body) {
    const amount = envelope(p, 0.25);
    body.add('size', 0.08 * amount);
    body.add('y', 0.1 * amount);
    body.add('tilt', side * 0.15 * amount);
    body.add('eyeSmile', 0.75 * amount);
    body.add('eyeOpen', -0.3 * amount);
    body.add('glow', 0.15 * amount);
    body.look(0, 0);
  },
};

/** Hurt: pulls back a little and looks away. */
const withdraw: Reaction = {
  name: 'withdraw', trigger: 'hurt', doing: 'pulling back, hurt', duration: [2, 2.6], weight: always,
  play({ progress: p, side }, body) {
    const amount = envelope(p, 0.25);
    body.add('size', -0.08 * amount);
    body.add('x', side * 0.3 * amount);
    body.add('tilt', side * 0.1 * amount);
    body.add('eyeOpen', -0.2 * amount);
    body.add('glow', -0.15 * amount);
    if (amount > 0.3) body.look(side * 0.8, 0.2);
  },
};

/** Prouder: stretches up and holds a steady gaze. */
const tall: Reaction = {
  name: 'tall', trigger: 'prouder', doing: 'standing tall, proud', duration: [1.8, 2.4], weight: always,
  play({ progress: p }, body) {
    const amount = envelope(p, 0.25);
    body.add('stretch', 0.2 * amount);
    body.add('y', -0.15 * amount);
    body.add('size', 0.04 * amount);
    body.add('glow', 0.2 * amount);
    body.add('eyeOpen', 0.1 * amount);
    body.look(0, -0.15);
  },
};

/** Humbler: shrinks, the eyes darting. */
const small: Reaction = {
  name: 'small', trigger: 'humbler', doing: 'shrinking, embarrassed', duration: [1.8, 2.4], weight: always,
  play({ progress: p, elapsed }, body) {
    const amount = envelope(p, 0.25);
    body.add('size', -0.12 * amount);
    body.add('stretch', -0.1 * amount);
    body.add('y', 0.15 * amount);
    body.add('glow', -0.1 * amount);
    body.add('eyeSize', -0.08 * amount);
    body.look(Math.sign(Math.sin(elapsed * 5)) * 0.7 * amount, 0.3 * amount);
  },
};

export const feelingReactions: readonly Reaction[] = [burst, deflate, buzz, exhale, nestle, withdraw, tall, small];
