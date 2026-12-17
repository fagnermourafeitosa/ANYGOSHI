// The conversation: what happens around a turn, outside Claude's own score.
import { arc, envelope } from '../idle/action';
import type { Reaction } from './reaction';

/** Called after a long quiet: pops up, eyes wide. Stronger when fond of the owner. */
const perk: Reaction = {
  name: 'perk', trigger: 'called', doing: 'perking up at the owner\'s voice', duration: [0.9, 1.2],
  weight: ({ close }) => 0.85 + 0.35 * close,
  play({ progress: p }, body) {
    const lift = envelope(p, 0.2);
    body.add('y', -0.25 * arc(p / 0.5));
    body.add('stretch', 0.12 * lift);
    body.add('eyeOpen', 0.3 * lift);
    body.add('eyeSize', 0.12 * lift);
    body.add('glow', 0.15 * lift);
    body.look(0, 0);
  },
};

/** A reply taking long: looks up and aside, ticking. Sure of itself, it shows it more. */
const impatient: Reaction = {
  name: 'impatient', trigger: 'waiting', doing: 'waiting impatiently for an answer', duration: [2.4, 3.2],
  weight: ({ confident }) => 0.8 + 0.4 * confident,
  play({ progress: p, elapsed, side }, body) {
    const amount = envelope(p, 0.2);
    if (amount > 0.3) body.look(side * 0.7, -0.6);
    body.add('pulses', 8 * amount);
    body.add('tilt', side * 0.1 * amount);
    body.add('y', 0.06 * Math.sin(elapsed * 9) * amount);
    body.add('eyeOpen', -0.15 * amount);
    body.add('eyeSlant', 0.2 * amount);
  },
};

/** Searching the web: a light leaves the body and sweeps around it, the eyes after it. */
const radar: Reaction = {
  name: 'radar', trigger: 'searching', doing: 'searching the web', duration: [3, 4.5],
  weight: () => 1,
  play({ progress: p, elapsed, side }, body) {
    const amount = envelope(p, 0.15);
    const angle = elapsed * 3.2 * side;
    body.spark(Math.cos(angle) * 118, Math.sin(angle) * 105, 0.75 * amount);
    body.look(Math.cos(angle) * 0.8 * amount, Math.sin(angle) * 0.7 * amount);
    body.add('spin', 0.5 * amount);
    body.add('pulses', 10 * amount);
    body.add('eyeSize', 0.08 * amount);
  },
};

/** Nothing understood: a tilt, one eye bigger than the other. */
const puzzled: Reaction = {
  name: 'puzzled', trigger: 'unheard', doing: 'puzzled, not having understood', duration: [1.8, 2.4],
  weight: () => 1,
  play({ progress: p, side }, body) {
    const amount = envelope(p, 0.2);
    body.add('tilt', side * 0.28 * amount);
    body.add('asymmetry', side * 0.8 * amount);
    body.add('eyeOpen', 0.1 * amount);
    body.add('eyeSize', 0.08 * amount);
    body.look(side * 0.3, -0.2);
  },
};

/** Something failed: sags, with a slow shake from side to side. Heavier when already low. */
const slump: Reaction = {
  name: 'slump', trigger: 'failed', doing: 'slumping after something failed', duration: [2.4, 3],
  weight: ({ happy }) => 0.9 - 0.3 * happy,
  play({ progress: p, elapsed }, body) {
    const amount = envelope(p, 0.2);
    const shake = Math.sin(elapsed * 5) * amount;
    body.add('y', 0.3 * amount);
    body.add('size', -0.05 * amount);
    body.add('glow', -0.25 * amount);
    body.add('energy', -0.15 * amount);
    body.add('eyeOpen', -0.3 * amount);
    body.add('tilt', 0.12 * shake);
    body.add('x', 0.15 * shake);
    body.look(0, 0.5);
  },
};

/** Interrupted while speaking: stops short, a small recoil and a blink. */
const swallow: Reaction = {
  name: 'swallow', trigger: 'interrupted', doing: 'stopping short, interrupted', duration: [1, 1.3],
  weight: ({ confident }) => 0.9 - 0.3 * confident,
  play({ progress: p, side }, body) {
    const recoil = arc(p / 0.35);
    // Larger than it reads: the posture eases, and a movement this short loses most of its size.
    body.add('size', -0.12 * recoil);
    body.add('y', 0.2 * recoil);
    body.add('stretch', -0.2 * recoil);
    body.add('x', -side * 0.2 * recoil);
    body.add('eyeOpen', 0.6 * recoil - 0.9 * arc((p - 0.4) / 0.3));
  },
};

export const turnReactions: readonly Reaction[] = [perk, impatient, radar, puzzled, slump, swallow];
