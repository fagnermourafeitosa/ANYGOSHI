// More things it does on its own, each one belonging to a mood: the mood sets
// how likely it is, so what it does in the silence shows how it feels.
import { arc, envelope, type IdleAction } from '../action';

const up = (value: number) => Math.max(0, value);

/** Sways side to side in a slow rhythm, eyes half closed. When happy. */
const hum: IdleAction = {
  name: 'hum', doing: 'swaying to a tune of your own', duration: [4, 6],
  weight: ({ happy }, drowsy) => (1 - drowsy) * (0.3 + up(happy)),
  play({ progress: p, elapsed }, body) {
    const amount = envelope(p, 0.2);
    const sway = Math.sin(elapsed * 2.6) * amount;
    body.add('tilt', 0.1 * sway);
    body.add('x', 0.12 * sway);
    body.add('eyeOpen', -0.35 * amount);
    body.add('eyeSmile', 0.4 * amount);
  },
};

/** Eyes drift up, a few particles circling slowly overhead. When calm and close. */
const daydream: IdleAction = {
  name: 'daydream', doing: 'daydreaming', duration: [5, 8],
  weight: ({ close, excited }, drowsy) => (1 - drowsy) * (0.3 + 0.8 * up(close) + 0.5 * up(-excited)),
  play({ progress: p, elapsed, side, reach }, body) {
    const amount = envelope(p, 0.2);
    body.spark(side * Math.cos(elapsed * 0.9) * 40, -112 + Math.sin(elapsed * 1.3) * 8, 0.7 * amount);
    body.look(reach * 0.5 * amount, -0.7 * amount);
    body.add('eyeOpen', -0.2 * amount);
    body.add('tilt', reach * 0.08 * amount);
    body.add('energy', -0.08 * amount);
  },
};

/** Shakes itself like a wet animal, throwing sparks. When excited. */
const shakeOff: IdleAction = {
  name: 'shake_off', doing: 'shaking yourself off', duration: [1.3, 1.7],
  weight: ({ excited }, drowsy) => (1 - drowsy) * (0.15 + 0.9 * up(excited)),
  play({ progress: p, elapsed }, body) {
    const amount = envelope(p, 0.2);
    if (elapsed > 0.3) body.burst(0.1);
    body.add('tilt', 0.2 * Math.sin(elapsed * 24) * amount);
    body.add('x', 0.06 * Math.sin(elapsed * 24 + 1) * amount);
    body.add('eyeOpen', -0.7 * amount);
  },
};

/** Slides to an edge, then peeks back at the owner. When excited and sure of itself. */
const peek: IdleAction = {
  name: 'peek', doing: 'peeking at the owner from the edge', duration: [3.5, 4.5],
  weight: ({ excited, confident }, drowsy) => (1 - drowsy) * (0.2 + 0.6 * up(excited) + 0.4 * up(confident)),
  play({ progress: p, side }, body) {
    body.add('x', side * 0.8 * envelope(p, 0.3));
    body.add('tilt', -side * 0.2 * arc((p - 0.35) / 0.5));
    body.add('eyeSize', 0.1 * envelope(p, 0.3));
    body.look(p < 0.35 ? side * 0.8 : 0, 0);
  },
};

/** Tidies itself: signals run strand by strand, eyes closed in content. When proud. */
const preen: IdleAction = {
  name: 'preen', doing: 'tidying yourself up', duration: [3, 4.5],
  weight: ({ confident }, drowsy) => (1 - drowsy) * (0.3 + 0.8 * up(confident)),
  play({ progress: p, elapsed, reach }, body) {
    const amount = envelope(p, 0.2);
    body.add('pulses', 18 * amount);
    body.add('spin', 0.25 * amount);
    body.add('glow', 0.12 * amount);
    body.add('eyeOpen', -0.5 * amount);
    body.add('tilt', reach * 0.1 * Math.sin(elapsed * 2) * amount);
  },
};

/** Sinks, dims and looks down. Only when sad. */
const droop: IdleAction = {
  name: 'droop', doing: 'drooping, feeling low', duration: [4, 6],
  weight: ({ happy }) => 1.4 * up(-happy),
  play({ progress: p, reach }, body) {
    const amount = envelope(p, 0.25);
    body.add('y', 0.3 * amount);
    body.add('size', -0.05 * amount);
    body.add('glow', -0.25 * amount);
    body.add('eyeOpen', -0.3 * amount);
    body.add('eyeSlant', -0.3 * amount);
    body.look(reach * 0.2, 0.6 * amount);
  },
};

/** Drifts left and right, restless. When excited or unhappy. */
const pace: IdleAction = {
  name: 'pace', doing: 'pacing back and forth, restless', duration: [3.5, 5],
  weight: ({ excited, happy }, drowsy) => (1 - drowsy) * (0.1 + 0.7 * up(excited) + 0.5 * up(-happy)),
  play({ progress: p, elapsed, side }, body) {
    const amount = envelope(p, 0.2);
    const walk = Math.sin(elapsed * 1.7) * side;
    const heading = Math.cos(elapsed * 1.7) * side;
    body.add('x', 0.55 * walk * amount);
    body.add('tilt', 0.08 * heading * amount);
    body.add('energy', 0.1 * amount);
    body.look(Math.sign(heading) * 0.6 * amount, 0.1);
  },
};

/** Swells and glows, standing tall. When proud. */
const puff: IdleAction = {
  name: 'puff', doing: 'puffing up, pleased with yourself', duration: [2.4, 3.2],
  weight: ({ confident }, drowsy) => (1 - drowsy) * (0.2 + 0.9 * up(confident)),
  play({ progress: p }, body) {
    const amount = envelope(p, 0.25);
    body.add('size', 0.12 * amount);
    body.add('stretch', 0.08 * amount);
    body.add('y', -0.08 * amount);
    body.add('glow', 0.25 * amount);
    body.add('eyeOpen', -0.15 * amount);
    body.add('eyeSmile', 0.3 * amount);
  },
};

/** Shrinks into a small tight ball. When embarrassed or hurt. */
const curl: IdleAction = {
  name: 'curl', doing: 'curling up small', duration: [4, 6],
  weight: ({ confident, close }) => 0.9 * up(-confident) + 0.6 * up(-close),
  play({ progress: p, reach }, body) {
    const amount = envelope(p, 0.25);
    body.add('size', -0.16 * amount);
    body.add('y', 0.12 * amount);
    body.add('glow', -0.15 * amount);
    body.add('energy', -0.12 * amount);
    body.add('eyeOpen', -0.25 * amount);
    body.look(reach * 0.4, 0.4 * amount);
  },
};

/** Spins after a light of its own that circles it. When happy and excited. */
const chase: IdleAction = {
  name: 'chase', doing: 'chasing a light around yourself', duration: [2.6, 3.4],
  weight: ({ happy, excited }, drowsy) => (1 - drowsy) * (0.1 + 0.9 * up(happy) * up(excited)),
  play({ progress: p, elapsed, side }, body) {
    const amount = envelope(p, 0.2);
    const angle = elapsed * 6 * side;
    body.spark(Math.cos(angle) * 100, Math.sin(angle) * 95, 0.75 * amount);
    body.look(Math.cos(angle - 0.6 * side) * amount, Math.sin(angle - 0.6 * side) * amount);
    body.add('spin', side * amount);
    body.add('tilt', 0.1 * Math.sin(angle) * amount);
    body.add('eyeSize', 0.1 * amount);
  },
};

export const moodActions: readonly IdleAction[] = [hum, daydream, shakeOff, peek, preen, droop, pace, puff, curl, chase];
