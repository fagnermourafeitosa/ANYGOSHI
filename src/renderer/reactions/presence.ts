// The owner in view of the camera: coming close, leaving, staring.
import { arc, envelope } from '../idle/action';
import type { Reaction } from './reaction';

/** The face comes very close: leans back with big eyes, then smiles. Warier when not close to the owner. */
const leanBack: Reaction = {
  name: 'lean_back', trigger: 'face_near', doing: 'leaning back as the owner came very close', duration: [1.8, 2.4],
  weight: ({ close }) => 0.9 - 0.3 * close,
  play({ progress: p }, body) {
    const back = arc(p / 0.45);
    body.add('size', -0.16 * back);
    body.add('y', -0.16 * back);
    body.add('stretch', 0.1 * back);
    body.add('eyeOpen', 0.5 * back);
    body.add('eyeSize', 0.2 * back);
    body.add('eyeSmile', 0.6 * arc((p - 0.45) / 0.55));
    body.look(0, 0);
  },
};

/** The face leaves the view: follows to that edge and stays looking a moment. */
const watchGo: Reaction = {
  name: 'watch_go', trigger: 'face_gone', doing: 'watching the owner leave', duration: [2.6, 3.4],
  weight: ({ close }) => 0.85 + 0.35 * close,
  play({ progress: p, side }, body) {
    const amount = envelope(p, 0.2);
    body.add('x', side * 0.5 * amount);
    body.add('tilt', side * 0.15 * amount);
    body.add('stretch', 0.06 * amount);
    body.add('eyeOpen', 0.1 * amount);
    body.look(side * 0.95 * amount, 0);
  },
};

/** Looked at for long: glances away and back, a little smaller. */
const shy: Reaction = {
  name: 'shy', trigger: 'stared_at', doing: 'glancing away shyly under the owner\'s gaze', duration: [2.2, 2.8],
  weight: ({ confident }) => 0.9 - 0.3 * confident,
  play({ progress: p, side }, body) {
    const amount = envelope(p, 0.2);
    body.look(p > 0.15 && p < 0.6 ? side * 0.8 : 0, p > 0.15 && p < 0.6 ? 0.35 : 0);
    body.add('tilt', side * 0.12 * amount);
    body.add('eyeOpen', -0.2 * amount);
    body.add('eyeSmile', 0.35 * amount);
    body.add('size', -0.04 * amount);
    body.add('glow', 0.1 * amount);
  },
};

export const presenceReactions: readonly Reaction[] = [leanBack, watchGo, shy];
