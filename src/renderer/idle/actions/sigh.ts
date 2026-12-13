import { arc, envelope, type IdleAction } from '../action';

/** A slow swell, then sinking a little lower, looking down. More likely when low or drowsy. */
export const sigh: IdleAction = {
  name: 'sigh',
  doing: 'letting out a quiet sigh on your own',
  duration: [2.4, 3.4],
  weight: ({ happy }, drowsy) => 0.4 + 1.2 * Math.max(0, -happy) + 0.5 * drowsy,
  play({ progress, reach }, body) {
    const swell = arc(progress / 0.4);
    const sink = progress > 0.4 ? envelope(progress, 0.3) : 0;
    body.add('size', 0.05 * swell - 0.04 * sink);
    body.add('glow', -0.15 * sink);
    body.add('energy', -0.1 * sink);
    body.add('eyeOpen', -0.2 * sink);
    if (sink > 0.2) body.look(reach * 0.3, 0.45);
  },
};
