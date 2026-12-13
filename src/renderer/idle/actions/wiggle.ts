import { envelope, type IdleAction } from '../action';

/** A small happy shake, side to side. Only when happy and excited. */
export const wiggle: IdleAction = {
  name: 'wiggle',
  doing: 'wiggling on your own',
  duration: [0.9, 1.4],
  weight: ({ happy, excited }) => 0.1 + 0.8 * Math.max(0, happy) * Math.max(0, excited),
  play({ progress, elapsed }, body) {
    const amount = envelope(progress, 0.2);
    body.add('tilt', 0.12 * amount * Math.sin(elapsed * 11));
    body.add('eyeSmile', 0.3 * amount);
  },
};
