import { envelope, type IdleAction } from '../action';

/** A new way of sitting: a lean and a slightly different size, held a while. */
export const settle: IdleAction = {
  name: 'settle',
  doing: 'settling into a new pose on your own',
  duration: [6, 16],
  weight: () => 1.2,
  play({ progress, reach, free }, body) {
    const amount = envelope(progress, 0.15);
    body.add('tilt', reach * 0.18 * amount);
    body.add('size', free * 0.05 * amount);
    body.add('stretch', -free * 0.06 * amount);
  },
};
