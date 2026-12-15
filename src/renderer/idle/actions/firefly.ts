import { arc, envelope, type IdleAction } from '../action';

// A handful of its own particles slip loose. Follow them up, hesitate, then
// lean into the catch and close the eyes as they settle back into the web.
export const firefly: IdleAction = {
  name: 'firefly',
  doing: 'watching a little spark escape from your body and catching it again',
  duration: [4.2, 5.2],
  weight: ({ happy, excited }, drowsy) => (1 - drowsy) * (1.45 + 0.45 * excited + 0.35 * happy),
  play({ progress: p, side }, body) {
    const lift = envelope(p, 0.29);
    const sweep = Math.cos(Math.PI * Math.min(1, Math.max(0, (p - 0.24) / 0.53)));
    const x = side * (0.8 * sweep + 0.07 * Math.sin(21 * p));
    const y = -0.66 - 0.22 * Math.sin(3.14 * p) + 0.06 * Math.sin(28 * p);
    const catchIt = arc((p - 0.76) / 0.22);
    body.spark(x * 111, y * 121, lift);
    body.look(x * lift, y * lift);
    body.add('tilt', x * lift * 0.18);
    body.add('x', x * lift * 0.32);
    body.add('y', lift * 0.12 - catchIt * 0.4);
    body.add('eyeSize', 0.14 * lift);
    body.add('eyeOpen', 0.18 * lift - 0.95 * catchIt);
    body.add('eyeSmile', 0.8 * catchIt);
    body.add('glow', 0.28 * catchIt);
    body.add('pulses', 12 * catchIt);
  },
};
