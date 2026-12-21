// The next reminder on screen, when it is near: a quiet line with the time left and what it will say.
import type { RemindersState } from '../../addons/reminders';
import { type AddonViewPart, clock } from './view';

export const remindersView: AddonViewPart = {
  name: 'reminders',
  line(element, state, now) {
    const { at, message } = state as RemindersState;
    element.textContent = `${clock(at - now)}${message ? ` · ${message}` : ''}`;
    element.title = message || 'Lembrete';
  },
};
