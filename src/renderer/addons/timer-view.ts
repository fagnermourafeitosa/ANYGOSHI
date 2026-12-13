// The timer on screen: a quiet line with the time left and what it will say.
import type { TimerState } from '../../addons/timer';
import { type AddonViewPart, clock } from './view';

export const timerView: AddonViewPart = {
  name: 'timer',
  line(element, state, now) {
    const timer = state as TimerState;
    element.textContent = `${clock(timer.endsAt - now)}${timer.message ? ` · ${timer.message}` : ''}`;
    element.title = timer.message || 'Timer';
  },
};
