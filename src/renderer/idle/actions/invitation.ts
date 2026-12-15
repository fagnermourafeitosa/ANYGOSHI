import type { Game } from '../../../habits';
import { arc, envelope, type IdleAction } from '../action';
import { firefly } from './firefly';
import { stretch } from './stretch';

// Offer the familiar game once, then let the person decide whether to engage.
export function invitation(game: Game | undefined, hour: number): IdleAction {
  if (game === 'firefly') return firefly;
  if (!game) return hour >= 6 && hour < 12 ? stretch : hour >= 22 || hour < 6 ? yawn : firefly;
  if (game === 'rhythm') return {
    name: 'rhythm', doing: 'inviting the owner to tap a rhythm', duration: [2.5, 2.5], weight: () => 0,
    play({ elapsed, progress }, body) {
      const beat = arc((elapsed - 0.2) / 0.42) + arc((elapsed - 0.84) / 0.42);
      body.add('y', -0.54 * beat);
      body.add('stretch', 0.16 * beat);
      body.add('pulses', 18 * beat);
      body.add('tilt', 0.14 * envelope(progress));
      body.look(0, 0);
    },
  };
  const side = game === 'left' ? -1 : 1;
  return {
    name: 'nuzzle', doing: 'tilting your head to offer your favorite side for a gentle rub',
    duration: [3.5, 4.2], weight: () => 0,
    play({ progress: p }, body) {
      const lift = envelope(p);
      body.add('x', side * 0.49 * lift);
      body.add('tilt', side * 0.23 * lift);
      body.add('eyeSmile', 0.5 * lift);
      body.add('asymmetry', side * lift);
      body.look(p < 0.5 ? side * 0.8 : 0, -0.28 * lift);
    },
  };
}

const yawn: IdleAction = {
  name: 'yawn', doing: 'fighting off sleep', duration: [3.5, 4.5], weight: () => 0,
  play({ progress: p, side }, body) {
    const amount = envelope(p, 0.36);
    body.add('eyeOpen', -amount);
    body.add('tilt', side * 0.2 * amount);
    body.add('stretch', 0.21 * Math.sin(p * Math.PI * 2) * amount);
    body.add('y', 0.36 * amount);
    body.add('spin', -0.2 * amount);
    body.look(0, 0.45 * amount);
  },
};
