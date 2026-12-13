import { envelope, type IdleAction } from '../action';

/** The eyes go somewhere and the head follows; the body barely moves. */
export const lookAround: IdleAction = {
  name: 'look-around',
  doing: 'looking around on your own',
  duration: [1.5, 3.5],
  weight: ({ excited }) => 1 + 0.8 * Math.max(0, excited),
  play({ progress, reach, free }, body) {
    if (envelope(progress, 0.1) > 0.3) body.look(reach, free * 0.6);
    body.add('tilt', reach * 0.05 * envelope(progress));
  },
};
