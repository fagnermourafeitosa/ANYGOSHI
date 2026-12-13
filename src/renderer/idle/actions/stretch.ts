import { arc, type IdleAction } from '../action';

/** Up and long, eyes squeezed, then back. More likely when drowsy. */
export const stretch: IdleAction = {
  name: 'stretch',
  doing: 'stretching on your own',
  duration: [1.8, 2.6],
  weight: (_, drowsy) => 0.5 + 1.5 * drowsy,
  play({ progress, reach }, body) {
    const amount = arc(progress);
    body.add('stretch', 0.3 * amount);
    body.add('size', 0.03 * amount);
    body.add('eyeOpen', -0.45 * amount);
    body.add('tilt', reach * 0.08 * amount);
  },
};
